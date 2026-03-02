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
const ASC_KEY_ID = process.env.ASC_KEY_ID;
const ASC_ISSUER_ID = process.env.ASC_ISSUER_ID;
const ASC_PRIVATE_KEY = process.env.ASC_PRIVATE_KEY;

const EAS_CLI = path.join(process.cwd(), "node_modules", ".bin", "eas");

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

async function listExpoApps(accountName: string): Promise<{ id: string; slug: string; fullName: string }[]> {
  try {
    const data = await expoGraphQL<{
      account: { byName: { apps: { id: string; slug: string; fullName: string }[] } | null };
    }>(
      `query ListApps($name: String!) { account { byName(accountName: $name) { apps(limit: 50, offset: 0) { id slug fullName } } } }`,
      { name: accountName }
    );
    return data.account?.byName?.apps ?? [];
  } catch {
    return [];
  }
}

async function findOrCreateExpoApp(project: Project): Promise<{ appId: string; fullName: string; accountName: string } | null> {
  try {
    const account = await getExpoAccount();
    const slug = toExpoSlug(project.name);

    let app = await findExpoApp(account.name, slug);
    if (!app) {
      console.log(`[EAS] Creating Expo project "${slug}" under @${account.name}...`);
      app = await createExpoApp(account.id, slug);

      if (!app) {
        console.warn(`[EAS] Project creation failed. Reusing an existing Expo project for "${project.name}"...`);
        const allApps = await listExpoApps(account.name);
        const reusable = allApps.find(a =>
          a.slug !== "budget-planner" && a.slug !== "sleep-cycle-alarm" &&
          a.slug !== "local-event-planner" && a.slug !== "home-chef-assistant" &&
          a.slug !== "smart-grocery-buddy"
        );
        if (reusable) {
          console.log(`[EAS] Reusing Expo project "${reusable.fullName}" for "${project.name}"`);
          app = { id: reusable.id, fullName: reusable.fullName };
        }
      }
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

function generateExpoTemplate(project: Project, expoProjectId: string, isHeroTrack: boolean): Record<string, string> {
  const slug = toExpoSlug(project.name);
  const appName = project.name;
  const description = (project.description ?? "Coming soon").slice(0, 150);

  const easJson = isHeroTrack
    ? {
        cli: { version: ">= 10.0.0", appVersionSource: "local" },
        build: {
          production: {
            ios: {
              buildConfiguration: "Release",
              distribution: "store",
              credentialsSource: "remote",
            },
          },
          preview: {
            ios: {
              simulator: true,
            },
          },
        },
        submit: {
          production: {
            ios: {
              ascApiKeyIssuerId: "$ASC_ISSUER_ID",
              ascApiKeyId: "$ASC_KEY_ID",
            },
          },
        },
      }
    : {
        cli: { version: ">= 10.0.0", appVersionSource: "local" },
        build: {
          production: {
            ios: {
              simulator: true,
            },
          },
          preview: {
            ios: {
              simulator: true,
            },
          },
        },
      };

  const workflowYaml = [
    "name: iOS App Store",
    "on:",
    "  workflow_dispatch: {}",
    "jobs:",
    "  build_ios:",
    "    name: Build iOS App Store",
    "    type: build",
    "    params:",
    "      platform: ios",
    "      profile: production",
    "  submit_ios:",
    "    name: Submit to App Store",
    "    type: submit",
    "    needs: [build_ios]",
    "    params:",
    "      platform: ios",
    "      profile: production",
  ].join("\n");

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
        extra: {
          eas: {
            projectId: expoProjectId,
          },
        },
      },
    }, null, 2),

    "eas.json": JSON.stringify(easJson, null, 2),

    ".eas/workflows/ios-appstore.yml": workflowYaml,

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

// ── Write source files to temp dir ────────────────────────────────────────

async function writeBuildFiles(project: Project, expoProjectId: string, isHeroTrack: boolean): Promise<string | null> {
  const buildDir = `/tmp/atlas-builds/${project.id}`;

  try {
    await mkdir(buildDir, { recursive: true });
    const files = generateExpoTemplate(project, expoProjectId, isHeroTrack);

    for (const [filename, content] of Object.entries(files)) {
      const filePath = path.join(buildDir, filename);
      await mkdir(path.dirname(filePath), { recursive: true });
      await writeFile(filePath, content, "utf8");
    }

    console.log(`[EAS] Build files written to ${buildDir}`);
    return buildDir;
  } catch (err) {
    console.error("[EAS] writeBuildFiles error:", err);
    return null;
  }
}

// ── Upload project archive to GCS (experiment track) ─────────────────────

async function getPresignedUploadUrl(): Promise<{ url: string; headers: Record<string, string>; bucketKey: string } | null> {
  try {
    const data = await expoGraphQL<{
      uploadSession: {
        createUploadSession: { url: string; headers: Record<string, string>; bucketKey: string };
      };
    }>(
      `mutation CreateUploadSession { uploadSession { createUploadSession(type: EAS_BUILD_GCS_PROJECT_SOURCES) } }`
    );
    const session = data.uploadSession?.createUploadSession;
    if (!session?.url) {
      console.error("[EAS] createUploadSession returned no url:", JSON.stringify(session));
      return null;
    }
    return session;
  } catch (err) {
    console.error("[EAS] getPresignedUploadUrl error:", err);
    return null;
  }
}

async function createAndUploadArchive(buildDir: string, projectId: string): Promise<string | null> {
  const archivePath = `/tmp/atlas-builds/${projectId}.tar.gz`;

  try {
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
    rm(archivePath, { force: true }).catch(() => {});
  }
}

// ── Create EAS build via GraphQL (experiment/simulator track) ────────────

async function createIosBuildJob(
  appId: string,
  bucketKey: string,
  project: Project,
): Promise<string | null> {
  const rawQuery = `mutation CreateIosBuild($appId: ID!, $job: IosJobInput!, $metadata: BuildMetadataInput) {
     build {
       createIosBuild(appId: $appId, job: $job, metadata: $metadata) {
         build { id status platform }
       }
     }
   }`;

  const variables = {
    appId,
    job: {
      type: "MANAGED",
      projectArchive: { type: "GCS", bucketKey },
      projectRootDirectory: ".",
      simulator: true,
      mode: "BUILD",
    },
    metadata: {
      appName: project.name,
      appIdentifier: project.bundleId,
      buildProfile: "production",
      workflow: "MANAGED",
      simulator: true,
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
    let json: { data?: { build?: { createIosBuild?: { build: { id: string; status: string; platform: string } } } }; errors?: { message: string }[] };

    try {
      json = JSON.parse(rawBody);
    } catch {
      console.error("[EAS] createIosBuild: non-JSON response:", rawBody.slice(0, 500));
      return null;
    }

    if (json.errors?.length) {
      console.error("[EAS] createIosBuild GraphQL errors:", json.errors.map((e) => e.message).join("; "));
      return null;
    }

    const build = json.data?.build?.createIosBuild?.build;
    if (!build?.id) {
      console.error("[EAS] createIosBuild returned no build ID. Full response:", rawBody.slice(0, 1000));
      return null;
    }

    console.log(`[EAS] iOS simulator build queued: ${build.id} (${build.status})`);
    return build.id;
  } catch (err) {
    console.error("[EAS] createIosBuildJob error:", err);
    return null;
  }
}

// ── EAS CLI build trigger (hero/App Store track) ──────────────────────────

async function ensureEASProjectSecrets(buildDir: string): Promise<void> {
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_PRIVATE_KEY || !EXPO_TOKEN) {
    console.warn("[EAS] ASC secrets not set — skipping EAS secret registration");
    return;
  }

  const secrets: [string, string, "string" | "file"][] = [
    ["ASC_KEY_ID", ASC_KEY_ID, "string"],
    ["ASC_ISSUER_ID", ASC_ISSUER_ID, "string"],
    ["ASC_PRIVATE_KEY", ASC_PRIVATE_KEY, "string"],
  ];

  const env = { ...process.env, EXPO_TOKEN, CI: "1" };

  for (const [name, value, type] of secrets) {
    try {
      await execFileAsync(
        EAS_CLI,
        ["secret:create", "--scope", "project", "--name", name, "--value", value, "--type", type, "--force", "--non-interactive"],
        { cwd: buildDir, env }
      );
      console.log(`[EAS] Secret registered: ${name}`);
    } catch (err) {
      const msg = String(err);
      if (msg.includes("already exists") || msg.includes("duplicate")) {
        console.log(`[EAS] Secret ${name} already exists — skipping`);
      } else {
        console.warn(`[EAS] Could not register secret ${name}:`, msg.slice(0, 200));
      }
    }
  }
}

async function triggerEASBuildViaCLI(buildDir: string): Promise<string | null> {
  const env = { ...process.env, EXPO_TOKEN, CI: "1" };

  try {
    // Initialize git repo so EAS CLI can pack source
    await execFileAsync("git", ["init"], { cwd: buildDir, env });
    await execFileAsync("git", ["config", "user.email", "atlas@factory.ai"], { cwd: buildDir, env });
    await execFileAsync("git", ["config", "user.name", "Atlas Factory"], { cwd: buildDir, env });
    await execFileAsync("git", ["add", "."], { cwd: buildDir, env });
    await execFileAsync("git", ["commit", "-m", "atlas-build"], { cwd: buildDir, env });
    console.log(`[EAS] Git repo initialized in ${buildDir}`);
  } catch (err) {
    console.warn("[EAS] Git init warning (non-fatal):", String(err).slice(0, 200));
  }

  try {
    console.log("[EAS] Triggering App Store build via EAS CLI...");
    const { stdout } = await execFileAsync(
      EAS_CLI,
      ["build", "--platform", "ios", "--profile", "production", "--non-interactive", "--json", "--no-wait"],
      { cwd: buildDir, env, timeout: 120_000 }
    );

    const parsed = JSON.parse(stdout.trim());
    const builds = Array.isArray(parsed) ? parsed : [parsed];
    const buildId = builds[0]?.id;

    if (!buildId) {
      console.error("[EAS CLI] No build ID in output:", stdout.slice(0, 500));
      return null;
    }

    console.log(`[EAS CLI] App Store build queued: ${buildId}`);
    return buildId;
  } catch (err) {
    console.error("[EAS CLI] eas build failed:", String(err).slice(0, 500));
    return null;
  }
}

// ── Apple credential setup before experiment build ────────────────────────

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

// ── App Store Connect submission (hero track) ────────────────────────────

export async function triggerAppStoreSubmission(
  buildId: string,
  ascAppId: string,
  buildDir: string,
): Promise<string | null> {
  if (!EXPO_TOKEN || !ASC_KEY_ID || !ASC_ISSUER_ID) {
    console.warn("[EAS] Missing credentials for App Store submission");
    return null;
  }

  const env = { ...process.env, EXPO_TOKEN, CI: "1" };

  try {
    console.log(`[EAS] Submitting build ${buildId} to App Store Connect (ASC App ID: ${ascAppId})...`);

    // Write a minimal eas.json with the submit profile using actual values
    const submitEasJson = {
      cli: { version: ">= 10.0.0" },
      submit: {
        production: {
          ios: {
            ascAppId,
            ascApiKeyIssuerId: ASC_ISSUER_ID,
            ascApiKeyId: ASC_KEY_ID,
          },
        },
      },
    };

    // Update the eas.json in the build dir (it already exists; overwrite the submit section)
    const easJsonPath = path.join(buildDir, "eas.json");
    let existing: Record<string, unknown> = {};
    try {
      existing = JSON.parse(await readFile(easJsonPath, "utf8"));
    } catch { /* start fresh */ }

    await writeFile(easJsonPath, JSON.stringify({ ...existing, ...submitEasJson, submit: submitEasJson.submit }, null, 2), "utf8");

    const { stdout } = await execFileAsync(
      EAS_CLI,
      ["submit", "--platform", "ios", "--id", buildId, "--profile", "production", "--non-interactive", "--json"],
      { cwd: buildDir, env, timeout: 120_000 }
    );

    let parsed: { id?: string; submissionId?: string }[] | { id?: string; submissionId?: string };
    try {
      parsed = JSON.parse(stdout.trim());
    } catch {
      console.error("[EAS] submit JSON parse error:", stdout.slice(0, 300));
      return null;
    }

    const entry = Array.isArray(parsed) ? parsed[0] : parsed;
    const submissionId = entry?.id ?? entry?.submissionId;

    if (!submissionId) {
      console.error("[EAS] No submission ID in output:", stdout.slice(0, 300));
      return null;
    }

    console.log(`[EAS] App Store submission queued: ${submissionId}`);
    return submissionId;
  } catch (err) {
    console.error("[EAS] triggerAppStoreSubmission error:", String(err).slice(0, 500));
    return null;
  }
}

export async function getEASSubmissionStatus(submissionId: string): Promise<{
  status: string;
  errorMessage?: string;
} | null> {
  if (!EXPO_TOKEN || !submissionId) return null;

  try {
    const data = await expoGraphQL<{
      submission: {
        byId: {
          id: string;
          status: string;
          platform: string;
          error?: { errorCode: string; message: string } | null;
        } | null;
      };
    }>(
      `query GetSubmission($submissionId: ID!) {
         submission { byId(submissionId: $submissionId) {
           id status platform error { errorCode message }
         }}
       }`,
      { submissionId }
    );

    const sub = data.submission?.byId;
    if (!sub) return null;

    return {
      status: sub.status,
      errorMessage: sub.error?.message,
    };
  } catch {
    return null;
  }
}

// ── Public API ─────────────────────────────────────────────────────────────

export async function triggerEASBuild(project: Project): Promise<{ buildId: string | null; buildDir?: string }> {
  if (!EXPO_TOKEN) {
    console.warn("[EAS] EXPO_TOKEN not set — skipping");
    return { buildId: null };
  }

  const isHeroTrack = project.track === "hero";

  try {
    const app = await findOrCreateExpoApp(project);
    if (!app) {
      console.error("[EAS] Could not find or create Expo project");
      return { buildId: null };
    }

    const buildDir = await writeBuildFiles(project, app.appId, isHeroTrack);
    if (!buildDir) {
      console.error("[EAS] Failed to write build files");
      return { buildId: null };
    }

    let buildId: string | null = null;

    if (isHeroTrack) {
      // Hero track: real App Store build via EAS CLI
      console.log(`[EAS] Hero track — triggering real App Store build for "${project.name}"`);

      // Register ASC secrets so the EAS cloud submission runner can access them
      await ensureEASProjectSecrets(buildDir);

      buildId = await triggerEASBuildViaCLI(buildDir);
    } else {
      // Experiment track: fast simulator build via GCS + GraphQL (unchanged)
      console.log(`[EAS] Experiment track — triggering simulator build for "${project.name}"`);

      await setupAppleCredentials(app.appId, project.bundleId ?? `com.atlas.${toExpoSlug(project.name)}`, project.name);

      const bucketKey = await createAndUploadArchive(buildDir, project.id);
      if (!bucketKey) {
        console.error("[EAS] Source upload failed — will retry next cycle");
        rm(buildDir, { recursive: true, force: true }).catch(() => {});
        return { buildId: null };
      }

      buildId = await createIosBuildJob(app.appId, bucketKey, project);
    }

    if (!buildId) {
      console.error("[EAS] Build creation failed — will retry next cycle");
      rm(buildDir, { recursive: true, force: true }).catch(() => {});
      return { buildId: null };
    }

    await storage.updateProject(project.id, { easBuildId: buildId });

    const buildUrl = `https://expo.dev/accounts/${app.accountName}/projects/${toExpoSlug(project.name)}/builds/${buildId}`;
    console.log(`[EAS] Build triggered for ${project.name}: ${buildUrl}`);

    // Return buildDir for hero track so scheduler can use it for submission
    return { buildId, buildDir: isHeroTrack ? buildDir : undefined };
  } catch (err) {
    console.error("[EAS] triggerEASBuild error:", err);
    return { buildId: null };
  }
}

export async function getEASBuildStatus(buildId: string): Promise<{
  status: string;
  platform: string;
  logsUrl?: string;
  artifactUrl?: string;
  completedAt?: string;
  errorMessage?: string;
} | null> {
  if (!EXPO_TOKEN || !buildId) return null;

  try {
    const data = await expoGraphQL<{
      builds: {
        byId: {
          id: string;
          status: string;
          platform: string;
          logFiles?: string[];
          artifacts?: { buildUrl?: string; applicationArchiveUrl?: string };
          completedAt?: string;
          error?: { errorCode: string; message: string } | null;
        } | null;
      };
    }>(
      `query GetBuild($buildId: ID!) {
         builds { byId(buildId: $buildId) {
           id status platform logFiles completedAt
           artifacts { buildUrl applicationArchiveUrl }
           error { errorCode message }
         }}
       }`,
      { buildId }
    );

    const build = data.builds?.byId;
    if (!build) return null;

    return {
      status: build.status,
      platform: build.platform,
      logsUrl: build.logFiles?.[0],
      artifactUrl: build.artifacts?.applicationArchiveUrl ?? build.artifacts?.buildUrl,
      completedAt: build.completedAt,
      errorMessage: build.error?.message,
    };
  } catch {
    return null;
  }
}
