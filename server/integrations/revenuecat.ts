import type { Project } from "@shared/schema";
import { storage } from "../storage";

const RC_API_V1 = "https://api.revenuecat.com/v1";
const RC_API_V2 = "https://api.revenuecat.com/v2";
const RC_KEY = process.env.REVENUECAT_API_KEY;

// Cache the project ID so we don't look it up on every call
let cachedProjectId: string | null = null;

async function getRCProjectId(): Promise<string | null> {
  if (cachedProjectId) return cachedProjectId;

  try {
    const response = await fetch(`${RC_API_V2}/projects`, {
      headers: {
        Authorization: `Bearer ${RC_KEY}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`[RevenueCat] Failed to list projects: ${response.status} ${err}`);
      return null;
    }

    const data = await response.json() as { items?: { id: string; name: string }[] };
    const projectId = data.items?.[0]?.id ?? null;
    if (projectId) {
      cachedProjectId = projectId;
      console.log(`[RevenueCat] Using project ID: ${projectId}`);
    }
    return projectId;
  } catch (err) {
    console.error("[RevenueCat] getRCProjectId error:", err);
    return null;
  }
}

export async function syncRevenueCatMetrics(project: Project): Promise<{
  installs: number;
  revenue: number;
  trialConversion: number;
} | null> {
  if (!RC_KEY) {
    console.warn("[RevenueCat] REVENUECAT_API_KEY not set — skipping metrics sync");
    return null;
  }

  try {
    const projectId = await getRCProjectId();
    if (!projectId) {
      console.warn("[RevenueCat] No project found — make sure REVENUECAT_API_KEY is a valid secret key");
      return null;
    }

    // Fetch overview metrics for the project
    const response = await fetch(`${RC_API_V2}/projects/${projectId}/metrics/overview`, {
      headers: {
        Authorization: `Bearer ${RC_KEY}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`[RevenueCat] Metrics overview failed: ${response.status} ${err}`);
      return null;
    }

    const data = await response.json() as {
      metrics?: {
        id: string;
        value: number;
        period?: string;
      }[];
    };

    // Extract specific metric values from the overview response
    const metricsMap: Record<string, number> = {};
    for (const m of data.metrics ?? []) {
      metricsMap[m.id] = m.value ?? 0;
    }

    const installs = Math.round(metricsMap["active_subscriptions"] ?? metricsMap["installs"] ?? 0);
    const revenue = metricsMap["revenue"] ?? metricsMap["mrr"] ?? 0;
    const trials = metricsMap["active_trials"] ?? 0;
    const trialConversion = installs > 0 && trials > 0
      ? Math.round((installs / (installs + trials)) * 100 * 10) / 10
      : 0;

    await storage.createOrUpdateMetrics({
      projectId: project.id,
      installs,
      revenue,
      trialConversion,
      retentionDay1: 0,
      retentionDay7: 0,
    });

    console.log(`[RevenueCat] Synced metrics for ${project.name}: ${installs} subs, $${revenue} revenue`);
    return { installs, revenue, trialConversion };
  } catch (err) {
    console.error("[RevenueCat] syncRevenueCatMetrics error:", err);
    return null;
  }
}

export async function createRevenueCatApp(project: Project): Promise<boolean> {
  if (!RC_KEY) return false;

  try {
    const projectId = await getRCProjectId();
    if (!projectId) return false;

    const response = await fetch(`${RC_API_V2}/projects/${projectId}/apps`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RC_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: project.name,
        type: "app_store",
        app_store: { bundle_id: project.bundleId },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      // 422 = already exists — that's fine
      if (response.status === 422) {
        console.log(`[RevenueCat] App "${project.name}" already registered`);
        return true;
      }
      console.error(`[RevenueCat] Create app failed: ${response.status} ${err}`);
      return false;
    }

    console.log(`[RevenueCat] Registered app "${project.name}" (${project.bundleId})`);
    return true;
  } catch (err) {
    console.error("[RevenueCat] createRevenueCatApp error:", err);
    return false;
  }
}
