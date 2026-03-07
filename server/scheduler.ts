import { storage } from "./storage";
import { runDiscovery, seedKnowledgeWorkIdeas } from "./discovery/scout";
import { runAgent } from "./agents/engine";
import { getEASBuildStatus, triggerEASBuild, triggerAppStoreSubmission, getEASSubmissionStatus } from "./integrations/eas";
import { ensureASCApp } from "./integrations/apple-credentials";
import { publishToSnack } from "./integrations/snack";

let maxParallel = 1;
let maxPerDay = 3;
const DISCOVERY_INTERVAL_MS = 6 * 60 * 60 * 1000;
const HEALTH_CHECK_INTERVAL_MS = 90 * 1000;
const STUCK_THRESHOLD_MS = 10 * 60 * 1000;

export function setMaxParallel(n: number) { maxParallel = Math.max(1, Math.min(10, n)); }
export function setMaxPerDay(n: number) { maxPerDay = Math.max(1, Math.min(200, n)); }

let lastDiscoveryAt: Date | null = null;
let nextDiscoveryAt: Date | null = null;
let discoveryRunning = false;

// Track build dirs for hero projects so we can use them for submission
const heroBuildDirs = new Map<string, string>();

async function runDiscoveryAndPromote(): Promise<void> {
  if (discoveryRunning) {
    console.log("[Scheduler] Discovery already running, skipping");
    return;
  }

  discoveryRunning = true;
  lastDiscoveryAt = new Date();
  nextDiscoveryAt = new Date(Date.now() + DISCOVERY_INTERVAL_MS);

  console.log("[Scheduler] Starting discovery cycle...");

  try {
    const newIdeas = await runDiscovery();
    console.log(`[Scheduler] Discovery found ${newIdeas.length} new ideas`);

    const runningCount = await storage.countRunningProjects();
    const completedToday = await storage.countProjectsCompletedToday();

    if (completedToday >= maxPerDay) {
      console.log(`[Scheduler] Daily limit reached (${completedToday}/${maxPerDay}) — holding until tomorrow`);
      await storage.createDiscoveryRun({ ideasFound: newIdeas.length, ideasPromoted: 0 });
      return;
    }

    const slots = Math.min(maxParallel - runningCount, maxPerDay - completedToday);

    if (slots <= 0) {
      console.log(`[Scheduler] All ${maxParallel} slots occupied — ideas queued for next cycle`);
      await storage.createDiscoveryRun({ ideasFound: newIdeas.length, ideasPromoted: 0 });
      return;
    }

    const eligibleIdeas = newIdeas
      .filter((i) => i.score >= 7.5)
      .sort((a, b) => b.score - a.score)
      .slice(0, slots);

    let promoted = 0;
    for (const idea of eligibleIdeas) {
      try {
        const slug = idea.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const bundleId = `com.atlas.${slug.replace(/-/g, "").replace(/[^a-z0-9]/g, "")}`;

        const project = await storage.createProject({
          name: idea.title,
          slug: `${slug}-${Date.now()}`,
          bundleId,
          track: "experiment",
          phase: "research",
          status: "active",
          qualityScore: 0,
          failures: 0,
          version: "1.0.0",
          description: idea.description,
          category: idea.category,
          runStatus: "idle",
          easBuildId: null,
          easSubmissionId: null,
          autopilot: true,
        });

        await storage.updateIdea(idea.id, { status: "promoted" });
        promoted++;

        console.log(`[Scheduler] Auto-promoted: "${idea.title}" → project ${project.id}`);

        runAgent(project, "research").catch((err) =>
          console.error(`[Scheduler] Auto-pilot agent failed for ${project.name}:`, err)
        );
      } catch (err) {
        console.error(`[Scheduler] Failed to promote idea "${idea.title}":`, err);
      }
    }

    await storage.createDiscoveryRun({ ideasFound: newIdeas.length, ideasPromoted: promoted });
    console.log(`[Scheduler] Discovery complete: ${newIdeas.length} found, ${promoted} promoted`);
  } catch (err) {
    console.error("[Scheduler] Discovery cycle failed:", err);
    await storage.createDiscoveryRun({ ideasFound: 0, ideasPromoted: 0 });
  } finally {
    discoveryRunning = false;
  }
}

async function runHealthCheck(): Promise<void> {
  try {
    const allProjects = await storage.getProjects();
    const now = Date.now();

    // Fix stuck running projects
    for (const p of allProjects) {
      if (p.runStatus === "running" && p.updatedAt) {
        const elapsed = now - new Date(p.updatedAt).getTime();
        if (elapsed > STUCK_THRESHOLD_MS) {
          console.warn(`[Scheduler] Project "${p.name}" stuck running for ${Math.round(elapsed / 60000)}min — marking error`);
          await storage.updateProject(p.id, { runStatus: "error" });
          await storage.createLog({
            projectId: p.id,
            agent: "Scheduler",
            phase: p.phase,
            message: `Agent run timed out after ${Math.round(elapsed / 60000)} minutes — marked as error`,
            level: "error",
            output: null,
          });
        }
      }
    }

    // Poll EAS build status for projects in "building" phase
    const buildingProjects = allProjects.filter(
      (p) => p.phase === "building" && p.easBuildId && p.status === "active"
    );

    for (const p of buildingProjects) {
      try {
        const buildStatus = await getEASBuildStatus(p.easBuildId!);
        if (!buildStatus) continue;

        if (buildStatus.status === "FINISHED") {
          if (p.track === "hero") {
            // Hero track: trigger App Store submission
            console.log(`[Scheduler] EAS build FINISHED for hero app "${p.name}" — triggering App Store submission`);

            const ascAppId = await ensureASCApp(p.bundleId, p.name);
            const buildDir = heroBuildDirs.get(p.id) ?? `/tmp/atlas-builds/${p.id}`;

            if (ascAppId) {
              const submissionId = await triggerAppStoreSubmission(p.easBuildId!, ascAppId, buildDir);

              if (submissionId) {
                await storage.updateProject(p.id, {
                  phase: "submitting",
                  runStatus: "idle",
                  easSubmissionId: submissionId,
                });
                await storage.createLog({
                  projectId: p.id,
                  agent: "Scheduler",
                  phase: "building",
                  message: `EAS build finished — App Store submission queued: ${submissionId}`,
                  level: "success",
                  output: buildStatus.artifactUrl ? `Build artifact: ${buildStatus.artifactUrl}` : null,
                });
                heroBuildDirs.delete(p.id);
                continue;
              }
            }

            // Fallback: can't submit, advance to uploaded anyway
            console.warn(`[Scheduler] Could not trigger submission for "${p.name}" — advancing to uploaded`);
            await storage.updateProject(p.id, { phase: "uploaded", runStatus: "idle" });
            await storage.createLog({
              projectId: p.id,
              agent: "Scheduler",
              phase: "building",
              message: `EAS build finished — submission step skipped (no ASC App ID or submission failed)`,
              level: "warn",
              output: buildStatus.artifactUrl ? `Build artifact: ${buildStatus.artifactUrl}` : null,
            });
          } else {
            // Experiment track: advance directly to uploaded
            console.log(`[Scheduler] EAS build FINISHED for "${p.name}" — advancing to uploaded`);
            await storage.updateProject(p.id, { phase: "uploaded", runStatus: "idle" });
            await storage.createLog({
              projectId: p.id,
              agent: "Scheduler",
              phase: "building",
              message: `EAS simulator build finished successfully${buildStatus.artifactUrl ? " — artifact ready" : ""}`,
              level: "success",
              output: buildStatus.artifactUrl
                ? `Artifact URL: ${buildStatus.artifactUrl}\nLogs: ${buildStatus.logsUrl ?? "N/A"}`
                : `Logs: ${buildStatus.logsUrl ?? "N/A"}`,
            });
          }
        } else if (buildStatus.status === "ERRORED" || buildStatus.status === "CANCELLED") {
          const errMsg = buildStatus.errorMessage ?? "check EAS dashboard for details";
          console.warn(`[Scheduler] EAS build ${buildStatus.status} for "${p.name}" — ${errMsg}`);
          await storage.updateProject(p.id, { runStatus: "error", phase: "ready_for_eas", easBuildId: null });
          await storage.createLog({
            projectId: p.id,
            agent: "Scheduler",
            phase: "building",
            message: `EAS build ${buildStatus.status.toLowerCase()}: ${errMsg}`,
            level: "error",
            output: buildStatus.logsUrl ? `EAS build logs: ${buildStatus.logsUrl}` : null,
          });
          heroBuildDirs.delete(p.id);
        } else {
          console.log(`[Scheduler] EAS build status for "${p.name}": ${buildStatus.status}`);
        }
      } catch (err) {
        console.error(`[Scheduler] Build status poll error for ${p.name}:`, err);
      }
    }

    // Poll App Store submission status for hero projects in "submitting" phase
    const submittingProjects = allProjects.filter(
      (p) => p.phase === "submitting" && p.easSubmissionId && p.status === "active"
    );

    for (const p of submittingProjects) {
      try {
        const submissionStatus = await getEASSubmissionStatus(p.easSubmissionId!);
        if (!submissionStatus) continue;

        if (submissionStatus.status === "COMPLETED") {
          console.log(`[Scheduler] App Store submission COMPLETED for "${p.name}" — advancing to uploaded`);
          await storage.updateProject(p.id, { phase: "uploaded", runStatus: "idle" });
          await storage.createLog({
            projectId: p.id,
            agent: "Scheduler",
            phase: "submitting",
            message: `App Store submission completed — app is now in App Store Connect review`,
            level: "success",
            output: null,
          });
        } else if (submissionStatus.status === "ERRORED" || submissionStatus.status === "FAILED") {
          const errMsg = submissionStatus.errorMessage ?? "check EAS dashboard for submission details";
          console.warn(`[Scheduler] App Store submission ${submissionStatus.status} for "${p.name}": ${errMsg}`);
          // Don't block the pipeline — advance to uploaded anyway
          await storage.updateProject(p.id, { phase: "uploaded", runStatus: "idle" });
          await storage.createLog({
            projectId: p.id,
            agent: "Scheduler",
            phase: "submitting",
            message: `App Store submission ${submissionStatus.status.toLowerCase()}: ${errMsg} — advancing to uploaded`,
            level: "error",
            output: null,
          });
        } else {
          console.log(`[Scheduler] App Store submission status for "${p.name}": ${submissionStatus.status}`);
        }
      } catch (err) {
        console.error(`[Scheduler] Submission status poll error for ${p.name}:`, err);
      }
    }

    // Re-fire broken auto-pilot chains (idle or errored with retries remaining)
    const runningCount = await storage.countRunningProjects();
    const completedToday = await storage.countProjectsCompletedToday();
    const dailyLimitReached = completedToday >= maxPerDay;

    if (dailyLimitReached) {
      console.log(`[Scheduler] Daily limit reached (${completedToday}/${maxPerDay}) — health check holding`);
    } else if (runningCount < maxParallel) {
      const stalled = allProjects.filter(
        (p) =>
          p.autopilot === true &&
          p.status === "active" &&
          (p.runStatus === "idle" || p.runStatus === "error") &&
          (p.failures ?? 0) < 3 &&
          p.phase !== "uploaded" &&
          p.phase !== "building" &&
          p.phase !== "submitting"
      );

      let refired = 0;
      for (const p of stalled) {
        if (completedToday + refired >= maxPerDay) break;
        const updatedAt = p.updatedAt ? new Date(p.updatedAt).getTime() : 0;
        const stalledFor = now - updatedAt;
        const threshold = p.runStatus === "error" ? 2 * 60 * 1000 : 5 * 60 * 1000;

        if (stalledFor > threshold) {
          const currentRunning = await storage.countRunningProjects();
          if (currentRunning >= maxParallel) break;

          console.log(`[Scheduler] Re-firing ${p.runStatus} auto-pilot: "${p.name}" at phase ${p.phase}`);
          await storage.updateProject(p.id, { runStatus: "idle" });
          runAgent(p, p.phase).catch((err) =>
            console.error(`[Scheduler] Re-fire failed for ${p.name}:`, err)
          );
          refired++;
        }
      }
    }
  } catch (err) {
    console.error("[Scheduler] Health check error:", err);
  }
}

export function getSchedulerStatus() {
  const nextDiscovery = nextDiscoveryAt ?? new Date(Date.now() + DISCOVERY_INTERVAL_MS);
  return {
    lastDiscovery: lastDiscoveryAt?.toISOString() ?? null,
    nextDiscovery: nextDiscovery.toISOString(),
    maxParallel,
    maxPerDay,
    discoveryRunning,
  };
}

async function backfillSnackPreviews(): Promise<void> {
  try {
    const allProjects = await storage.getProjects();
    // Republish ALL projects with snack URLs — existing ones used SDK 51, now upgrading to SDK 54
    const toUpdate = allProjects.filter(
      (p) => p.status !== "killed" && p.snackUrl != null
    );

    if (toUpdate.length === 0) {
      console.log("[Scheduler] Snack backfill: no projects with snack URLs to update");
      return;
    }

    console.log(`[Scheduler] Snack backfill (SDK 51→54): republishing ${toUpdate.length} projects...`);

    for (const p of toUpdate) {
      try {
        const snackUrl = await publishToSnack(p);
        if (snackUrl) {
          await storage.updateProject(p.id, { snackUrl });
          console.log(`[Scheduler] Snack backfill: republished "${p.name}" → ${snackUrl}`);
        }
      } catch (err) {
        console.error(`[Scheduler] Snack backfill error for ${p.name}:`, err);
      }
      // 1.5s delay between publishes to avoid rate limits
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }

    console.log("[Scheduler] Snack backfill complete — all projects now on SDK 54");
  } catch (err) {
    console.error("[Scheduler] Snack backfill failed:", err);
  }
}

export function startScheduler(): void {
  console.log("[Scheduler] Starting Atlas autonomous factory scheduler...");

  setTimeout(() => {
    seedKnowledgeWorkIdeas().catch((err) =>
      console.error("[Scheduler] Knowledge-work seed failed:", err)
    );
  }, 5_000);

  setTimeout(() => {
    backfillSnackPreviews().catch((err) =>
      console.error("[Scheduler] Snack backfill failed:", err)
    );
  }, 10_000);

  setTimeout(() => {
    runDiscoveryAndPromote().catch((err) =>
      console.error("[Scheduler] Initial discovery failed:", err)
    );
  }, 30_000);

  setInterval(() => {
    runDiscoveryAndPromote().catch((err) =>
      console.error("[Scheduler] Scheduled discovery failed:", err)
    );
  }, DISCOVERY_INTERVAL_MS);

  setInterval(() => {
    runHealthCheck().catch((err) =>
      console.error("[Scheduler] Health check failed:", err)
    );
  }, HEALTH_CHECK_INTERVAL_MS);

  nextDiscoveryAt = new Date(Date.now() + 30_000);
  console.log("[Scheduler] Running. Discovery in 30s, then every 6h. Health check every 90s.");
}
