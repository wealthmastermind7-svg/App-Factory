import type { Project } from "@shared/schema";

const ASC_API = "https://api.appstoreconnect.apple.com/v1";
const ASC_KEY_ID = process.env.ASC_KEY_ID;
const ASC_ISSUER_ID = process.env.ASC_ISSUER_ID;
const ASC_PRIVATE_KEY = process.env.ASC_PRIVATE_KEY;

function base64url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function generateASCJWT(): Promise<string> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    throw new Error("ASC credentials not configured");
  }

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "ES256", kid: ASC_KEY_ID, typ: "JWT" };
  const payload = {
    iss: ASC_ISSUER_ID,
    iat: now,
    exp: now + 1200,
    aud: "appstoreconnect-v1",
  };

  const headerB64 = base64url(Buffer.from(JSON.stringify(header)));
  const payloadB64 = base64url(Buffer.from(JSON.stringify(payload)));
  const signingInput = `${headerB64}.${payloadB64}`;

  const { createSign } = await import("crypto");
  const sign = createSign("SHA256");
  sign.update(signingInput);
  sign.end();

  const privateKeyPem = ASC_PRIVATE_KEY.replace(/\\n/g, "\n");
  const signature = sign.sign({ key: privateKeyPem, dsaEncoding: "ieee-p1363" });
  const sigB64 = base64url(signature);

  return `${signingInput}.${sigB64}`;
}

async function ascFetch(path: string, options: RequestInit = {}) {
  const token = await generateASCJWT();
  const response = await fetch(`${ASC_API}${path}`, {
    ...options,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  return response;
}

export async function lookupASCApp(bundleId: string): Promise<string | null> {
  try {
    const res = await ascFetch(`/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&fields[apps]=bundleId,name`);
    if (!res.ok) {
      console.error(`[ASC] lookupApp failed: ${res.status} ${await res.text()}`);
      return null;
    }
    const data = await res.json() as { data: { id: string }[] };
    return data.data?.[0]?.id ?? null;
  } catch (err) {
    console.error("[ASC] lookupASCApp error:", err);
    return null;
  }
}

export async function uploadASCMetadata(project: Project, metadata: {
  title?: string;
  subtitle?: string;
  keywords?: string;
  description?: string;
  promotionalText?: string;
}): Promise<boolean> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    console.warn("[ASC] Credentials not configured — skipping metadata upload");
    return false;
  }

  try {
    const appId = await lookupASCApp(project.bundleId);
    if (!appId) {
      console.warn(`[ASC] App not found in ASC for bundle: ${project.bundleId}`);
      return false;
    }

    const versionsRes = await ascFetch(`/apps/${appId}/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PREPARE_FOR_SUBMISSION`);
    if (!versionsRes.ok) return false;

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
      console.error(`[ASC] Metadata patch failed: ${patchRes.status} ${await patchRes.text()}`);
      return false;
    }

    console.log(`[ASC] Metadata uploaded for ${project.name}`);
    return true;
  } catch (err) {
    console.error("[ASC] uploadASCMetadata error:", err);
    return false;
  }
}

export async function submitForASCReview(project: Project): Promise<{ ok: boolean; message: string }> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    return { ok: false, message: "Apple App Store Connect credentials not configured" };
  }

  try {
    const appId = await lookupASCApp(project.bundleId);
    if (!appId) {
      return { ok: false, message: `App "${project.bundleId}" not found in App Store Connect. Make sure the app is registered at appstoreconnect.apple.com.` };
    }

    const versionsRes = await ascFetch(`/apps/${appId}/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PREPARE_FOR_SUBMISSION`);
    if (!versionsRes.ok) {
      return { ok: false, message: "No version ready for submission. Complete the EAS build first." };
    }

    const versionsData = await versionsRes.json() as { data: { id: string }[] };
    const versionId = versionsData.data?.[0]?.id;
    if (!versionId) {
      return { ok: false, message: "No version in PREPARE_FOR_SUBMISSION state. Complete the EAS build and upload the binary first." };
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
