import type { Project } from "@shared/schema";
import { storage } from "../storage";
import { execFile } from "child_process";
import { promisify } from "util";
import { mkdir, writeFile, rm, readFile } from "fs/promises";
import path from "path";
import {
  ensureDistributionCertificate,
  ensureProvisioningProfile,
  ensureIosAppBuildCredentials,
} from "./apple-credentials";

const execFileAsync = promisify(execFile);
const EAS_GRAPHQL = "https://api.expo.dev/graphql";
const EXPO_TOKEN = process.env.EXPO_TOKEN;

async function expoGraphQL<T = unknown>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(EAS_GRAPHQL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${EXPO_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Expo GraphQL HTTP error ${response.status}: ${text}`);
  }

  const json = await response.json() as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) {
    throw new Error(`Expo GraphQL errors: ${json.errors.map((e) => e.message).join("; ")}`);
  }
  return json.data as T;
}

interface ExpoAccount {
  id: string;
  name: string;
}

async function getExpoAccount(): Promise<ExpoAccount> {
  const data = await expoGraphQL<{ me: { username: string; accounts: ExpoAccount[] } }>(
    `query MeQuery { me { username accounts { id name } } }`
  );
  const account = data.me?.accounts?.[0];
  if (!account) throw new Error("No Expo account found for this token");
  return account;
}

async function findExpoApp(accountName: string, slug: string): Promise<{ id: string; fullName: string } | null> {
  try {
    const data = await expoGraphQL<{ app: { byFullName: { id: string; fullName: string } | null } }>(
      `query GetApp($fullName: String!) { app { byFullName(fullName: $fullName) { id fullName } } }`,
      { fullName: `@${accountName}/${slug}` }
    );
    return data.app?.byFullName ?? null;
  } catch {
    return null;
  }
}

async function createExpoApp(accountId: string, projectName: string): Promise<{ id: string; fullName: string } | null> {
  try {
    const data = await expoGraphQL<{ app: { createApp: { id: string; fullName: string } } }>(
      `mutation CreateApp($accountId: ID!, $projectName: String!) {
         app { createApp(appInput: { accountId: $accountId, projectName: $projectName }) { id fullName } }
       }`,
      { accountId, projectName }
    );
    const app = data.app?.createApp;
    if (app) {
      console.log(`[EAS] Created Expo project: ${app.fullName} (${app.id})`);
    }
    return app ?? null;
  } catch (err) {
    console.error("[EAS] createExpoApp error:", err);
    return null;
  }
}

export function toExpoSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 50);
}

async function findOrCreateExpoApp(project: Project): Promise<{ appId: string; fullName: string; accountName: string } | null> {
  try {
    const account = await getExpoAccount();
    const slug = toExpoSlug(project.name);

    let app = await findExpoApp(account.name, slug);
    if (!app) {
      console.log(`[EAS] Creating Expo project "${slug}" under @${account.name}...`);
      app = await createExpoApp(account.id, slug);
    } else {
      console.log(`[EAS] Found Expo project ${app.fullName} (${app.id})`);
    }

    if (!app) return null;
    return { appId: app.id, fullName: app.fullName, accountName: account.name };
  } catch (err) {
    console.error("[EAS] findOrCreateExpoApp error:", err);
    return null;
  }
}

// ── Source code generation ─────────────────────────────────────────────────

function generateExpoTemplate(project: Project): Record<string, string> {
  const slug = toExpoSlug(project.name);
  const appName = project.name;
  const description = (project.description ?? "Coming soon").slice(0, 150);

  return {
    "package.json": JSON.stringify({
      name: slug,
      version: "1.0.0",
      main: "App.tsx",
      scripts: { start: "expo start", ios: "expo run:ios" },
      dependencies: {
        "expo": "~52.0.0",
        "expo-status-bar": "~2.0.0",
        "react": "18.3.1",
        "react-native": "0.76.5",
      },
      devDependencies: {
        "@babel/core": "^7.25.2",
        "typescript": "~5.3.3",
        "@types/react": "~18.3.12",
      },
    }, null, 2),

    "app.json": JSON.stringify({
      expo: {
        name: appName,
        slug,
        version: "1.0.0",
        orientation: "portrait",
        userInterfaceStyle: "light",
        assetBundlePatterns: ["**/*"],
        ios: {
          bundleIdentifier: project.bundleId,
          buildNumber: "1",
          supportsTablet: true,
        },
        android: {
          package: project.bundleId,
          versionCode: 1,
        },
      },
    }, null, 2),

    "eas.json": JSON.stringify({
      cli: { version: ">= 10.0.0", appVersionSource: "local" },
      build: {
        production: {
          ios: {
            buildConfiguration: "Release",
            credentialsSource: "remote",
          },
        },
      },
    }, null, 2),

    "App.tsx": [
      `import { View, Text, StyleSheet, StatusBar } from 'react-native';`,
      `export default function App() {`,
      `  return (`,
      `    <View style={styles.container}>`,
      `      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />`,
      `      <View style={styles.content}>`,
      `        <Text style={styles.emoji}>🚀</Text>`,
      `        <Text style={styles.title}>${appName.replace(/'/g, "\\'")}</Text>`,
      `        <Text style={styles.subtitle}>${description.replace(/'/g, "\\'")}</Text>`,
      `        <Text style={styles.tag}>Built by Atlas Factory</Text>`,
      `      </View>`,
      `    </View>`,
      `  );`,
      `}`,
      `const styles = StyleSheet.create({`,
      `  container: { flex: 1, backgroundColor: '#ffffff' },`,
      `  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },`,
      `  emoji: { fontSize: 64, marginBottom: 16 },`,
      `  title: { fontSize: 28, fontWeight: '800', color: '#1a1a1a', textAlign: 'center', marginBottom: 12 },`,
      `  subtitle: { fontSize: 15, color: '#6b7280', textAlign: 'center', lineHeight: 22, marginBottom: 24 },`,
      `  tag: { fontSize: 11, color: '#d1d5db', letterSpacing: 1 },`,
      `});`,
    ].join("\n"),

    "tsconfig.json": JSON.stringify({
      extends: "expo/tsconfig.base",
      compilerOptions: { strict: true },
    }, null, 2),

    "babel.config.js": [
      `module.exports = function(api) {`,
      `  api.cache(true);`,
      `  return { presets: ['babel-preset-expo'] };`,
      `};`,
    ].join("\n"),
  };
}

// ── Upload project archive to GCS ─────────────────────────────────────────

async function getPresignedUploadUrl(): Promise<{ url: string; headers: Record<string, string>; bucketKey: string } | null> {
  try {
    const data = await expoGraphQL<{
      uploadSession: {
        createUploadSession: { url: string; headers: Record<string, string>; bucketKey: string };
      };
    }>(
      `mutation CreateUploadSession { uploadSession { createUploadSession(type: EAS_BUILD_GCS_PROJECT_SOURCES) } }`
    );
    return data.uploadSession?.createUploadSession ?? null;
  } catch (err) {
    console.error("[EAS] getPresignedUploadUrl error:", err);
    return null;
  }
}

async function createAndUploadArchive(project: Project): Promise<string | null> {
  const buildDir = `/tmp/atlas-builds/${project.id}`;
  const archivePath = `/tmp/atlas-builds/${project.id}.tar.gz`;

  try {
    await mkdir(buildDir, { recursive: true });
    const files = generateExpoTemplate(project);
    for (const [filename, content] of Object.entries(files)) {
      await writeFile(path.join(buildDir, filename), content, "utf8");
    }

    await execFileAsync("tar", ["-czf", archivePath, "-C", buildDir, "."]);
    console.log(`[EAS] Archive created: ${archivePath}`);

    const session = await getPresignedUploadUrl();
    if (!session) {
      console.error("[EAS] Failed to get presigned upload URL");
      return null;
    }

    const archiveData = await readFile(archivePath);
    const uploadRes = await fetch(session.url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/octet-stream",
        ...session.headers,
      },
      body: archiveData,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      console.error(`[EAS] Archive upload failed ${uploadRes.status}: ${errText.slice(0, 200)}`);
      return null;
    }

    console.log(`[EAS] Archive uploaded. Bucket key: ${session.bucketKey}`);
    return session.bucketKey;
  } catch (err) {
    console.error("[EAS] createAndUploadArchive error:", err);
    return null;
  } finally {
    rm(buildDir, { recursive: true, force: true }).catch(() => {});
    rm(archivePath, { force: true }).catch(() => {});
  }
}

// ── Create the actual EAS build via GraphQL ────────────────────────────────

async function createIosBuildJob(
  appId: string,
  bucketKey: string,
  project: Project,
): Promise<string | null> {
  const rawQuery = `mutation CreateIosBuild($appId: ID!, $job: IosJobInput!, $metadata: BuildMetadataInput) {
     build {
       createIosBuild(appId: $appId, job: $job, metadata: $metadata) {
         id status
       }
     }
   }`;

  const variables = {
    appId,
    job: {
      type: "MANAGED",
      projectArchive: { type: "GCS", bucketKey },
      projectRootDirectory: ".",
      distribution: "STORE",
      buildProfile: "production",
      mode: "BUILD",
    },
    metadata: {
      appName: project.name,
      appIdentifier: project.bundleId,
      buildProfile: "production",
      workflow: "MANAGED",
      distribution: "STORE",
      appVersion: "1.0.0",
      appBuildVersion: "1",
      runWithNoWaitFlag: true,
    },
  };

  try {
    const response = await fetch(EAS_GRAPHQL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${EXPO_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: rawQuery, variables }),
    });

    const rawBody = await response.text();
    let json: { data?: { build?: { createIosBuild?: { id: string; status: string } } }; errors?: { message: string }[] };

    try {
      json = JSON.parse(rawBody);
    } catch {
      console.error("[EAS] createIosBuild: non-JSON response:", rawBody.slice(0, 500));
      return null;
    }

    if (json.errors?.length) {
      console.error("[EAS] createIosBuild GraphQL errors:", json.errors.map((e) => e.message).join("; "));
      console.error("[EAS] Full response:", rawBody.slice(0, 1000));
      return null;
    }

    if (!response.ok) {
      console.error(`[EAS] createIosBuild HTTP ${response.status}: ${rawBody.slice(0, 500)}`);
      return null;
    }

    const build = json.data?.build?.createIosBuild;
    if (!build?.id) {
      console.error("[EAS] createIosBuild returned no build ID. Full response:", rawBody.slice(0, 1000));
      return null;
    }

    console.log(`[EAS] iOS build queued: ${build.id} (${build.status})`);
    return build.id;
  } catch (err) {
    console.error("[EAS] createIosBuildJob error:", err);
    return null;
  }
}

// ── Apple credential setup before build ───────────────────────────────────

async function setupAppleCredentials(
  appId: string,
  bundleId: string,
  appName: string,
): Promise<boolean> {
  console.log(`[EAS] Setting up Apple credentials for ${bundleId}...`);

  const certResult = await ensureDistributionCertificate();
  if (!certResult) {
    console.warn("[EAS] Could not set up distribution certificate — build may fail at signing");
    return false;
  }

  const profileResult = await ensureProvisioningProfile(bundleId, appName);
  if (!profileResult) {
    console.warn("[EAS] Could not set up provisioning profile — build may fail at signing");
    return false;
  }

  const linked = await ensureIosAppBuildCredentials(
    appId,
    profileResult.easAppIdentifierId,
    certResult.easCertId,
    profileResult.easProfileId,
  );

  if (!linked) {
    console.warn("[EAS] Could not link build credentials — build may fail at signing");
    return false;
  }

  console.log(`[EAS] Apple credentials ready for ${bundleId}`);
  return true;
}

// ── Public API ─────────────────────────────────────────────────────────────

export async function triggerEASBuild(project: Project): Promise<string | null> {
  if (!EXPO_TOKEN) {
    console.warn("[EAS] EXPO_TOKEN not set — skipping");
    return null;
  }

  try {
    // 1. Ensure the Expo project exists
    const app = await findOrCreateExpoApp(project);
    if (!app) {
      console.error("[EAS] Could not find or create Expo project");
      return null;
    }

    // 2. Auto-provision Apple signing credentials
    await setupAppleCredentials(app.appId, project.bundleId ?? `com.atlas.${toExpoSlug(project.name)}`, project.name);

    // 3. Generate + upload the minimal React Native source
    const bucketKey = await createAndUploadArchive(project);
    if (!bucketKey) {
      console.error("[EAS] Source upload failed — storing project link only");
      await storage.updateProject(project.id, { easBuildId: app.appId });
      return app.appId;
    }

    // 4. Trigger the cloud build
    const buildId = await createIosBuildJob(app.appId, bucketKey, project);
    if (!buildId) {
      console.error("[EAS] Build creation failed — storing project link only");
      await storage.updateProject(project.id, { easBuildId: app.appId });
      return app.appId;
    }

    // 5. Store the real build ID
    await storage.updateProject(project.id, { easBuildId: buildId });

    const buildUrl = `https://expo.dev/accounts/${app.accountName}/projects/${toExpoSlug(project.name)}/builds/${buildId}`;
    console.log(`[EAS] Build triggered for ${project.name}: ${buildUrl}`);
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
  if (!EXPO_TOKEN || !buildId) return null;

  try {
    const data = await expoGraphQL<{
      builds: {
        byId: {
          id: string;
          status: string;
          platform: string;
          logsPageUrl?: string;
          artifacts?: { buildUrl?: string };
          completedAt?: string;
        } | null;
      };
    }>(
      `query GetBuild($buildId: ID!) {
         builds { byId(buildId: $buildId) {
           id status platform logsPageUrl completedAt
           artifacts { buildUrl }
         }}
       }`,
      { buildId }
    );

    const build = data.builds?.byId;
    if (!build) return null;

    return {
      status: build.status,
      platform: build.platform,
      logsUrl: build.logsPageUrl,
      artifactUrl: build.artifacts?.buildUrl,
      completedAt: build.completedAt,
    };
  } catch {
    return null;
  }
}
