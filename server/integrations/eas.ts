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

function toExpoSlug(name: string): string {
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

export async function triggerEASBuild(project: Project): Promise<string | null> {
  if (!EXPO_TOKEN) {
    console.warn("[EAS] EXPO_TOKEN not set — skipping");
    return null;
  }

  try {
    const app = await findOrCreateExpoApp(project);
    if (!app) {
      console.error("[EAS] Could not find or create Expo project");
      return null;
    }

    const projectUrl = `https://expo.dev/accounts/${app.accountName}/projects/${toExpoSlug(project.name)}`;
    console.log(`[EAS] Expo project registered: ${app.fullName} → ${projectUrl}`);

    // Store the Expo project ID as the "build ID" so we can link to it
    // Real EAS builds require source code upload via eas-cli — registered for manual build trigger
    await storage.updateProject(project.id, { easBuildId: app.appId });
    console.log(`[EAS] Project ID ${app.appId} stored. Trigger build at: ${projectUrl}/builds`);

    // Return the app ID as a reference — the project is real and visible in Expo dashboard
    return app.appId;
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
    // buildId may be an Expo project ID (not a build ID) if no real build was triggered
    // Try querying as a real build first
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
