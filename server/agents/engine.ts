import { storage } from "../storage";
import { getAgentPrompt } from "./prompts";
import { publishToSnack } from "../integrations/snack";
import { generatePremiumAppCode } from "../integrations/app-template";
import { syncRevenueCatMetrics, createRevenueCatApp } from "../integrations/revenuecat";
import { uploadASCMetadata, findOrCreateASCApp } from "../integrations/asc";
import { generateGeminiDesignSpec, generateGeminiAppCode, parseGeminiSpec } from "../integrations/gemini-design";
import { generateStitchScreens, type StitchScreen } from "../integrations/stitch-design";
import { generateClaudeAppCode } from "../integrations/claude-code";
import { generateReplitLink, buildReplitPrompt } from "../integrations/replit-link";
import { buildVulcanPrompt } from "./vulcan-expo-builder";
import type { Project } from "@shared/schema";
import { PHASES } from "@shared/schema";
import { readFileSync } from "fs";
import { join } from "path";

const MOONSHOT_API = "https://api.moonshot.ai/v1/chat/completions";
const MOONSHOT_KEY = process.env.MOONSHOT_API_KEY;

const MAX_PARALLEL = 5;

const stitchInProgress = new Set<string>();

const agentForPhase: Record<string, string> = {
  research: "OrionResearch",
  validation: "VegaValidation",
  feasibility: "TitanFeasibility",
  prd: "NovaPRD",
  build: "VulcanExpoBuilder",
  review: "AegisReviewer",
  quality: "SentinelQuality",
  assets: "GlyphAssets",
  aso: "MercuryASO",
  promo: "EchoPromo",
  marketing: "PulseMarketing",
  ready_for_eas: "VulcanExpoBuilder",
  building: "VulcanExpoBuilder",
  uploaded: "MercuryASO",
};

function parseQualityScore(text: string): number | null {
  const patterns = [
    /OVERALL QUALITY SCORE[:\s]+(\d+(?:\.\d+)?)\/10/i,
    /overall.*?(\d+(?:\.\d+)?)\/10/i,
    /score[:\s]+(\d+(?:\.\d+)?)\/10/i,
    /(\d+(?:\.\d+)?)\/10/i,
  ];
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (m) {
      const score = parseFloat(m[1]);
      if (score >= 0 && score <= 10) return score;
    }
  }
  return null;
}

function parseASCMetadata(text: string): {
  title?: string;
  subtitle?: string;
  keywords?: string;
  description?: string;
  promotionalText?: string;
} {
  const extract = (label: string) => {
    const pattern = new RegExp(`${label}[:\\s]+([^\\n]+)`, "i");
    const m = text.match(pattern);
    return m?.[1]?.trim();
  };

  const descMatch = text.match(/DESCRIPTION[\s\S]*?(?=WHAT'S NEW|$)/i);

  return {
    title: extract("TITLE")?.slice(0, 30),
    subtitle: extract("SUBTITLE")?.slice(0, 30),
    keywords: extract("KEYWORDS")?.slice(0, 100),
    promotionalText: extract("PROMOTIONAL TEXT")?.slice(0, 170),
    description: descMatch?.[0]?.replace(/^DESCRIPTION[:\s]*/i, "").trim().slice(0, 4000),
  };
}

/**
 * Run only the Stitch+Claude code generation pipeline for an existing project,
 * then publish to Expo Snack. Used by force-regenerate endpoint to bypass the
 * Moonshot agent and go straight to the visual design pipeline.
 */
export async function runStitchCodegen(project: Project): Promise<string | null> {
  console.log(`[StitchCodegen] Running Gemini→Stitch→Claude pipeline for "${project.name}"...`);
  const aiCode = await generateAIAppCode(project);
  if (!aiCode) {
    console.warn(`[StitchCodegen] No code generated for "${project.name}"`);
    return null;
  }
  const snackUrl = await publishToSnack(project, aiCode);
  if (snackUrl) {
    await storage.updateProject(project.id, { snackUrl, phase: "uploaded", runStatus: "idle" });
    await storage.createLog({
      projectId: project.id,
      agent: "VulcanExpoBuilder",
      phase: "ready_for_eas",
      message: `Design pipeline complete — Expo Snack published`,
      level: "success",
      output: snackUrl,
    });
    console.log(`[StitchCodegen] Done for "${project.name}": ${snackUrl}`);
  }
  return snackUrl ?? null;
}

export async function getRunningCount(): Promise<number> {
  return storage.countRunningProjects();
}

const CAT_DESIGN_BLUEPRINTS: Record<string, string> = {
  finance: `
COLORS: bg=#0a0b0f surf=#13141a surfH=#1c1d25 acc=#c5a059 (gold) txt=white mut=rgba(148,163,184,1)

HERO TAB — BANKING DASHBOARD:
- Header (sticky): app name left in 22px bold (acc color), notification bell Ionicons right (acc color). borderBottomWidth:1 borderBottomColor:rgba(197,160,89,0.12)
- Hero section (centered, paddingTop:32): micro-label "NET WORTH" (fontSize:10, letterSpacing:3, textTransform:'uppercase', fontWeight:'800', color:acc). Below: giant "$24,800" in fontSize:80 fontWeight:'800' color:txt letterSpacing:-3. Behind the number: TWO absolute decorative rings (position:'absolute', width:180 height:180 borderRadius:90 borderWidth:1 borderColor:rgba(197,160,89,0.06)) and (width:220 height:220 borderRadius:110 borderWidth:1 borderColor:rgba(197,160,89,0.04)). Below number: trend badge row (flexDirection:'row', backgroundColor:rgba(197,160,89,0.1), borderRadius:20, paddingHorizontal:12, paddingVertical:4, borderWidth:1, borderColor:rgba(197,160,89,0.2)): Ionicons "trending-up" size:12 acc + Text "+2.4% this month" fontSize:10 fontWeight:'700' acc letterSpacing:1
- "30-Day Forecast" section title: fontSize:10 letterSpacing:3 textTransform:'uppercase' fontWeight:'800' mut. Below: a luxury gradient card (backgroundColor:#1a1d23, borderRadius:18, borderWidth:1, borderColor:rgba(197,160,89,0.1), padding:20, height:120, overflow:'hidden'): a bar chart at bottom — flexDirection:'row', alignItems:'flex-end', gap:4, absolute bottom:0 left:0 right:0 paddingHorizontal:16 — 10 Views varying heights [40,50,45,60,75,85,80,95,80,70] as percentage strings, each width:14 borderRadius:4 backgroundColor:acc, opacity increases with index (0.1 to 1.0). Over the chart (relative z:10): micro-label "PEAK VOLATILITY" + italic sub-label "Oct 24 – Nov 02" fontSize:12 fontStyle:'italic'.
- 2x2 status grid (marginTop:20 gap:10): 4 cards each backgroundColor:#13141a borderRadius:18 padding:16: row with Ionicons top-left + colored dot top-right (width:8 height:8 borderRadius:4 backgroundColor:statusColor shadowColor:statusColor shadowOpacity:0.8 shadowRadius:6 elevation:3). Below: bold title fontSize:13 + micro-status fontSize:10 mut uppercase letterSpacing:1. Status colors: emerald #10B981, amber #F59E0B, blue #3B82F6, red #EF4444.
- Full-width CTA button: backgroundColor:acc height:56 borderRadius:16 flexDirection:'row' alignItems:'center' justifyContent:'center' gap:8. Ionicons "sparkles" size:18 color:#000 + Text "Generate Report" fontSize:14 fontWeight:'800' color:#0a0b0f letterSpacing:2 textTransform:'uppercase'. onPress: Alert.alert('Report Generated', 'Your financial report is ready.')

EXPLORE TAB — PORTFOLIO BREAKDOWN:
- Title fontSize:36 fontWeight:'800' letterSpacing:-1 + subtitle mut
- 5 asset cards: backgroundColor:#13141a borderRadius:18 borderWidth:1 borderColor:rgba(197,160,89,0.08) padding:18 marginBottom:10. Row: Ionicons icon square (44x44 borderRadius:14 backgroundColor:#1c1d25) + name fontSize:16 fontWeight:'700' + allocation "32%" fontSize:18 fontWeight:'800' acc. Below: gradient progress bar (height:5 borderRadius:3 backgroundColor:rgba(197,160,89,0.15)), inner View width = pct+'%' backgroundColor:acc borderRadius:3. onPress: Alert.alert(name, allocation + ' of your portfolio')

PROFILE TAB — ACCOUNT:
- Centered person-circle Ionicons size:72 color:acc + name fontSize:24 fontWeight:'800' + "PRO" pill
- Row of 3 stat cards
- 5 menu rows each onPress: Alert.alert(row.label, row.sub + ' — full access in premium plan')
`,

  health: `
COLORS: bg=#050d08 surf=#0a1a0e surfH=#0f2314 acc=#10B981 (emerald) txt=white mut=rgba(148,163,184,1)

HERO TAB — FITNESS TRACKER (cinematic overlay style):
- Full-screen layout (no scroll on this tab, flex:1 justifyContent:'space-between')
- Background: large ImageBackground or View with backgroundColor:#050d08 taking 38% of screen height at top. Over it: LinearGradient overlay from transparent to T.bg (top-to-bottom). On the image area: centered micro-label "CURRENT WORKOUT" (fontSize:10 letterSpacing:3 textTransform:'uppercase' fontWeight:'800' acc opacity:0.8) + bold italic exercise name "Morning Strength" fontSize:40 fontWeight:'800' fontStyle:'italic' textTransform:'uppercase' txt
- Glass panel card (backgroundColor:rgba(255,255,255,0.06) borderWidth:1 borderColor:rgba(255,255,255,0.1) borderRadius:20 padding:24 marginHorizontal:20): flex row of TWO stats separated by a vertical divider (width:1 backgroundColor:rgba(255,255,255,0.1)). Each stat: micro-label "PROGRESS"/"TARGET" + large value "Set 3 of 5" / "8 Reps" fontSize:32 fontWeight:'800'
- SVG circular progress ring (centered, marginTop:24): Svg width=160 height=160. Circle cx=80 cy=80 r=66 stroke=rgba(255,255,255,0.08) strokeWidth=8 fill=none. Circle cx=80 cy=80 r=66 stroke=acc strokeWidth=8 fill=none strokeDasharray=414.7 strokeDashoffset=165 strokeLinecap='round' transform='rotate(-90 80 80)'. Over ring (absolute inset:0 justifyContent:'center' alignItems:'center'): micro-label "REST" + timer "1:30" fontSize:32 fontWeight:'800'
- 3 action buttons (marginHorizontal:20 gap:8): row of 2 glass-panel buttons (flex:1 height:56 borderRadius:14 backgroundColor:rgba(255,255,255,0.06) borderWidth:1 borderColor:rgba(255,255,255,0.1) flexDirection:'row' alignItems:'center' justifyContent:'center' gap:6). Below: primary CTA "NEXT SET" full-width height:64 backgroundColor:acc borderRadius:16 flexDirection:'row' alignItems:'center' justifyContent:'center' gap:8 Ionicons "arrow-forward" size:20 color:#000. All buttons have real onPress (Alert or state update)

EXPLORE TAB — WORKOUT LIBRARY:
- 5 workout cards: luxury gradient backgroundColor:#0a1a0e borderRadius:18 borderWidth:1 borderColor:rgba(16,185,129,0.1) padding:18. Ionicons icon square + name + duration badge + difficulty dots (3 small circles filled/outlined) + chevron. onPress: Alert.alert(name, 'Duration: ' + duration)

PROFILE TAB — ATHLETE:
- SVG ring for weekly goal % (same pattern as hero)
- Streak counter row with Ionicons "flame" acc
- 3 stat cards + 5 menu rows with Alert.alert
`,

  productivity: `
COLORS: bg=#030810 surf=#080f1a surfH=#0f1e35 acc=#3B82F6 (blue) txt=white mut=rgba(148,163,184,1)

HERO TAB — COMMAND CENTER:
- Header: app name left acc color + "PRO" pill right
- Hero (centered paddingTop:28): micro-label "COMPLETED TODAY", giant number (items.filter(i=>done.indexOf(i.id)!==-1).length shown as fontSize:88 fontWeight:'800' acc letterSpacing:-4), decorative rings behind it (two absolute Views), trend badge "+3 from yesterday"
- Horizontal scroll of 3 priority cards (height:100 marginHorizontal:24 marginTop:20): each backgroundColor:#0f1e35 borderRadius:16 padding:16 width:140 marginRight:10. Colored dot top (red/amber/emerald) + count fontSize:28 fontWeight:'800' + label fontSize:11 mut uppercase
- Section "Active Projects" (marginTop:24 marginHorizontal:24): 2x2 grid gap:10. Each cell: backgroundColor:#080f1a borderRadius:18 borderWidth:1 borderColor:rgba(59,130,246,0.1) padding:16. Project name fontSize:14 fontWeight:'700' + due date fontSize:11 mut + LinearGradient progress bar (height:4 borderRadius:2)
- CTA button "Add Task" (full-width marginHorizontal:24 marginTop:20): backgroundColor:acc height:56 borderRadius:16, onPress: setShowModal(true)

EXPLORE TAB — PROJECT BOARD:
- 5 project cards with SVG mini-rings (Svg width=48 height=48, Circle stroke=acc, progress based on pct). Tap: Alert.alert(name, pct+'% complete')

PROFILE TAB — WORKSPACE:
- Productivity score SVG ring + 3 stat cards + 5 menu rows with Alert.alert
`,

  education: `
COLORS: bg=#09030f surf=#130720 surfH=#1e0d40 acc=#EC4899 (pink) txt=white mut=rgba(148,163,184,1)

HERO TAB — LEARNING DASHBOARD:
- Header: app name left + XP badge right (backgroundColor:rgba(236,72,153,0.15) borderRadius:20 paddingHorizontal:10 paddingVertical:4): "⚡ 2,840 XP" fontSize:11 fontWeight:'700' acc
- Hero (centered paddingTop:24): italic serif-style label "Course Progress" (fontStyle:'italic' fontSize:28 fontWeight:'700' rgba(255,255,255,0.7)), below: giant "68%" fontSize:80 fontWeight:'800' acc letterSpacing:-3, decorative rings, trend badge "3 lessons to go"
- "Weekly Study Hours" section: luxury card (backgroundColor:#13072a borderRadius:18 borderWidth:1 borderColor:rgba(236,72,153,0.1) padding:20 marginHorizontal:24 marginTop:20). Bar chart: 7 bars for Mon-Sun, heights [30,70,50,90,60,80,40]% — flexDirection:'row' alignItems:'flex-end' gap:6 height:80. Each bar: flex:1 borderRadius:4 backgroundColor:acc, opacity varies. X-axis labels below in fontSize:9 mut.
- "Currently Learning" (marginTop:20 marginHorizontal:24): 3 course cards side-scrollable or stacked: backgroundColor:#13072a borderRadius:18 borderWidth:1 borderColor:rgba(236,72,153,0.08) padding:16 marginBottom:10. Ionicons icon square + course name fontSize:15 fontWeight:'700' + "Lesson X of Y" fontSize:12 mut + progress bar (height:4 borderRadius:2 backgroundColor:#1e0d40, inner backgroundColor:acc width=pct+'%')

EXPLORE TAB — COURSE CATALOG:
- 5 category cards with icon, name, course count badge, chevron, onPress: Alert.alert(name, courseCount + ' courses available')

PROFILE TAB — STUDENT:
- SVG completion ring + certificate count with Ionicons trophy + 3 stat cards + 5 menu rows Alert.alert
`,

  travel: `
COLORS: bg=#00060f surf=#060d18 surfH=#0d1e2e acc=#0EA5E9 (sky) txt=white mut=rgba(148,163,184,1)

HERO TAB — DISCOVERY:
- Header: app name acc + compass Ionicons right
- ImageBackground-style hero (View height:220 backgroundColor:#060d18 borderRadius:0 marginBottom:0 overflow:'hidden'): large Ionicons "earth" size:120 color:rgba(14,165,233,0.08) absolutely centered. Over it: LinearGradient from rgba(0,6,15,0) to rgba(0,6,15,1). Floating glass card (position:'absolute' bottom:16 left:20 right:20 backgroundColor:rgba(255,255,255,0.08) borderWidth:1 borderColor:rgba(255,255,255,0.15) borderRadius:16 padding:14): micro-label "EXPLORING NEXT" + italic destination "Bali, Indonesia" fontSize:20 fontWeight:'800' fontStyle:'italic'
- Countries hero (centered marginTop:20): decorative rings behind number, giant "12" fontSize:80 fontWeight:'800' acc, trend badge "Countries Visited"
- Horizontal ScrollView of destination cards (marginTop:20 paddingLeft:20): each width:160 height:110 backgroundColor:#060d18 borderRadius:18 borderWidth:1 borderColor:rgba(14,165,233,0.1) padding:14 marginRight:12. Ionicons "location" acc + name fontSize:15 fontWeight:'700' + star row (Ionicons "star" size:12 acc repeated) + bookmark Ionicons right. onPress: Alert.alert(destination, 'Tap to view trip details')
- "Recent Trips" list (marginHorizontal:24 marginTop:20): 3 items each with date pill (backgroundColor:rgba(14,165,233,0.12) borderRadius:8 paddingHorizontal:8 paddingVertical:3) + destination name + duration

EXPLORE TAB — DESTINATIONS:
- 5 destination cards: icon + name + country + 5-star Ionicons rating row (acc filled, mut outline) + save button. onPress: Alert.alert

PROFILE TAB — TRAVELER:
- SVG ring for countries visited %, 3 stat cards, 5 menu rows Alert.alert
`,

  social: `
COLORS: bg=#0f0402 surf=#1a0804 surfH=#2d1208 acc=#F97316 (orange) txt=white mut=rgba(148,163,184,1)

HERO TAB — FEED:
- Header: app name left + "LIVE" badge (backgroundColor:rgba(249,115,22,0.15) borderRadius:12 paddingHorizontal:8 paddingVertical:3): glowing dot (width:6 height:6 borderRadius:3 backgroundColor:#EF4444 shadowColor:'#EF4444' shadowRadius:6) + "LIVE" fontSize:10 acc fontWeight:'800'. Bell Ionicons right.
- Story row (paddingTop:16 paddingLeft:20): horizontal ScrollView. First circle: "Your Story" (width:64 height:64 borderRadius:32 backgroundColor:rgba(249,115,22,0.15) borderWidth:2 borderDashStyle dashed borderColor:acc justifyContent:'center' alignItems:'center'): Ionicons "add" size:24 acc. Then 5 user story circles: gradient border ring via two overlapping Views (outer: width:66 height:66 borderRadius:33 backgroundColor:acc, inner: width:60 height:60 borderRadius:30 backgroundColor:#1a0804 centered). Letter avatar inside. Username below fontSize:10 mut.
- Feed (marginTop:16): 3 post cards (backgroundColor:#1a0804 borderRadius:20 borderWidth:1 borderColor:rgba(249,115,22,0.08) marginHorizontal:16 marginBottom:14 overflow:'hidden'). Top row: avatar circle acc + username fontSize:14 fontWeight:'700' + "Follow" pill button. Content area: large View height:200 backgroundColor:#2d1208 (simulates image) with LinearGradient overlay at bottom + Ionicons overlay icon (camera-outline size:48 rgba). Action row: like/comment/share with Ionicons and counts. onPress heart: toggles liked state, animates count. Share: Alert.alert

EXPLORE TAB — TRENDING:
- Search bar at top (glass panel style) + 5 trending cards: hashtag, post count, Ionicons trending-up, acc badge. onPress: Alert.alert

PROFILE TAB — CREATOR:
- SVG ring engagement rate, 3 follower stat cards, 5 menu rows Alert.alert
`,

  lifestyle: `
COLORS: bg=#08030f surf=#130726 surfH=#1e0e3c acc=#A855F7 (violet) txt=white mut=rgba(148,163,184,1)

HERO TAB — MOOD JOURNAL:
- Header: app name + Ionicons "pencil" right (opens write modal)
- Italic serif hero label: "How are you feeling today?" fontStyle:'italic' fontSize:24 fontWeight:'700' rgba(255,255,255,0.7) textAlign:'center' paddingTop:24 paddingHorizontal:24
- Mood selector (marginTop:24 marginHorizontal:20): horizontal row of 5 mood circles. Each TouchableOpacity: width:56 height:56 borderRadius:28, tapping selects it. Selected: borderWidth:2 borderColor:acc backgroundColor:rgba(168,85,247,0.15) shadowColor:acc shadowRadius:8 shadowOpacity:0.6. Unselected: backgroundColor:rgba(255,255,255,0.04) borderWidth:1 borderColor:rgba(255,255,255,0.08). Ionicons inside: "happy" "smile" "remove-circle" "sad" "thunderstorm" sizes:28 acc (selected) or mut. Label below fontSize:9 mut textAlign:'center'. Track with useState(null) for selectedMood.
- "Today's Entry" glass card (marginHorizontal:20 marginTop:24): backgroundColor:rgba(255,255,255,0.04) borderWidth:1 borderColor:rgba(255,255,255,0.08) borderRadius:20 padding:20. Micro-label "TODAY'S ENTRY". Placeholder italic text fontSize:14 fontStyle:'italic' mut lineHeight:22. Ionicons "pencil" acc bottom-right. onPress: setShowModal(true)
- "Previous Entries" (marginHorizontal:24 marginTop:24): 3 items each: date pill + mood Ionicons + excerpt fontSize:13 mut lineHeight:19 + chevron. onPress: Alert.alert(date, excerpt)
- CTA "Write Entry" full-width backgroundColor:acc height:56 borderRadius:16 onPress: setShowModal(true)

EXPLORE TAB — INSIGHTS:
- Weekly mood bar chart (7 bars Mon-Sun varying heights) in luxury card + 4 insight cards with LinearGradient tint + Ionicons + title + description. onPress: Alert.alert

PROFILE TAB — WELLNESS:
- SVG ring streak %, 3 stat cards, 5 menu rows Alert.alert
`,

  utilities: `
COLORS: bg=#030303 surf=#0d0d0d surfH=#171717 acc=#22D3EE (cyan) txt=white mut=rgba(148,163,184,1)

HERO TAB — TOOL DASHBOARD:
- Header: app name + Ionicons "notifications" right acc
- Search bar (marginHorizontal:20 marginTop:16): glass panel (backgroundColor:rgba(255,255,255,0.05) borderWidth:1 borderColor:rgba(255,255,255,0.08) borderRadius:14 paddingHorizontal:14 paddingVertical:12 flexDirection:'row' alignItems:'center' gap:8): Ionicons "search" size:18 mut + TextInput placeholder "Search tools..." placeholderTextColor=mut color:txt flex:1
- Tool grid (marginHorizontal:20 marginTop:20): 2-column grid (flexWrap:'wrap' flexDirection:'row' gap:10). 8 tool cards each width:(screenWidth-50)/2. Each: backgroundColor:#0d0d0d borderRadius:18 borderWidth:1 borderColor:rgba(34,211,238,0.08) padding:16 alignItems:'center'. Large Ionicons size:32 acc (one of: "color-wand" "resize" "qr-code" "calculator" "timer" "camera" "mic" "share-social"). Label fontSize:12 fontWeight:'600' txt marginTop:8. onPress: Alert.alert(toolName, 'Tap to open ' + toolName)
- "Recent Activity" (marginHorizontal:24 marginTop:24): 4 items with Ionicons icon + action description + time-ago fontSize:11 mut + status dot (glowing, colored). Micro-label section header.
- Usage bar chart (marginHorizontal:20 marginTop:16): luxury card backgroundColor:#0d0d0d borderRadius:18 borderWidth:1 borderColor:rgba(34,211,238,0.08) padding:20. "Usage This Week" micro-label. 7 bars Mon-Sun varying heights, flexDirection:'row' alignItems:'flex-end' gap:6 height:60.

EXPLORE TAB — CATEGORIES:
- 5 category cards: icon square + name + tool count + chevron. onPress: Alert.alert

PROFILE TAB — ACCOUNT:
- Usage SVG ring + plan tier badge + 3 stat cards + 5 menu rows Alert.alert
`,
};

function loadDesignRef(filename: string): string {
  try {
    const p = join(process.cwd(), "attached_assets", filename);
    return readFileSync(p, "utf8");
  } catch {
    return "";
  }
}

const DESIGN_REF_1 = loadDesignRef("Pasted--DOCTYPE-html-html-class-dark-lang-en-head-meta-charset_1772445969531.txt");
const DESIGN_REF_2 = loadDesignRef("Pasted--DOCTYPE-html-html-class-dark-lang-en-head-meta-charset_1772446057842.txt");
const DESIGN_REF_3 = loadDesignRef("Pasted--DOCTYPE-html-html-class-dark-lang-en-head-meta-charset_1772489801168.txt");

async function generateAIAppCode(project: Project): Promise<string | null> {
  const cat = (project.category ?? "utilities").toLowerCase();
  const staticBlueprint = CAT_DESIGN_BLUEPRINTS[cat] ?? CAT_DESIGN_BLUEPRINTS.utilities;

  // Stage 1: Gemini generates a unique per-app design spec (multimodal, uses reference images)
  let blueprint = staticBlueprint;
  const geminiSpec = await generateGeminiDesignSpec(
    project.name,
    cat,
    project.description ?? "",
  );
  if (geminiSpec) {
    blueprint = `=== GEMINI-GENERATED UNIQUE DESIGN SPEC FOR THIS SPECIFIC APP ===
(This spec was created for "${project.name}" — follow it EXACTLY. It takes full priority over any generic patterns below.)

${geminiSpec}

=== CATEGORY REFERENCE PATTERNS (use only for implementation details not covered above) ===
${staticBlueprint}`;
  } else {
    console.log(`[Engine] Gemini design unavailable, using static blueprint for "${project.name}"`);
  }


  // Stage 1b: Stitch generates actual visual screen mockups from the Gemini spec (or static blueprint fallback)
  let stitchScreens: StitchScreen[] = [];
  {
    if (!geminiSpec) {
      console.log(`[Engine] No Gemini spec — using static category blueprint for Stitch generation of "${project.name}"`);
    }
    const parsedSpec: Record<string, string> = geminiSpec ? parseGeminiSpec(geminiSpec) : {};
    const tabs = [
      { name: parsedSpec.TAB1_NAME ?? "Home",     description: parsedSpec.TAB1_LAYOUT ?? "" },
      { name: parsedSpec.TAB2_NAME ?? "List",     description: parsedSpec.TAB2_LAYOUT ?? "" },
      { name: parsedSpec.TAB3_NAME ?? "Settings", description: parsedSpec.TAB3_LAYOUT ?? "" },
    ];

    // Parse onboarding screens from Gemini spec (up to 15 — matches high-converting app patterns)
    const onboardCount = Math.min(parseInt(parsedSpec.ONBOARD_COUNT ?? "0", 10) || 0, 15);
    const onboardingScreens: { title: string; visual: string }[] = [];
    for (let i = 1; i <= onboardCount; i++) {
      const title = parsedSpec[`ONBOARD_${i}_TITLE`];
      const visual = parsedSpec[`ONBOARD_${i}_VISUAL`];
      if (title && visual) onboardingScreens.push({ title, visual });
    }

    // Safety net: if spec was truncated and yielded no onboarding, use category-based defaults
    if (onboardingScreens.length === 0) {
      const bg = parsedSpec.PALETTE_BG ?? "#1A1A2E";
      const acc = parsedSpec.PALETTE_ACC ?? "#7C3AED";
      const feel = parsedSpec.BRAND_FEEL ?? "premium";
      const catDefaults: Record<string, { title: string; visual: string }[]> = {
        health: [
          { title: "Feel Better Every Day", visual: `Full-bleed gradient ${bg} to ${acc}. Large pulsing heart icon centered. Bold headline "Your wellness journey starts here". Progress dots. ${feel} aesthetic. Single CTA "Get Started".` },
          { title: "What's Your Goal?", visual: `Dark ${bg} background. 3 large selectable cards: Sleep Better, Reduce Stress, Build Habits. Accent ${acc} highlight on selection. No bottom nav. Progress dots.` },
          { title: "Trusted by Millions", visual: `${bg} background. 3 star ratings from App Store. Large "4.8 ★" in ${acc}. User count badge. Testimonial quote. Bold social proof layout. Progress dots.` },
          { title: "Stay on Track", visual: `${bg} background. Notification permission illustration. "We'll remind you at the perfect moment" headline. Allow/Skip CTA pair. Progress dots. ${feel} aesthetic.` },
          { title: "Start Your Journey", visual: `${acc} gradient background. Premium paywall card. Monthly $4.99 and Annual $29.99 options. "7-day free trial" badge. Large CTA button. Progress dots.` },
        ],
        fitness: [
          { title: "Train Smarter", visual: `Full-bleed ${bg} with athletic silhouette illustration. Bold "Transform Your Body" headline. ${acc} accent lines. Progress dots. ${feel} feel. "Start Free Trial" CTA.` },
          { title: "What's Your Level?", visual: `${bg} background. Three large cards: Beginner, Intermediate, Advanced. Each with icon and brief description. ${acc} highlight selection. Progress dots.` },
          { title: "Set Your First Goal", visual: `${bg} background. Goal selector wheel or cards: Lose Weight, Build Muscle, Improve Endurance, Stay Active. ${acc} accent. Progress dots.` },
          { title: "Used by Champions", visual: `${bg} background. Large "2M+ athletes" stat in ${acc}. Press logos row. App Store rating. Two testimonial cards. Progress dots.` },
          { title: "Unlock Full Access", visual: `${acc} to dark gradient. Paywall card listing key features. Monthly and Annual pricing. "Start 7-Day Free Trial" CTA. ${feel} premium aesthetic. Progress dots.` },
        ],
        finance: [
          { title: "Money Made Simple", visual: `${bg} background. Upward trending chart illustration in ${acc}. "Take control of your finances" headline. ${feel} aesthetic. Progress dots. "Get Started" CTA.` },
          { title: "What's Your Goal?", visual: `${bg} background. Four goal cards: Save More, Pay Off Debt, Invest, Budget Better. ${acc} selection highlight. Progress dots.` },
          { title: "Your Data is Safe", visual: `${bg} background. Shield/lock illustration in ${acc}. "Bank-level 256-bit encryption" headline. Three trust badges. Progress dots.` },
          { title: "Join 500K+ Users", visual: `${bg} background. "4.9 ★" in large ${acc} text. Three App Store review quotes. User count chip. Progress dots.` },
          { title: "Go Premium", visual: `${acc} gradient background. Feature comparison: Free vs Premium. Monthly $4.99 / Annual $29.99. "Try Free for 7 Days" CTA. Progress dots.` },
        ],
        productivity: [
          { title: "Do More Every Day", visual: `${bg} background. Animated checklist illustration in ${acc}. "Your most productive self" headline. ${feel} aesthetic. Progress dots. "Get Started" CTA.` },
          { title: "How Do You Work?", visual: `${bg} background. Work style cards: Solo, Team, Student, Manager. ${acc} highlight. Brief description on each. Progress dots.` },
          { title: "Sync Everything", visual: `${bg} background. Integration icons: Calendar, Slack, Notion. "Works with the tools you already use" headline. ${acc} accent. Progress dots.` },
          { title: "Loved by Thousands", visual: `${bg} background. "4.8 ★ App Store" large in ${acc}. Three quote cards from verified users. "Join 300K+ professionals" badge. Progress dots.` },
          { title: "Unlock Pro Features", visual: `${acc} to ${bg} gradient. Feature checklist with checkmarks. Monthly $4.99 / Annual $29.99. "Try Free 7 Days" CTA. Progress dots.` },
        ],
        food: [
          { title: "Cook Like a Pro", visual: `Warm gradient background. Beautiful food photography illustration. "Discover your next favourite meal" headline. ${acc} accent. Progress dots. "Get Started" CTA.` },
          { title: "Your Taste Profile", visual: `${bg} background. Cuisine cards: Italian, Asian, Mexican, Mediterranean, Healthy. Multi-select with ${acc} highlight. Progress dots.` },
          { title: "Any Dietary Needs?", visual: `${bg} background. Diet filter chips: Vegetarian, Vegan, Gluten-Free, Keto, Dairy-Free. ${acc} selection. Progress dots.` },
          { title: "Recipes People Love", visual: `${bg} background. "4.9 ★" rating in ${acc}. Three recipe cards with dish photos and user reviews. "500K+ recipes" badge. Progress dots.` },
          { title: "Full Recipe Library", visual: `${acc} gradient. Premium plan card. Monthly $4.99 / Annual $29.99. "Unlock all recipes & meal plans" sub-headline. "Start Free Trial" CTA. Progress dots.` },
        ],
        education: [
          { title: "Learn Anything", visual: `${bg} background. Book/graduation cap illustration in ${acc}. "Master new skills in minutes a day" headline. ${feel} aesthetic. Progress dots. "Start Learning" CTA.` },
          { title: "What Do You Want to Learn?", visual: `${bg} background. Subject cards: Languages, Coding, Business, Science, Arts. ${acc} highlight. Progress dots.` },
          { title: "Set Your Daily Goal", visual: `${bg} background. Time picker: 5, 10, 15, 20 minutes per day. ${acc} selected state. "Consistency beats intensity" sub-copy. Progress dots.` },
          { title: "Students Love Us", visual: `${bg} background. "4.8 ★" in ${acc}. Three student testimonials. "1M+ learners" badge. Progress dots.` },
          { title: "Unlock All Courses", visual: `${acc} gradient background. Feature list. Monthly $4.99 / Annual $29.99 with "SAVE 50%" badge. "Start 7-Day Free Trial" CTA. Progress dots.` },
        ],
        utilities: [
          { title: "Work Smarter", visual: `${bg} background. App icon large and centred in ${acc}. Bold value proposition headline. ${feel} aesthetic. Progress dots. "Get Started" CTA.` },
          { title: "Personalise Your Experience", visual: `${bg} background. 3–4 preference cards with icons. ${acc} highlight on selection. Brief descriptions. Progress dots.` },
          { title: "Enable Notifications", visual: `${bg} background. Notification bell illustration in ${acc}. "Never miss a thing" headline. Clear benefit copy. Allow/Later CTA. Progress dots.` },
          { title: "Loved by Users", visual: `${bg} background. "4.8 ★" App Store rating in ${acc}. Three user review quotes. User count badge. Progress dots.` },
          { title: "Go Premium", visual: `${acc} gradient background. Feature comparison list. Monthly $4.99 / Annual $29.99. "Try Free for 7 Days" large CTA button. Progress dots.` },
        ],
      };
      const catKey = Object.keys(catDefaults).find(k => cat.includes(k)) ?? "utilities";
      const defaults = catDefaults[catKey];
      onboardingScreens.push(...defaults);
      console.log(`[Engine] No onboarding screens in spec — using category default for "${project.name}" (${catKey}): ${defaults.length} screens`);
    }

    console.log(`[Engine] Onboarding screens: ${onboardingScreens.length} for "${project.name}"`);

    // Guard 1: reuse existing Stitch screenshots if already stored — never call Stitch twice for the same project
    // Also blocks re-calls if Stitch was attempted but returned 0 screens (sentinel stored as "[]")
    const freshProject = await storage.getProjectById(project.id);
    let existingScreenshots: { url: string; title: string; section: string }[] = [];
    let stitchAlreadyAttempted = false;
    try {
      if (freshProject?.stitchScreenshots) {
        stitchAlreadyAttempted = true; // field is set — Stitch was called before (even if 0 results)
        const parsed = JSON.parse(freshProject.stitchScreenshots as string);
        if (Array.isArray(parsed) && parsed.length > 0) existingScreenshots = parsed;
      }
    } catch { /* malformed JSON — treat as empty but still mark as attempted */ }

    if (existingScreenshots.length > 0) {
      console.log(`[Engine] Reusing ${existingScreenshots.length} existing Stitch screenshots for "${project.name}" — skipping API call`);
      stitchScreens = existingScreenshots.map(s => ({
        title: s.title,
        section: s.section as "onboarding" | "main",
        screenshotUrl: s.url,
        htmlCode: (s as any).html ?? "",
      }));
    } else if (stitchAlreadyAttempted) {
      // Guard 1b: Stitch was called before but returned 0 screens (sentinel "[]" stored in DB).
      // Do NOT call again — this prevents Stitch from creating duplicate projects on every retry.
      // User must hit "Retry" which clears stitchScreenshots via retry-phase endpoint.
      console.warn(`[Engine] Stitch was previously attempted for "${project.name}" (returned 0 screens) — skipping re-call to prevent Stitch duplicate projects. Use retry-phase to try again.`);
    } else if (stitchInProgress.has(project.id)) {
      // Guard 2: another concurrent run is already calling Stitch for this project — skip to avoid double billing
      console.warn(`[Engine] Stitch already in progress for "${project.name}" (id=${project.id}) — skipping concurrent call`);
    } else {
      stitchInProgress.add(project.id);
      try {
        stitchScreens = await generateStitchScreens(project.name, geminiSpec ?? blueprint, tabs, onboardingScreens);
      } finally {
        stitchInProgress.delete(project.id);
      }
      if (stitchScreens.length === 0) {
        console.error(`[Engine] AI design pipeline returned no screens for "${project.name}" — visual mockup generation failed — pipeline will gate at ready_for_eas`);
        // Store sentinel "[]" so Guard 1b blocks any future automatic re-calls
        // (prevents duplicate Stitch projects on every health-check retry)
        try {
          await storage.updateProject(project.id, { stitchScreenshots: "[]" });
        } catch {}
        try {
          await storage.createLog({
            projectId: project.id,
            agent: "VulcanExpoBuilder",
            phase: "ready_for_eas",
            message: `AI design pipeline returned no screen mockups for "${project.name}" — visual design generation failed`,
            level: "error",
            output: null,
          });
        } catch {}
      }
    }

    if (stitchScreens.length > 0) {
      const withCode = stitchScreens.filter(s => s.htmlCode).length;
      const onboardDone = stitchScreens.filter(s => s.section === "onboarding").length;
      const mainDone = stitchScreens.filter(s => s.section === "main").length;
      console.log(`[Engine] Stitch screens ready: ${stitchScreens.length} (${onboardDone} onboarding + ${mainDone} main, ${withCode} with HTML) for "${project.name}"`);

      // Only write back to DB if we just generated fresh screenshots (not reused ones)
      if (existingScreenshots.length === 0) {
        try {
          const screenshots = stitchScreens.map(s => ({ url: s.screenshotUrl, title: s.title, section: s.section, html: s.htmlCode ?? "" }));
          await storage.updateProject(project.id, { stitchScreenshots: JSON.stringify(screenshots) });
          console.log(`[Engine] Stored ${screenshots.length} screenshot URLs + HTML for "${project.name}"`);
        } catch (ssErr) {
          console.warn(`[Engine] Screenshot storage failed for "${project.name}": ${ssErr}`);
        }
      }

      // Generate Replit Agent link for full production build (with DB, auth, real backend)
      try {
        const prdLog = (await storage.getLogs(project.id)).find(l => l.agent === "NovaPRD")?.output ?? "";
        const replitPrompt = buildReplitPrompt(project, geminiSpec ?? "", stitchScreens, prdLog);
        const replitLink = generateReplitLink(project, geminiSpec ?? "", stitchScreens, prdLog);
        await storage.updateProject(project.id, { replitLink, replitPrompt });
        console.log(`[Engine] Replit Agent link stored for "${project.name}"`);
      } catch (rlErr) {
        console.warn(`[Engine] Replit link generation failed for "${project.name}": ${rlErr}`);
      }
    }
  }

  // Stage 2: Build full SKILL.md-format prompt via dedicated VulcanExpoBuilder agent
  const { systemPrompt, userPrompt } = buildVulcanPrompt(project, blueprint);
  console.log(`[VulcanExpoBuilder] Prompt ready for "${project.name}" (${cat}) — sys:${systemPrompt.length} user:${userPrompt.length} chars`);

  // Stage 3: Claude Opus 4.6 — primary code generator (multimodal when Stitch images available)
  const claudeCode = await generateClaudeAppCode(project.name, systemPrompt, userPrompt, stitchScreens);
  if (claudeCode) return claudeCode;

  // Stage 4: Gemini 2.5 Flash — secondary fallback
  console.log(`[Engine] Claude unavailable, trying Gemini for "${project.name}"...`);
  const geminiCode = await generateGeminiAppCode(project.name, systemPrompt, userPrompt);
  if (geminiCode) return geminiCode;

  // Stage 5: Kimi K2.5 — final fallback
  console.log(`[Engine] Gemini unavailable, trying kimi-k2.5 for "${project.name}"...`);
  if (!MOONSHOT_KEY) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 240_000);

  try {
    const response = await fetch(MOONSHOT_API, {
      signal: controller.signal,
      method: "POST",
      headers: {
        "Authorization": `Bearer ${MOONSHOT_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "kimi-k2.5",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 1,
        max_tokens: 8192,
      }),
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errText = await response.text();
      console.error(`[Engine] kimi-k2.5 codegen error ${response.status}: ${errText}`);
      return null;
    }

    const data = await response.json() as { choices: { message: { content: string } }[] };
    let code = data.choices?.[0]?.message?.content ?? "";
    code = code.replace(/^```(?:jsx?|tsx?|javascript|typescript)?\n?/m, "").replace(/\n?```\s*$/m, "").trim();

    if (code.includes("import") && code.includes("export default")) {
      console.log(`[Engine] kimi-k2.5 generated ${code.length} chars of app code for "${project.name}"`);
      return code;
    }

    console.warn(`[Engine] kimi-k2.5 output invalid for "${project.name}", falling back to template`);
    return null;
  } catch (err) {
    clearTimeout(timeoutId);
    console.error(`[Engine] generateAIAppCode kimi error for "${project.name}":`, err);
    return null;
  }
}

// ── Web search agent runner (for research/validation phases) ──────────────

interface MoonshotMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: { id: string; type: string; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
  name?: string;
}

async function runAgentWithWebSearch(
  agentName: string,
  system: string,
  user: string,
): Promise<string> {
  const messages: MoonshotMessage[] = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];

  const MAX_TURNS = 8;
  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 90_000);

    let response: Response;
    try {
      response = await fetch(MOONSHOT_API, {
        signal: controller.signal,
        method: "POST",
        headers: {
          Authorization: `Bearer ${MOONSHOT_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "moonshot-v1-128k",
          messages,
          temperature: 0.7,
          max_tokens: 4096,
          tools: [{ type: "builtin_function", function: { name: "$web_search" } }],
          tool_choice: "auto",
        }),
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Moonshot API error ${response.status}: ${errText}`);
    }

    const data = await response.json() as {
      choices: { message: MoonshotMessage; finish_reason: string }[];
    };
    const choice = data.choices?.[0];
    if (!choice) throw new Error("Empty choices in Moonshot response");

    const { message, finish_reason } = choice;
    console.log(`[Engine] ${agentName} web search turn ${turn}: finish_reason=${finish_reason}`);

    messages.push({
      role: "assistant",
      content: message.content ?? null,
      ...(message.tool_calls?.length ? { tool_calls: message.tool_calls } : {}),
    });

    if (finish_reason === "stop") {
      return message.content ?? "(No output)";
    }

    if (finish_reason === "tool_calls" && message.tool_calls?.length) {
      for (const toolCall of message.tool_calls) {
        messages.push({
          role: "tool",
          content: "",
          tool_call_id: toolCall.id,
          name: toolCall.function.name,
        });
      }
      continue;
    }

    return message.content ?? "(No output)";
  }

  return "(Web search agent exceeded max turns)";
}

// ── Project context accumulator ───────────────────────────────────────────

async function getProjectContext(projectId: string): Promise<string> {
  try {
    const logs = await storage.getLogs(projectId);
    const useful = logs
      .filter((l) => l.output && l.output.length > 50 && l.level !== "error")
      .sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime())
      .slice(-5);

    if (useful.length === 0) return "";

    const lines = ["=== Pipeline Context (Previous Agent Work) ==="];
    for (const log of useful) {
      lines.push(`\n[${log.agent}] ${log.phase}:`);
      lines.push((log.output ?? "").slice(0, 1200));
    }
    lines.push("\n=== End Context ===");
    return lines.join("\n");
  } catch {
    return "";
  }
}

// ── Extract per-app subscription prices from NovaPRD output ──────────────────
function extractSubscriptionPrices(text: string): { monthly: number; annual: number } {
  let monthly: number | null = null;
  let annual: number | null = null;

  // Try to find monthly price
  const monthlyPatterns = [
    /\$(\d+\.?\d*)\s*\/\s*(?:month|mo)\b/i,
    /\$(\d+\.?\d*)\s+(?:per\s+)?month/i,
    /monthly\s*(?:price|subscription|plan|tier)?[:\s]+\$?\s*(\d+\.?\d*)/i,
    /(\d+\.?\d*)\s+(?:per|a)\s+month/i,
    /(\d+\.?\d*)\s*(?:\/mo|\/month)/i,
  ];
  for (const pat of monthlyPatterns) {
    const m = text.match(pat);
    if (m) {
      const v = parseFloat(m[1]);
      if (v >= 0.99 && v <= 99.99) { monthly = v; break; }
    }
  }

  // Try to find annual price
  const annualPatterns = [
    /\$(\d+\.?\d*)\s*\/\s*(?:year|yr|annual|annually)\b/i,
    /\$(\d+\.?\d*)\s+(?:per\s+)?(?:year|yr|annual)/i,
    /annual\s*(?:price|subscription|plan|tier)?[:\s]+\$?\s*(\d+\.?\d*)/i,
    /yearly\s*(?:price|subscription|plan|tier)?[:\s]+\$?\s*(\d+\.?\d*)/i,
    /(\d+\.?\d*)\s+(?:per|a)\s+(?:year|yr)/i,
    /(\d+\.?\d*)\s*(?:\/yr|\/year)/i,
  ];
  for (const pat of annualPatterns) {
    const m = text.match(pat);
    if (m) {
      const v = parseFloat(m[1]);
      if (v >= 4.99 && v <= 999.99) { annual = v; break; }
    }
  }

  // If only one was found, derive the other using a ~5× annual/monthly ratio
  if (monthly !== null && annual === null) annual = Math.round(monthly * 5 * 100) / 100;
  if (annual !== null && monthly === null) monthly = Math.round((annual / 5) * 100) / 100;

  return {
    monthly: monthly ?? 4.99,
    annual: annual ?? 29.99,
  };
}

export async function runAgent(project: Project, phase: string): Promise<void> {
  const agentName = agentForPhase[phase] ?? "OrionResearch";

  try {
    await storage.updateProject(project.id, { runStatus: "running" });

    let output: string;

    if (!MOONSHOT_KEY) {
      console.warn(`[Engine] MOONSHOT_API_KEY not set — generating placeholder output for ${agentName}`);
      output = `[Simulation] ${agentName} completed analysis for "${project.name}" in the ${phase} phase. Configure MOONSHOT_API_KEY for real AI-generated outputs.`;
    } else {
      // Gather accumulated context from previous agents for this project
      const projectContext = await getProjectContext(project.id);
      const { system, user } = getAgentPrompt(agentName, project);

      // Prepend pipeline context so every agent builds on prior work
      const enrichedUser = projectContext ? `${projectContext}\n\n--- Your Task ---\n${user}` : user;

      // Research and validation agents use live web search for real data
      // MercuryASO also uses web search to research real competitor keywords before writing metadata
      const usesWebSearch = agentName === "OrionResearch" || agentName === "VegaValidation" || agentName === "MercuryASO";

      if (usesWebSearch) {
        console.log(`[Engine] ${agentName} running with live web search for "${project.name}"...`);
        output = await runAgentWithWebSearch(agentName, system, enrichedUser);
      } else {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 90_000);

        let response: Response;
        try {
          response = await fetch(MOONSHOT_API, {
            signal: controller.signal,
            method: "POST",
            headers: {
              "Authorization": `Bearer ${MOONSHOT_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "moonshot-v1-128k",
              messages: [
                { role: "system", content: system },
                { role: "user", content: enrichedUser },
              ],
              temperature: 0.7,
              max_tokens: 4096,
            }),
          });
        } finally {
          clearTimeout(timeoutId);
        }

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Moonshot API error ${response.status}: ${errText}`);
        }

        const data = await response.json() as {
          choices: { message: { content: string } }[];
        };
        output = data.choices?.[0]?.message?.content ?? "(No output)";
      }
    }

    const summaryLine = output.split("\n").find((l) => l.trim().length > 20) ?? output.slice(0, 120);

    await storage.createLog({
      projectId: project.id,
      agent: agentName,
      phase,
      message: summaryLine.slice(0, 500),
      level: "success",
      output,
    });

    // After NovaPRD, extract the per-app subscription price from the output
    if (phase === "prd") {
      const prices = extractSubscriptionPrices(output);
      await storage.updateProject(project.id, {
        monthlyPrice: prices.monthly,
        annualPrice: prices.annual,
      });
      console.log(`[Engine] Pricing extracted for "${project.name}": $${prices.monthly}/mo · $${prices.annual}/yr`);
    }

    if (phase === "quality") {
      const score = parseQualityScore(output);
      if (score !== null) {
        const updates: Partial<Project> = { qualityScore: score, runStatus: "idle" };
        if (score < 7.5) {
          updates.status = "killed";
          updates.failures = (project.failures ?? 0) + 1;
          await storage.createLog({
            projectId: project.id,
            agent: agentName,
            phase,
            message: `Quality score ${score.toFixed(1)} below threshold 7.5 — project killed automatically.`,
            level: "error",
            output: null,
          });
        }
        await storage.updateProject(project.id, updates);
      } else {
        await storage.updateProject(project.id, { runStatus: "idle" });
      }
    } else if (phase === "ready_for_eas") {
      // Keep runStatus: "running" during the long AI work so the stuck-detector can catch crashes
      await storage.updateProject(project.id, { runStatus: "running" });
      const freshProject = await storage.getProjectById(project.id);
      if (freshProject) {
        // Generate premium AI-powered app code: Gemini designs → Claude Opus 4.6 codes
        console.log(`[Engine] Generating premium app code for "${freshProject.name}" — Gemini design + Claude Opus 4.6 code...`);
        const aiAppCode = await generateAIAppCode(freshProject);
        const appCode = aiAppCode ?? generatePremiumAppCode(freshProject);
        if (aiAppCode) {
          await storage.createLog({
            projectId: project.id,
            agent: "VulcanExpoBuilder",
            phase: "ready_for_eas",
            message: `AI generated ${aiAppCode.length} chars of premium React Native code`,
            level: "info",
            output: aiAppCode.slice(0, 2000),
          });
        }

        // Gate: require visual design mockups before advancing to uploaded
        const afterCodeProject = await storage.getProjectById(project.id);
        let hasMockups = false;
        try {
          const parsed = JSON.parse((afterCodeProject?.stitchScreenshots as string) ?? "[]");
          hasMockups = Array.isArray(parsed) && parsed.length > 0;
        } catch {}

        if (!hasMockups) {
          console.error(`[Engine] GATE BLOCKED — no visual mockups for "${freshProject.name}" — holding at ready_for_eas`);
          await storage.createLog({
            projectId: project.id,
            agent: "VulcanExpoBuilder",
            phase: "ready_for_eas",
            message: `Visual design generation failed — app cannot complete without screen mockups. Click 'Retry Phase' to try again.`,
            level: "error",
            output: null,
          });
          // Use runStatus:"error" + increment failures so the health-check backs off
          // and stops re-firing this project in a loop. After 3 failures the
          // auto-pilot scheduler will stop retrying; the user can resume via Retry Phase.
          const currentFailures = (afterCodeProject?.failures ?? 0);
          await storage.updateProject(project.id, {
            runStatus: "error",
            failures: currentFailures + 1,
          });
          return;
        }

        // Publish to Expo Snack for instant Expo Go QR preview
        const snackUrl = await publishToSnack(freshProject, appCode);
        if (snackUrl) {
          await storage.updateProject(project.id, { snackUrl });
          await storage.createLog({
            projectId: project.id,
            agent: "VulcanExpoBuilder",
            phase: "ready_for_eas",
            message: `Expo Go preview ready — scan QR code to test instantly`,
            level: "success",
            output: snackUrl,
          });
        }

        // EAS cloud builds are handled externally via Replit — mark project complete
        await storage.updateProject(project.id, { phase: "uploaded", runStatus: "idle" });
        await storage.createLog({
          projectId: project.id,
          agent: "VulcanExpoBuilder",
          phase: "uploaded",
          message: `Pipeline complete — app code generated & Replit prompt ready. Build via Replit Agent to ship to App Store.`,
          level: "success",
          output: null,
        });
      }
    } else if (phase === "marketing") {
      await storage.updateProject(project.id, { runStatus: "idle" });
      const freshProject = await storage.getProjectById(project.id);
      if (freshProject) {
        // Register app in RevenueCat so revenue tracking is ready
        await createRevenueCatApp(freshProject);
        await syncRevenueCatMetrics(freshProject);
      }
    } else if (phase === "aso") {
      await storage.updateProject(project.id, { runStatus: "idle" });
      const freshProject = await storage.getProjectById(project.id);
      if (freshProject) {
        // Find or create the app in App Store Connect first
        // Use ascBundleId override if set (e.g. when built via Replit Agent which may use a different bundle ID)
        const bundleIdOverride = (freshProject as any).ascBundleId ?? undefined;
        await findOrCreateASCApp(freshProject, bundleIdOverride);
        const metadata = parseASCMetadata(output);
        await uploadASCMetadata(freshProject, metadata, bundleIdOverride);
      }
    } else {
      await storage.updateProject(project.id, { runStatus: "idle" });
    }

    console.log(`[Engine] ${agentName} completed for ${project.name} (${phase})`);

    // ── Auto-pilot: advance to next phase automatically ──────────────────────
    const freshProject = await storage.getProjectById(project.id);
    if (!freshProject) return;

    if (!freshProject.autopilot) {
      console.log(`[Engine] Auto-pilot OFF for ${freshProject.name} — stopping after ${phase}`);
      return;
    }

    if (freshProject.status === "killed") {
      console.log(`[Engine] Project ${freshProject.name} was killed at quality gate — pipeline terminated`);
      await storage.createLog({
        projectId: project.id,
        agent: "SentinelQuality",
        phase: "quality",
        message: "Pipeline terminated: quality score below threshold. Project killed.",
        level: "error",
        output: null,
      });
      return;
    }

    // Don't auto-advance if this phase set runStatus to error (needs retry)
    if (freshProject.runStatus === "error") {
      console.log(`[Engine] ${freshProject.name} phase ${phase} set error — skipping auto-advance, waiting for retry`);
      return;
    }

    if (phase === "uploaded") {
      console.log(`[Engine] Pipeline complete for ${freshProject.name} — app submitted to App Store`);
      await storage.createLog({
        projectId: project.id,
        agent: "MercuryASO",
        phase: "uploaded",
        message: "Pipeline complete — app submitted to App Store. Factory cycle finished.",
        level: "success",
        output: null,
      });
      return;
    }

    const currentIdx = PHASES.indexOf(phase as typeof PHASES[number]);
    if (currentIdx < 0 || currentIdx >= PHASES.length - 1) return;

    const nextPhase = PHASES[currentIdx + 1];

    const runningCount = await storage.countRunningProjects();
    if (runningCount >= MAX_PARALLEL) {
      console.log(`[Engine] MAX_PARALLEL (${MAX_PARALLEL}) reached — queuing ${freshProject.name} for next cycle`);
      return;
    }

    await storage.updateProject(project.id, { phase: nextPhase });

    await new Promise((r) => setTimeout(r, 2000));

    const projectForNextPhase = await storage.getProjectById(project.id);
    if (projectForNextPhase && projectForNextPhase.status === "active") {
      runAgent(projectForNextPhase, nextPhase).catch((err) =>
        console.error(`[Engine] Auto-pilot runAgent(${nextPhase}) failed for ${project.name}:`, err)
      );
    }
  } catch (err) {
    console.error(`[Engine] ${agentName} failed for ${project.name}:`, err);
    await storage.updateProject(project.id, { runStatus: "error" });
    await storage.createLog({
      projectId: project.id,
      agent: agentName,
      phase,
      message: `Agent error: ${String(err).slice(0, 300)}`,
      level: "error",
      output: null,
    });
  }
}
