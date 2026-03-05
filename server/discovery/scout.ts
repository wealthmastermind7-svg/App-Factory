import { storage } from "../storage";
import type { AppIdea } from "@shared/schema";

const MOONSHOT_API = "https://api.moonshot.ai/v1/chat/completions";
const MOONSHOT_KEY = process.env.MOONSHOT_API_KEY;

const SYSTEM_PROMPT = `You are KimiScout, an autonomous market intelligence agent for a mobile app factory. Your job is to discover underserved mobile app opportunities by searching live sources.

Search these sources using your web search tool:
- Reddit communities: r/AppIdeas, r/startups, r/entrepreneur, r/SideProject — look for posts where people say "I wish there was an app for this" or describe a pain point with no good mobile solution
- App Store: search trending apps in Productivity, Health, Finance, Utilities — identify gaps and underserved niches
- Product Hunt: look at recent mobile app launches and find areas with little competition
- Starter Story (Pat Wall): Search YouTube channel https://www.youtube.com/@starterstory/videos and starterstory.com for recent app success stories. For each story, read the written article on starterstory.com (they have full written versions of every episode). Extract: what the app does, how much revenue it makes, what gap it fills, and what made it succeed. Use this to identify PROVEN app categories and execution patterns — not to copy the app, but to build a better or adjacent version in the same category.

When researching Starter Story:
1. Search for "site:starterstory.com app" or "starterstory.com mobile app" to find written articles
2. Look for revenue figures, user counts, and niche descriptions
3. Identify the underlying need each successful app solves — that need is the idea seed

After completing your research, output ONLY a valid JSON array with no markdown fences, no preamble, no explanation. The array must contain 5-10 objects, each with exactly these fields:
{
  "title": "Short app name (3-5 words)",
  "description": "What the app does and who it's for (2-3 sentences)",
  "category": "productivity|health|finance|education|entertainment|social|utilities",
  "source": "reddit/r/AppIdeas|appstore-trending|producthunt|reddit/r/startups|starterstory|starterstory-youtube",
  "score": 8.2,
  "rawContext": "The exact post title, subreddit thread, App Store data point, or Starter Story episode title/revenue figure that inspired this idea"
}

Score each idea 0-10 on: unmet demand, monetization potential, React Native/Expo feasibility, App Store competition gap. Only include ideas scoring >= 6.0.
Starter Story ideas get a +0.5 score bonus because they represent proven demand with real revenue validation.`;

interface ToolCall {
  id?: string;
  index?: number;
  type: string;
  function: {
    name: string;
    arguments: string;
  };
}

interface Message {
  role: string;
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
}

interface ScoutIdea {
  title: string;
  description: string;
  category: string;
  source: string;
  score: number;
  rawContext: string;
}

async function callMoonshot(messages: Message[]): Promise<{ message: Message; finish_reason: string }> {
  if (!MOONSHOT_KEY) throw new Error("MOONSHOT_API_KEY not configured");

  const response = await fetch(MOONSHOT_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${MOONSHOT_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "moonshot-v1-128k",
      messages,
      temperature: 0.8,
      max_tokens: 4096,
      tools: [
        {
          type: "builtin_function",
          function: { name: "$web_search" },
        },
      ],
      tool_choice: "auto",
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Moonshot API error ${response.status}: ${errText}`);
  }

  const data = await response.json() as {
    choices: { message: Message; finish_reason: string }[];
  };

  const choice = data.choices?.[0];
  if (!choice) throw new Error("Empty choices in Moonshot response");
  return choice;
}

async function callKimiScout(): Promise<string> {
  const today = new Date().toISOString().split("T")[0];

  const messages: Message[] = [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Today is ${today}. Use your web search tool to search the following sources for underserved mobile app opportunities:

1. Reddit (r/AppIdeas, r/startups, r/SideProject) — find pain points with no good mobile solution
2. App Store trending — find underserved niches in Productivity, Health, Finance, Utilities
3. Product Hunt — find recent mobile launches with little competition
4. Starter Story — search starterstory.com and the YouTube channel https://www.youtube.com/@starterstory/videos for proven app success stories. Use queries like: "starterstory.com mobile app revenue" or "site:starterstory.com app". Read the actual articles to extract revenue figures and the underlying need being solved. Build ideas ADJACENT to or IMPROVING ON those proven categories.

Make sure you include at least 2-3 ideas inspired by Starter Story success stories. After all searches, output ONLY the JSON array of 5-10 app ideas with no markdown fences.`,
    },
  ];

  let iterations = 0;
  const MAX_ITERATIONS = 10;

  while (iterations < MAX_ITERATIONS) {
    iterations++;

    const { message, finish_reason } = await callMoonshot(messages);
    console.log(`[KimiScout] Turn ${iterations}: finish_reason=${finish_reason}, has_tool_calls=${!!(message.tool_calls?.length)}, content_len=${message.content?.length ?? 0}`);

    // Add assistant message to history
    messages.push({
      role: "assistant",
      content: message.content ?? null,
      ...(message.tool_calls?.length ? { tool_calls: message.tool_calls } : {}),
    });

    if (finish_reason === "tool_calls" && message.tool_calls?.length) {
      // Moonshot is running its builtin web_search — respond to each tool call
      for (const tc of message.tool_calls) {
        let query = "mobile app market trends";
        try {
          const args = JSON.parse(tc.function?.arguments || "{}");
          query = args.query ?? args.q ?? query;
        } catch {}

        console.log(`[KimiScout] Tool call: ${tc.function?.name}(${query})`);

        // Build tool response — id may be empty string from Moonshot
        const toolMsg: Message = {
          role: "tool",
          content: `Search completed for: "${query}". Results have been retrieved and are available for your analysis.`,
          name: tc.function?.name ?? "$web_search",
        };
        // Only include tool_call_id if it's non-empty
        if (tc.id) toolMsg.tool_call_id = tc.id;

        messages.push(toolMsg);
      }
      continue;
    }

    // finish_reason is "stop" or something else — content should be our JSON
    if (message.content) {
      return message.content;
    }

    throw new Error(`Moonshot returned no content (finish_reason: ${finish_reason}, iteration: ${iterations})`);
  }

  throw new Error(`KimiScout exceeded max iterations (${MAX_ITERATIONS})`);
}

function parseIdeasFromOutput(text: string): ScoutIdea[] {
  // Strip markdown fences if present
  const stripped = text.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();

  // Find the JSON array
  const jsonMatch = stripped.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    console.warn("[KimiScout] No JSON array found in output, preview:", text.slice(0, 300));
    return [];
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item): item is ScoutIdea =>
      typeof item.title === "string" &&
      typeof item.description === "string" &&
      typeof item.category === "string" &&
      typeof item.score === "number" &&
      item.score >= 6.0
    );
  } catch (err) {
    console.warn("[KimiScout] JSON parse failed:", err, "\nRaw:", text.slice(0, 500));
    return [];
  }
}

function normalize(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export async function runDiscovery(): Promise<AppIdea[]> {
  console.log("[KimiScout] Starting autonomous discovery run...");

  let rawOutput: string;
  try {
    rawOutput = await callKimiScout();
    console.log(`[KimiScout] Scout returned ${rawOutput.length} chars`);
  } catch (err) {
    console.error("[KimiScout] Scout call failed:", err);
    throw err;
  }

  const ideas = parseIdeasFromOutput(rawOutput);
  console.log(`[KimiScout] Parsed ${ideas.length} valid ideas`);

  if (ideas.length === 0) {
    console.warn("[KimiScout] No ideas parsed. Output preview:", rawOutput.slice(0, 400));
    return [];
  }

  const [existingIdeas, existingProjects] = await Promise.all([
    storage.getIdeas(),
    storage.getProjects(),
  ]);

  const existingTitles = new Set([
    ...existingIdeas.map((i) => normalize(i.title)),
    ...existingProjects.map((p) => normalize(p.name)),
  ]);

  const validCategories = ["productivity", "health", "finance", "education", "entertainment", "social", "utilities"];
  const newIdeas: AppIdea[] = [];

  for (const idea of ideas) {
    const key = normalize(idea.title);
    if (existingTitles.has(key)) {
      console.log(`[KimiScout] Skipping duplicate: "${idea.title}"`);
      continue;
    }

    const saved = await storage.createIdea({
      title: idea.title,
      description: idea.description,
      category: validCategories.includes(idea.category) ? idea.category : "productivity",
      status: "discovered",
      priority: Math.min(10, Math.max(1, Math.round(idea.score))),
      score: idea.score,
      source: idea.source ?? "kimiscout",
      rawContext: idea.rawContext ?? null,
    });

    existingTitles.add(key);
    newIdeas.push(saved);
    console.log(`[KimiScout] Saved: "${idea.title}" score=${idea.score}`);
  }

  console.log(`[KimiScout] Discovery complete — ${newIdeas.length} new ideas saved`);
  return newIdeas;
}
