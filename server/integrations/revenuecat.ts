import type { Project } from "@shared/schema";
import { storage } from "../storage";

const RC_API_V2 = "https://api.revenuecat.com/v2";
const RC_KEY = process.env.REVENUECAT_API_KEY;

// Single shared Atlas RC project ID — one project for all apps
let atlasProjectId: string | null = null;

async function rcFetch(path: string, options: RequestInit = {}) {
  const res = await fetch(`${RC_API_V2}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${RC_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  return res;
}


/**
 * Finds or creates a single shared "Atlas Factory" RevenueCat project.
 * All Atlas apps live as RC Apps within this one project — avoids RC project limits.
 */
async function getOrCreateAtlasRCProject(): Promise<string | null> {
  if (!RC_KEY) return null;
  if (atlasProjectId) return atlasProjectId;

  const ATLAS_PROJECT_NAME = "Atlas Factory";

  try {
    const listRes = await rcFetch("/projects?limit=100");
    if (!listRes.ok) {
      const err = await listRes.text();
      console.error(`[RevenueCat] Failed to list projects: ${listRes.status} ${err}`);
      return null;
    }

    const listData = await listRes.json() as { items?: { id: string; name: string }[] };
    const existing = listData.items?.find(
      (p) => p.name.toLowerCase() === ATLAS_PROJECT_NAME.toLowerCase()
    );
    if (existing) {
      atlasProjectId = existing.id;
      console.log(`[RevenueCat] Using existing Atlas project: ${existing.id} ("${existing.name}")`);
      return existing.id;
    }

    // Create the shared Atlas project
    const createRes = await rcFetch("/projects", {
      method: "POST",
      body: JSON.stringify({ name: ATLAS_PROJECT_NAME }),
    });

    if (createRes.ok) {
      const d = await createRes.json() as { id: string; name: string };
      atlasProjectId = d.id;
      console.log(`[RevenueCat] Created Atlas project: ${d.id}`);
      return d.id;
    }

    // 409 = concurrent creation or name conflict — re-fetch with case-insensitive match
    if (createRes.status === 409) {
      const refetchRes = await rcFetch("/projects?limit=100");
      if (refetchRes.ok) {
        const refetchData = await refetchRes.json() as { items?: { id: string; name: string }[] };
        const found = refetchData.items?.find(
          (p) => p.name.toLowerCase() === ATLAS_PROJECT_NAME.toLowerCase()
        );
        if (found) {
          atlasProjectId = found.id;
          console.log(`[RevenueCat] Recovered Atlas project on 409: ${found.id} ("${found.name}")`);
          return found.id;
        }
      }
    }

    const err = await createRes.text();
    console.error(`[RevenueCat] Create Atlas project failed: ${createRes.status} ${err}`);
    return null;
  } catch (err) {
    console.error("[RevenueCat] getOrCreateAtlasRCProject error:", err);
    return null;
  }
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
    const projectId = await getOrCreateAtlasRCProject();
    if (!projectId) {
      console.warn(`[RevenueCat] No Atlas RC project available for metrics sync`);
      return null;
    }

    const response = await rcFetch(`/projects/${projectId}/metrics/overview`);

    if (!response.ok) {
      const err = await response.text();
      console.error(`[RevenueCat] Metrics overview failed: ${response.status} ${err}`);
      return null;
    }

    const data = await response.json() as {
      metrics?: { id: string; value: number; period?: string }[];
    };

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
    const projectId = await getOrCreateAtlasRCProject();
    if (!projectId) return false;

    const bundleId = (project as any).ascBundleId ?? project.bundleId;

    const response = await rcFetch(`/projects/${projectId}/apps`, {
      method: "POST",
      body: JSON.stringify({
        name: project.name,
        type: "app_store",
        app_store: { bundle_id: bundleId },
      }),
    });

    if (!response.ok) {
      // 422 = already exists — fine
      if (response.status === 422) {
        console.log(`[RevenueCat] App "${project.name}" already registered in Atlas RC project`);
        return true;
      }
      const err = await response.text();
      console.error(`[RevenueCat] Create app failed: ${response.status} ${err}`);
      return false;
    }

    console.log(`[RevenueCat] Registered app "${project.name}" (${bundleId}) in Atlas RC project`);
    return true;
  } catch (err) {
    console.error("[RevenueCat] createRevenueCatApp error:", err);
    return false;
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
  paywallCreated?: boolean;
  message?: string;
}> {
  if (!RC_KEY) {
    return { ok: false, message: "REVENUECAT_API_KEY not set" };
  }

  try {
    // ── Step 1: Get the shared Atlas RC project ─────────────────────────────
    const projectId = await getOrCreateAtlasRCProject();
    if (!projectId) return { ok: false, message: "Could not access Atlas RevenueCat project — check REVENUECAT_API_KEY" };

    // ── Step 2: Ensure this app is registered in the Atlas project ──────────
    await createRevenueCatApp(project);
    const bundleId = (project as any).ascBundleId ?? project.bundleId;
    const appId = await getRCAppId(projectId, bundleId);
    console.log(`[RevenueCat] App ID for "${project.name}": ${appId}`);

    // ── Step 3: Create or find entitlement "premium" ────────────────────────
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
    console.log(`[RevenueCat] Entitlement "premium" for "${project.name}": ${entitlementId}`);

    // ── Step 4: Create products ─────────────────────────────────────────────
    async function ensureProduct(storeId: string): Promise<string | undefined> {
      const listRes = await rcFetch(`/projects/${projectId}/products?limit=200`);
      if (listRes.ok) {
        const listData = await listRes.json() as { items?: { id: string; store_identifier: string; app_id?: string }[] };
        // Match by store_identifier scoped to this app if possible, else any match
        const existing = listData.items?.find(
          (p) => p.store_identifier === storeId && (appId ? p.app_id === appId : true)
        ) ?? listData.items?.find((p) => p.store_identifier === storeId);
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

    const monthlyRcProductId = await ensureProduct(monthlyProductId);
    const annualRcProductId = await ensureProduct(annualProductId);
    console.log(`[RevenueCat] Products: monthly=${monthlyRcProductId}, annual=${annualRcProductId}`);

    // ── Step 5: Attach products to entitlement ──────────────────────────────
    if (entitlementId) {
      for (const rcProdId of [monthlyRcProductId, annualRcProductId].filter(Boolean)) {
        await rcFetch(`/projects/${projectId}/entitlements/${entitlementId}/product_identifiers`, {
          method: "POST",
          body: JSON.stringify({ product_id: rcProdId }),
        });
      }
    }

    // ── Step 6: Create or find the default offering ─────────────────────────
    // Use app-scoped offering key so the mobile SDK finds this app's offering
    const offeringKey = "default";
    let offeringId: string | undefined;

    const offRes = await rcFetch(`/projects/${projectId}/offerings?limit=200`);
    if (offRes.ok) {
      const offData = await offRes.json() as { items?: { id: string; lookup_key: string; metadata?: Record<string, unknown> }[] };
      // Match offering scoped to this app via metadata, else find any "default"
      const appScoped = offData.items?.find(
        (o) => o.lookup_key === offeringKey && o.metadata?.app_bundle_id === bundleId
      );
      offeringId = appScoped?.id ?? offData.items?.find((o) => o.lookup_key === offeringKey)?.id;
    }

    if (!offeringId) {
      const createOffRes = await rcFetch(`/projects/${projectId}/offerings`, {
        method: "POST",
        body: JSON.stringify({
          lookup_key: offeringKey,
          display_name: `${project.name} — Default`,
          metadata: { app_bundle_id: bundleId },
        }),
      });
      if (createOffRes.ok) {
        const d = await createOffRes.json() as { id: string };
        offeringId = d.id;
      } else if (createOffRes.status === 409) {
        const refetch = await rcFetch(`/projects/${projectId}/offerings?limit=200`);
        if (refetch.ok) {
          const d = await refetch.json() as { items?: { id: string; lookup_key: string }[] };
          offeringId = d.items?.find((o) => o.lookup_key === offeringKey)?.id;
        }
      } else {
        const err = await createOffRes.text();
        console.warn(`[RevenueCat] Create offering failed: ${createOffRes.status} ${err}`);
      }
    }
    console.log(`[RevenueCat] Offering "${offeringKey}" for "${project.name}": ${offeringId}`);

    // ── Step 7: Create packages within the offering ─────────────────────────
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

    // ── Step 8: Create RC Paywall for this offering ─────────────────────────
    let paywallCreated = false;
    if (offeringId) {
      try {
        const paywallRes = await rcFetch(`/projects/${projectId}/offerings/${offeringId}/paywall`, {
          method: "PUT",
          body: JSON.stringify({
            template_name: "Template 2",
            localization: {
              "en_US": {
                title: `Unlock ${project.name} Premium`,
                subtitle: "Get full access to all features",
                call_to_action: "Start Free Trial",
                call_to_action_with_intro_offer: "Start 7-Day Free Trial",
                offer_details: "then {{ price }} / {{ period }}",
                offer_details_with_intro_offer: "Free for {{ total_intro_duration }}, then {{ price }} / {{ period }}",
              },
            },
          }),
        });
        if (paywallRes.ok) {
          paywallCreated = true;
          console.log(`[RevenueCat] Paywall created for offering "${offeringKey}" of "${project.name}"`);
        } else {
          const err = await paywallRes.text();
          console.warn(`[RevenueCat] Paywall creation failed (non-fatal): ${paywallRes.status} ${err}`);
        }
      } catch (err) {
        console.warn(`[RevenueCat] Paywall creation error (non-fatal):`, err);
      }
    }

    console.log(`[RevenueCat] Catalog setup complete for "${project.name}" in Atlas Factory project`);
    return {
      ok: true,
      entitlementId,
      offeringId,
      offeringKey,
      paywallCreated,
      message: `RevenueCat catalog ready — entitlement, offering, packages${paywallCreated ? ", and RC Paywall" : ""} configured`,
    };
  } catch (err) {
    console.error("[RevenueCat] setupRevenueCatCatalog error:", err);
    return { ok: false, message: `RevenueCat error: ${String(err)}` };
  }
}
