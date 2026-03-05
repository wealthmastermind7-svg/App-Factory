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

async function rcFetch(path: string, options: RequestInit = {}) {
  return fetch(`${RC_API_V2}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${RC_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
}

async function getRCAppId(projectId: string, bundleId: string): Promise<string | null> {
  try {
    const res = await rcFetch(`/projects/${projectId}/apps?limit=100`);
    if (!res.ok) return null;
    const data = await res.json() as { items?: { id: string; bundle_id?: string; app_store?: { bundle_id: string } }[] };
    const app = data.items?.find(
      (a) => a.bundle_id === bundleId || a.app_store?.bundle_id === bundleId
    );
    return app?.id ?? null;
  } catch {
    return null;
  }
}

export async function setupRevenueCatCatalog(
  project: Project,
  monthlyProductId: string,
  annualProductId: string,
): Promise<{
  ok: boolean;
  entitlementId?: string;
  offeringId?: string;
  offeringKey?: string;
  message?: string;
}> {
  if (!RC_KEY) {
    return { ok: false, message: "REVENUECAT_API_KEY not set" };
  }

  try {
    const projectId = await getRCProjectId();
    if (!projectId) return { ok: false, message: "RevenueCat project not found" };

    // ── Step 1: Ensure app is registered ───────────────────────────────────
    await createRevenueCatApp(project);
    const appId = await getRCAppId(projectId, (project as any).ascBundleId ?? project.bundleId);
    console.log(`[RevenueCat] App ID: ${appId}`);

    // ── Step 2: Create or find entitlement "premium" ────────────────────────
    let entitlementId: string | undefined;
    const entRes = await rcFetch(`/projects/${projectId}/entitlements?limit=100`);
    if (entRes.ok) {
      const entData = await entRes.json() as { items?: { id: string; lookup_key: string }[] };
      entitlementId = entData.items?.find((e) => e.lookup_key === "premium")?.id;
    }

    if (!entitlementId) {
      const createEntRes = await rcFetch(`/projects/${projectId}/entitlements`, {
        method: "POST",
        body: JSON.stringify({ lookup_key: "premium", display_name: "Premium Access" }),
      });
      if (createEntRes.ok || createEntRes.status === 409) {
        if (createEntRes.ok) {
          const d = await createEntRes.json() as { id: string };
          entitlementId = d.id;
        }
        // if 409, re-fetch to get the ID
        if (!entitlementId) {
          const refetch = await rcFetch(`/projects/${projectId}/entitlements?limit=100`);
          if (refetch.ok) {
            const d = await refetch.json() as { items?: { id: string; lookup_key: string }[] };
            entitlementId = d.items?.find((e) => e.lookup_key === "premium")?.id;
          }
        }
      } else {
        const err = await createEntRes.text();
        console.error(`[RevenueCat] Create entitlement failed: ${createEntRes.status} ${err}`);
      }
    }
    console.log(`[RevenueCat] Entitlement "premium": ${entitlementId}`);

    // ── Step 3: Create products ────────────────────────────────────────────
    async function ensureProduct(storeId: string, duration: "monthly" | "annual"): Promise<string | undefined> {
      // Find existing product
      const listRes = await rcFetch(`/projects/${projectId}/products?limit=200`);
      if (listRes.ok) {
        const listData = await listRes.json() as { items?: { id: string; store_identifier: string }[] };
        const existing = listData.items?.find((p) => p.store_identifier === storeId);
        if (existing) return existing.id;
      }
      const body: Record<string, unknown> = {
        store_identifier: storeId,
        type: "subscription",
      };
      if (appId) body.app_id = appId;
      const res = await rcFetch(`/projects/${projectId}/products`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (res.ok) {
        const d = await res.json() as { id: string };
        return d.id;
      }
      const err = await res.text();
      console.warn(`[RevenueCat] Create product ${storeId} failed: ${res.status} ${err}`);
      return undefined;
    }

    const monthlyRcProductId = await ensureProduct(monthlyProductId, "monthly");
    const annualRcProductId = await ensureProduct(annualProductId, "annual");
    console.log(`[RevenueCat] Products: monthly=${monthlyRcProductId}, annual=${annualRcProductId}`);

    // ── Step 4: Attach products to entitlement ─────────────────────────────
    if (entitlementId) {
      for (const rcProdId of [monthlyRcProductId, annualRcProductId].filter(Boolean)) {
        await rcFetch(`/projects/${projectId}/entitlements/${entitlementId}/product_identifiers`, {
          method: "POST",
          body: JSON.stringify({ product_id: rcProdId }),
        });
      }
    }

    // ── Step 5: Create or find per-app offering (slug-based) ─────────────
    // Each app gets its own offering so paywalls can be independently configured
    // in the RevenueCat dashboard without affecting other apps.
    const offeringKey = project.slug.toLowerCase().replace(/[^a-z0-9]/g, "_");
    let offeringId: string | undefined;

    const offRes = await rcFetch(`/projects/${projectId}/offerings?limit=200`);
    if (offRes.ok) {
      const offData = await offRes.json() as { items?: { id: string; lookup_key: string }[] };
      const allOfferings = offData.items ?? [];
      offeringId = allOfferings.find((o) => o.lookup_key === offeringKey)?.id;

      // Also ensure a project-level "default" offering exists as a fallback
      if (!allOfferings.find((o) => o.lookup_key === "default")) {
        await rcFetch(`/projects/${projectId}/offerings`, {
          method: "POST",
          body: JSON.stringify({ lookup_key: "default", display_name: "Default Offering" }),
        });
      }
    }

    if (!offeringId) {
      const createOffRes = await rcFetch(`/projects/${projectId}/offerings`, {
        method: "POST",
        body: JSON.stringify({ lookup_key: offeringKey, display_name: project.name }),
      });
      if (createOffRes.ok) {
        const d = await createOffRes.json() as { id: string };
        offeringId = d.id;
      } else if (createOffRes.status === 409) {
        // Already exists — re-fetch
        const refetch = await rcFetch(`/projects/${projectId}/offerings?limit=200`);
        if (refetch.ok) {
          const d = await refetch.json() as { items?: { id: string; lookup_key: string }[] };
          offeringId = d.items?.find((o) => o.lookup_key === offeringKey)?.id;
        }
      } else {
        const err = await createOffRes.text();
        console.warn(`[RevenueCat] Create per-app offering failed: ${createOffRes.status} ${err}`);
      }
    }
    console.log(`[RevenueCat] Per-app offering "${offeringKey}": ${offeringId}`);

    // ── Step 6: Create packages within the offering ────────────────────────
    if (offeringId) {
      async function ensurePackage(lookupKey: string, displayName: string, rcProdId: string | undefined) {
        const pkgListRes = await rcFetch(`/projects/${projectId}/offerings/${offeringId}/packages?limit=50`);
        if (pkgListRes.ok) {
          const pkgData = await pkgListRes.json() as { items?: { id: string; lookup_key: string }[] };
          const existing = pkgData.items?.find((p) => p.lookup_key === lookupKey);
          if (existing) {
            console.log(`[RevenueCat] Package ${lookupKey} already exists`);
            return existing.id;
          }
        }
        const createRes = await rcFetch(`/projects/${projectId}/offerings/${offeringId}/packages`, {
          method: "POST",
          body: JSON.stringify({ lookup_key: lookupKey, display_name: displayName }),
        });
        if (!createRes.ok) {
          const err = await createRes.text();
          console.warn(`[RevenueCat] Create package ${lookupKey} failed: ${createRes.status} ${err}`);
          return undefined;
        }
        const d = await createRes.json() as { id: string };
        // Attach product to package
        if (rcProdId) {
          await rcFetch(`/projects/${projectId}/offerings/${offeringId}/packages/${d.id}/products`, {
            method: "POST",
            body: JSON.stringify({ product_id: rcProdId }),
          });
        }
        return d.id;
      }

      await ensurePackage("$rc_monthly", "Monthly", monthlyRcProductId);
      await ensurePackage("$rc_annual", "Annual", annualRcProductId);
    }

    console.log(`[RevenueCat] Catalog setup complete for ${project.name} (offering: ${offeringKey})`);
    return {
      ok: true,
      entitlementId,
      offeringId,
      offeringKey,
      message: `RevenueCat catalog configured — per-app offering: ${offeringKey}`,
    };
  } catch (err) {
    console.error("[RevenueCat] setupRevenueCatCatalog error:", err);
    return { ok: false, message: `RevenueCat error: ${String(err)}` };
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
