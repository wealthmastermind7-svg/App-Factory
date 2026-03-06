import { parseGeminiSpec } from "./gemini-design";

const STITCH_API_KEY = process.env.STITCH_API_KEY;
const STITCH_URL = "https://stitch.googleapis.com/mcp";

export interface StitchScreen {
  screenshotUrl: string;
  htmlCode: string;
  title: string;
  section: "onboarding" | "main";
}

function buildMainPrompt(
  appName: string,
  tabName: string,
  tabLayout: string,
  spec: Record<string, string>,
  isHero: boolean,
): string {
  const bg = spec.PALETTE_BG ?? "#1A1A2E";
  const acc = spec.PALETTE_ACC ?? "#7C3AED";
  const surf = spec.PALETTE_SURF ?? "#16213E";
  const heroType = spec.HERO_TYPE ?? "METRIC_RING";
  const heroDetail = spec.HERO_DETAIL ?? "";
  const cardStyle = spec.CARD_STYLE ?? "";
  const brandFeel = spec.BRAND_FEEL ?? "premium";

  if (isHero) {
    return `Mobile app screen for "${appName}" — ${tabName} tab. Dark ${brandFeel} UI. Background ${bg}, accent ${acc}, surface cards ${surf}. Hero: ${heroType} — ${heroDetail}. ${tabLayout}. Cards: ${cardStyle}. Bottom nav bar, 3 tabs. App Store quality.`;
  }
  return `Mobile app screen for "${appName}" — ${tabName} tab. Background ${bg}, accent ${acc}, surface ${surf}. ${brandFeel} feel. ${tabLayout}. Cards: ${cardStyle}. Bottom nav visible. Clean list layout, domain data rows, uppercase section headers. Premium aesthetic.`;
}

function buildOnboardingPrompt(
  appName: string,
  screenTitle: string,
  visualSpec: string,
  spec: Record<string, string>,
): string {
  const bg = spec.PALETTE_BG ?? "#1A1A2E";
  const acc = spec.PALETTE_ACC ?? "#7C3AED";
  const brandFeel = spec.BRAND_FEEL ?? "premium";
  return `Onboarding screen for "${appName}" — "${screenTitle}". ${visualSpec}. Background ${bg}, accent ${acc}. ${brandFeel} aesthetic. NO bottom navigation bar. NO tab bar. Progress dots indicator at bottom. Single prominent CTA button. Full-bleed hero area. App Store quality. Onboarding flow screen.`;
}

async function stitchPost(
  method: string,
  params: Record<string, unknown>,
  timeoutMs = 60_000,
): Promise<Record<string, unknown>> {
  const res = await fetch(STITCH_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "X-Goog-Api-Key": STITCH_API_KEY!,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`Stitch HTTP ${res.status}: ${text.slice(0, 200)}`);

  let data: Record<string, unknown>;
  try { data = JSON.parse(text); } catch { throw new Error(`Stitch bad JSON: ${text.slice(0, 200)}`); }
  return data;
}

async function toolCall(
  name: string,
  args: Record<string, unknown>,
  timeoutMs = 60_000,
): Promise<{ text: string; parsed: unknown }> {
  const data = await stitchPost("tools/call", { name, arguments: args }, timeoutMs);
  const result = data.result as Record<string, unknown> | undefined;
  const isError = result?.isError === true;
  const content = result?.content as Array<{ type: string; text?: string }> | undefined;
  const text = content?.[0]?.text ?? JSON.stringify(result ?? data);
  if (isError) throw new Error(`Stitch tool error (${name}): ${text.slice(0, 200)}`);

  let parsed: unknown = null;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  return { text, parsed };
}

function deepGet(obj: unknown, ...keys: string[]): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const r = deepGet(item, ...keys);
      if (r !== undefined) return r;
    }
    return undefined;
  }
  const o = obj as Record<string, unknown>;
  for (const key of keys) {
    if (key in o && o[key] !== undefined) return o[key];
  }
  for (const val of Object.values(o)) {
    const r = deepGet(val, ...keys);
    if (r !== undefined) return r;
  }
  return undefined;
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) return null;
    return await res.text();
  } catch { return null; }
}

async function generateSingleScreen(
  projectId: string,
  label: string,
  prompt: string,
  section: "onboarding" | "main",
): Promise<StitchScreen | null> {
  try {
    const { parsed: genParsed } = await toolCall("generate_screen_from_text", {
      projectId,
      prompt,
      deviceType: "MOBILE",
    }, 180_000);

    const screenshotUrl = deepGet(genParsed, "downloadUrl") as string | undefined;
    const genStr = JSON.stringify(genParsed ?? "");
    const screenPathMatch = genStr.match(/projects\/\d+\/screens\/[a-f0-9]+/);
    const fullScreenName = screenPathMatch?.[0];

    console.log(`[StitchDesign] [${section}] "${label}": screenshot=${screenshotUrl ? "✓" : "✗"}, path=${fullScreenName ?? "missing"}`);

    if (!screenshotUrl) {
      console.warn(`[StitchDesign] No screenshot URL for "${label}" — skipping`);
      return null;
    }

    let htmlCodeUrl: string | undefined;
    let screenTitle = label;

    if (fullScreenName) {
      try {
        const { parsed: screenParsed } = await toolCall("get_screen", { name: fullScreenName });
        const screenObj = screenParsed as Record<string, unknown> | null;
        screenTitle = (screenObj?.title as string | undefined) ?? label;
        const htmlCodeObj = screenObj?.htmlCode as Record<string, unknown> | undefined;
        htmlCodeUrl = htmlCodeObj?.downloadUrl as string | undefined;
      } catch (gsErr) {
        console.warn(`[StitchDesign] get_screen failed for "${label}": ${gsErr instanceof Error ? gsErr.message : String(gsErr)}`);
      }
    }

    const htmlText = htmlCodeUrl ? await fetchText(htmlCodeUrl) : null;

    return {
      screenshotUrl,
      htmlCode: htmlText ?? "",
      title: screenTitle,
      section,
    };
  } catch (err) {
    console.warn(`[StitchDesign] Screen "${label}" error: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

export async function generateStitchScreens(
  appName: string,
  geminiSpec: string,
  tabs: { name: string; description: string }[],
  onboardingScreens: { title: string; visual: string }[] = [],
): Promise<StitchScreen[]> {
  if (!STITCH_API_KEY) {
    console.log("[StitchDesign] STITCH_API_KEY not set — skipping");
    return [];
  }

  const totalOnboarding = Math.min(onboardingScreens.length, 15);
  const totalMain = Math.min(tabs.length, 3);
  const totalScreens = totalOnboarding + totalMain;
  console.log(`[StitchDesign] Generating ${totalScreens} screens for "${appName}" (${totalOnboarding} onboarding + ${totalMain} main)...`);

  const parsed = parseGeminiSpec(geminiSpec);
  const screens: StitchScreen[] = [];

  try {
    await stitchPost("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "atlas", version: "1.0.0" },
    });

    const { parsed: projParsed } = await toolCall("create_project", { title: appName });
    const projObj = projParsed as Record<string, unknown> | null;
    const projResourceName = projObj?.name as string | undefined;
    if (!projResourceName) {
      console.warn(`[StitchDesign] No project name returned — raw: ${JSON.stringify(projParsed).slice(0, 200)}`);
      return [];
    }
    const projectId = projResourceName.startsWith("projects/")
      ? projResourceName.slice("projects/".length)
      : projResourceName;
    console.log(`[StitchDesign] Project: ${projectId}`);

    // Generate onboarding screens first
    for (let i = 0; i < totalOnboarding; i++) {
      const ob = onboardingScreens[i];
      const prompt = buildOnboardingPrompt(appName, ob.title, ob.visual, parsed);
      const screen = await generateSingleScreen(projectId, ob.title, prompt, "onboarding");
      if (screen) screens.push(screen);
    }

    // Then generate main-app tab screens
    for (let i = 0; i < totalMain; i++) {
      const tab = tabs[i];
      const prompt = buildMainPrompt(appName, tab.name, tab.description, parsed, i === 0);
      const screen = await generateSingleScreen(projectId, tab.name, prompt, "main");
      if (screen) screens.push(screen);
    }

    const onboardDone = screens.filter(s => s.section === "onboarding").length;
    const mainDone = screens.filter(s => s.section === "main").length;
    console.log(`[StitchDesign] Done: ${screens.length}/${totalScreens} screens for "${appName}" (${onboardDone} onboarding, ${mainDone} main)`);
    return screens;
  } catch (err) {
    console.warn(`[StitchDesign] Pipeline error for "${appName}": ${err instanceof Error ? err.message : String(err)}`);
    return screens;
  }
}
