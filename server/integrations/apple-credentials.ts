import forge from "node-forge";
import { webcrypto } from "crypto";

const ASC_API = "https://api.appstoreconnect.apple.com/v1";
const EAS_GRAPHQL = "https://api.expo.dev/graphql";
const EXPO_TOKEN = process.env.EXPO_TOKEN;
const ASC_KEY_ID = process.env.ASC_KEY_ID;
const ASC_ISSUER_ID = process.env.ASC_ISSUER_ID;
const ASC_PRIVATE_KEY = process.env.ASC_PRIVATE_KEY;

const APPLE_TEAM_ID = "K48UPLLVU9";
const APPLE_TEAM_NAME = "ADAM CHAMUNORWA MUPINDA";
const EAS_ACCOUNT_ID = "1494266a-cc24-4253-a557-673652a2e768";

interface CredCache {
  easCertId: string | null;
  ascCertId: string | null;
  ascCertSerial: string | null;
  profiles: Map<string, { easProfileId: string; easAppIdentifierId: string }>;
}

const cache: CredCache = {
  easCertId: null,
  ascCertId: null,
  ascCertSerial: null,
  profiles: new Map(),
};

// ── JWT for ASC API ────────────────────────────────────────────────────────

function b64url(input: Buffer | ArrayBuffer): string {
  const buf = input instanceof ArrayBuffer ? Buffer.from(input) : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function generateASCJWT(): Promise<string> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    throw new Error("ASC credentials not configured");
  }
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(Buffer.from(JSON.stringify({ alg: "ES256", kid: ASC_KEY_ID, typ: "JWT" })));
  const payload = b64url(Buffer.from(JSON.stringify({ iss: ASC_ISSUER_ID, iat: now, exp: now + 1200, aud: "appstoreconnect-v1" })));
  const pemStr = ASC_PRIVATE_KEY.replace(/\\n/g, "\n").trim();
  const pemBody = pemStr.replace(/-----BEGIN PRIVATE KEY-----/g, "").replace(/-----END PRIVATE KEY-----/g, "").replace(/-----BEGIN EC PRIVATE KEY-----/g, "").replace(/-----END EC PRIVATE KEY-----/g, "").replace(/\s+/g, "");
  const keyDer = Uint8Array.from(Buffer.from(pemBody, "base64"));
  const cryptoKey = await webcrypto.subtle.importKey("pkcs8", keyDer, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const signature = await webcrypto.subtle.sign({ name: "ECDSA", hash: { name: "SHA-256" } }, cryptoKey, Buffer.from(`${header}.${payload}`));
  return `${header}.${payload}.${b64url(signature)}`;
}

async function ascFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = await generateASCJWT();
  return fetch(`${ASC_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
}

// ── EAS GraphQL helper ─────────────────────────────────────────────────────

async function expoGraphQL<T = unknown>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(EAS_GRAPHQL, {
    method: "POST",
    headers: { Authorization: `Bearer ${EXPO_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`Expo GraphQL HTTP error ${response.status}: ${await response.text()}`);
  const json = await response.json() as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(`EAS GraphQL: ${json.errors.map((e) => e.message).join("; ")}`);
  return json.data as T;
}

// ── Step 1: Generate RSA key + CSR using node-forge ───────────────────────

function generateKeyAndCSR(): { privateKeyPem: string; csrBase64: string } {
  console.log("[AppleCreds] Generating 2048-bit RSA key pair...");
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const csr = forge.pki.createCertificationRequest();
  csr.publicKey = keys.publicKey;
  csr.setSubject([
    { name: "commonName", value: "iPhone Distribution" },
    { name: "organizationName", value: "Atlas Factory" },
  ]);
  csr.sign(keys.privateKey, forge.md.sha256.create());

  const csrPem = forge.pki.certificationRequestToPem(csr);
  const csrBase64 = csrPem
    .replace("-----BEGIN CERTIFICATE REQUEST-----", "")
    .replace("-----END CERTIFICATE REQUEST-----", "")
    .replace(/\s+/g, "");

  const privateKeyPem = forge.pki.privateKeyToPem(keys.privateKey);
  console.log("[AppleCreds] Key pair + CSR generated");
  return { privateKeyPem, csrBase64 };
}

// ── Step 2: Submit CSR to Apple ASC API ───────────────────────────────────

async function submitCSRToApple(csrBase64: string): Promise<{
  ascCertId: string;
  certContent: string;
  serialNumber: string;
} | null> {
  console.log("[AppleCreds] Submitting CSR to Apple ASC API...");
  const res = await ascFetch("/certificates", {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "certificates",
        attributes: { certificateType: "IOS_DISTRIBUTION", csrContent: csrBase64 },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[AppleCreds] CSR submission failed ${res.status}: ${errText.slice(0, 400)}`);
    return null;
  }

  const data = await res.json() as {
    data: { id: string; attributes: { certificateContent: string; serialNumber: string } };
  };

  const attrs = data.data.attributes;
  console.log(`[AppleCreds] Apple certificate created: ${data.data.id} (serial: ${attrs.serialNumber})`);
  return { ascCertId: data.data.id, certContent: attrs.certificateContent, serialNumber: attrs.serialNumber };
}

// ── Step 3: Build PKCS#12 (p12) from Apple cert + private key ─────────────

function buildP12(certContent: string, privateKeyPem: string): { p12Base64: string; password: string } {
  const password = Math.random().toString(36).slice(2, 18);
  const certDer = forge.util.decode64(certContent);
  const cert = forge.pki.certificateFromAsn1(forge.asn1.fromDer(certDer));
  const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
  const p12Asn1 = forge.pkcs12.toPkcs12Asn1(privateKey, [cert], password, { algorithm: "3des" });
  const p12Der = forge.asn1.toDer(p12Asn1).getBytes();
  const p12Base64 = forge.util.encode64(p12Der);
  console.log("[AppleCreds] p12 archive built");
  return { p12Base64, password };
}

// ── Step 4: Upload distribution certificate to EAS ────────────────────────

async function uploadCertToEAS(p12Base64: string, password: string): Promise<string | null> {
  console.log("[AppleCreds] Uploading distribution certificate to EAS...");
  try {
    const data = await expoGraphQL<{
      appleDistributionCertificate: {
        createAppleDistributionCertificate: { id: string };
      };
    }>(
      `mutation UploadDistCert($input: AppleDistributionCertificateInput!, $accountId: ID!) {
         appleDistributionCertificate {
           createAppleDistributionCertificate(
             appleDistributionCertificateInput: $input,
             accountId: $accountId
           ) { id serialNumber }
         }
       }`,
      {
        input: { certP12: p12Base64, certPassword: password, appleTeamId: APPLE_TEAM_ID },
        accountId: EAS_ACCOUNT_ID,
      }
    );
    const id = data.appleDistributionCertificate?.createAppleDistributionCertificate?.id;
    if (id) console.log(`[AppleCreds] EAS certificate uploaded: ${id}`);
    return id ?? null;
  } catch (err) {
    console.error("[AppleCreds] uploadCertToEAS error:", err);
    return null;
  }
}

// ── Public: Ensure distribution certificate exists ─────────────────────────

export async function ensureDistributionCertificate(): Promise<{ easCertId: string } | null> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY || !EXPO_TOKEN) {
    console.warn("[AppleCreds] Missing credentials — cannot auto-generate certificate");
    return null;
  }

  if (cache.easCertId) {
    console.log(`[AppleCreds] Using cached distribution certificate: ${cache.easCertId}`);
    return { easCertId: cache.easCertId };
  }

  try {
    const { privateKeyPem, csrBase64 } = generateKeyAndCSR();
    const appleResult = await submitCSRToApple(csrBase64);
    if (!appleResult) return null;

    const { p12Base64, password } = buildP12(appleResult.certContent, privateKeyPem);
    const easCertId = await uploadCertToEAS(p12Base64, password);
    if (!easCertId) return null;

    cache.easCertId = easCertId;
    cache.ascCertId = appleResult.ascCertId;
    cache.ascCertSerial = appleResult.serialNumber;

    console.log(`[AppleCreds] Distribution certificate ready. EAS: ${easCertId}`);
    return { easCertId };
  } catch (err) {
    console.error("[AppleCreds] ensureDistributionCertificate error:", err);
    return null;
  }
}

// ── Step 5: Register bundle ID in ASC ─────────────────────────────────────

async function registerBundleId(bundleId: string, appName: string): Promise<string | null> {
  console.log(`[AppleCreds] Registering bundle ID: ${bundleId}`);
  const res = await ascFetch("/bundleIds", {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "bundleIds",
        attributes: { identifier: bundleId, name: appName.slice(0, 50), platform: "IOS" },
      },
    }),
  });

  if (res.status === 409 || res.status === 422) {
    const lookupRes = await ascFetch(`/bundleIds?filter[identifier]=${encodeURIComponent(bundleId)}`);
    if (lookupRes.ok) {
      const lookupData = await lookupRes.json() as { data: { id: string }[] };
      const existingId = lookupData.data?.[0]?.id;
      if (existingId) {
        console.log(`[AppleCreds] Bundle ID already registered: ${existingId}`);
        return existingId;
      }
    }
    console.warn(`[AppleCreds] Bundle ID conflict but could not find existing: ${bundleId}`);
    return null;
  }

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[AppleCreds] registerBundleId failed ${res.status}: ${errText.slice(0, 300)}`);
    return null;
  }

  const data = await res.json() as { data: { id: string } };
  console.log(`[AppleCreds] Bundle ID registered: ${data.data.id}`);
  return data.data.id;
}

// ── Step 6: Create App Store distribution provisioning profile in ASC ──────

async function createProfileInASC(
  ascBundleIdId: string,
  ascCertId: string,
): Promise<string | null> {
  console.log("[AppleCreds] Creating App Store distribution profile in ASC...");
  const res = await ascFetch("/profiles", {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "profiles",
        attributes: { name: `atlas-dist-${Date.now()}`, profileType: "IOS_APP_STORE" },
        relationships: {
          bundleId: { data: { type: "bundleIds", id: ascBundleIdId } },
          certificates: { data: [{ type: "certificates", id: ascCertId }] },
          devices: { data: [] },
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[AppleCreds] createProfileInASC failed ${res.status}: ${errText.slice(0, 400)}`);
    return null;
  }

  const data = await res.json() as { data: { attributes: { profileContent: string } } };
  const profileContent = data.data.attributes.profileContent;
  console.log(`[AppleCreds] Provisioning profile created (${profileContent.length} chars)`);
  return profileContent;
}

// ── Step 7: Create EAS Apple App Identifier ───────────────────────────────

async function createEASAppIdentifier(bundleId: string): Promise<string | null> {
  try {
    const data = await expoGraphQL<{
      appleAppIdentifier: {
        createAppleAppIdentifier: { id: string };
      };
    }>(
      `mutation CreateAppId($input: AppleAppIdentifierInput!, $accountId: ID!) {
         appleAppIdentifier {
           createAppleAppIdentifier(
             appleAppIdentifierInput: $input,
             accountId: $accountId
           ) { id }
         }
       }`,
      {
        input: { bundleIdentifier: bundleId, appleTeamId: APPLE_TEAM_ID },
        accountId: EAS_ACCOUNT_ID,
      }
    );
    const id = data.appleAppIdentifier?.createAppleAppIdentifier?.id;
    if (id) console.log(`[AppleCreds] EAS App Identifier created: ${id}`);
    return id ?? null;
  } catch (err) {
    const msg = String(err);
    if (msg.includes("already exists") || msg.includes("duplicate")) {
      console.log("[AppleCreds] EAS App Identifier already exists, querying...");
      return queryEASAppIdentifier(bundleId);
    }
    console.error("[AppleCreds] createEASAppIdentifier error:", err);
    return null;
  }
}

async function queryEASAppIdentifier(bundleId: string): Promise<string | null> {
  try {
    const data = await expoGraphQL<{
      account: {
        byName: {
          appleAppIdentifiers: { id: string; bundleIdentifier: string }[];
        };
      };
    }>(
      `query GetAppIds($accountName: String!) {
         account { byName(accountName: $accountName) {
           appleAppIdentifiers { id bundleIdentifier }
         }}
       }`,
      { accountName: "cerolauto" }
    );
    const ids = data.account?.byName?.appleAppIdentifiers ?? [];
    const found = ids.find((i) => i.bundleIdentifier === bundleId);
    if (found) console.log(`[AppleCreds] Found existing EAS App Identifier: ${found.id}`);
    return found?.id ?? null;
  } catch (err) {
    console.error("[AppleCreds] queryEASAppIdentifier error:", err);
    return null;
  }
}

// ── Step 8: Upload provisioning profile to EAS ────────────────────────────

async function uploadProfileToEAS(profileContent: string, easAppIdentifierId: string): Promise<string | null> {
  console.log("[AppleCreds] Uploading provisioning profile to EAS...");
  try {
    const data = await expoGraphQL<{
      appleProvisioningProfile: {
        createAppleProvisioningProfile: { id: string };
      };
    }>(
      `mutation UploadProfile($input: AppleProvisioningProfileInput!, $accountId: ID!, $appIdentifierId: ID!) {
         appleProvisioningProfile {
           createAppleProvisioningProfile(
             appleProvisioningProfileInput: $input,
             accountId: $accountId,
             appleAppIdentifierId: $appIdentifierId
           ) { id }
         }
       }`,
      {
        input: { appleProvisioningProfile: profileContent },
        accountId: EAS_ACCOUNT_ID,
        appIdentifierId: easAppIdentifierId,
      }
    );
    const id = data.appleProvisioningProfile?.createAppleProvisioningProfile?.id;
    if (id) console.log(`[AppleCreds] EAS provisioning profile uploaded: ${id}`);
    return id ?? null;
  } catch (err) {
    console.error("[AppleCreds] uploadProfileToEAS error:", err);
    return null;
  }
}

// ── Public: Ensure provisioning profile for a bundle ID ───────────────────

export async function ensureProvisioningProfile(
  bundleId: string,
  appName: string,
): Promise<{ easProfileId: string; easAppIdentifierId: string } | null> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY || !EXPO_TOKEN) {
    console.warn("[AppleCreds] Missing credentials — cannot auto-generate provisioning profile");
    return null;
  }

  const cached = cache.profiles.get(bundleId);
  if (cached) {
    console.log(`[AppleCreds] Using cached profile for ${bundleId}: ${cached.easProfileId}`);
    return cached;
  }

  if (!cache.ascCertId) {
    console.error("[AppleCreds] No ASC cert ID available — call ensureDistributionCertificate first");
    return null;
  }

  try {
    const ascBundleIdId = await registerBundleId(bundleId, appName);
    if (!ascBundleIdId) return null;

    const profileContent = await createProfileInASC(ascBundleIdId, cache.ascCertId);
    if (!profileContent) return null;

    let easAppIdentifierId = await createEASAppIdentifier(bundleId);
    if (!easAppIdentifierId) return null;

    const easProfileId = await uploadProfileToEAS(profileContent, easAppIdentifierId);
    if (!easProfileId) return null;

    const result = { easProfileId, easAppIdentifierId };
    cache.profiles.set(bundleId, result);
    console.log(`[AppleCreds] Profile ready for ${bundleId}`);
    return result;
  } catch (err) {
    console.error("[AppleCreds] ensureProvisioningProfile error:", err);
    return null;
  }
}

// ── Public: Link credentials to an Expo app and return build credential ID ─

export async function ensureIosAppBuildCredentials(
  expoAppId: string,
  easAppIdentifierId: string,
  easCertId: string,
  easProfileId: string,
): Promise<string | null> {
  try {
    const iosCredData = await expoGraphQL<{
      iosAppCredentials: {
        createIosAppCredentials: { id: string };
      };
    }>(
      `mutation CreateIosCreds($input: IosAppCredentialsInput!, $appId: ID!, $appIdentifierId: ID!) {
         iosAppCredentials {
           createIosAppCredentials(
             iosAppCredentialsInput: $input,
             appId: $appId,
             appleAppIdentifierId: $appIdentifierId
           ) { id }
         }
       }`,
      {
        input: { appleTeamId: APPLE_TEAM_ID },
        appId: expoAppId,
        appIdentifierId: easAppIdentifierId,
      }
    );

    const iosCredId = iosCredData.iosAppCredentials?.createIosAppCredentials?.id;
    if (!iosCredId) throw new Error("createIosAppCredentials returned no ID");

    const buildCredData = await expoGraphQL<{
      iosAppBuildCredentials: {
        createIosAppBuildCredentials: { id: string };
      };
    }>(
      `mutation CreateBuildCreds($input: IosAppBuildCredentialsInput!, $iosCredId: ID!) {
         iosAppBuildCredentials {
           createIosAppBuildCredentials(
             iosAppBuildCredentialsInput: $input,
             iosAppCredentialsId: $iosCredId
           ) { id }
         }
       }`,
      {
        input: {
          iosDistributionType: "APP_STORE",
          distributionCertificateId: easCertId,
          provisioningProfileId: easProfileId,
        },
        iosCredId,
      }
    );

    const buildCredId = buildCredData.iosAppBuildCredentials?.createIosAppBuildCredentials?.id;
    if (buildCredId) console.log(`[AppleCreds] iOS build credentials linked: ${buildCredId}`);
    return buildCredId ?? null;
  } catch (err) {
    const msg = String(err);
    if (msg.includes("already exists") || msg.includes("duplicate") || msg.includes("Unique")) {
      console.log("[AppleCreds] iOS build credentials already linked — proceeding");
      return "existing";
    }
    console.error("[AppleCreds] ensureIosAppBuildCredentials error:", err);
    return null;
  }
}
