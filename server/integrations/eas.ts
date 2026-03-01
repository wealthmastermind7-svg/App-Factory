import type { Project } from "@shared/schema";
import { storage } from "../storage";

const EAS_API = "https://api.expo.dev/v2";
const EXPO_TOKEN = process.env.EXPO_TOKEN;

export async function triggerEASBuild(project: Project): Promise<string | null> {
  if (!EXPO_TOKEN) {
    console.warn("[EAS] EXPO_TOKEN not set — skipping build trigger");
    return null;
  }

  try {
    const response = await fetch(`${EAS_API}/builds`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${EXPO_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        appId: project.bundleId,
        platform: "ios",
        workflow: "managed",
        profile: "production",
        metadata: {
          projectName: project.name,
          bundleIdentifier: project.bundleId,
        },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`[EAS] Build trigger failed: ${response.status} ${err}`);
      return null;
    }

    const data = await response.json() as { id: string };
    const buildId = data.id;

    await storage.updateProject(project.id, { easBuildId: buildId });
    console.log(`[EAS] Build triggered: ${buildId} for ${project.name}`);
    return buildId;
  } catch (err) {
    console.error("[EAS] triggerEASBuild error:", err);
    return null;
  }
}

export async function getEASBuildStatus(buildId: string): Promise<{
  status: string;
  platform: string;
  logsUrl?: string;
  artifactUrl?: string;
  completedAt?: string;
} | null> {
  if (!EXPO_TOKEN) return null;

  try {
    const response = await fetch(`${EAS_API}/builds/${buildId}`, {
      headers: { "Authorization": `Bearer ${EXPO_TOKEN}` },
    });

    if (!response.ok) return null;

    const data = await response.json() as {
      status: string;
      platform: string;
      logsPageUrl?: string;
      artifacts?: { buildUrl?: string };
      completedAt?: string;
    };

    return {
      status: data.status,
      platform: data.platform,
      logsUrl: data.logsPageUrl,
      artifactUrl: data.artifacts?.buildUrl,
      completedAt: data.completedAt,
    };
  } catch (err) {
    console.error("[EAS] getEASBuildStatus error:", err);
    return null;
  }
}
