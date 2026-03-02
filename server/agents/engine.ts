import { storage } from "../storage";
import { getAgentPrompt } from "./prompts";
import { triggerEASBuild } from "../integrations/eas";
import { publishToSnack } from "../integrations/snack";
import { generatePremiumAppCode } from "../integrations/app-template";
import { syncRevenueCatMetrics, createRevenueCatApp } from "../integrations/revenuecat";
import { uploadASCMetadata, findOrCreateASCApp } from "../integrations/asc";
import { generateGeminiDesignSpec } from "../integrations/gemini-design";
import type { Project } from "@shared/schema";
import { PHASES } from "@shared/schema";
import { readFileSync } from "fs";
import { join } from "path";

const MOONSHOT_API = "https://api.moonshot.ai/v1/chat/completions";
const MOONSHOT_KEY = process.env.MOONSHOT_API_KEY;

const MAX_PARALLEL = 5;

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
  if (!MOONSHOT_KEY) return null;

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

  const ref3Section = DESIGN_REF_3 ? `\n\n=== REFERENCE DESIGN 3: Skill Learning Dashboard (deep purple + gold, glass cards, 2x2 grid, horizontal chips) ===\n${DESIGN_REF_3}` : "";
  const designRefSection = DESIGN_REF_1 && DESIGN_REF_2
    ? `\n\nYou are building apps at the quality level of Google Stitch-generated UI. Study these premium reference designs and extract their aesthetic patterns — decorative rings, luxury gradient cards, glowing status dots, bar chart visualizations, glass panels, SVG circular progress rings, micro-labels (10px uppercase tracking-widest), italic bold hero typography, and accent trend badges. Reproduce these quality patterns in React Native. CRITICAL: Each app must have its OWN unique layout structure — do NOT use the same hero+list+tabs pattern for every app. The Gemini design spec above defines this app's unique layout.\n\n=== REFERENCE DESIGN 1: Luxury Dashboard (gold accent, dark charcoal) ===\n${DESIGN_REF_1}\n\n=== REFERENCE DESIGN 2: Cinematic Fitness Tracker (purple accent, glass panels) ===\n${DESIGN_REF_2}${ref3Section}`
    : "";

  const systemPrompt = `You are an expert React Native developer building premium App Store apps. Each app you build has a UNIQUE visual identity — never copy a previous app's layout structure.${designRefSection}

Output only clean, complete React Native source code with no markdown fences, no explanations, and no TypeScript type annotations.`;

  const userPrompt = `Generate a complete, premium, fully-functional React Native App.tsx file.

App Name: "${project.name}"
Category: ${project.category ?? "utilities"}
Description: ${(project.description ?? "").slice(0, 200)}

LAYOUT BLUEPRINT — follow this exactly for structure and visual patterns:
${blueprint}

REQUIREMENTS:

1. IMPORTS — use exactly these:
   import { useState, useEffect, useRef } from 'react';
   import { View, Text, TouchableOpacity, ScrollView, SafeAreaView, Modal, TextInput, Alert, Dimensions, Animated } from 'react-native';
   import { StatusBar } from 'expo-status-bar';
   import { Ionicons } from '@expo/vector-icons';
   import { LinearGradient } from 'expo-linear-gradient';
   import Svg, { Circle } from 'react-native-svg';
   import AsyncStorage from '@react-native-async-storage/async-storage';
   import * as Haptics from 'expo-haptics';

2. THREE TABS matching the blueprint above. Name them appropriately for the category. Keep a bottom tab bar with Ionicons icons (outline for inactive, filled for active).

3. GOOGLE STITCH DESIGN PATTERNS — use these in your components:
   a) Decorative rings: TWO absolute-positioned Views behind hero metrics:
      { position:'absolute', width:180, height:180, borderRadius:90, borderWidth:1, borderColor:'rgba(acc,0.06)' }
      { position:'absolute', width:220, height:220, borderRadius:110, borderWidth:1, borderColor:'rgba(acc,0.04)' }
   b) Trend badge: row with { backgroundColor:rgba(acc,0.1), borderRadius:20, paddingHorizontal:12, paddingVertical:4, borderWidth:1, borderColor:rgba(acc,0.2) } + Ionicons "trending-up" + fontSize:10 fontWeight:'700' text
   c) Micro-labels: { fontSize:10, letterSpacing:3, textTransform:'uppercase', fontWeight:'800', color:T.acc }
   d) Luxury gradient cards: wrap card content in <LinearGradient colors={[T.surfH, T.bg]} style={{borderRadius:18,borderWidth:1,borderColor:'rgba(255,255,255,0.06)',padding:20}}> instead of a plain View with backgroundColor
   e) Glowing status dots: { width:8, height:8, borderRadius:4, backgroundColor:statusColor, shadowColor:statusColor, shadowOpacity:0.8, shadowRadius:8, elevation:4 }
   f) Bar charts: flexDirection:'row', alignItems:'flex-end', gap:4/6 — each bar is a View with varying height (use number for height, not string), borderRadius:4, backgroundColor:T.acc, opacity varies from 0.15 to 1.0
   g) Glass panels: { backgroundColor:'rgba(255,255,255,0.05)', borderWidth:1, borderColor:'rgba(255,255,255,0.1)', borderRadius:18, padding:20 }
   h) CTA button: { backgroundColor:T.acc, height:56, borderRadius:16, flexDirection:'row', alignItems:'center', justifyContent:'center' } + Ionicons icon + uppercase tracking text color:#000 or #fff depending on accent
   i) Bottom nav: { borderTopWidth:1, borderTopColor:rgba(acc,0.12), backgroundColor:T.surf } — micro-label { fontSize:10, fontWeight:'700', letterSpacing:1.5, textTransform:'uppercase' }
   j) SVG circular progress ring: <Svg width={140} height={140}><Circle cx={70} cy={70} r={60} stroke='rgba(255,255,255,0.08)' strokeWidth={8} fill='none'/><Circle cx={70} cy={70} r={60} stroke={T.acc} strokeWidth={8} fill='none' strokeDasharray={376} strokeDashoffset={376*(1-progress)} strokeLinecap='round' transform='rotate(-90 70 70)'/></Svg> with absolute overlay for center text

4. FULL INTERACTIVITY — EVERY TouchableOpacity MUST have a non-empty onPress. A silent button is a bug.
   a) Primary list data managed via useState(INITIAL_ITEMS) — setItems for mutations
   b) "+ Add" or primary action button: onPress={() => setShowModal(true)}
   c) Each list item has a delete action: Ionicons "trash-outline" TouchableOpacity that calls setItems(items.filter(i => i.id !== item.id))
   d) Hero metric recomputes live from state (e.g. done items count, items.length, etc.)
   e) All menu/settings rows: onPress={() => Alert.alert(title, subtitle + ' — available in full version')}
   f) Add New Modal:
      <Modal visible={showModal} transparent={true} animationType="fade">
        <View style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'rgba(0,0,0,0.8)',justifyContent:'center',alignItems:'center',padding:24}}>
          <View style={{backgroundColor:T.surf,borderRadius:24,padding:24,width:'100%'}}>
            <Text style={{fontSize:18,fontWeight:'800',color:T.txt,marginBottom:16}}>Add New</Text>
            <TextInput value={newText} onChangeText={setNewText} placeholder="Enter name..." placeholderTextColor={T.mut}
              style={{backgroundColor:T.surfH,borderRadius:12,padding:14,color:T.txt,fontSize:16,borderWidth:1,borderColor:T.acc,marginBottom:16}} />
            <TouchableOpacity onPress={saveItem} style={{backgroundColor:T.acc,borderRadius:12,padding:14,alignItems:'center',marginBottom:8}}>
              <Text style={{fontSize:16,fontWeight:'800',color:'#000'}}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowModal(false)} style={{padding:12,alignItems:'center'}}>
              <Text style={{fontSize:14,color:T.mut}}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

5. CODE STYLE:
   - var T = { bg, surf, surfH, acc, txt, mut, pos, neg } theme object (use colors from blueprint)
   - var for all data arrays. function() for event handlers. No TypeScript. No const/let for data.
   - var _items = useState(INITIAL_ITEMS); var items = _items[0]; var setItems = _items[1];
   - var _showModal = useState(false); var showModal = _showModal[0]; var setShowModal = _showModal[1];
   - var _newText = useState(''); var newText = _newText[0]; var setNewText = _newText[1];
   - var _completedDates = useState([]); var completedDates = _completedDates[0]; var setCompletedDates = _completedDates[1];
   - var _streakCount = useState(0); var streakCount = _streakCount[0]; var setStreakCount = _streakCount[1];
   - var _history = useState([20,35,28,55,42,68,35]); var history = _history[0]; var setHistory = _history[1];
   - var scaleAnim = useRef(new Animated.Value(1)).current;
   - saveItem function: if (newText.trim()) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); setItems(items.concat([{id:String(Date.now()), ...defaults, label:newText}])); setNewText(''); setShowModal(false); }
   - useEffect and useRef hooks are allowed alongside var pattern
   - Use @expo/vector-icons for icons, expo-linear-gradient for gradient cards/overlays, react-native-svg for circular progress rings. No other external libraries.

6. DATA PERSISTENCE — all mutable state must survive reload:
   a) On App mount, load stored state:
      useEffect(function() {
        AsyncStorage.getItem('@items').then(function(v){ if(v) setItems(JSON.parse(v)); });
        AsyncStorage.getItem('@completedDates').then(function(v){ if(v) setCompletedDates(JSON.parse(v)); });
        AsyncStorage.getItem('@history').then(function(v){ if(v) setHistory(JSON.parse(v)); });
      }, []);
   b) Save items whenever they change:
      useEffect(function(){ AsyncStorage.setItem('@items', JSON.stringify(items)); }, [items]);
   c) Save completedDates and recompute streak whenever they change:
      useEffect(function(){
        AsyncStorage.setItem('@completedDates', JSON.stringify(completedDates));
        var streak=0; var d=new Date();
        while(true){ var k=d.toISOString().split('T')[0]; if(completedDates.indexOf(k)===-1) break; streak++; d.setDate(d.getDate()-1); }
        setStreakCount(streak);
      }, [completedDates]);
   d) On primary action (toggle/complete/add): append today's ISO date string to completedDates if not already present;
      also shift history left and increment last value: setHistory(function(prev){ var h=prev.slice(1).concat([prev[6]+1]); AsyncStorage.setItem('@history',JSON.stringify(h)); return h; });

7. HAPTICS — every meaningful touch fires haptic feedback:
   - Item toggle / complete: Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
   - Delete item: Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
   - Primary CTA button (open modal): Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
   - Modal save: Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)

8. PRESS ANIMATIONS — scale spring feedback on primary CTA button:
   var scaleAnim = useRef(new Animated.Value(1)).current;
   function onCtaPressIn(){ Animated.spring(scaleAnim, {toValue:0.96, useNativeDriver:true}).start(); }
   function onCtaPressOut(){ Animated.spring(scaleAnim, {toValue:1, useNativeDriver:true}).start(); }
   Wrap the primary "Add New" CTA in: <Animated.View style={{transform:[{scale:scaleAnim}]}}> ... </Animated.View>
   Add onPressIn={onCtaPressIn} onPressOut={onCtaPressOut} to the inner TouchableOpacity.

9. EMPTY STATE — when items.length === 0, show this instead of an empty items list:
   <View style={{alignItems:'center',paddingVertical:48,paddingHorizontal:32}}>
     <View style={{width:80,height:80,borderRadius:40,backgroundColor:T.accS,justifyContent:'center',alignItems:'center',marginBottom:16}}>
       <Ionicons name="add-circle-outline" size={40} color={T.acc}/>
     </View>
     <Text style={{fontSize:18,fontWeight:'800',color:T.txt,marginBottom:8}}>Nothing here yet</Text>
     <Text style={{fontSize:13,color:T.mut,textAlign:'center',lineHeight:20,marginBottom:24}}>Tap below to add your first item and start tracking</Text>
     <Animated.View style={{transform:[{scale:scaleAnim}]}}>
       <TouchableOpacity onPress={function(){Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);setShowModal(true);}} onPressIn={onCtaPressIn} onPressOut={onCtaPressOut} style={{backgroundColor:T.acc,borderRadius:14,paddingHorizontal:24,paddingVertical:14,flexDirection:'row',alignItems:'center',gap:8}}>
         <Ionicons name="add" size={18} color="#000"/>
         <Text style={{fontSize:14,fontWeight:'800',color:'#000'}}>Add First Item</Text>
       </TouchableOpacity>
     </Animated.View>
   </View>

10. HERO METRIC: Show streakCount state (real date-based streak) as the hero number.
    BAR CHART: Use history state array for bar heights — dynamic, not hardcoded:
    {history.map(function(h,idx){ var maxH=Math.max.apply(null,history.concat([1])); var px=Math.max(12,Math.round((h/maxH)*88)); return (<View key={idx} style={{flex:1,height:px,borderRadius:4,backgroundColor:T.acc,opacity:0.15+idx*0.12}}/>); })}

Output ONLY the complete App.tsx source code starting with "import { useState, useEffect, useRef }".`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120_000);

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

    console.warn(`[Engine] moonshot output invalid for "${project.name}", falling back to template`);
    return null;
  } catch (err) {
    clearTimeout(timeoutId);
    console.error(`[Engine] generateAIAppCode error for "${project.name}":`, err);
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
      const usesWebSearch = agentName === "OrionResearch" || agentName === "VegaValidation";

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
      await storage.updateProject(project.id, { runStatus: "idle" });
      const freshProject = await storage.getProjectById(project.id);
      if (freshProject) {
        // Generate premium AI-powered app code via kimi-k2.5
        console.log(`[Engine] Generating premium app code for "${freshProject.name}" via kimi-k2.5...`);
        const aiAppCode = await generateAIAppCode(freshProject);
        const appCode = aiAppCode ?? generatePremiumAppCode(freshProject);
        if (aiAppCode) {
          await storage.createLog({
            projectId: project.id,
            agent: "VulcanExpoBuilder",
            phase: "ready_for_eas",
            message: `kimi-k2.5 generated ${aiAppCode.length} chars of premium React Native code`,
            level: "info",
            output: aiAppCode.slice(0, 2000),
          });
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

        // Trigger native EAS cloud build with the generated app code
        const { buildId } = await triggerEASBuild(freshProject, appCode);
        if (buildId) {
          await storage.updateProject(project.id, { phase: "building", runStatus: "idle" });
          await storage.createLog({
            projectId: project.id,
            agent: "VulcanExpoBuilder",
            phase: "building",
            message: `EAS cloud build triggered. Build ID: ${buildId}. Monitoring build progress...`,
            level: "info",
            output: null,
          });
        } else {
          // Upload or build creation failed — mark error so scheduler retries
          await storage.updateProject(project.id, { runStatus: "error" });
        }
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
        await findOrCreateASCApp(freshProject);
        const metadata = parseASCMetadata(output);
        await uploadASCMetadata(freshProject, metadata);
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
