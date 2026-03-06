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
