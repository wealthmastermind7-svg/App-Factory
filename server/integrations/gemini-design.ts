import { GoogleGenAI, type Content } from "@google/genai";
import { readFileSync } from "fs";
import { join } from "path";

const GEMINI_BASE = process.env.AI_INTEGRATIONS_GEMINI_BASE_URL;
const GEMINI_KEY = process.env.AI_INTEGRATIONS_GEMINI_API_KEY;

function loadImageB64(filename: string): string | null {
  try {
    const buf = readFileSync(join(process.cwd(), "attached_assets", filename));
    return buf.toString("base64");
  } catch {
    return null;
  }
}

const DESIGN_REFERENCES = [
  { file: "IMG_3885_1772489853264.png", desc: "Dark editorial analytics — pure black bg, massive white typography, thin gold accent lines, TODAY'S REPORT headline style, minimal bottom nav" },
  { file: "IMG_3947_1772490058759.png", desc: "Ultra-minimal real estate — 100% black bg, huge uppercase white display type, single CTA button, no cards, brutalist minimal layout" },
  { file: "IMG_3948_1772490058759.png", desc: "Premium dark app — clean card layout, strong hierarchy, bold accent color" },
  { file: "IMG_3860_1772489853264.png", desc: "Minimal mobile app — refined spacing, elegant typography, distinctive brand color" },
  { file: "IMG_3915_1772489853264.png", desc: "Feature-rich dark app — information-dense dashboard, multiple data modules" },
  { file: "IMG_3937_1772445319126.png", desc: "Premium luxury app design — high-end visual treatment, decorative elements" },
  { file: "IMG_3949_1772490058759.png", desc: "Warm cream light-theme recipe app — beige/cream bg, photo-forward cards, amber/orange accent, horizontal scroll sections, editorial typography" },
];

const DESIGN_REF_IMAGES = DESIGN_REFERENCES.map(r => ({
  ...r,
  b64: loadImageB64(r.file),
  mimeType: "image/png" as const,
})).filter(r => r.b64 !== null);

const SKILL_DASHBOARD_HTML = (() => {
  try {
    return readFileSync(
      join(process.cwd(), "attached_assets", "Pasted--DOCTYPE-html-html-class-dark-lang-en-head-meta-charset_1772489801168.txt"),
      "utf8"
    ).slice(0, 4000);
  } catch {
    return "";
  }
})();

export async function generateGeminiDesignSpec(
  name: string,
  category: string,
  description: string,
): Promise<string | null> {
  if (!GEMINI_BASE || !GEMINI_KEY) {
    console.log("[GeminiDesign] Env vars not set — skipping");
    return null;
  }

  const ai = new GoogleGenAI({
    apiKey: GEMINI_KEY,
    httpOptions: {
      apiVersion: "",
      baseUrl: GEMINI_BASE,
    },
  });

  const skillRef = SKILL_DASHBOARD_HTML
    ? `\n\n=== REFERENCE 4: Skill Learning Dashboard (deep purple #7311d4 + gold #d4af37, glass cards, horizontal category chips, 2x2 card grid) ===\n${SKILL_DASHBOARD_HTML}`
    : "";

  const prompt = `You are a world-class mobile UI/UX designer at the level of apps featured in Apple's App Store Design Awards.

Study these ${DESIGN_REF_IMAGES.length} reference screenshots carefully — each represents a RADICALLY DIFFERENT visual philosophy:
${DESIGN_REFERENCES.map((r, i) => `- Reference ${i + 1}: ${r.desc}`).join("\n")}
${skillRef}

Each reference has UNIQUE structural patterns. Extract what makes each distinctive — it's not just colors, it's the LAYOUT ARCHITECTURE, TYPOGRAPHY SCALE, CARD TREATMENT, and INFORMATION HIERARCHY.

Now create a UNIQUE, PREMIUM design specification for this new app:

App Name: "${name}"
App Category: ${category}
App Description: ${description.slice(0, 300)}

CRITICAL RULES:
1. The design must be STRUCTURALLY DIFFERENT from all 4 references AND from a generic "hero number + scrollable list" pattern
2. Color palette must be distinctive and match the app's DOMAIN and EMOTION (not just dark purple for everything)
3. Each app must feel like it belongs to its own brand — not a recolored template
4. Think about what REAL premium apps in this space look like (think: Things 3, Streaks, Fantastical, Darkroom, Bear)

Output EXACTLY this spec (no markdown, no explanation, just the spec block):

---DESIGN_SPEC---
PALETTE_BG: #XXXXXX
PALETTE_SURF: #XXXXXX
PALETTE_SURFH: #XXXXXX
PALETTE_ACC: #XXXXXX
PALETTE_ACCS: rgba(R,G,B,0.15)
PALETTE_TXT: #XXXXXX
PALETTE_MUT: rgba(148,163,184,1)
PALETTE_POS: #10B981
PALETTE_NEG: #EF4444

HERO_TYPE: [METRIC_RING | EDITORIAL_TEXT | PHOTO_HERO | DASHBOARD_GRID | STATS_PAIR | TIMELINE_FEED | MINIMAL_MARQUEE | CALENDAR_STRIP | FEATURED_CARD]
HERO_DETAIL: [Precise description — font sizes, exact content, visual treatment, e.g. "Centered 88px bold streak number in gold on charcoal, italic serif 'days' sub-label, two concentric rings at 180/220px"]

TAB1_NAME: [name]
TAB1_LAYOUT: [Describe unique layout — specific components, their arrangement, sizes, visual treatment]

TAB2_NAME: [name]
TAB2_LAYOUT: [Describe]

TAB3_NAME: [name]
TAB3_LAYOUT: [Describe]

CARD_STYLE: [Exact: bg color, borderRadius px, borderWidth, borderColor, shadow style, padding]
TYPOGRAPHY_HERO: [fontSize, fontWeight, fontStyle, color for hero metric]
TYPOGRAPHY_SECTION: [fontSize, letterSpacing, textTransform, fontWeight for section headers]
UNIQUE_ELEMENTS: [3 specific design features, comma-separated, e.g. "horizontal week day-strip with dot indicators, floating action button with spring animation, glass morphism modal with blur"]
BRAND_FEEL: [one word: luxury | editorial | clinical | playful | bold | minimal | cinematic | brutalist | organic | techy]

Now design the ONBOARDING FLOW. Study what high-converting onboarding looks like in THIS app's category:
- Fitness apps (Whoop, Strava, Noom): goal → social proof → habit-setting → permission (notifications) → paywall
- Recipe/food apps (Yummly, Mealime): cuisine preferences → dietary restrictions → servings → email → paywall
- Finance/budgeting apps (Copilot, YNAB): connect bank teaser → value proposition → privacy trust → paywall
- Productivity apps (Things 3, Fantastical): task creation demo → sync/integration → notifications → paywall
- Health/wellness apps (Calm, Headspace): mood check-in → goal → sleep/stress target → social proof → paywall
- Dating apps: photo upload → preferences → location → match preview → subscription

Choose 10–15 screens that mirror proven high-converting patterns for THIS specific category. The best-converting apps (Calm, MyFitnessPal, Duolingo, YNAB) invest heavily in onboarding — it is where users commit. Each screen must have exactly one job:
- Value hook (lead with the #1 outcome users want — make it emotional)
- Personalisation question (makes users invested — collect their goal, level, preference)
- Social proof (testimonials, star rating, user count, press logos)
- Feature reveal (show don't tell, with animation description)
- Progress/momentum (show a loading bar "Building your plan...", creates commitment)
- Permission ask (notifications, location, contacts — always contextual with clear benefit)
- Name/profile capture (personalises the rest of the app)
- Before/after transformation (visual proof of outcome)
- Paywall/upsell (show pricing AFTER user is deeply invested — screen 10+ ideal)

Each screen: full-bleed visual (NO bottom nav bar, NO tab bar), progress dots, single CTA button, bold hero area.

ONBOARD_COUNT: [number, 10–15]
ONBOARD_1_TITLE: [short screen title, e.g. "Your Daily Streak"]
ONBOARD_1_VISUAL: [Stitch/image prompt description — full-bleed background color/gradient, hero illustration or icon type, headline text style, CTA button style. No bottom nav. Progress dots.]
ONBOARD_2_TITLE: [title]
ONBOARD_2_VISUAL: [description]
ONBOARD_3_TITLE: [title]
ONBOARD_3_VISUAL: [description]
ONBOARD_4_TITLE: [title]
ONBOARD_4_VISUAL: [description]
ONBOARD_5_TITLE: [title]
ONBOARD_5_VISUAL: [description]
ONBOARD_6_TITLE: [title]
ONBOARD_6_VISUAL: [description]
ONBOARD_7_TITLE: [title]
ONBOARD_7_VISUAL: [description]
ONBOARD_8_TITLE: [title]
ONBOARD_8_VISUAL: [description]
ONBOARD_9_TITLE: [title]
ONBOARD_9_VISUAL: [description]
ONBOARD_10_TITLE: [title]
ONBOARD_10_VISUAL: [description]
ONBOARD_11_TITLE: [title, or omit if count < 11]
ONBOARD_11_VISUAL: [description, or omit if count < 11]
ONBOARD_12_TITLE: [title, or omit if count < 12]
ONBOARD_12_VISUAL: [description, or omit if count < 12]
ONBOARD_13_TITLE: [title, or omit if count < 13]
ONBOARD_13_VISUAL: [description, or omit if count < 13]
ONBOARD_14_TITLE: [title, or omit if count < 14]
ONBOARD_14_VISUAL: [description, or omit if count < 14]
ONBOARD_15_TITLE: [title, or omit if count < 15]
ONBOARD_15_VISUAL: [description, or omit if count < 15]
---END_SPEC---`;

  const imageParts = DESIGN_REF_IMAGES.slice(0, 4).map(img => ({
    inlineData: {
      data: img.b64!,
      mimeType: img.mimeType,
    },
  }));

  const contents: Content[] = [
    {
      role: "user",
      parts: [
        ...imageParts,
        { text: prompt },
      ],
    },
  ];

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60_000);

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config: {
        maxOutputTokens: 8192,
      },
    });

    clearTimeout(timeoutId);

    const spec = response.text ?? null;
    if (spec) {
      const parsed = parseGeminiSpec(spec);
      const onboardCount = parsed.ONBOARD_COUNT ?? "0";
      const onboardEntries = Object.keys(parsed).filter(k => k.startsWith("ONBOARD_") && k.endsWith("_TITLE")).length;
      console.log(`[GeminiDesign] Parsed spec for "${name}": ONBOARD_COUNT=${onboardCount}, entries=${onboardEntries} (${spec.length} chars)`);
    }
    return spec;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      console.warn(`[GeminiDesign] Timeout for "${name}"`);
    } else {
      console.warn(`[GeminiDesign] Failed for "${name}":`, err instanceof Error ? err.message : String(err));
    }
    return null;
  }
}

export async function generateGeminiAppCode(
  projectName: string,
  systemPrompt: string,
  userPrompt: string,
): Promise<string | null> {
  if (!GEMINI_BASE || !GEMINI_KEY) return null;

  const ai = new GoogleGenAI({
    apiKey: GEMINI_KEY,
    httpOptions: { apiVersion: "", baseUrl: GEMINI_BASE },
  });

  const contents: Content[] = [
    {
      role: "user",
      parts: [{ text: `${systemPrompt}\n\n---\n\n${userPrompt}` }],
    },
  ];

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config: {
        maxOutputTokens: 8192,
        temperature: 1.0,
      },
    });

    let code = response.text ?? "";
    code = code.replace(/^```(?:jsx?|tsx?|javascript|typescript)?\n?/m, "").replace(/\n?```\s*$/m, "").trim();

    if (code.includes("import") && code.includes("export default")) {
      console.log(`[GeminiCode] Generated ${code.length} chars of app code for "${projectName}"`);
      return code;
    }

    console.warn(`[GeminiCode] Output invalid for "${projectName}" — missing import/export default`);
    return null;
  } catch (err: unknown) {
    console.warn(`[GeminiCode] Failed for "${projectName}":`, err instanceof Error ? err.message : String(err));
    return null;
  }
}

export function parseGeminiSpec(spec: string): Record<string, string> {
  const result: Record<string, string> = {};
  const match = spec.match(/---DESIGN_SPEC---([\s\S]*?)---END_SPEC---/);
  const block = match ? match[1] : spec;
  for (const line of block.split("\n")) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();
    if (key && value) result[key] = value;
  }
  return result;
}
