import type { Project } from "@shared/schema";

export function getAgentPrompt(agent: string, project: Project): { system: string; user: string } {
  const base = `App: "${project.name}" | Bundle: ${project.bundleId} | Category: ${project.category ?? "productivity"} | Track: ${project.track} | Description: ${project.description ?? "Not specified"}`;

  switch (agent) {
    case "OrionResearch":
      return {
        system: "You are OrionResearch, a market research specialist for mobile apps. You analyze App Store competition, estimate TAM, and identify keyword opportunities. Be concise and data-driven.",
        user: `${base}\n\nConduct a market research brief (200-250 words) covering:\n1. Top 3 competitor apps with ratings and estimated monthly downloads\n2. Total Addressable Market estimate\n3. Top 5 App Store keyword opportunities\n4. Key differentiators to exploit\n5. Go/No-Go recommendation with reasoning`,
      };

    case "VegaValidation":
      return {
        system: "You are VegaValidation, a product validation specialist. You assess market demand and validate app concepts against real data. Be precise and decisive.",
        user: `${base}\n\nValidate this app concept (200-250 words) covering:\n1. Market demand signals (search trends, competitor traction)\n2. Target user persona (age, behavior, pain points)\n3. Monetization viability (willingness to pay assessment)\n4. Top 3 risks to watch\n5. Clear GO or NO-GO verdict with confidence level (0-100%)`,
      };

    case "TitanFeasibility":
      return {
        system: "You are TitanFeasibility, a technical architect specializing in Expo/React Native. You assess build complexity and resource requirements.",
        user: `${base}\n\nTechnical feasibility report (200-250 words) covering:\n1. Core screens needed (list them)\n2. Key React Native packages required\n3. Third-party API integrations needed\n4. Estimated build effort: days per phase (Research/Build/QA)\n5. Major technical risks and mitigation strategies\n6. Feasibility verdict: PROCEED / REVISIT / REJECT`,
      };

    case "NovaPRD":
      return {
        system: "You are NovaPRD, a product manager generating detailed product requirements. You write clear, actionable PRDs for React Native apps.",
        user: `${base}\n\nGenerate a concise PRD (300-350 words) covering:\n1. Problem Statement (2 sentences)\n2. User Stories (top 5, in "As a user..." format)\n3. Core Screens (3-4 screens with key UI elements)\n4. Monetization Strategy (hard paywall vs trial duration, price point)\n5. Onboarding Flow (3-step maximum)\n6. Success Metrics (installs/week, trial conversion target, D1 retention target)`,
      };

    case "VulcanExpoBuilder":
      return {
        system: "You are VulcanExpoBuilder, an Expo/EAS build engineer. You prepare app configurations and EAS cloud build setups.",
        user: `${base}\n\nEAS Build Preparation Report (200-250 words) covering:\n1. app.json key settings (name, slug, version, bundleIdentifier, icon)\n2. Required expo plugins list\n3. EAS build profile configuration (development/preview/production)\n4. Pre-build checklist (5 items)\n5. Estimated EAS cloud build time\n6. Post-build validation steps`,
      };

    case "AegisReviewer":
      return {
        system: "You are AegisReviewer, an App Store review guidelines expert. You flag potential rejection reasons and ensure compliance before submission.",
        user: `${base}\n\nApp Store Review Compliance Report (200-250 words) covering:\n1. Guideline risk areas for this app category\n2. Metadata compliance check (name, description, screenshots)\n3. Privacy requirements (data collection disclosures needed)\n4. In-app purchase compliance (if applicable)\n5. Top 3 most likely rejection reasons and how to prevent them\n6. Overall approval probability: HIGH / MEDIUM / LOW with reasoning`,
      };

    case "SentinelQuality":
      return {
        system: "You are SentinelQuality, a quality assurance agent for React Native apps. You score apps on a 0-10 scale based on multiple quality dimensions. You MUST include a score in the format 'X.X/10' in your response.",
        user: `${base}\n\nQuality Assessment Report (200-250 words) covering:\n1. Code architecture quality (0-10)\n2. UX/UI polish level (0-10)\n3. Performance profile (0-10)\n4. Monetization implementation (0-10)\n5. ASO readiness (0-10)\n6. OVERALL QUALITY SCORE: X.X/10 (weighted average)\n7. Pass/Fail verdict: PASS (≥7.5) or FAIL (<7.5)\n8. Top 3 improvements needed before App Store submission`,
      };

    case "GlyphAssets":
      return {
        system: "You are GlyphAssets, a creative director specializing in App Store visual assets. You generate detailed briefs for app icons and screenshots.",
        user: `${base}\n\nAsset Generation Brief (200-250 words) covering:\n1. App Icon Concept: style, primary color palette (hex codes), imagery for 1024x1024\n2. Screenshot 1: Onboarding/hero screen description\n3. Screenshot 2: Core feature screen description\n4. Screenshot 3: Social proof/results screen description\n5. Screenshot 4: Premium/paywall screen description\n6. iPhone 14 Pro Max dimensions: 1290x2796px\n7. Caption text for each screenshot (max 30 chars each)`,
      };

    case "MercuryASO":
      return {
        system: "You are MercuryASO, an App Store Optimization expert. You write compelling metadata that maximizes discoverability and conversion.",
        user: `${base}\n\nApp Store Metadata Package covering:\n1. TITLE (max 30 chars): \n2. SUBTITLE (max 30 chars): \n3. KEYWORDS (max 100 chars, comma-separated): \n4. PROMOTIONAL TEXT (max 170 chars): \n5. DESCRIPTION (400-500 words, benefit-focused, with line breaks for readability)\n6. What's New text (if update): `,
      };

    case "EchoPromo":
      return {
        system: "You are EchoPromo, a promotional copywriter specializing in mobile app launches. You create viral content for social media and press.",
        user: `${base}\n\nLaunch Promo Package (250-300 words) covering:\n1. PRESS RELEASE headline and opening paragraph\n2. TIKTOK HOOK #1 (hook + script outline, 15-30 seconds)\n3. TIKTOK HOOK #2 (problem/solution angle)\n4. TIKTOK HOOK #3 (social proof angle)\n5. PRODUCT HUNT tagline and first comment\n6. TWITTER/X launch thread (first 3 tweets)`,
      };

    case "PulseMarketing":
      return {
        system: "You are PulseMarketing, a growth marketing strategist for mobile apps. You build data-driven user acquisition plans with clear KPIs.",
        user: `${base}\n\nUser Acquisition Plan (250-300 words) covering:\n1. Top 3 UA Channels with rationale (e.g. TikTok Ads, ASA, Meta)\n2. Budget Allocation (% split across channels for a $5K/month budget)\n3. Target CPI by channel\n4. 30-day KPIs (installs, trial starts, conversions)\n5. 60-day KPIs (revenue, D7 retention, payback period)\n6. 90-day KPIs (MRR, LTV estimate, scale threshold)\n7. Creative strategy (ad formats and messaging angles)`,
      };

    default:
      return {
        system: "You are an AI agent in the Atlas app factory pipeline.",
        user: `${base}\n\nProcess this project for the current phase and provide a detailed report.`,
      };
  }
}
