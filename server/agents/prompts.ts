import type { Project } from "@shared/schema";
import { readFileSync, existsSync } from "fs";
import path from "path";

function resolveSkillsDir(): string {
  const distPath = path.join(process.cwd(), "dist", "server", "agents", "skills");
  if (existsSync(distPath)) return distPath;
  return path.join(process.cwd(), "server", "agents", "skills");
}

const SKILLS_DIR = resolveSkillsDir();

function loadSystemPrompt(agentName: string): string {
  try {
    const filePath = path.join(SKILLS_DIR, `${agentName}.md`);
    const content = readFileSync(filePath, "utf8");
    const match = content.match(/^## System Prompt\s*\n([\s\S]*?)(?=\n## |\n# |$)/m);
    if (match?.[1]) {
      return match[1].trim();
    }
    console.warn(`[Skills] Could not parse system prompt from ${agentName}.md — using fallback`);
  } catch {
    console.warn(`[Skills] Could not load ${agentName}.md — using fallback`);
  }
  return `You are ${agentName}, an AI agent in the Atlas app factory pipeline.`;
}

const AGENTS = [
  "OrionResearch",
  "VegaValidation",
  "TitanFeasibility",
  "NovaPRD",
  "VulcanExpoBuilder",
  "AegisReviewer",
  "SentinelQuality",
  "GlyphAssets",
  "MercuryASO",
  "EchoPromo",
  "PulseMarketing",
];

const systemPrompts = new Map<string, string>();
for (const agent of AGENTS) {
  systemPrompts.set(agent, loadSystemPrompt(agent));
}
console.log(`[Skills] Loaded ${systemPrompts.size} agent skills from disk`);

export function getAgentPrompt(agent: string, project: Project): { system: string; user: string } {
  const base = `App: "${project.name}" | Bundle: ${project.bundleId} | Category: ${project.category ?? "productivity"} | Track: ${project.track} | Description: ${project.description ?? "Not specified"}`;

  const system = systemPrompts.get(agent) ?? `You are ${agent}, an AI agent in the Atlas app factory pipeline.`;

  switch (agent) {
    case "OrionResearch":
      return {
        system,
        user: `${base}\n\nYou have access to web search. Use it proactively to find real, current data.\n\nConduct a market research brief (250-300 words) covering:\n1. Top 3 competitor apps — search the App Store and web for their actual names, current ratings (e.g. 4.7★), review count, and estimated monthly downloads\n2. Total Addressable Market estimate with source\n3. Top 5 App Store keyword opportunities (search for what users actually type)\n4. Key pain points from real user reviews of competitors (search review sites)\n5. Key differentiators Atlas can exploit\n6. Go/No-Go recommendation with reasoning`,
      };

    case "VegaValidation":
      return {
        system,
        user: `${base}\n\nYou have access to web search. Use it to verify real market signals before concluding.\n\nValidate this app concept (250-300 words) covering:\n1. Market demand signals — search Google Trends, Reddit threads, and App Store charts for evidence of demand\n2. Competitor subscription pricing — search and report actual prices (e.g. "$6.99/mo", "$49.99/yr")\n3. Target user persona (age, behavior, pain points) backed by what you find in reviews or forums\n4. Monetization viability: are users paying for similar apps? What's the conversion rate signal?\n5. Top 3 risks to watch\n6. Clear GO or NO-GO verdict with confidence level (0-100%)`,
      };

    case "TitanFeasibility":
      return {
        system,
        user: `${base}\n\nTechnical feasibility report (200-250 words) covering:\n1. Core screens needed (list them)\n2. Key React Native packages required\n3. Third-party API integrations needed\n4. Estimated build effort: days per phase (Research/Build/QA)\n5. Major technical risks and mitigation strategies\n6. Feasibility verdict: PROCEED / REVISIT / REJECT`,
      };

    case "NovaPRD":
      return {
        system,
        user: `${base}\n\nGenerate a concise PRD (300-350 words) covering:\n1. Problem Statement (2 sentences)\n2. User Stories (top 5, in "As a user..." format)\n3. Core Screens (3-4 screens with key UI elements)\n4. Monetization Strategy (hard paywall vs trial duration, price point)\n5. Onboarding Flow (3-step maximum)\n6. Success Metrics (installs/week, trial conversion target, D1 retention target)`,
      };

    case "VulcanExpoBuilder":
      return {
        system,
        user: `${base}\n\nEAS Build Preparation Report (200-250 words) covering:\n1. app.json key settings (name, slug, version, bundleIdentifier, icon)\n2. Required expo plugins list\n3. EAS build profile configuration (development/preview/production)\n4. Pre-build checklist (5 items)\n5. Estimated EAS cloud build time\n6. Post-build validation steps`,
      };

    case "AegisReviewer":
      return {
        system,
        user: `${base}\n\nApp Store Review Compliance Report (200-250 words) covering:\n1. Guideline risk areas for this app category\n2. Metadata compliance check (name, description, screenshots)\n3. Privacy requirements (data collection disclosures needed)\n4. In-app purchase compliance (if applicable)\n5. Top 3 most likely rejection reasons and how to prevent them\n6. Overall approval probability: HIGH / MEDIUM / LOW with reasoning`,
      };

    case "SentinelQuality":
      return {
        system,
        user: `${base}\n\nQuality Assessment Report (200-250 words) covering:\n1. Code architecture quality (0-10)\n2. UX/UI polish level (0-10)\n3. Performance profile (0-10)\n4. Monetization implementation (0-10)\n5. ASO readiness (0-10)\n6. OVERALL QUALITY SCORE: X.X/10 (weighted average)\n7. Pass/Fail verdict: PASS (≥7.5) or FAIL (<7.5)\n8. Top 3 improvements needed before App Store submission`,
      };

    case "GlyphAssets":
      return {
        system,
        user: `${base}\n\nAsset Generation Brief (200-250 words) covering:\n1. App Icon Concept: style, primary color palette (hex codes), imagery for 1024x1024\n2. Screenshot 1: Onboarding/hero screen description\n3. Screenshot 2: Core feature screen description\n4. Screenshot 3: Social proof/results screen description\n5. Screenshot 4: Premium/paywall screen description\n6. iPhone 14 Pro Max dimensions: 1290x2796px\n7. Caption text for each screenshot (max 30 chars each)`,
      };

    case "MercuryASO":
      return {
        system,
        user: `${base}\n\nApp Store Metadata Package covering:\n1. TITLE (max 30 chars): \n2. SUBTITLE (max 30 chars): \n3. KEYWORDS (max 100 chars, comma-separated): \n4. PROMOTIONAL TEXT (max 170 chars): \n5. DESCRIPTION (400-500 words, benefit-focused, with line breaks for readability)\n6. What's New text (if update): `,
      };

    case "EchoPromo":
      return {
        system,
        user: `${base}\n\nLaunch Promo Package (250-300 words) covering:\n1. PRESS RELEASE headline and opening paragraph\n2. TIKTOK HOOK #1 (hook + script outline, 15-30 seconds)\n3. TIKTOK HOOK #2 (problem/solution angle)\n4. TIKTOK HOOK #3 (social proof angle)\n5. PRODUCT HUNT tagline and first comment\n6. TWITTER/X launch thread (first 3 tweets)`,
      };

    case "PulseMarketing":
      return {
        system,
        user: `${base}\n\nUser Acquisition Plan (250-300 words) covering:\n1. Top 3 UA Channels with rationale (e.g. TikTok Ads, ASA, Meta)\n2. Budget Allocation (% split across channels for a $5K/month budget)\n3. Target CPI by channel\n4. 30-day KPIs (installs, trial starts, conversions)\n5. 60-day KPIs (revenue, D7 retention, payback period)\n6. 90-day KPIs (MRR, LTV estimate, scale threshold)\n7. Creative strategy (ad formats and messaging angles)`,
      };

    default:
      return {
        system,
        user: `${base}\n\nProcess this project for the current phase and provide a detailed report.`,
      };
  }
}
