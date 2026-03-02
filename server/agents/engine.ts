import { storage } from "../storage";
import { getAgentPrompt } from "./prompts";
import { triggerEASBuild } from "../integrations/eas";
import { publishToSnack } from "../integrations/snack";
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
            model: "moonshot-v1-8k",
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
            temperature: 0.7,
            max_tokens: 1024,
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
        // Publish to Expo Snack for instant Expo Go QR preview
        const snackUrl = await publishToSnack(freshProject);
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

        // Trigger native EAS cloud build
        const { buildId } = await triggerEASBuild(freshProject);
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
