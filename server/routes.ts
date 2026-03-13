import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import { PHASES, AGENTS } from "@shared/schema";
import { runAgent, runStitchCodegen } from "./agents/engine";
import { generateReplitLink, buildReplitPrompt } from "./integrations/replit-link";
import { generateStitchScreens } from "./integrations/stitch-design";
import { generateGeminiDesignSpec, parseGeminiSpec } from "./integrations/gemini-design";
import { getEASBuildStatus } from "./integrations/eas";
import { syncRevenueCatMetrics, setupRevenueCatCatalog } from "./integrations/revenuecat";
import { submitForASCReview, setupASCMonetization, uploadASCScreenshots } from "./integrations/asc";
import sharp from "sharp";
import { composeScreenshots, TEMPLATE_NAMES, STYLE_PACKS, type StylePack, type ComposedScreenshot } from "./integrations/screenshot-composer";
import { generateScreenshotCaptions, selectScreensForMarketing, type ScreenshotInput } from "./integrations/screenshot-captions";
import { getSchedulerStatus, setMaxPerDay, setMaxParallel } from "./scheduler";

// ─── Preview cache: full-res composed screenshots cached in memory per project ─
// Entries expire after 60 minutes — user must re-compose if too slow to upload.
interface PreviewCacheEntry {
  screenshots: ComposedScreenshot[];
  timestamp: number;
}
const previewCache = new Map<string, PreviewCacheEntry>();
const PREVIEW_TTL_MS = 60 * 60 * 1000; // 60 minutes

function purgeExpiredPreviews() {
  const now = Date.now();
  Array.from(previewCache.entries()).forEach(([key, entry]) => {
    if (now - entry.timestamp > PREVIEW_TTL_MS) previewCache.delete(key);
  });
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function toBundleId(slug: string): string {
  return `com.atlas.${slug.replace(/-/g, "").replace(/[^a-z0-9]/g, "")}`;
}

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

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // ── Projects ──────────────────────────────────────────────
  app.get("/api/projects", async (req, res) => {
    try {
      res.json(await storage.getProjects());
    } catch {
      res.status(500).json({ error: "Failed to get projects" });
    }
  });

  app.get("/api/projects/:slug", async (req, res) => {
    try {
      const p = await storage.getProjectBySlug(req.params.slug);
      if (!p) return res.status(404).json({ error: "Not found" });
      res.json(p);
    } catch {
      res.status(500).json({ error: "Failed to get project" });
    }
  });

  app.post("/api/projects", async (req, res) => {
    const schema = z.object({
      name: z.string().min(2),
      description: z.string().optional(),
      category: z.string().min(1),
      track: z.enum(["experiment", "portfolio"]),
      autopilot: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

    const { name, description, category, track, autopilot } = parsed.data;
    const slug = slugify(name) + "-" + Math.random().toString(36).slice(2, 6);
    const bundleId = toBundleId(slug);

    try {
      const project = await storage.createProject({
        name,
        slug,
        bundleId,
        track,
        phase: "research",
        status: "active",
        qualityScore: 0,
        failures: 0,
        version: "1.0.0",
        description: description ?? null,
        category: category ?? null,
        runStatus: "idle",
        easBuildId: null,
        autopilot: autopilot !== false,
      });

      await storage.createOrUpdateMetrics({
        projectId: project.id,
        installs: 0,
        trialConversion: 0,
        retentionDay1: 0,
        retentionDay7: 0,
        revenue: 0,
      });

      res.status(201).json(project);

      runAgent(project, "research").catch((err) =>
        console.error("[Routes] runAgent(research) failed:", err)
      );
    } catch {
      res.status(500).json({ error: "Failed to create project" });
    }
  });

  app.patch("/api/projects/:id", async (req, res) => {
    const schema = z.object({
      autopilot: z.boolean().optional(),
      name: z.string().optional(),
      description: z.string().optional(),
      track: z.enum(["experiment", "portfolio"]).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

    try {
      const p = await storage.updateProject(req.params.id, parsed.data);
      if (!p) return res.status(404).json({ error: "Not found" });
      res.json(p);
    } catch {
      res.status(500).json({ error: "Failed to update project" });
    }
  });

  app.delete("/api/projects/:id", async (req, res) => {
    try {
      const p = await storage.getProjectById(req.params.id);
      if (!p) return res.status(404).json({ error: "Not found" });
      await storage.deleteProject(req.params.id);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Failed to delete project" });
    }
  });

  app.post("/api/projects/:id/kill", async (req, res) => {
    try {
      const p = await storage.updateProject(req.params.id, { status: "killed", autopilot: false });
      if (!p) return res.status(404).json({ error: "Not found" });
      await storage.createLog({
        projectId: req.params.id,
        agent: "SentinelQuality",
        phase: p.phase,
        message: "Project killed — failed to meet quality or performance thresholds.",
        level: "error",
        output: null,
      });
      res.json(p);
    } catch {
      res.status(500).json({ error: "Failed to kill project" });
    }
  });

  app.post("/api/projects/:id/promote", async (req, res) => {
    try {
      const p = await storage.updateProject(req.params.id, { track: "portfolio", phase: "prd" });
      if (!p) return res.status(404).json({ error: "Not found" });
      await storage.createLog({
        projectId: req.params.id,
        agent: "VegaValidation",
        phase: "prd",
        message: "Project promoted to portfolio track. Rebuilding polished version from PRD phase.",
        level: "success",
        output: null,
      });
      res.json(p);
    } catch {
      res.status(500).json({ error: "Failed to promote project" });
    }
  });

  app.post("/api/projects/:id/advance", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      const currentIdx = PHASES.indexOf(project.phase as typeof PHASES[number]);
      if (currentIdx < 0 || currentIdx >= PHASES.length - 1) {
        return res.status(400).json({ error: "Already at final phase" });
      }

      const nextPhase = PHASES[currentIdx + 1];
      const updated = await storage.updateProject(req.params.id, { phase: nextPhase });

      res.json(updated);

      if (updated) {
        runAgent(updated, nextPhase).catch((err) =>
          console.error(`[Routes] runAgent(${nextPhase}) failed:`, err)
        );
      }
    } catch {
      res.status(500).json({ error: "Failed to advance phase" });
    }
  });

  // Lightweight status polling endpoint
  app.get("/api/projects/:id/status", async (req, res) => {
    try {
      const p = await storage.getProjectById(req.params.id);
      if (!p) return res.status(404).json({ error: "Not found" });
      res.json({ id: p.id, runStatus: p.runStatus, phase: p.phase, qualityScore: p.qualityScore, autopilot: p.autopilot });
    } catch {
      res.status(500).json({ error: "Failed to get status" });
    }
  });

  // EAS build status
  app.get("/api/projects/:id/build-status", async (req, res) => {
    try {
      const p = await storage.getProjectById(req.params.id);
      if (!p) return res.status(404).json({ error: "Not found" });
      if (!p.easBuildId) return res.json({ status: "no_build", message: "No EAS build triggered yet" });

      const status = await getEASBuildStatus(p.easBuildId);
      if (!status) return res.json({ status: "unknown", buildId: p.easBuildId });

      res.json({ ...status, buildId: p.easBuildId });
    } catch {
      res.status(500).json({ error: "Failed to get build status" });
    }
  });

  // Manually trigger MercuryASO agent with optional ASC bundle ID override
  app.post("/api/projects/:id/run-aso", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      const { ascBundleId } = req.body ?? {};

      if (ascBundleId && typeof ascBundleId === "string") {
        await storage.updateProject(project.id, { ascBundleId } as any);
      }

      const fresh = (await storage.getProjectById(project.id))!;

      res.json({ ok: true, message: "MercuryASO agent started — metadata will be generated and uploaded to App Store Connect" });

      runAgent(fresh, "aso").catch((err) =>
        console.error("[Routes] run-aso failed:", err)
      );
    } catch {
      res.status(500).json({ error: "Failed to trigger MercuryASO" });
    }
  });

  // Setup monetization: ASC subscriptions + RevenueCat product catalog
  app.post("/api/projects/:id/setup-monetization", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      const { ascBundleId } = req.body ?? {};
      if (ascBundleId && typeof ascBundleId === "string") {
        await storage.updateProject(project.id, { ascBundleId } as any);
      }
      const fresh = (await storage.getProjectById(project.id))!;

      await storage.createLog({
        projectId: project.id,
        agent: "MercuryASO",
        phase: "aso",
        message: "Starting monetization setup — App Store Connect subscriptions + RevenueCat catalog",
        level: "info",
        output: null,
      });

      // ── Step 1: App Store Connect subscriptions ──────────────────────────
      const ascResult = await setupASCMonetization(fresh, ascBundleId);

      await storage.createLog({
        projectId: project.id,
        agent: "MercuryASO",
        phase: "aso",
        message: ascResult.ok
          ? `ASC subscriptions created: ${ascResult.monthlyProductId} + ${ascResult.annualProductId}`
          : `ASC monetization note: ${ascResult.message}`,
        level: ascResult.ok ? "success" : "warn",
        output: ascResult.ok ? JSON.stringify({
          subscriptionGroupId: ascResult.subscriptionGroupId,
          monthlyProductId: ascResult.monthlyProductId,
          annualProductId: ascResult.annualProductId,
        }) : null,
      });

      const monthlyId = ascResult.monthlyProductId ?? `${(ascBundleId || fresh.bundleId)}.premium.monthly`;
      const annualId = ascResult.annualProductId ?? `${(ascBundleId || fresh.bundleId)}.premium.annual`;

      // ── Step 2: RevenueCat product catalog ──────────────────────────────
      const rcResult = await setupRevenueCatCatalog(fresh, monthlyId, annualId);

      if (rcResult.ok && rcResult.offeringKey) {
        await storage.updateProject(project.id, { rcOfferingKey: rcResult.offeringKey } as any);
      }

      await storage.createLog({
        projectId: project.id,
        agent: "MercuryASO",
        phase: "aso",
        message: rcResult.ok
          ? `RevenueCat catalog ready: offering=${rcResult.offeringKey}, entitlement=${rcResult.entitlementId}`
          : `RevenueCat note: ${rcResult.message}`,
        level: rcResult.ok ? "success" : "warn",
        output: rcResult.ok ? JSON.stringify({
          entitlementId: rcResult.entitlementId,
          offeringId: rcResult.offeringId,
          offeringKey: rcResult.offeringKey,
        }) : null,
      });

      res.json({
        ok: ascResult.ok || rcResult.ok,
        asc: {
          ok: ascResult.ok,
          subscriptionGroupId: ascResult.subscriptionGroupId,
          monthlyProductId: monthlyId,
          annualProductId: annualId,
          message: ascResult.message,
        },
        revenuecat: {
          ok: rcResult.ok,
          entitlementId: rcResult.entitlementId,
          offeringId: rcResult.offeringId,
          offeringKey: rcResult.offeringKey,
          message: rcResult.message,
        },
      });
    } catch (err) {
      console.error("[Routes] setup-monetization failed:", err);
      res.status(500).json({ error: "Monetization setup failed" });
    }
  });

  // Preview AI-generated captions (no image composition, no upload)
  app.post("/api/projects/:id/preview-captions", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      let screenshotInputs: ScreenshotInput[] = [];
      try {
        screenshotInputs = JSON.parse((project as any).stitchScreenshots ?? "[]");
      } catch {
        return res.status(400).json({ error: "No screenshots found for this project." });
      }
      if (screenshotInputs.length === 0) {
        return res.status(400).json({ error: "No screenshots found. Run the design pipeline first." });
      }

      const marketingScreens = await selectScreensForMarketing(
        screenshotInputs,
        project.name,
        project.description ?? "",
        project.category ?? "utilities",
      );

      const logs = await storage.getLogs(project.id);
      const asoLog = logs.find((l) => l.agent === "MercuryASO" && l.output?.includes("TITLE:"));
      let appTitle = project.name;
      let appSubtitle = "";
      if (asoLog?.output) {
        const titleMatch = asoLog.output.match(/TITLE:\s*(.+)/i);
        const subtitleMatch = asoLog.output.match(/SUBTITLE:\s*(.+)/i);
        if (titleMatch) appTitle = titleMatch[1].trim().slice(0, 30);
        if (subtitleMatch) appSubtitle = subtitleMatch[1].trim().slice(0, 30);
      }

      const captions = await generateScreenshotCaptions(
        project.name,
        project.description ?? "",
        project.category ?? "utilities",
        marketingScreens,
        appTitle,
        appSubtitle,
      );

      return res.json({
        appTitle,
        appSubtitle,
        captions,
        screenTitles: marketingScreens.map((s) => s.title),
        screenCount: marketingScreens.length,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[Routes] preview-captions failed:", msg);
      return res.status(500).json({ error: msg });
    }
  });

  // Compose screenshots for visual preview — returns base64 thumbnails, caches full-res in memory
  app.post("/api/projects/:id/compose-preview", async (req, res) => {
    try {
      purgeExpiredPreviews();
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      const { captions: captionsOverride, packIndex } = req.body as { captions?: string[]; packIndex?: number };

      let screenshotInputs: ScreenshotInput[] = [];
      try {
        screenshotInputs = JSON.parse((project as any).stitchScreenshots ?? "[]");
      } catch {
        return res.status(400).json({ error: "No screenshots found for this project. Run the design pipeline first." });
      }
      if (screenshotInputs.length === 0) {
        return res.status(400).json({ error: "No screenshots found. Run the design pipeline first." });
      }

      const marketingScreens = await selectScreensForMarketing(
        screenshotInputs,
        project.name,
        project.description ?? "",
        project.category ?? "utilities",
      );

      const logs = await storage.getLogs(project.id);
      const asoLog = logs.find((l) => l.agent === "MercuryASO" && l.output?.includes("TITLE:"));
      let appTitle = project.name;
      let appSubtitle = "";
      if (asoLog?.output) {
        const titleMatch = asoLog.output.match(/TITLE:\s*(.+)/i);
        const subtitleMatch = asoLog.output.match(/SUBTITLE:\s*(.+)/i);
        if (titleMatch) appTitle = titleMatch[1].trim().slice(0, 30);
        if (subtitleMatch) appSubtitle = subtitleMatch[1].trim().slice(0, 30);
      }

      const captions = (captionsOverride && captionsOverride.length > 0)
        ? captionsOverride
        : await generateScreenshotCaptions(
          project.name,
          project.description ?? "",
          project.category ?? "utilities",
          marketingScreens,
          appTitle,
          appSubtitle,
        );

      const composed = await composeScreenshots(
        marketingScreens,
        appTitle,
        appSubtitle,
        project.category ?? "utilities",
        captions,
        packIndex,
      );

      // Cache full-res buffers
      const previewId = `${project.id}_${Date.now()}`;
      previewCache.set(project.id, { screenshots: composed, timestamp: Date.now() });

      // Downscale to ~25% for fast browser transfer (≈310×672px)
      const THUMB_W = 310;
      const previews = await Promise.all(
        composed.map(async (shot, index) => {
          const thumb = await sharp(shot.buffer)
            .resize(THUMB_W, null, { fit: "contain" })
            .jpeg({ quality: 82 })
            .toBuffer();
          return {
            dataUrl: `data:image/jpeg;base64,${thumb.toString("base64")}`,
            fileName: shot.fileName,
            index,
          };
        })
      );

      return res.json({ previewId, previews, composedCount: composed.length });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[Routes] compose-preview failed:", msg);
      return res.status(500).json({ error: msg });
    }
  });

  // Preview all templates using the first screenshot from the project
  // Returns array of { index, name, dataUrl } thumbnails for the template picker
  app.get("/api/projects/:id/template-previews", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      let screenshotInputs: ScreenshotInput[] = [];
      try {
        screenshotInputs = JSON.parse((project as any).stitchScreenshots ?? "[]");
      } catch { }
      if (screenshotInputs.length === 0) {
        return res.status(400).json({ error: "No screenshots available. Run the design pipeline first." });
      }

      // Use up to 4 screens so dual-phone templates have variety
      const previewScreens = screenshotInputs.slice(0, Math.min(4, screenshotInputs.length));
      const THUMB_W = 280;
      const CONCURRENCY = 3; // render 3 packs at a time

      const logs = await storage.getLogs(project.id);
      const asoLog = logs.find((l) => l.agent === "MercuryASO" && l.output?.includes("TITLE:"));
      let appTitle = project.name;
      if (asoLog?.output) {
        const m = asoLog.output.match(/TITLE:\s*(.+)/i);
        if (m) appTitle = m[1].trim().slice(0, 30);
      }

      // Sample captions for positions 0-2 in each pack preview
      const sampleCaptions = ["Get started today", "Stay organised", "Work smarter"];

      // For each pack, render 3 screenshots using the first 3 template indices in the sequence
      const packResults: { index: number; name: string; description: string; thumbnails: (string | null)[] }[] = [];

      for (let batch = 0; batch < STYLE_PACKS.length; batch += CONCURRENCY) {
        const packSlice = STYLE_PACKS.slice(batch, batch + CONCURRENCY);
        const batchResults = await Promise.all(
          packSlice.map(async (pack, j) => {
            const packIdx = batch + j;
            // Render 3 screenshots using positions 0, 1, 2 of the pack's sequence
            const thumbPromises = [0, 1, 2].map(async (pos) => {
              try {
                const screens = previewScreens.slice(pos, pos + 2);
                const actualScreens = screens.length > 0 ? screens : previewScreens.slice(0, 1);
                const [composed] = await composeScreenshots(
                  actualScreens,
                  appTitle,
                  "",
                  project.category ?? "utilities",
                  [sampleCaptions[pos]],
                  packIdx,
                );
                const thumb = await sharp(composed.buffer)
                  .resize(THUMB_W, null, { fit: "contain" })
                  .jpeg({ quality: 70 })
                  .toBuffer();
                return `data:image/jpeg;base64,${thumb.toString("base64")}`;
              } catch (err) {
                console.warn(`[StylePacks] Pack ${packIdx} pos ${pos} failed:`, err);
                return null;
              }
            });
            const thumbnails = await Promise.all(thumbPromises);
            return { index: packIdx, name: pack.name, description: pack.description, thumbnails };
          }),
        );
        packResults.push(...batchResults);
      }

      return res.json({ packs: packResults });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[Routes] template-previews failed:", msg);
      return res.status(500).json({ error: msg });
    }
  });

  // Upload cached composed screenshots to App Store Connect
  app.post("/api/projects/:id/upload-previewed", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      const { previewId, ascBundleId } = req.body as { previewId?: string; ascBundleId?: string };

      const cached = previewCache.get(project.id);
      const isExpired = !cached || (Date.now() - cached.timestamp > PREVIEW_TTL_MS);

      if (isExpired) {
        previewCache.delete(project.id);
        return res.status(410).json({
          expired: true,
          message: "Preview expired — please re-compose your screenshots.",
        });
      }

      if (ascBundleId && ascBundleId !== (project as any).ascBundleId) {
        await storage.updateProject(project.id, { ascBundleId } as any);
      }

      await storage.createLog({
        projectId: project.id,
        agent: "MercuryASO",
        phase: "aso",
        level: "info",
        message: "Uploading to ASC",
        output: `Uploading ${cached.screenshots.length} composed screenshots to App Store Connect…`,
      });

      const uploadResult = await uploadASCScreenshots(project, cached.screenshots, ascBundleId);
      previewCache.delete(project.id);

      await storage.createLog({
        projectId: project.id,
        agent: "MercuryASO",
        phase: "aso",
        level: uploadResult.ok ? "success" : "warn",
        message: uploadResult.ok ? "Screenshots uploaded" : "Screenshots note",
        output: uploadResult.message ?? `Uploaded ${uploadResult.uploadedCount} screenshots`,
      });

      return res.json({
        ok: uploadResult.ok,
        composedCount: cached.screenshots.length,
        uploadedCount: uploadResult.uploadedCount,
        screenshotSetId: uploadResult.screenshotSetId,
        message: uploadResult.message,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[Routes] upload-previewed failed:", msg);
      return res.status(500).json({ error: msg });
    }
  });

  // Compose app mockups into App Store screenshots and upload to ASC
  app.post("/api/projects/:id/generate-screenshots", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      const { ascBundleId, captionsOverride } = req.body as { ascBundleId?: string; captionsOverride?: string[] };

      if (ascBundleId && ascBundleId !== (project as any).ascBundleId) {
        await storage.updateProject(project.id, { ascBundleId } as any);
      }

      let screenshotInputs: ScreenshotInput[] = [];
      try {
        screenshotInputs = JSON.parse((project as any).stitchScreenshots ?? "[]");
      } catch {
        return res.status(400).json({ error: "No Stitch screenshots found for this project. Generate the app first." });
      }

      if (screenshotInputs.length === 0) {
        return res.status(400).json({ error: "No Stitch screenshots found. Run the Stitch pipeline first." });
      }

      // Select best ≤10 screens for marketing via Gemini
      const marketingScreens = await selectScreensForMarketing(
        screenshotInputs,
        project.name,
        project.description ?? "",
        project.category ?? "utilities",
      );

      await storage.createLog({
        projectId: project.id,
        agent: "MercuryASO",
        phase: "aso",
        level: "info",
        message: "Composing screenshots",
        output: `Selected ${marketingScreens.length} of ${screenshotInputs.length} screens for marketing. Composing App Store screenshots (1242×2688, iPhone 6.5")…`,
      });

      const logs = await storage.getLogs(project.id);
      const asoLog = logs.find((l) => l.agent === "MercuryASO" && l.output?.includes("TITLE:"));
      let appTitle = project.name;
      let appSubtitle = "";
      if (asoLog?.output) {
        const titleMatch = asoLog.output.match(/TITLE:\s*(.+)/i);
        const subtitleMatch = asoLog.output.match(/SUBTITLE:\s*(.+)/i);
        if (titleMatch) appTitle = titleMatch[1].trim().slice(0, 30);
        if (subtitleMatch) appSubtitle = subtitleMatch[1].trim().slice(0, 30);
      }

      const captions = (captionsOverride && captionsOverride.length > 0)
        ? captionsOverride
        : await generateScreenshotCaptions(
          project.name,
          project.description ?? "",
          project.category ?? "utilities",
          marketingScreens,
          appTitle,
          appSubtitle,
        );

      const composed = await composeScreenshots(
        marketingScreens,
        appTitle,
        appSubtitle,
        project.category ?? "utilities",
        captions,
      );

      await storage.createLog({
        projectId: project.id,
        agent: "MercuryASO",
        phase: "aso",
        level: "info",
        message: "Uploading to ASC",
        output: `Composed ${composed.length} screenshots. Uploading to App Store Connect…`,
      });

      const uploadResult = await uploadASCScreenshots(project, composed, ascBundleId);

      await storage.createLog({
        projectId: project.id,
        agent: "MercuryASO",
        phase: "aso",
        level: uploadResult.ok ? "success" : "warn",
        message: uploadResult.ok ? "Screenshots uploaded" : "Screenshots note",
        output: uploadResult.message ?? `Uploaded ${uploadResult.uploadedCount} screenshots`,
      });

      return res.json({
        ok: uploadResult.ok,
        composedCount: composed.length,
        uploadedCount: uploadResult.uploadedCount,
        screenshotSetId: uploadResult.screenshotSetId,
        message: uploadResult.message,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[Routes] generate-screenshots failed:", msg);
      return res.status(500).json({ error: msg });
    }
  });

  // Submit for App Store Review (real ASC API)
  app.post("/api/projects/:id/submit-review", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      const result = await submitForASCReview(project);

      await storage.createLog({
        projectId: req.params.id,
        agent: "MercuryASO",
        phase: "uploaded",
        message: result.ok
          ? "App submitted for App Store review. Awaiting Apple review team."
          : `Submission attempt: ${result.message}`,
        level: result.ok ? "success" : "warn",
        output: null,
      });

      res.json({ ok: result.ok, message: result.message });
    } catch {
      res.status(500).json({ error: "Failed to submit for review" });
    }
  });

  // Sync metrics from RevenueCat
  app.post("/api/projects/:id/sync-metrics", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      const result = await syncRevenueCatMetrics(project);

      if (!result) {
        return res.json({ ok: false, message: "RevenueCat sync unavailable — check REVENUECAT_API_KEY" });
      }

      await storage.createLog({
        projectId: project.id,
        agent: "PulseMarketing",
        phase: project.phase,
        message: `RevenueCat metrics synced: ${result.installs} active subs, $${result.revenue} revenue, ${result.trialConversion}% trial conversion`,
        level: "info",
        output: null,
      });

      res.json({ ok: true, ...result });
    } catch {
      res.status(500).json({ error: "Failed to sync metrics" });
    }
  });

  // Manual agent run from agents page
  app.post("/api/agents/:agentName/run", async (req, res) => {
    const { agentName } = req.params;
    if (!AGENTS.includes(agentName as typeof AGENTS[number])) {
      return res.status(400).json({ error: "Unknown agent" });
    }

    try {
      const allProjects = await storage.getProjects();
      const targetPhase = Object.entries(agentForPhase).find(([, a]) => a === agentName)?.[0];

      const targetProject = allProjects.find(
        (p) => p.phase === targetPhase && p.status === "active" && p.runStatus !== "running"
      );

      if (!targetProject) {
        return res.json({ ok: false, error: `No active project in "${targetPhase ?? "unknown"}" phase. Create a project first and advance it to that phase.` });
      }

      res.json({ ok: true, projectId: targetProject.id, projectName: targetProject.name });

      runAgent(targetProject, targetPhase ?? targetProject.phase).catch((err) =>
        console.error(`[Routes] manual runAgent(${agentName}) failed:`, err)
      );
    } catch {
      res.status(500).json({ error: "Failed to trigger agent" });
    }
  });

  // ── Retry phase — restart pipeline from current phase ─────
  app.post("/api/projects/:id/retry-phase", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: "Not found" });

      if (project.phase === "uploaded") {
        return res.status(400).json({ error: "Project is already complete — nothing to retry." });
      }

      // Clear stitchScreenshots sentinel so the retry is allowed to call Stitch again
      // (sentinel "[]" is written on failure to block automatic re-calls; retry must clear it)
      await storage.updateProject(project.id, { runStatus: "idle", failures: 0, stitchScreenshots: null });
      res.json({ ok: true, phase: project.phase });

      const fresh = await storage.getProjectById(project.id);
      if (fresh) {
        runAgent(fresh, fresh.phase).catch((err) =>
          console.error(`[Routes] retry-phase failed for "${project.name}" at ${project.phase}:`, err)
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(500).json({ error: msg });
    }
  });

  // ── Metrics ───────────────────────────────────────────────
  app.get("/api/metrics", async (req, res) => {
    try {
      res.json(await storage.getMetrics());
    } catch {
      res.status(500).json({ error: "Failed to get metrics" });
    }
  });

  app.get("/api/metrics/:projectId", async (req, res) => {
    try {
      const m = await storage.getMetricsByProjectId(req.params.projectId);
      if (!m) return res.status(404).json({ error: "Not found" });
      res.json(m);
    } catch {
      res.status(500).json({ error: "Failed to get metrics" });
    }
  });

  // ── Analytics ─────────────────────────────────────────────
  app.get("/api/analytics/revenue", async (req, res) => {
    try {
      const allMetrics = await storage.getMetrics();
      const totalRevenue = allMetrics.reduce((s, m) => s + m.revenue, 0);

      const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const weights = [0.09, 0.13, 0.11, 0.16, 0.14, 0.19, 0.18];
      const data = days.map((day, i) => ({
        day,
        revenue: Math.round(totalRevenue * weights[i]),
      }));

      res.json(data);
    } catch {
      res.status(500).json({ error: "Failed to get analytics" });
    }
  });

  // ── Logs ──────────────────────────────────────────────────
  app.get("/api/logs", async (req, res) => {
    try {
      const projectId = req.query.projectId as string | undefined;
      res.json(await storage.getLogs(projectId));
    } catch {
      res.status(500).json({ error: "Failed to get logs" });
    }
  });

  // ── Ideas ─────────────────────────────────────────────────
  app.get("/api/ideas", async (req, res) => {
    try {
      res.json(await storage.getIdeas());
    } catch {
      res.status(500).json({ error: "Failed to get ideas" });
    }
  });

  app.post("/api/ideas", async (req, res) => {
    const schema = z.object({
      title: z.string().min(3),
      description: z.string().min(10),
      category: z.string().min(1),
      priority: z.number().min(0).max(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

    try {
      const idea = await storage.createIdea({ ...parsed.data, status: "queued", score: 0 });
      res.status(201).json(idea);
    } catch {
      res.status(500).json({ error: "Failed to create idea" });
    }
  });

  // Promote an idea to a project
  app.post("/api/ideas/:id/promote", async (req, res) => {
    try {
      const idea = await storage.getIdeas().then((ideas) => ideas.find((i) => i.id === req.params.id));
      if (!idea) return res.status(404).json({ error: "Idea not found" });

      const slug = slugify(idea.title) + "-" + Math.random().toString(36).slice(2, 6);
      const bundleId = toBundleId(slug);

      const project = await storage.createProject({
        name: idea.title,
        slug,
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
        autopilot: true,
      });

      await storage.createOrUpdateMetrics({
        projectId: project.id,
        installs: 0,
        trialConversion: 0,
        retentionDay1: 0,
        retentionDay7: 0,
        revenue: 0,
      });

      await storage.updateIdea(idea.id, { status: "promoted" });

      res.status(201).json({ project, idea });

      runAgent(project, "research").catch((err) =>
        console.error(`[Routes] runAgent(research) failed for promoted idea "${idea.title}":`, err)
      );
    } catch {
      res.status(500).json({ error: "Failed to promote idea" });
    }
  });

  app.delete("/api/ideas/:id", async (req, res) => {
    try {
      await storage.deleteIdea(req.params.id);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Failed to delete idea" });
    }
  });

  // ── Scheduler ─────────────────────────────────────────────
  app.get("/api/scheduler/status", async (req, res) => {
    try {
      const schedulerInfo = getSchedulerStatus();
      const allProjects = await storage.getProjects();

      const active = allProjects.filter((p) => p.runStatus === "running").length;
      const queued = await storage.getIdeas().then((ideas) =>
        ideas.filter((i) => i.status === "queued" || i.status === "discovered").length
      );
      const appsCompletedToday = await storage.countProjectsCompletedToday();

      res.json({
        active,
        queued,
        appsCompletedToday,
        maxParallel: schedulerInfo.maxParallel,
        maxPerDay: schedulerInfo.maxPerDay,
        dailyLimitReached: appsCompletedToday >= schedulerInfo.maxPerDay,
        lastDiscovery: schedulerInfo.lastDiscovery,
        nextDiscovery: schedulerInfo.nextDiscovery,
        discoveryRunning: schedulerInfo.discoveryRunning,
      });
    } catch {
      res.status(500).json({ error: "Failed to get scheduler status" });
    }
  });

  app.post("/api/scheduler/settings", async (req, res) => {
    try {
      const schema = z.object({
        maxPerDay: z.number().int().min(1).max(200).optional(),
        maxParallel: z.number().int().min(1).max(10).optional(),
      });
      const { maxPerDay, maxParallel } = schema.parse(req.body);
      if (maxPerDay !== undefined) setMaxPerDay(maxPerDay);
      if (maxParallel !== undefined) setMaxParallel(maxParallel);
      res.json({ ok: true, maxPerDay, maxParallel });
    } catch (err: any) {
      res.status(400).json({ error: err.message ?? "Invalid settings" });
    }
  });

  app.get("/api/scheduler/discovery-runs", async (req, res) => {
    try {
      const runs = await storage.getDiscoveryRuns(10);
      res.json(runs);
    } catch {
      res.status(500).json({ error: "Failed to get discovery runs" });
    }
  });

  // Trigger a manual discovery run
  app.post("/api/scheduler/discover", async (req, res) => {
    try {
      res.json({ ok: true, message: "Discovery started in background" });
      const { runDiscovery } = await import("./discovery/scout");
      runDiscovery().catch((err) =>
        console.error("[Routes] Manual discovery failed:", err)
      );
    } catch {
      res.status(500).json({ error: "Failed to start discovery" });
    }
  });

  // Seed knowledge-work plugin ideas manually
  app.post("/api/scheduler/seed-knowledge-work", async (req, res) => {
    try {
      const { seedKnowledgeWorkIdeas } = await import("./discovery/scout");
      const count = await seedKnowledgeWorkIdeas();
      res.json({ ok: true, seeded: count, message: `Seeded ${count} knowledge-work ideas` });
    } catch (err) {
      res.status(500).json({ error: "Failed to seed knowledge-work ideas" });
    }
  });

  // Create a new project and immediately run the full code-gen pipeline (Gemini → Stitch → Claude → Snack)
  app.post("/api/admin/force-generate", async (req, res) => {
    const { name, category, description, bundleId } = req.body as {
      name?: string; category?: string; description?: string; bundleId?: string;
    };
    if (!name || !category) {
      return res.status(400).json({ error: "name and category are required" });
    }
    try {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const generatedBundleId = bundleId ?? `com.atlas.${slug.replace(/-/g, "").replace(/[^a-z0-9]/g, "")}`;
      const project = await storage.createProject({
        name,
        category: category ?? "utilities",
        description: description ?? `${name} — Atlas-generated app`,
        bundleId: generatedBundleId,
        slug: `${slug}-${Date.now()}`,
        track: "experiment",
        phase: "ready_for_eas",
        status: "active",
        runStatus: "idle",
      });

      console.log(`[ForceGenerate] Created "${name}" (${project.id}) — starting Stitch pipeline...`);
      await runAgent(project, "ready_for_eas");

      const updated = await storage.getProjectById(project.id);
      return res.json({
        success: true,
        projectId: project.id,
        name,
        snackUrl: updated?.snackUrl ?? null,
        message: updated?.snackUrl
          ? `Stitch pipeline complete — Gemini + Stitch + Claude generated "${name}"`
          : `Pipeline ran — check server logs for details`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[ForceGenerate] Error for "${name}":`, msg);
      return res.status(500).json({ error: msg });
    }
  });

  // Force re-run the full code-gen pipeline (Gemini → Stitch → Claude → Snack) on an existing project
  app.post("/api/admin/force-regenerate/:id", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: `Project not found: ${req.params.id}` });

      await storage.updateProject(project.id, {
        phase: "ready_for_eas",
        runStatus: "idle",
      });

      const fresh = await storage.getProjectById(project.id);
      console.log(`[ForceRegenerate] Running Gemini→Stitch→Claude pipeline for "${project.name}" (${project.id})`);

      // Use runStitchCodegen to bypass Moonshot agent and go straight to Stitch+Claude
      const newSnackUrl = await runStitchCodegen(fresh!);

      const updated = await storage.getProjectById(project.id);
      return res.json({
        success: true,
        name: project.name,
        projectId: project.id,
        snackUrl: newSnackUrl ?? updated?.snackUrl ?? null,
        message: newSnackUrl
          ? `Stitch pipeline complete for "${project.name}": ${newSnackUrl}`
          : `Pipeline ran but no new Snack URL — check server logs for details`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[ForceRegenerate] Error:`, msg);
      return res.status(500).json({ error: msg });
    }
  });

  // Generate (or re-generate) a Replit Agent link for an existing project using stored data
  app.post("/api/admin/generate-replit-link/:id", async (req, res) => {
    try {
      const project = await storage.getProjectById(req.params.id);
      if (!project) return res.status(404).json({ error: `Project not found: ${req.params.id}` });

      const logs = await storage.getLogs(project.id);
      const prdContent = logs.find(l => l.agent === "NovaPRD")?.output ?? "";

      // Re-run Gemini design spec to get onboarding data, then re-run Stitch
      let stitchScreens: Awaited<ReturnType<typeof generateStitchScreens>> = [];
      try {
        const geminiSpec = await generateGeminiDesignSpec(
          project.name,
          project.category ?? "utilities",
          project.description ?? "",
        );
        if (geminiSpec) {
          const parsedSpec = parseGeminiSpec(geminiSpec);
          const tabs = [
            { name: parsedSpec.TAB1_NAME ?? "Home",     description: parsedSpec.TAB1_LAYOUT ?? "" },
            { name: parsedSpec.TAB2_NAME ?? "List",     description: parsedSpec.TAB2_LAYOUT ?? "" },
            { name: parsedSpec.TAB3_NAME ?? "Settings", description: parsedSpec.TAB3_LAYOUT ?? "" },
          ];
          const onboardCount = Math.min(parseInt(parsedSpec.ONBOARD_COUNT ?? "0", 10) || 0, 8);
          const onboardingScreens: { title: string; visual: string }[] = [];
          for (let i = 1; i <= onboardCount; i++) {
            const title = parsedSpec[`ONBOARD_${i}_TITLE`];
            const visual = parsedSpec[`ONBOARD_${i}_VISUAL`];
            if (title && visual) onboardingScreens.push({ title, visual });
          }
          console.log(`[GenerateReplitLink] Stitch: ${onboardingScreens.length} onboarding + 3 main screens for "${project.name}"`);
          stitchScreens = await generateStitchScreens(project.name, geminiSpec, tabs, onboardingScreens);

          if (stitchScreens.length > 0) {
            const screenshots = stitchScreens.map(s => ({ url: s.screenshotUrl, title: s.title, section: s.section }));
            await storage.updateProject(project.id, { stitchScreenshots: JSON.stringify(screenshots) });
            console.log(`[GenerateReplitLink] Stored ${screenshots.length} screenshots for "${project.name}"`);
          }
        }
      } catch (stitchErr) {
        console.warn(`[GenerateReplitLink] Stitch re-run failed: ${stitchErr}`);
      }

      const replitPrompt = buildReplitPrompt(project, "", stitchScreens, prdContent);
      const replitLink = generateReplitLink(project, "", stitchScreens, prdContent);
      await storage.updateProject(project.id, { replitLink, replitPrompt });

      console.log(`[GenerateReplitLink] Stored Replit Agent link for "${project.name}"`);
      return res.json({
        success: true,
        name: project.name,
        projectId: project.id,
        replitLink,
        screenshotCount: stitchScreens.length,
        promptLength: replitPrompt.length,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[GenerateReplitLink] Error:`, msg);
      return res.status(500).json({ error: msg });
    }
  });

  // ── API Key Management ────────────────────────────────────────────────────
  app.get("/api/keys", async (_req, res) => {
    try {
      const keys = await storage.getApiKeys();
      res.json(keys.map(k => ({ ...k, keyHash: undefined })));
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch API keys" });
    }
  });

  app.post("/api/keys", async (req, res) => {
    try {
      const { name } = z.object({ name: z.string().min(1).max(80) }).parse(req.body);
      const { record, plainKey } = await storage.createApiKey(name);
      res.json({ ...record, keyHash: undefined, plainKey });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  });

  app.delete("/api/keys/:id", async (req, res) => {
    try {
      await storage.revokeApiKey(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to revoke API key" });
    }
  });

  // ── External v1 API — requires x-api-key header ───────────────────────────
  async function requireApiKey(req: any, res: any, next: any) {
    const header = req.headers["x-api-key"] as string | undefined;
    if (!header) return res.status(401).json({ error: "Missing x-api-key header" });
    const key = await storage.validateApiKey(header);
    if (!key) return res.status(401).json({ error: "Invalid or revoked API key" });
    next();
  }

  app.get("/api/v1/projects", requireApiKey, async (_req, res) => {
    try {
      const all = await storage.getProjects();
      res.json(all);
    } catch {
      res.status(500).json({ error: "Failed" });
    }
  });

  app.get("/api/v1/projects/:id", requireApiKey, async (req, res) => {
    try {
      const p = await storage.getProjectById(req.params.id);
      if (!p) return res.status(404).json({ error: "Not found" });
      res.json(p);
    } catch {
      res.status(500).json({ error: "Failed" });
    }
  });

  app.post("/api/v1/projects", requireApiKey, async (req, res) => {
    try {
      const body = z.object({
        name: z.string().min(1),
        description: z.string().optional(),
        category: z.string().optional(),
      }).parse(req.body);
      const slug = body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const bundleId = `com.atlas.${slug.replace(/-/g, "").replace(/[^a-z0-9]/g, "")}`;
      const project = await storage.createProject({
        id: undefined as any,
        name: body.name,
        slug: `${slug}-${Date.now()}`,
        bundleId,
        track: "experiment",
        phase: "research",
        status: "active",
        qualityScore: 0,
        failures: 0,
        version: "1.0.0",
        description: body.description ?? null,
        category: body.category ?? "utilities",
        runStatus: "idle",
        easBuildId: null,
        easSubmissionId: null,
        autopilot: true,
      });
      res.status(201).json(project);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: msg });
    }
  });

  app.get("/api/v1/metrics", requireApiKey, async (_req, res) => {
    try {
      res.json(await storage.getMetrics());
    } catch {
      res.status(500).json({ error: "Failed" });
    }
  });

  return httpServer;
}
