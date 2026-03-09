// Moonshot (Kimi) — cheapest model for caption generation tasks
const MOONSHOT_API = "https://api.moonshot.ai/v1/chat/completions";
const MOONSHOT_KEY = process.env.MOONSHOT_API_KEY;
const MOONSHOT_CAPTION_MODEL = "moonshot-v1-8k";

// Premium benefit-first fallback hooks by category (never mention the app name)
const FALLBACK_HOOKS: Record<string, string[]> = {
  productivity: [
    "Get more done every day",
    "Your focus, supercharged",
    "Stop procrastinating for good",
    "Plans that actually stick",
    "Work smarter, not harder",
    "Your best day starts here",
  ],
  finance: [
    "Know where every dollar goes",
    "Save more starting today",
    "Your money, finally in control",
    "Grow your wealth effortlessly",
    "Spending insights that matter",
    "Financial freedom made simple",
  ],
  health: [
    "Feel better every single day",
    "Your health, your way",
    "Small habits, big results",
    "Track what matters most",
    "Wellness that fits your life",
    "Live healthier starting now",
  ],
  fitness: [
    "Unlock your best body",
    "Train smarter, get stronger",
    "Push past your limits",
    "Results you can actually see",
    "Your personal trainer in a pocket",
    "Every rep counts",
  ],
  education: [
    "Learn anything, anywhere",
    "Master new skills fast",
    "Knowledge that sticks",
    "Unlock your potential today",
    "The smarter way to study",
    "Progress you can measure",
  ],
  food: [
    "Eat better every day",
    "Meals you'll actually love",
    "Cook like a pro at home",
    "Healthy eating made easy",
    "Discover new recipes daily",
    "Your kitchen, elevated",
  ],
  travel: [
    "Travel smarter every trip",
    "Your perfect trip awaits",
    "Explore the world confidently",
    "Adventures start here",
    "Every journey, beautifully planned",
    "Go further with less stress",
  ],
  social: [
    "Connect with people who matter",
    "Your community, all in one place",
    "Share moments that last",
    "Real connections start here",
    "Be part of something bigger",
    "Together, anything is possible",
  ],
  entertainment: [
    "Never miss a moment",
    "Entertainment on your terms",
    "The fun starts here",
    "Endless entertainment awaits",
    "Play, watch, enjoy",
    "Your free time, upgraded",
  ],
  utilities: [
    "Simplify your digital life",
    "Everything under control",
    "Automate the boring stuff",
    "Save hours every week",
    "Power tools in your pocket",
    "Run your life effortlessly",
  ],
  lifestyle: [
    "Live the life you want",
    "Your lifestyle, elevated",
    "Make every day count",
    "Small changes, big impact",
    "Your best self starts today",
    "Life on your own terms",
  ],
  business: [
    "Scale faster than ever",
    "Your business, always in view",
    "Close more deals every day",
    "Growth that never stops",
    "Business clarity in seconds",
    "Stay ahead of the competition",
  ],
  games: [
    "Your next obsession is here",
    "Play like never before",
    "Compete. Win. Repeat.",
    "Level up your game",
    "The challenge awaits you",
    "Hours of pure fun",
  ],
};

function fallbackCaption(rawTitle: string, index: number, category: string, _appName: string): string {
  const key = category.toLowerCase().replace(/[^a-z]/g, "");
  let hooks = FALLBACK_HOOKS.productivity;
  for (const [k, v] of Object.entries(FALLBACK_HOOKS)) {
    if (key.includes(k)) { hooks = v; break; }
  }
  // Rotate through hooks based on index so each screenshot gets a different one
  return hooks[index % hooks.length];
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
    if (!MOONSHOT_KEY) throw new Error("MOONSHOT_API_KEY not set");
    const res = await fetch(MOONSHOT_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${MOONSHOT_KEY}` },
      body: JSON.stringify({
        model: MOONSHOT_CAPTION_MODEL,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 256,
        temperature: 0.3,
      }),
    });
    if (!res.ok) throw new Error(`Kimi ${res.status}: ${await res.text()}`);
    const json = await res.json() as { choices: { message: { content: string } }[] };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? "";

    const match = raw.match(/\[[\d,\s]+\]/);
    if (match) {
      const indices: number[] = JSON.parse(match[0]);
      const valid = indices
        .filter((i): i is number => typeof i === "number" && i >= 0 && i < screens.length)
        .slice(0, 10);

      if (valid.length >= 3) {
        const selected = valid.map(i => screens[i]);
        console.log(`[ScreenSelector] Kimi selected ${selected.length} screens from ${screens.length}: [${valid.join(",")}]`);
        return guaranteeMainScreens(selected, screens);
      }
    }

    console.warn(`[ScreenSelector] Kimi response could not be parsed — using first 10`);
    return guaranteeMainScreens(screens.slice(0, 10), screens);
  } catch (err) {
    console.warn(`[ScreenSelector] Kimi failed — using first 10: ${err instanceof Error ? err.message : String(err)}`);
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

  const prompt = `You are a world-class App Store conversion copywriter hired at $500/hr. Your captions appear as the bold headline on each App Store screenshot and are the #1 driver of download decisions.

App: ${appName}
Category: ${category}
Description: ${description.slice(0, 300)}
App Store Title: ${appTitle}
Subtitle: ${appSubtitle}

Write exactly ${n} screenshot headlines. Each headline must:
- Be ≤36 characters (hard limit — count every character)
- NEVER mention the app name or brand
- Lead with the USER BENEFIT or OUTCOME, not a feature
- Use confident, present-tense language ("Save hours", "Sleep better tonight")
- Feel premium and emotionally compelling — imagine Calm, Headspace, or Duolingo
- Vary the style across screenshots: open with a bold promise, then show progression (key features → social proof → lifestyle outcome → urgency/CTA)
- NO quotes, NO trailing punctuation, NO numbering in the output

Examples of GREAT captions:
- "Sleep better tonight"
- "Know where every dollar goes"  
- "Your fitness, finally on track"
- "10 minutes a day changes everything"
- "Millions already live better"
- "Start your best year yet"

Examples of BAD captions (never write these):
- "${appName}" (repeating the app name)
- "Welcome to ${appName}" (generic)
- "Home Screen" (just a screen name)
- "Track Your Goals" (bland, no emotion)

Screens (match each caption to its screen content):
${screenList}

Return ONLY the ${n} captions, one per line, numbered:
1. Caption here
2. Caption here
...`;

  try {
    if (!MOONSHOT_KEY) throw new Error("MOONSHOT_API_KEY not set");
    const res = await fetch(MOONSHOT_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${MOONSHOT_KEY}` },
      body: JSON.stringify({
        model: MOONSHOT_CAPTION_MODEL,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 768,
        temperature: 0.85,
      }),
    });
    if (!res.ok) throw new Error(`Kimi ${res.status}: ${await res.text()}`);
    const json = await res.json() as { choices: { message: { content: string } }[] };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? "";
    const lines = raw.split("\n").map((l: string) => l.trim()).filter(Boolean);

    const captions: string[] = [];
    for (const line of lines) {
      const match = line.match(/^\d+\.\s*(.+)/);
      if (match) {
        const cap = match[1].trim().replace(/^["']|["']$/g, "").slice(0, 36);
        if (cap.length > 0) captions.push(cap);
      }
    }

    if (captions.length >= n) {
      console.log(`[Captions] Kimi generated ${captions.length} captions for "${appName}"`);
      return captions.slice(0, n);
    }

    console.warn(`[Captions] Kimi returned ${captions.length}/${n} captions — padding with fallbacks`);
    while (captions.length < n) {
      const idx = captions.length;
      captions.push(fallbackCaption(screens[idx]?.title ?? "", idx, category, appName));
    }
    return captions;
  } catch (err) {
    console.warn(`[Captions] Kimi failed, using fallback captions: ${err instanceof Error ? err.message : String(err)}`);
    return screens.slice(0, n).map((s, i) => fallbackCaption(s.title, i, category, appName));
  }
}
