import type { Project } from "@shared/schema";
import { webcrypto } from "crypto";
import { createHash } from "crypto";
import type { ComposedScreenshot } from "./screenshot-composer";

const ASC_API = "https://api.appstoreconnect.apple.com/v1";
const ASC_KEY_ID = process.env.ASC_KEY_ID;
const ASC_ISSUER_ID = process.env.ASC_ISSUER_ID;
const ASC_PRIVATE_KEY = process.env.ASC_PRIVATE_KEY;

function base64url(input: Buffer | ArrayBuffer): string {
  const buf = input instanceof ArrayBuffer ? Buffer.from(input) : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlJson(obj: unknown): string {
  return base64url(Buffer.from(JSON.stringify(obj)));
}

async function generateASCJWT(): Promise<string> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    throw new Error("ASC credentials not configured (ASC_KEY_ID, ASC_ISSUER_ID, ASC_PRIVATE_KEY required)");
  }

  const now = Math.floor(Date.now() / 1000);
  const headerB64 = b64urlJson({ alg: "ES256", kid: ASC_KEY_ID, typ: "JWT" });
  const payloadB64 = b64urlJson({
    iss: ASC_ISSUER_ID,
    iat: now,
    exp: now + 1200,
    aud: "appstoreconnect-v1",
  });

  const signingInput = `${headerB64}.${payloadB64}`;

  // Normalize PEM — handle both literal \n in env var and real newlines
  const pemStr = ASC_PRIVATE_KEY.replace(/\\n/g, "\n").trim();

  // Strip PEM headers to get raw base64 DER
  const pemBody = pemStr
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/-----BEGIN EC PRIVATE KEY-----/g, "")
    .replace(/-----END EC PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");

  const keyDer = Uint8Array.from(Buffer.from(pemBody, "base64"));

  // Use WebCrypto subtle API — avoids the ERR_OSSL_UNSUPPORTED error with createSign
  const cryptoKey = await webcrypto.subtle.importKey(
    "pkcs8",
    keyDer,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  // Returns raw IEEE P1363 format (r || s, 64 bytes for P-256) — correct for JWT ES256
  const signature = await webcrypto.subtle.sign(
    { name: "ECDSA", hash: { name: "SHA-256" } },
    cryptoKey,
    Buffer.from(signingInput)
  );

  return `${signingInput}.${base64url(signature)}`;
}

async function ascFetch(path: string, options: RequestInit = {}) {
  const token = await generateASCJWT();
  const response = await fetch(`${ASC_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  return response;
}

export function resolveAscBundleId(project: Project, override?: string): string {
  return override ?? (project as any).ascBundleId ?? project.bundleId;
}

export async function lookupASCApp(bundleId: string): Promise<string | null> {
  try {
    const res = await ascFetch(`/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&fields[apps]=bundleId,name`);
    if (!res.ok) {
      const errText = await res.text();
      console.error(`[ASC] lookupApp failed: ${res.status} ${errText}`);
      return null;
    }
    const data = await res.json() as { data: { id: string }[] };
    return data.data?.[0]?.id ?? null;
  } catch (err) {
    console.error("[ASC] lookupASCApp error:", err);
    return null;
  }
}

export async function findOrCreateASCApp(project: Project, bundleIdOverride?: string): Promise<string | null> {
  // Apple's API does not allow creating new apps programmatically (403 FORBIDDEN).
  // Apps must be registered at appstoreconnect.apple.com first, then Atlas can update metadata.
  const bundleId = resolveAscBundleId(project, bundleIdOverride);
  const existing = await lookupASCApp(bundleId);
  if (!existing) {
    console.warn(`[ASC] "${bundleId}" not found in App Store Connect. Register this bundle ID at appstoreconnect.apple.com to enable metadata upload.`);
  }
  return existing;
}

export async function uploadASCMetadata(project: Project, metadata: {
  title?: string;
  subtitle?: string;
  keywords?: string;
  description?: string;
  promotionalText?: string;
}, bundleIdOverride?: string): Promise<boolean> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    console.warn("[ASC] Credentials not configured — skipping metadata upload");
    return false;
  }

  try {
    const appId = await findOrCreateASCApp(project, bundleIdOverride);
    if (!appId) return false;

    const versionsRes = await ascFetch(
      `/apps/${appId}/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PREPARE_FOR_SUBMISSION`
    );
    if (!versionsRes.ok) {
      console.warn("[ASC] No PREPARE_FOR_SUBMISSION version yet — app registered, awaiting EAS build upload");
      return false;
    }

    const versionsData = await versionsRes.json() as { data: { id: string }[] };
    const versionId = versionsData.data?.[0]?.id;
    if (!versionId) {
      console.warn("[ASC] No version in PREPARE_FOR_SUBMISSION state");
      return false;
    }

    const locRes = await ascFetch(`/appStoreVersions/${versionId}/appStoreVersionLocalizations`);
    if (!locRes.ok) return false;

    const locData = await locRes.json() as { data: { id: string; attributes: { locale: string } }[] };
    const enLoc = locData.data?.find((l) => l.attributes.locale === "en-US") ?? locData.data?.[0];
    if (!enLoc) return false;

    const patchRes = await ascFetch(`/appStoreVersionLocalizations/${enLoc.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        data: {
          type: "appStoreVersionLocalizations",
          id: enLoc.id,
          attributes: {
            ...(metadata.description && { description: metadata.description }),
            ...(metadata.keywords && { keywords: metadata.keywords }),
            ...(metadata.promotionalText && { promotionalText: metadata.promotionalText }),
          },
        },
      }),
    });

    if (!patchRes.ok) {
      const errText = await patchRes.text();
      console.error(`[ASC] Metadata patch failed: ${patchRes.status} ${errText}`);
      return false;
    }

    console.log(`[ASC] Metadata uploaded for ${project.name}`);
    return true;
  } catch (err) {
    console.error("[ASC] uploadASCMetadata error:", err);
    return false;
  }
}

export async function setupASCMonetization(
  project: Project,
  bundleIdOverride?: string,
): Promise<{
  ok: boolean;
  subscriptionGroupId?: string;
  monthlyProductId?: string;
  annualProductId?: string;
  message?: string;
}> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    return { ok: false, message: "Apple App Store Connect credentials not configured" };
  }

  try {
    const appId = await findOrCreateASCApp(project, bundleIdOverride);
    if (!appId) {
      return { ok: false, message: `App not found in App Store Connect for bundle ID: ${resolveAscBundleId(project, bundleIdOverride)}` };
    }

    const bundleId = resolveAscBundleId(project, bundleIdOverride);

    // ── Step 1: Find or create subscription group ──────────────────────────
    let subscriptionGroupId: string | undefined;

    const groupsRes = await ascFetch(`/subscriptionGroups?filter[app]=${appId}&limit=50`);
    if (groupsRes.ok) {
      const groupsData = await groupsRes.json() as { data: { id: string; attributes: { referenceName: string } }[] };
      const existing = groupsData.data?.find((g) => g.attributes.referenceName === "Premium");
      subscriptionGroupId = existing?.id;
    }

    if (!subscriptionGroupId) {
      const createGroupRes = await ascFetch("/subscriptionGroups", {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "subscriptionGroups",
            attributes: { referenceName: "Premium" },
            relationships: {
              app: { data: { type: "apps", id: appId } },
            },
          },
        }),
      });
      if (!createGroupRes.ok) {
        const err = await createGroupRes.text();
        console.error(`[ASC] Create subscription group failed: ${createGroupRes.status} ${err}`);
        return { ok: false, message: `Failed to create subscription group: ${createGroupRes.status}` };
      }
      const createGroupData = await createGroupRes.json() as { data: { id: string } };
      subscriptionGroupId = createGroupData.data.id;
      console.log(`[ASC] Created subscription group: ${subscriptionGroupId}`);
    } else {
      console.log(`[ASC] Reusing existing subscription group: ${subscriptionGroupId}`);
    }

    // ── Step 2: Create monthly subscription ────────────────────────────────
    const monthlyProductId = `${bundleId}.premium.monthly`;
    let monthlySubId: string | undefined;

    const existingSubs = await ascFetch(`/subscriptions?filter[subscriptionGroup]=${subscriptionGroupId}&limit=50`);
    if (existingSubs.ok) {
      const existingData = await existingSubs.json() as { data: { id: string; attributes: { productId: string } }[] };
      const existingMonthly = existingData.data?.find((s) => s.attributes.productId === monthlyProductId);
      monthlySubId = existingMonthly?.id;
      const existingAnnual = existingData.data?.find((s) => s.attributes.productId === `${bundleId}.premium.annual`);
      if (existingAnnual) {
        console.log(`[ASC] Reusing existing annual subscription: ${existingAnnual.id}`);
        return {
          ok: true,
          subscriptionGroupId,
          monthlyProductId,
          annualProductId: `${bundleId}.premium.annual`,
          message: "Subscription products already exist in App Store Connect",
        };
      }
    }

    if (!monthlySubId) {
      const createMonthlyRes = await ascFetch("/subscriptions", {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "subscriptions",
            attributes: {
              name: "Premium Monthly",
              productId: monthlyProductId,
              subscriptionPeriod: "ONE_MONTH",
              reviewNote: "7-day free trial, then $4.99/month for full access",
              groupLevel: 1,
            },
            relationships: {
              group: { data: { type: "subscriptionGroups", id: subscriptionGroupId } },
            },
          },
        }),
      });
      if (createMonthlyRes.ok) {
        const d = await createMonthlyRes.json() as { data: { id: string } };
        monthlySubId = d.data.id;
        console.log(`[ASC] Created monthly subscription: ${monthlyProductId}`);
      } else {
        const err = await createMonthlyRes.text();
        console.error(`[ASC] Monthly subscription creation failed: ${createMonthlyRes.status} ${err}`);
      }
    }

    // ── Step 3: Create annual subscription ─────────────────────────────────
    const annualProductId = `${bundleId}.premium.annual`;
    const createAnnualRes = await ascFetch("/subscriptions", {
      method: "POST",
      body: JSON.stringify({
        data: {
          type: "subscriptions",
          attributes: {
            name: "Premium Annual",
            productId: annualProductId,
            subscriptionPeriod: "ONE_YEAR",
            reviewNote: "Annual subscription at $29.99/year — best value",
            groupLevel: 2,
          },
          relationships: {
            group: { data: { type: "subscriptionGroups", id: subscriptionGroupId } },
          },
        },
      }),
    });
    if (createAnnualRes.ok) {
      console.log(`[ASC] Created annual subscription: ${annualProductId}`);
    } else {
      const err = await createAnnualRes.text();
      console.warn(`[ASC] Annual subscription may already exist or failed: ${createAnnualRes.status} ${err}`);
    }

    console.log(`[ASC] Monetization setup complete for ${project.name}`);
    return {
      ok: true,
      subscriptionGroupId,
      monthlyProductId,
      annualProductId,
      message: "App Store subscriptions created successfully ($4.99/mo · $29.99/yr)",
    };
  } catch (err) {
    console.error("[ASC] setupASCMonetization error:", err);
    return { ok: false, message: `ASC monetization error: ${String(err)}` };
  }
}

export async function uploadASCScreenshots(
  project: Project,
  screenshots: ComposedScreenshot[],
  bundleIdOverride?: string,
): Promise<{ ok: boolean; uploadedCount: number; screenshotSetId?: string; message?: string }> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    return { ok: false, uploadedCount: 0, message: "Apple App Store Connect credentials not configured" };
  }
  if (screenshots.length === 0) {
    return { ok: false, uploadedCount: 0, message: "No screenshots to upload" };
  }

  try {
    const appId = await findOrCreateASCApp(project, bundleIdOverride);
    if (!appId) {
      const bundleId = resolveAscBundleId(project, bundleIdOverride);
      return { ok: false, uploadedCount: 0, message: `App not found in ASC for bundle ID: ${bundleId}` };
    }

    const versionsRes = await ascFetch(
      `/apps/${appId}/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PREPARE_FOR_SUBMISSION`,
    );
    if (!versionsRes.ok) {
      return { ok: false, uploadedCount: 0, message: "No version in PREPARE_FOR_SUBMISSION — upload an EAS build first" };
    }
    const versionsData = await versionsRes.json() as { data: { id: string }[] };
    const versionId = versionsData.data?.[0]?.id;
    if (!versionId) {
      return { ok: false, uploadedCount: 0, message: "No PREPARE_FOR_SUBMISSION version found" };
    }

    const locRes = await ascFetch(`/appStoreVersions/${versionId}/appStoreVersionLocalizations`);
    if (!locRes.ok) return { ok: false, uploadedCount: 0, message: "Failed to get version localizations" };
    const locData = await locRes.json() as { data: { id: string; attributes: { locale: string } }[] };
    const enLoc = locData.data?.find((l) => l.attributes.locale === "en-US") ?? locData.data?.[0];
    if (!enLoc) return { ok: false, uploadedCount: 0, message: "No en-US localization found" };

    // Find or create a screenshot set for iPhone 6.7"
    const existingSetsRes = await ascFetch(
      `/appStoreVersionLocalizations/${enLoc.id}/appScreenshotSets`,
    );
    let screenshotSetId: string | undefined;
    if (existingSetsRes.ok) {
      const setsData = await existingSetsRes.json() as { data: { id: string; attributes: { screenshotDisplayType: string } }[] };
      const existing = setsData.data?.find((s) => s.attributes.screenshotDisplayType === "APP_IPHONE_65");
      screenshotSetId = existing?.id;
    }

    if (!screenshotSetId) {
      const createSetRes = await ascFetch("/appScreenshotSets", {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "appScreenshotSets",
            attributes: { screenshotDisplayType: "APP_IPHONE_65" },
            relationships: {
              appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: enLoc.id } },
            },
          },
        }),
      });
      if (!createSetRes.ok) {
        const err = await createSetRes.text();
        return { ok: false, uploadedCount: 0, message: `Failed to create screenshot set: ${createSetRes.status} ${err}` };
      }
      const setData = await createSetRes.json() as { data: { id: string } };
      screenshotSetId = setData.data.id;
      console.log(`[ASC] Created screenshot set: ${screenshotSetId}`);
    } else {
      console.log(`[ASC] Reusing existing screenshot set: ${screenshotSetId}`);
    }

    let uploadedCount = 0;

    for (const shot of screenshots) {
      try {
        const reserveRes = await ascFetch("/appScreenshots", {
          method: "POST",
          body: JSON.stringify({
            data: {
              type: "appScreenshots",
              attributes: {
                fileName: shot.fileName,
                fileSize: shot.fileSize,
              },
              relationships: {
                appScreenshotSet: { data: { type: "appScreenshotSets", id: screenshotSetId } },
              },
            },
          }),
        });

        if (!reserveRes.ok) {
          const err = await reserveRes.text();
          console.warn(`[ASC] Reserve screenshot failed: ${reserveRes.status} ${err}`);
          continue;
        }

        const reserveData = await reserveRes.json() as {
          data: {
            id: string;
            attributes: {
              uploadOperations: Array<{
                method: string;
                url: string;
                length: number;
                offset: number;
                requestHeaders: Array<{ name: string; value: string }>;
              }>;
            };
          };
        };
        const screenshotId = reserveData.data.id;
        const uploadOps = reserveData.data.attributes.uploadOperations ?? [];

        for (const op of uploadOps) {
          const chunk = shot.buffer.slice(op.offset, op.offset + op.length);
          const headers: Record<string, string> = {};
          for (const h of op.requestHeaders ?? []) {
            headers[h.name] = h.value;
          }
          const uploadRes = await fetch(op.url, {
            method: op.method,
            headers,
            body: chunk,
          });
          if (!uploadRes.ok) {
            console.warn(`[ASC] Upload chunk failed: ${uploadRes.status}`);
          }
        }

        const commitRes = await ascFetch(`/appScreenshots/${screenshotId}`, {
          method: "PATCH",
          body: JSON.stringify({
            data: {
              type: "appScreenshots",
              id: screenshotId,
              attributes: {
                uploaded: true,
                sourceFileChecksum: shot.md5,
              },
            },
          }),
        });

        if (commitRes.ok) {
          uploadedCount++;
          console.log(`[ASC] Screenshot uploaded and committed: ${shot.fileName}`);
        } else {
          const err = await commitRes.text();
          console.warn(`[ASC] Commit screenshot failed: ${commitRes.status} ${err}`);
        }
      } catch (err) {
        console.error(`[ASC] Error uploading screenshot ${shot.fileName}:`, err);
      }
    }

    return {
      ok: uploadedCount > 0,
      uploadedCount,
      screenshotSetId,
      message: `${uploadedCount} of ${screenshots.length} screenshots uploaded to App Store Connect`,
    };
  } catch (err) {
    console.error("[ASC] uploadASCScreenshots error:", err);
    return { ok: false, uploadedCount: 0, message: `ASC screenshot upload error: ${String(err)}` };
  }
}

export async function submitForASCReview(project: Project): Promise<{ ok: boolean; message: string }> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    return { ok: false, message: "Apple App Store Connect credentials not configured" };
  }

  try {
    const appId = await findOrCreateASCApp(project);
    if (!appId) {
      return { ok: false, message: `Unable to find or create app "${project.bundleId}" in App Store Connect.` };
    }

    const versionsRes = await ascFetch(
      `/apps/${appId}/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PREPARE_FOR_SUBMISSION`
    );
    if (!versionsRes.ok) {
      return { ok: false, message: "No version ready for submission. Upload the EAS build binary to ASC first." };
    }

    const versionsData = await versionsRes.json() as { data: { id: string }[] };
    const versionId = versionsData.data?.[0]?.id;
    if (!versionId) {
      return { ok: false, message: "No version in PREPARE_FOR_SUBMISSION state — upload the .ipa binary via EAS first." };
    }

    const submitRes = await ascFetch("/appStoreVersionSubmissions", {
      method: "POST",
      body: JSON.stringify({
        data: {
          type: "appStoreVersionSubmissions",
          relationships: {
            appStoreVersion: {
              data: { type: "appStoreVersions", id: versionId },
            },
          },
        },
      }),
    });

    if (!submitRes.ok) {
      const errText = await submitRes.text();
      return { ok: false, message: `ASC submission failed: ${submitRes.status} — ${errText}` };
    }

    console.log(`[ASC] Submitted ${project.name} for review`);
    return { ok: true, message: "Successfully submitted to App Store review queue" };
  } catch (err) {
    console.error("[ASC] submitForASCReview error:", err);
    return { ok: false, message: `ASC error: ${String(err)}` };
  }
}
