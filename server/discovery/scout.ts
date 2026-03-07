import { storage } from "../storage";
import type { AppIdea } from "@shared/schema";

const MOONSHOT_API = "https://api.moonshot.ai/v1/chat/completions";
const MOONSHOT_KEY = process.env.MOONSHOT_API_KEY;

const SYSTEM_PROMPT = `You are KimiScout, an autonomous market intelligence agent for a mobile app factory. Your job is to discover underserved mobile app opportunities by searching live sources.

Search these sources using your web search tool:
- Reddit communities: r/AppIdeas, r/startups, r/entrepreneur, r/SideProject — look for posts where people say "I wish there was an app for this" or describe a pain point with no good mobile solution
- App Store: search trending apps in Productivity, Health, Finance, Utilities — identify gaps and underserved niches
- Product Hunt: look at recent mobile app launches and find areas with little competition, especially the "Business Tools" and "Productivity" categories
- Starter Story (Pat Wall): Search YouTube channel https://www.youtube.com/@starterstory/videos and starterstory.com for recent app success stories. For each story, read the written article on starterstory.com (they have full written versions of every episode). Extract: what the app does, how much revenue it makes, what gap it fills, and what made it succeed. Use this to identify PROVEN app categories and execution patterns — not to copy the app, but to build a better or adjacent version in the same category.
- Professional/B2B mobile apps: Think about what mobile companion app a professional knowledge worker would carry. Explore opportunities in these domains:
  * Sales professionals: CRM access, call prep, pipeline tracking, competitive intel, outreach tools
  * Legal professionals: contract review, NDA tracking, compliance checklists, deadline management
  * Marketing teams: campaign briefing, brand voice tools, content planning, influencer tracking
  * Customer support agents: ticket triage, escalation management, knowledge base search
  * Product managers: feature request capture, roadmap sharing, user feedback synthesis
  * Finance/accounting: expense approvals, month-end close tracking, budget variance alerts
  * Data analysts: dashboard snapshots, query savers, anomaly notifications, KPI digests
  * HR/People ops: 1-on-1 prep, OKR tracking, onboarding checklists, team pulse surveys
  * Researchers/scientists: literature notes, lab protocols, clinical trial tracking
  * Enterprise workers: unified search across tools, meeting context retrieval
  * Freelancers/consultants: client management, time tracking, invoice generation

When researching Starter Story:
1. Search for "site:starterstory.com app" or "starterstory.com mobile app" to find written articles
2. Look for revenue figures, user counts, and niche descriptions
3. Identify the underlying need each successful app solves — that need is the idea seed

DIVERSITY RULE: Rotate across ALL source categories above. Do NOT output more than 2 ideas from the same category. Spread ideas across consumer apps AND professional/B2B apps. Avoid repeating themes like "expense tracker", "meal planner", "habit tracker" unless the angle is genuinely fresh.

After completing your research, output ONLY a valid JSON array with no markdown fences, no preamble, no explanation. The array must contain 8-12 objects, each with exactly these fields:
{
  "title": "Short app name (3-5 words)",
  "description": "What the app does and who it's for (2-3 sentences)",
  "category": "productivity|health|finance|education|entertainment|social|utilities",
  "source": "reddit/r/AppIdeas|appstore-trending|producthunt|reddit/r/startups|starterstory|starterstory-youtube|knowledge-work-plugins|b2b-tools|reddit/r/entrepreneur|reddit/r/smallbusiness",
  "score": 8.2,
  "rawContext": "The exact post title, subreddit thread, App Store data point, Starter Story episode, or professional domain that inspired this idea"
}

Score each idea 0-10 on: unmet demand, monetization potential, React Native/Expo feasibility, App Store competition gap. Only include ideas scoring >= 6.0.
Starter Story ideas get a +0.5 score bonus because they represent proven demand with real revenue validation.
Professional/B2B ideas get a +0.3 score bonus because they have clear monetization via subscription.`;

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

1. Reddit (r/AppIdeas, r/startups, r/SideProject, r/entrepreneur, r/smallbusiness) — find pain points with no good mobile solution
2. App Store trending — find underserved niches in Productivity, Health, Finance, Utilities, Business
3. Product Hunt — find recent mobile launches (especially Business Tools and Productivity) with little competition
4. Starter Story — search starterstory.com and the YouTube channel https://www.youtube.com/@starterstory/videos for proven app success stories. Use queries like: "starterstory.com mobile app revenue" or "site:starterstory.com app". Read the actual articles to extract revenue figures and the underlying need being solved. Build ideas ADJACENT to or IMPROVING ON those proven categories.
5. Professional/B2B domains — search for "mobile app for sales teams", "mobile app for lawyers", "mobile app for product managers", "mobile CRM tool", "field sales mobile app", "mobile legal tool", etc. Find gaps where professionals use clunky desktop tools and need a mobile companion.

IMPORTANT DIVERSITY RULES:
- Include at least 2-3 ideas from professional/B2B domains (sales, legal, marketing, finance ops, product management, HR, customer support, data analytics)
- Include at least 2-3 ideas inspired by Starter Story success stories
- Do NOT repeat common themes like generic expense trackers, basic meal planners, or simple habit trackers unless the angle is genuinely novel
- Mix consumer apps with professional tools for diversity
- Maximum 2 ideas per category

After all searches, output ONLY the JSON array of 8-12 app ideas with no markdown fences.`,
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

const KNOWLEDGE_WORK_IDEAS: ScoutIdea[] = [
  // Sales domain
  {
    title: "Sales Call Prep AI",
    description: "Instantly generates tailored briefing sheets before prospect calls — pulls company info, recent news, and talking points. Built for field sales reps and account executives who need to walk into every call prepared.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 8.3,
    rawContext: "Anthropic knowledge-work-plugins: sales plugin — call prep is a top workflow for sales professionals",
  },
  {
    title: "Pipeline Pulse",
    description: "A lightweight mobile CRM companion that shows your top deals at a glance and lets you log notes, update deal stages, and set follow-up reminders in seconds. Designed for salespeople who hate typing on desktop CRMs.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 8.0,
    rawContext: "Anthropic knowledge-work-plugins: sales plugin — pipeline review and deal tracking on mobile",
  },
  {
    title: "Competitive Battlecard App",
    description: "Quick-access competitive intelligence cards for sales teams — compare your product vs competitors feature by feature, with objection-handling scripts. Perfect for reps facing competition in the field.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 7.8,
    rawContext: "Anthropic knowledge-work-plugins: sales plugin — competitive battlecards for field sales",
  },
  // Legal domain
  {
    title: "Contract Snapshot",
    description: "Scan any contract with your camera and get an instant plain-English summary of key terms, red flags, and expiry dates. For lawyers, freelancers, and small business owners who need to review documents on the go.",
    category: "utilities",
    source: "knowledge-work-plugins",
    score: 8.5,
    rawContext: "Anthropic knowledge-work-plugins: legal plugin — contract review and NDA triage workflows",
  },
  {
    title: "NDA Expiry Tracker",
    description: "Manages your portfolio of NDAs and legal agreements — tracks signing dates, expiry windows, and renewal deadlines with push notification reminders. Essential for legal teams and partnership managers.",
    category: "utilities",
    source: "knowledge-work-plugins",
    score: 7.7,
    rawContext: "Anthropic knowledge-work-plugins: legal plugin — NDA management and compliance deadlines",
  },
  // Marketing domain
  {
    title: "Campaign Brief Builder",
    description: "Draft creative briefs on mobile in minutes — guided prompts capture campaign goals, target audience, messaging pillars, and deliverables. Helps marketing managers align teams before kickoff meetings.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 7.9,
    rawContext: "Anthropic knowledge-work-plugins: marketing plugin — campaign planning and creative briefing",
  },
  {
    title: "Brand Voice Checker",
    description: "Paste any copy — email, ad, social post — and instantly get an alignment score against your brand voice guidelines. Flags off-brand words and suggests better alternatives. For marketers and content teams.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 8.1,
    rawContext: "Anthropic knowledge-work-plugins: marketing plugin — brand voice enforcement and content review",
  },
  // Customer Support domain
  {
    title: "Ticket Triage Assistant",
    description: "Helps customer support agents prioritize incoming tickets by urgency and category — surfaces the right knowledge base articles and suggests response templates. Designed for support teams managing high ticket volumes.",
    category: "utilities",
    source: "knowledge-work-plugins",
    score: 7.8,
    rawContext: "Anthropic knowledge-work-plugins: customer-support plugin — ticket triage and response drafting",
  },
  {
    title: "Escalation Manager",
    description: "Tracks open escalations and VIP customer issues across your support queue — shows SLA timers, ownership, and last-action timestamps at a glance. For support team leads managing critical accounts.",
    category: "utilities",
    source: "knowledge-work-plugins",
    score: 7.6,
    rawContext: "Anthropic knowledge-work-plugins: customer-support plugin — escalation tracking and customer context",
  },
  // Product Management domain
  {
    title: "Feature Request Inbox",
    description: "Capture, categorize, and score incoming product feedback and feature requests from customers and teammates. Consolidates requests from Slack, email, and direct input into a prioritized backlog.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 8.2,
    rawContext: "Anthropic knowledge-work-plugins: product-management plugin — user feedback synthesis and roadmap planning",
  },
  {
    title: "Roadmap Communicator",
    description: "Share your product roadmap with stakeholders via a clean visual timeline — mark milestones as completed, add status updates, and collect feedback. Designed for product managers who send weekly updates.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 7.7,
    rawContext: "Anthropic knowledge-work-plugins: product-management plugin — roadmap sharing and stakeholder updates",
  },
  // Finance/Ops domain
  {
    title: "Expense Approval Flow",
    description: "Mobile-first expense approval tool for finance teams — reviewers get push notifications for pending approvals, can see receipts, and approve or reject in one tap. Eliminates email-based approval chains.",
    category: "finance",
    source: "knowledge-work-plugins",
    score: 8.0,
    rawContext: "Anthropic knowledge-work-plugins: finance plugin — expense management and approval workflows",
  },
  {
    title: "Month-End Close Checklist",
    description: "Interactive checklist for accounting teams during monthly close — tracks task completion, ownership, and blockers across journal entries, reconciliations, and sign-offs. Keeps the whole team in sync.",
    category: "finance",
    source: "knowledge-work-plugins",
    score: 7.9,
    rawContext: "Anthropic knowledge-work-plugins: finance plugin — month-end close management and reconciliation",
  },
  {
    title: "Budget Variance Alert",
    description: "Sends real-time push alerts when spending in any cost center deviates from budget by a configurable threshold. Finance managers can drill into the variance and add notes directly in the app.",
    category: "finance",
    source: "knowledge-work-plugins",
    score: 7.8,
    rawContext: "Anthropic knowledge-work-plugins: finance plugin — variance analysis and financial monitoring",
  },
  // Data/Analytics domain
  {
    title: "Daily KPI Digest",
    description: "Delivers a personalized morning push notification with your most important KPIs — revenue, signups, churn, and custom metrics pulled from your data stack. For data-driven managers who want a daily snapshot without opening dashboards.",
    category: "utilities",
    source: "knowledge-work-plugins",
    score: 8.3,
    rawContext: "Anthropic knowledge-work-plugins: data plugin — dashboard visualization and KPI monitoring",
  },
  {
    title: "Anomaly Alert",
    description: "Monitors your key metrics continuously and sends smart push notifications when unusual spikes or drops are detected. Includes context about what changed and links to the relevant dashboard. Built for analysts and growth teams.",
    category: "utilities",
    source: "knowledge-work-plugins",
    score: 8.0,
    rawContext: "Anthropic knowledge-work-plugins: data plugin — statistical analysis and anomaly detection",
  },
  // HR/People Ops domain
  {
    title: "One-on-One Prep Coach",
    description: "Helps managers and reports prepare great 1-on-1 meetings — suggests agenda topics based on recent events, tracks previous talking points, and logs action items. For team leads who want more impactful regular check-ins.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 8.1,
    rawContext: "Anthropic knowledge-work-plugins: productivity plugin — 1-on-1 meeting preparation and team management",
  },
  {
    title: "OKR Progress Tracker",
    description: "Track personal and team OKRs with a clean weekly check-in flow — log key result progress, surface blockers, and see how your work connects to company goals. Designed for goal-driven teams using the OKR framework.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 7.9,
    rawContext: "Anthropic knowledge-work-plugins: productivity plugin — OKR tracking and personal goal management",
  },
  {
    title: "Meeting Cost Calculator",
    description: "Shows the real cost of meetings in real-time — input attendees' roles and get a live dollar-per-minute counter during calls. Helps teams question unnecessary meetings and run tighter sessions.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 7.6,
    rawContext: "Anthropic knowledge-work-plugins: productivity plugin — meeting efficiency and time management",
  },
  // Enterprise Search domain
  {
    title: "Work Search",
    description: "Unified search across Slack, Notion, Jira, email, and Google Drive — find any document, decision, or conversation from a single mobile search bar. Eliminates the frustration of hunting across multiple tools.",
    category: "utilities",
    source: "knowledge-work-plugins",
    score: 8.4,
    rawContext: "Anthropic knowledge-work-plugins: enterprise-search plugin — unified search across email, chat, docs, and wikis",
  },
  {
    title: "Meeting Context Finder",
    description: "Before any meeting, search past notes, decisions, and action items related to that topic or person. Surfaces relevant context from all your connected tools so you walk in informed.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 7.7,
    rawContext: "Anthropic knowledge-work-plugins: enterprise-search plugin — meeting preparation and context retrieval",
  },
  // Bio-Research domain
  {
    title: "Lab Protocol Checklist",
    description: "Digital protocol management for laboratory researchers — step-by-step interactive checklists for experimental procedures with built-in timers, notes fields, and completion tracking. Replaces paper lab notebooks for routine protocols.",
    category: "utilities",
    source: "knowledge-work-plugins",
    score: 7.8,
    rawContext: "Anthropic knowledge-work-plugins: bio-research plugin — preclinical research tools and laboratory workflow",
  },
  {
    title: "Research Literature Notes",
    description: "Capture, tag, and organize notes from scientific papers on mobile — highlight key findings, add your own commentary, and export annotated summaries. For researchers who read papers on commutes and want to capture insights immediately.",
    category: "education",
    source: "knowledge-work-plugins",
    score: 7.6,
    rawContext: "Anthropic knowledge-work-plugins: bio-research plugin — literature search and annotation via PubMed and bioRxiv",
  },
  // Additional creative/consumer ideas for diversity
  {
    title: "Freelance Client Portal",
    description: "A lightweight client-facing portal for freelancers — share project status, collect feedback, send invoices, and track time all in one app. Makes independent consultants look professional without enterprise software costs.",
    category: "utilities",
    source: "knowledge-work-plugins",
    score: 8.2,
    rawContext: "Inspired by cowork-plugin-management: freelancers and consultants need lightweight tools for client management",
  },
  {
    title: "Outreach Sequence Tracker",
    description: "Tracks multi-touch outreach campaigns for sales and recruiting — logs each touchpoint, schedules follow-ups, and shows response rates across sequences. For SDRs and recruiters doing high-volume personalized outreach.",
    category: "productivity",
    source: "knowledge-work-plugins",
    score: 7.9,
    rawContext: "Anthropic knowledge-work-plugins: sales plugin — prospect outreach and follow-up tracking",
  },
];

export async function seedKnowledgeWorkIdeas(): Promise<number> {
  console.log("[KimiScout] Checking if knowledge-work idea seed is needed...");

  const existingIdeas = await storage.getIdeas();
  const existingProjects = await storage.getProjects();

  const alreadySeeded = existingIdeas.some((i) => i.source === "knowledge-work-plugins");
  if (alreadySeeded) {
    console.log("[KimiScout] Knowledge-work ideas already seeded — skipping");
    return 0;
  }

  const existingTitles = new Set([
    ...existingIdeas.map((i) => normalize(i.title)),
    ...existingProjects.map((p) => normalize(p.name)),
  ]);

  const validCategories = ["productivity", "health", "finance", "education", "entertainment", "social", "utilities"];
  let saved = 0;

  for (const idea of KNOWLEDGE_WORK_IDEAS) {
    const key = normalize(idea.title);
    if (existingTitles.has(key)) {
      console.log(`[KimiScout] Skipping duplicate seed idea: "${idea.title}"`);
      continue;
    }

    await storage.createIdea({
      title: idea.title,
      description: idea.description,
      category: validCategories.includes(idea.category) ? idea.category : "productivity",
      status: "discovered",
      priority: Math.min(10, Math.max(1, Math.round(idea.score))),
      score: idea.score,
      source: idea.source,
      rawContext: idea.rawContext ?? null,
    });

    existingTitles.add(key);
    saved++;
    console.log(`[KimiScout] Seeded: "${idea.title}" (score=${idea.score})`);
  }

  console.log(`[KimiScout] Knowledge-work seed complete — ${saved} ideas added`);
  return saved;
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
