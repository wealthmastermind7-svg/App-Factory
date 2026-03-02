import forge from "node-forge";
import { webcrypto } from "crypto";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { mkdirSync } from "fs";

const ASC_API = "https://api.appstoreconnect.apple.com/v1";
const EAS_GRAPHQL = "https://api.expo.dev/graphql";
const EXPO_TOKEN = process.env.EXPO_TOKEN;
const ASC_KEY_ID = process.env.ASC_KEY_ID;
const ASC_ISSUER_ID = process.env.ASC_ISSUER_ID;
const ASC_PRIVATE_KEY = process.env.ASC_PRIVATE_KEY;

const APPLE_TEAM_ID = "K48UPLLVU9";
const APPLE_TEAM_NAME = "ADAM CHAMUNORWA MUPINDA";
const EAS_ACCOUNT_ID = "1494266a-cc24-4253-a557-673652a2e768";

const CERT_STORE_PATH = "./data/atlas-cert-store.json";

interface CertStore {
  p12Base64: string;
  p12Password: string;
  ascCertId: string;
  ascCertSerial: string;
  easCertId?: string;
  savedAt: string;
}

function loadCertStore(): CertStore | null {
  try {
    if (existsSync(CERT_STORE_PATH)) {
      return JSON.parse(readFileSync(CERT_STORE_PATH, "utf8")) as CertStore;
    }
  } catch {}
  return null;
}

function saveCertStore(store: CertStore): void {
  try {
    mkdirSync("./data", { recursive: true });
    writeFileSync(CERT_STORE_PATH, JSON.stringify(store, null, 2), "utf8");
  } catch (err) {
    console.error("[AppleCreds] Failed to save cert store:", err);
  }
}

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

// ── Fetch existing distribution certificates from EAS ─────────────────────

async function fetchExistingEASCerts(): Promise<{ id: string; serialNumber: string } | null> {
  try {
    const data = await expoGraphQL<{
      account: {
        byName: {
          appleDistributionCertificates: { id: string; serialNumber: string }[];
        };
      };
    }>(
      `query GetCerts($accountName: String!) {
         account { byName(accountName: $accountName) {
           appleDistributionCertificates { id serialNumber }
         }}
       }`,
      { accountName: "cerolauto" }
    );
    const certs = data.account?.byName?.appleDistributionCertificates ?? [];
    if (certs.length > 0) {
      console.log(`[AppleCreds] Found ${certs.length} existing EAS distribution cert(s), using: ${certs[0].id}`);
      return certs[0];
    }
    return null;
  } catch (err) {
    console.error("[AppleCreds] fetchExistingEASCerts error:", err);
    return null;
  }
}

// ── Fetch existing Apple ASC certificate (when 409 on create) ─────────────

async function fetchExistingASCCert(): Promise<{ ascCertId: string; certContent: string; serialNumber: string } | null> {
  try {
    const res = await ascFetch("/certificates?filter[certificateType]=IOS_DISTRIBUTION");
    if (!res.ok) return null;
    const data = await res.json() as {
      data: { id: string; attributes: { certificateContent: string; serialNumber: string } }[];
    };
    const cert = data.data?.[0];
    if (cert) {
      console.log(`[AppleCreds] Found existing Apple distribution cert: ${cert.id} (serial: ${cert.attributes.serialNumber})`);
      return { ascCertId: cert.id, certContent: cert.attributes.certificateContent, serialNumber: cert.attributes.serialNumber };
    }
    return null;
  } catch (err) {
    console.error("[AppleCreds] fetchExistingASCCert error:", err);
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
    // 1. Check persistent cert store (survives server restarts)
    const stored = loadCertStore();
    if (stored) {
      console.log(`[AppleCreds] Found persisted cert store (ascCertId: ${stored.ascCertId})`);
      // If it already has an EAS cert ID, use it directly
      if (stored.easCertId) {
        cache.easCertId = stored.easCertId;
        cache.ascCertId = stored.ascCertId;
        cache.ascCertSerial = stored.ascCertSerial;
        console.log(`[AppleCreds] Distribution certificate ready (from store). EAS: ${stored.easCertId}`);
        return { easCertId: stored.easCertId };
      }
      // Has p12 but no EAS cert yet — re-upload to EAS
      console.log("[AppleCreds] Stored cert has no EAS ID — re-uploading p12 to EAS...");
      const easCertId = await uploadCertToEAS(stored.p12Base64, stored.p12Password);
      if (easCertId) {
        stored.easCertId = easCertId;
        saveCertStore(stored);
        cache.easCertId = easCertId;
        cache.ascCertId = stored.ascCertId;
        cache.ascCertSerial = stored.ascCertSerial;
        console.log(`[AppleCreds] Distribution certificate ready (re-uploaded). EAS: ${easCertId}`);
        return { easCertId };
      }
    }

    // 2. Try to reuse an already-uploaded EAS cert (no local store)
    const existingEASCert = await fetchExistingEASCerts();
    if (existingEASCert) {
      cache.easCertId = existingEASCert.id;
      const ascCert = await fetchExistingASCCert();
      if (ascCert) {
        cache.ascCertId = ascCert.ascCertId;
        cache.ascCertSerial = ascCert.serialNumber;
      }
      console.log(`[AppleCreds] Distribution certificate ready (reused from EAS). EAS: ${existingEASCert.id}`);
      return { easCertId: existingEASCert.id };
    }

    // 3. Create a brand new cert via Apple ASC with fresh key pair
    const { privateKeyPem, csrBase64 } = generateKeyAndCSR();
    const appleResult = await submitCSRToApple(csrBase64);

    if (!appleResult) {
      console.error("[AppleCreds] Apple CSR failed — no slots available or API error. Cannot proceed.");
      return null;
    }

    const { p12Base64, password } = buildP12(appleResult.certContent, privateKeyPem);

    // Persist p12 immediately so restarts can re-use it
    saveCertStore({
      p12Base64,
      p12Password: password,
      ascCertId: appleResult.ascCertId,
      ascCertSerial: appleResult.serialNumber,
      savedAt: new Date().toISOString(),
    });

    const easCertId = await uploadCertToEAS(p12Base64, password);
    if (!easCertId) return null;

    // Update store with EAS cert ID
    saveCertStore({
      p12Base64,
      p12Password: password,
      ascCertId: appleResult.ascCertId,
      ascCertSerial: appleResult.serialNumber,
      easCertId,
      savedAt: new Date().toISOString(),
    });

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

// ── App Store Connect app lookup / creation ────────────────────────────────

async function lookupASCAppId(bundleId: string): Promise<string | null> {
  try {
    const res = await ascFetch(`/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&fields[apps]=id,bundleId`);
    if (!res.ok) return null;
    const data = await res.json() as { data: { id: string }[] };
    return data.data?.[0]?.id ?? null;
  } catch {
    return null;
  }
}

async function createASCApp(bundleId: string, appName: string): Promise<string | null> {
  try {
    const res = await ascFetch("/apps", {
      method: "POST",
      body: JSON.stringify({
        data: {
          type: "apps",
          attributes: {
            bundleId,
            name: appName.slice(0, 30),
            primaryLocale: "en-US",
            sku: bundleId.replace(/\./g, "-").slice(0, 50),
            usesThirdPartyContent: false,
          },
        },
      }),
    });

    if (res.status === 409 || res.status === 422) {
      console.log(`[AppleCreds] ASC app may already exist for ${bundleId}, looking up...`);
      return lookupASCAppId(bundleId);
    }

    if (!res.ok) {
      const err = await res.text();
      console.error(`[AppleCreds] createASCApp failed ${res.status}: ${err.slice(0, 300)}`);
      return null;
    }

    const data = await res.json() as { data: { id: string } };
    console.log(`[AppleCreds] ASC app created: ${data.data.id} for ${bundleId}`);
    return data.data.id;
  } catch (err) {
    console.error("[AppleCreds] createASCApp error:", err);
    return null;
  }
}

export async function ensureASCApp(bundleId: string, appName: string): Promise<string | null> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY) {
    console.warn("[AppleCreds] ASC credentials missing — cannot ensure ASC app");
    return null;
  }

  const existing = await lookupASCAppId(bundleId);
  if (existing) {
    console.log(`[AppleCreds] Found existing ASC app: ${existing} for ${bundleId}`);
    return existing;
  }

  return createASCApp(bundleId, appName);
}
