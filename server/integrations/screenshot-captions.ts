import { GoogleGenAI } from "@google/genai";

const GEMINI_BASE = process.env.AI_INTEGRATIONS_GEMINI_BASE_URL;
const GEMINI_KEY = process.env.AI_INTEGRATIONS_GEMINI_API_KEY;

const POWER_WORDS: Record<string, string[]> = {
  productivity: ["Stay", "Plan", "Organise", "Focus", "Achieve"],
  finance: ["Track", "Save", "Grow", "Manage", "Budget"],
  health: ["Feel", "Heal", "Improve", "Monitor", "Balance"],
  fitness: ["Train", "Burn", "Build", "Push", "Transform"],
  education: ["Learn", "Master", "Discover", "Study", "Unlock"],
  food: ["Cook", "Enjoy", "Plan", "Savour", "Discover"],
  travel: ["Explore", "Plan", "Discover", "Navigate", "Roam"],
  social: ["Connect", "Share", "Meet", "Grow", "Engage"],
  entertainment: ["Watch", "Play", "Enjoy", "Stream", "Discover"],
  utilities: ["Manage", "Control", "Automate", "Simplify", "Access"],
  lifestyle: ["Live", "Enjoy", "Enhance", "Improve", "Elevate"],
  business: ["Grow", "Manage", "Scale", "Track", "Succeed"],
  games: ["Play", "Win", "Compete", "Challenge", "Dominate"],
};

function fallbackCaption(rawTitle: string, index: number, category: string, appName: string): string {
  const cleaned = rawTitle
    .replace(/\s*(TAB|VIEW|SCREEN|PAGE|PANEL)\s*$/i, "")
    .replace(/_/g, " ")
    .trim();

  if (index === 0) return appName.slice(0, 28);

  const key = category.toLowerCase().replace(/[^a-z]/g, "");
  let words = POWER_WORDS.productivity;
  for (const [k, v] of Object.entries(POWER_WORDS)) {
    if (key.includes(k)) { words = v; break; }
  }

  const power = words[index % words.length];
  const base = cleaned.length > 0 ? cleaned : "Your Goals";
  const combined = `${power} ${base}`;
  return combined.length <= 28 ? combined : combined.slice(0, 28);
}

export interface ScreenshotInput {
  url: string;
  title: string;
  section?: string;
  html?: string;
}

// Ensure all "main" section screens appear in the selection (always guaranteed).
// Inserts missing main screens right after the first item (hero), displacing
// non-main screens from the tail if the list would exceed maxCount.
function guaranteeMainScreens(
  selected: ScreenshotInput[],
  allScreens: ScreenshotInput[],
  maxCount = 10,
): ScreenshotInput[] {
  const mainScreens = allScreens.filter(s => s.section === "main");
  if (mainScreens.length === 0) return selected;

  const missing = mainScreens.filter(m => !selected.includes(m));
  if (missing.length === 0) return selected;

  console.log(`[ScreenSelector] Force-inserting ${missing.length} main screen(s) into selection`);

  // Keep hero (index 0) first, insert missing main screens right after, then rest
  const [hero, ...rest] = selected;
  const restWithoutMissing = rest.filter(s => !missing.includes(s));
  const merged = hero
    ? [hero, ...missing, ...restWithoutMissing]
    : [...missing, ...restWithoutMissing];

  return merged.slice(0, maxCount);
}

export async function selectScreensForMarketing(
  screens: ScreenshotInput[],
  appName: string,
  description: string,
  category: string,
): Promise<ScreenshotInput[]> {
  if (screens.length <= 10) {
    console.log(`[ScreenSelector] Only ${screens.length} screens — skipping selection`);
    // Still guarantee main screens appear early (after hero at index 0)
    return guaranteeMainScreens(screens, screens, 10);
  }

  const screenList = screens.map((s, i) =>
    `${i}. ${s.title}${s.section ? ` (${s.section})` : ""}`
  ).join("\n");

  const prompt = `You are an App Store conversion expert. Select the best screens to market this app.

App: ${appName}
Category: ${category}
Description: ${description.slice(0, 200)}

Available screens (by index):
${screenList}

Pick the best 10 screens for App Store marketing. Prioritise in this order:
1. Core value proposition / hero screen (always first)
2. Key feature screens that make users want to download
3. Onboarding or welcome screens
4. Unique differentiator screens
5. Social proof or stats screens (if any)

Return ONLY a JSON array of indices, ordered by how they should appear in the App Store listing (first impression matters most).
Example: [0, 3, 1, 7, 2, 5, 4, 8, 6, 9]`;

  try {
    const ai = new GoogleGenAI({
      apiKey: GEMINI_KEY,
      httpOptions: { apiVersion: "", baseUrl: GEMINI_BASE },
    } as any);
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { maxOutputTokens: 256, temperature: 0.3 },
    });

    const raw = response.text?.trim() ?? "";
    const match = raw.match(/\[[\d,\s]+\]/);
    if (match) {
      const indices: number[] = JSON.parse(match[0]);
      const valid = indices
        .filter((i): i is number => typeof i === "number" && i >= 0 && i < screens.length)
        .slice(0, 10);

      if (valid.length >= 3) {
        const selected = valid.map(i => screens[i]);
        console.log(`[ScreenSelector] Gemini selected ${selected.length} screens from ${screens.length}: [${valid.join(",")}]`);
        return guaranteeMainScreens(selected, screens);
      }
    }

    console.warn(`[ScreenSelector] Gemini response could not be parsed — using first 10`);
    return guaranteeMainScreens(screens.slice(0, 10), screens);
  } catch (err) {
    console.warn(`[ScreenSelector] Gemini failed — using first 10: ${err instanceof Error ? err.message : String(err)}`);
    return guaranteeMainScreens(screens.slice(0, 10), screens);
  }
}

export async function generateScreenshotCaptions(
  appName: string,
  description: string,
  category: string,
  screens: { title: string; section?: string }[],
  appTitle: string,
  appSubtitle: string,
): Promise<string[]> {
  const n = Math.min(screens.length, 10);
  if (n === 0) return [];

  const screenList = screens.slice(0, n).map((s, i) =>
    `${i + 1}. ${s.title}${s.section ? ` (${s.section})` : ""}`
  ).join("\n");

  const prompt = `You are an expert App Store conversion copywriter. Your job is to write short, punchy screenshot captions that make users want to download the app immediately.

App: ${appName}
Category: ${category}
Description: ${description.slice(0, 200)}
App Store Title: ${appTitle}
App Store Subtitle: ${appSubtitle}

Write exactly ${n} screenshot captions, one per screen listed below. Rules:
- Each caption must be ≤28 characters (count carefully)
- Use present tense, action verbs, benefit-focused language
- Sound exciting and human, not corporate
- Screen 1 should match the app's core value proposition
- Vary the style: mix hooks, benefits, social proof angles
- NO quotes, NO punctuation at the end, NO numbering in the output text itself

Screens:
${screenList}

Return ONLY the captions, one per line, numbered like:
1. Caption here
2. Caption here
...`;

  try {
    const ai = new GoogleGenAI({
      apiKey: GEMINI_KEY,
      httpOptions: { apiVersion: "", baseUrl: GEMINI_BASE },
    } as any);
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { maxOutputTokens: 512, temperature: 0.9 },
    });

    const raw = response.text?.trim() ?? "";
    const lines = raw.split("\n").map(l => l.trim()).filter(Boolean);

    const captions: string[] = [];
    for (const line of lines) {
      const match = line.match(/^\d+\.\s*(.+)/);
      if (match) {
        const cap = match[1].trim().slice(0, 28);
        if (cap.length > 0) captions.push(cap);
      }
    }

    if (captions.length >= n) {
      console.log(`[Captions] Gemini generated ${captions.length} captions for "${appName}"`);
      return captions.slice(0, n);
    }

    console.warn(`[Captions] Gemini returned ${captions.length}/${n} captions — padding with fallbacks`);
    while (captions.length < n) {
      const idx = captions.length;
      captions.push(fallbackCaption(screens[idx]?.title ?? "", idx, category, appName));
    }
    return captions;
  } catch (err) {
    console.warn(`[Captions] Gemini call failed, using fallback captions: ${err instanceof Error ? err.message : String(err)}`);
    return screens.slice(0, n).map((s, i) => fallbackCaption(s.title, i, category, appName));
  }
}
