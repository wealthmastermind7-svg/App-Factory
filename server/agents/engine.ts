import { storage } from "../storage";
import { getAgentPrompt } from "./prompts";
import { triggerEASBuild } from "../integrations/eas";
import { publishToSnack } from "../integrations/snack";
import { generatePremiumAppCode } from "../integrations/app-template";
import { syncRevenueCatMetrics, createRevenueCatApp } from "../integrations/revenuecat";
import { uploadASCMetadata, findOrCreateASCApp } from "../integrations/asc";
import type { Project } from "@shared/schema";
import { PHASES } from "@shared/schema";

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

const CAT_CODE_THEMES: Record<string, string> = {
  finance: "deep purple accent (#7C3AED) on very dark background (#060412). Show a large balance hero like '$12,480', recent transaction list with income/expense coloring, and budget breakdown with progress bars.",
  health: "emerald green accent (#10B981) on very dark background (#021008). Show a 'Day 12 Streak' hero, a toggleable daily habits checklist, and weekly wellness stats with progress bars.",
  productivity: "blue accent (#3B82F6) on very dark background (#030810). Show tasks done today as a large number hero, a toggleable task list with priority labels, and project progress bars.",
  education: "pink accent (#EC4899) on very dark background (#09030F). Show course progress percentage as hero, active courses list with lesson counts, and topic categories with progress bars.",
  travel: "sky blue accent (#0EA5E9) on very dark background (#00080F). Show countries visited as hero number, a travel log with destinations and dates, and top destinations to explore with ratings.",
  social: "orange accent (#F97316) on very dark background (#0F0402). Show follower count as large hero, recent activity feed with interaction types, and trending topics with post counts.",
  lifestyle: "violet accent (#A855F7) on very dark background (#08030F). Show a daily score hero, activity checklist, and weekly lifestyle stats with progress bars.",
  utilities: "cyan accent (#22D3EE) on very dark background (#030303). Show a feature overview hero, interactive tool cards, and usage analytics with progress bars.",
};

async function generateAIAppCode(project: Project): Promise<string | null> {
  if (!MOONSHOT_KEY) return null;

  const cat = (project.category ?? "utilities").toLowerCase();
  const themeGuide = CAT_CODE_THEMES[cat] ?? CAT_CODE_THEMES.utilities;

  const systemPrompt = `You are an expert React Native developer building premium App Store apps. Output only clean, complete React Native source code with no markdown fences, no explanations, and no TypeScript type annotations.`;

  const userPrompt = `Generate a complete, premium, fully-functional React Native App.tsx file.

App Name: "${project.name}"
Category: ${project.category ?? "utilities"}
Description: ${(project.description ?? "").slice(0, 200)}
Design: Use ${themeGuide}

STRICT REQUIREMENTS:
1. IMPORTS — only these, nothing else:
   import { useState } from 'react';
   import { View, Text, TouchableOpacity, ScrollView, SafeAreaView, Dimensions } from 'react-native';
   import { StatusBar } from 'expo-status-bar';

2. THREE TABS via bottom tab bar:
   Tab 1 (Home): Giant hero number/metric (fontSize 72, fontWeight '800', letterSpacing -3) with uppercase category label above and positive sub-label below. Then TWO action buttons side-by-side. Then a labelled list of 5 interactive items — each item has icon in rounded square, title, detail text, and a value on the right. Tapping an item toggles a highlighted state (uses useState).
   Tab 2 (Explore): 40px bold section title, subtitle, list of 5 cards each with icon in square, title, subtitle, percentage number, and filled progress bar (use inline View width percentage string).
   Tab 3 (Profile): Centered avatar (large rounded View with emoji), 26px user name, "PRO MEMBER" pill badge, row of 3 stat cards (value + label), then 5 menu rows with icon square, title, sub-label, right arrow.

3. HEADER BAR: App name in 22px bold on left, "PRO" pill badge in accent on right. Thin bottom border.

4. DESIGN: Theme colors in a var T object. Cards with borderRadius 18-20, border rgba(255,255,255,0.04). Surface colors slightly lighter than background.

5. CODE STYLE: Use var T = {...} for theme. Use regular var for data arrays. Use function components. No TypeScript. No const/let — use var for all data, useState hooks are fine with destructuring. Use function() for event handlers. No external libraries.

6. BOTTOM TAB BAR: Each tab has icon (unicode symbol like ⊹ ◈ ◎) and label text. Active tab shows icon on accent-tinted rounded background. Icons and labels change color based on active state.

Output ONLY the complete App.tsx source code starting with "import { useState }".`;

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
        model: "kimi-for-coding",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.25,
        max_tokens: 4096,
      }),
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errText = await response.text();
      console.error(`[Engine] kimi-for-coding codegen error ${response.status}: ${errText}`);
      return null;
    }

    const data = await response.json() as { choices: { message: { content: string } }[] };
    let code = data.choices?.[0]?.message?.content ?? "";

    code = code.replace(/^```(?:jsx?|tsx?|javascript|typescript)?\n?/m, "").replace(/\n?```\s*$/m, "").trim();

    if (code.includes("import") && code.includes("export default")) {
      console.log(`[Engine] kimi-for-coding generated ${code.length} chars of app code for "${project.name}"`);
      return code;
    }

    console.warn(`[Engine] kimi-for-coding output invalid for "${project.name}", falling back to template`);
    return null;
  } catch (err) {
    clearTimeout(timeoutId);
    console.error(`[Engine] generateAIAppCode error for "${project.name}":`, err);
    return null;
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
      const { system, user } = getAgentPrompt(agentName, project);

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
            model: "kimi-for-coding",
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
            temperature: 0.7,
            max_tokens: 2048,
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
        // Generate premium AI-powered app code via kimi-for-coding
        console.log(`[Engine] Generating premium app code for "${freshProject.name}" via kimi-for-coding...`);
        const aiAppCode = await generateAIAppCode(freshProject);
        const appCode = aiAppCode ?? generatePremiumAppCode(freshProject);
        if (aiAppCode) {
          await storage.createLog({
            projectId: project.id,
            agent: "VulcanExpoBuilder",
            phase: "ready_for_eas",
            message: `kimi-for-coding generated ${aiAppCode.length} chars of premium React Native code`,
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
