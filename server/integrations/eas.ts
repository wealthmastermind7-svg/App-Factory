import type { Project } from "@shared/schema";
import { storage } from "../storage";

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

async function findExpoApp(accountName: string, slug: string): Promise<string | null> {
  try {
    const data = await expoGraphQL<{ app: { byFullName: { id: string } | null } }>(
      `query GetApp($fullName: String!) { app { byFullName(fullName: $fullName) { id } } }`,
      { fullName: `@${accountName}/${slug}` }
    );
    return data.app?.byFullName?.id ?? null;
  } catch {
    return null;
  }
}

async function createExpoApp(accountId: string, projectName: string): Promise<string | null> {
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
      return app.id;
    }
    return null;
  } catch (err) {
    console.error("[EAS] createExpoApp error:", err);
    return null;
  }
}

function toExpoSlug(name: string): string {
  // Convert app name to a clean slug: lowercase, hyphens, no special chars
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 50);
}

async function findOrCreateExpoApp(project: Project): Promise<{ appId: string; accountName: string } | null> {
  try {
    const account = await getExpoAccount();
    const slug = toExpoSlug(project.name);

    let appId = await findExpoApp(account.name, slug);
    if (!appId) {
      console.log(`[EAS] Creating Expo project "${slug}" under @${account.name}...`);
      appId = await createExpoApp(account.id, slug);
    } else {
      console.log(`[EAS] Found existing Expo project "${slug}" under @${account.name}: ${appId}`);
    }

    if (!appId) return null;
    return { appId, accountName: account.name };
  } catch (err) {
    console.error("[EAS] findOrCreateExpoApp error:", err);
    return null;
  }
}

export async function triggerEASBuild(project: Project): Promise<string | null> {
  if (!EXPO_TOKEN) {
    console.warn("[EAS] EXPO_TOKEN not set — skipping build trigger");
    return null;
  }

  try {
    const app = await findOrCreateExpoApp(project);
    if (!app) {
      console.error("[EAS] Could not find or create Expo app");
      return null;
    }

    const { appId, accountName } = app;
    console.log(`[EAS] Triggering iOS build for @${accountName}, appId=${appId}`);

    const data = await expoGraphQL<{
      builds: { createBuild: { id: string; status: string } };
    }>(
      `mutation TriggerBuild($appId: ID!, $platform: AppPlatform!, $workflow: BuildWorkflow!) {
         builds { createBuild(appId: $appId, platform: $platform, workflow: $workflow) { id status } }
       }`,
      { appId, platform: "IOS", workflow: "MANAGED" }
    );

    const buildId = data.builds?.createBuild?.id;
    if (!buildId) {
      console.error("[EAS] No build ID returned");
      return null;
    }

    const status = data.builds.createBuild.status;
    await storage.updateProject(project.id, { easBuildId: buildId });
    console.log(`[EAS] Build triggered: ${buildId} for "${project.name}" (status: ${status})`);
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
  if (!EXPO_TOKEN) return null;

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
        };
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
  } catch (err) {
    console.error("[EAS] getEASBuildStatus error:", err);
    return null;
  }
}
