import type { Project } from "@shared/schema";
import { storage } from "../storage";

const RC_API = "https://api.revenuecat.com/v1";
const RC_KEY = process.env.REVENUECAT_API_KEY;

interface RCOverview {
  active_subscriptions: number;
  active_trials: number;
  mrr: number;
  revenue: number;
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
    const response = await fetch(`${RC_API}/overview`, {
      headers: {
        "Authorization": `Bearer ${RC_KEY}`,
        "X-Platform": "ios",
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`[RevenueCat] API error: ${response.status} ${err}`);
      return null;
    }

    const data = await response.json() as { metrics?: RCOverview[] };
    const metrics = data.metrics?.[0];

    if (!metrics) return null;

    const installs = metrics.active_subscriptions ?? 0;
    const revenue = metrics.revenue ?? 0;
    const trialConversion = metrics.active_subscriptions > 0 && metrics.active_trials > 0
      ? Math.round((metrics.active_subscriptions / (metrics.active_subscriptions + metrics.active_trials)) * 100 * 10) / 10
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
