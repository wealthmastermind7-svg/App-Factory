import { randomUUID } from "crypto";
import { createHash } from "crypto";
import { db } from "./db";
import { projects, projectMetrics, agentLogs, appIdeas, discoveryRuns, apiKeys } from "@shared/schema";
import { eq, desc, sql } from "drizzle-orm";
import type {
  Project, InsertProject,
  ProjectMetrics, InsertMetrics,
  AgentLog, InsertLog,
  AppIdea, InsertIdea,
  DiscoveryRun, InsertDiscoveryRun,
  ApiKey,
} from "@shared/schema";

export interface IStorage {
  getProjects(): Promise<Project[]>;
  getProjectBySlug(slug: string): Promise<Project | undefined>;
  getProjectById(id: string): Promise<Project | undefined>;
  createProject(data: Omit<InsertProject, "id">): Promise<Project>;
  updateProject(id: string, data: Partial<Project>): Promise<Project | undefined>;
  deleteProject(id: string): Promise<void>;

  getMetrics(): Promise<ProjectMetrics[]>;
  getMetricsByProjectId(projectId: string): Promise<ProjectMetrics | undefined>;
  createOrUpdateMetrics(data: Omit<InsertMetrics, "id">): Promise<ProjectMetrics>;

  getLogs(projectId?: string): Promise<AgentLog[]>;
  createLog(data: Omit<InsertLog, "id">): Promise<AgentLog>;

  getIdeas(): Promise<AppIdea[]>;
  createIdea(data: Omit<InsertIdea, "id">): Promise<AppIdea>;
  updateIdea(id: string, data: Partial<AppIdea>): Promise<AppIdea | undefined>;
  deleteIdea(id: string): Promise<void>;

  getDiscoveryRuns(limit?: number): Promise<DiscoveryRun[]>;
  createDiscoveryRun(data: Omit<InsertDiscoveryRun, "id">): Promise<DiscoveryRun>;
  countProjectsCompletedToday(): Promise<number>;
  countRunningProjects(): Promise<number>;

  getApiKeys(): Promise<ApiKey[]>;
  createApiKey(name: string): Promise<{ record: ApiKey; plainKey: string }>;
  revokeApiKey(id: string): Promise<void>;
  validateApiKey(plainKey: string): Promise<ApiKey | null>;
}

export class DBStorage implements IStorage {
  async getProjects(): Promise<Project[]> {
    return db.select().from(projects).orderBy(desc(projects.createdAt));
  }

  async getProjectBySlug(slug: string): Promise<Project | undefined> {
    const [p] = await db.select().from(projects).where(eq(projects.slug, slug));
    return p;
  }

  async getProjectById(id: string): Promise<Project | undefined> {
    const [p] = await db.select().from(projects).where(eq(projects.id, id));
    return p;
  }

  async createProject(data: Omit<InsertProject, "id">): Promise<Project> {
    const [p] = await db.insert(projects).values({ ...data, id: randomUUID() }).returning();
    return p;
  }

  async updateProject(id: string, data: Partial<Project>): Promise<Project | undefined> {
    const [p] = await db.update(projects).set({ ...data, updatedAt: new Date() }).where(eq(projects.id, id)).returning();
    return p;
  }

  async deleteProject(id: string): Promise<void> {
    await db.delete(agentLogs).where(eq(agentLogs.projectId, id));
    await db.delete(projectMetrics).where(eq(projectMetrics.projectId, id));
    await db.delete(projects).where(eq(projects.id, id));
  }

  async getMetrics(): Promise<ProjectMetrics[]> {
    return db.select().from(projectMetrics);
  }

  async getMetricsByProjectId(projectId: string): Promise<ProjectMetrics | undefined> {
    const [m] = await db.select().from(projectMetrics).where(eq(projectMetrics.projectId, projectId));
    return m;
  }

  async createOrUpdateMetrics(data: Omit<InsertMetrics, "id">): Promise<ProjectMetrics> {
    const existing = await this.getMetricsByProjectId(data.projectId);
    if (existing) {
      const [m] = await db.update(projectMetrics)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(projectMetrics.projectId, data.projectId))
        .returning();
      return m;
    }
    const [m] = await db.insert(projectMetrics).values({ ...data, id: randomUUID() }).returning();
    return m;
  }

  async getLogs(projectId?: string): Promise<AgentLog[]> {
    if (projectId) {
      return db.select().from(agentLogs)
        .where(eq(agentLogs.projectId, projectId))
        .orderBy(desc(agentLogs.createdAt))
        .limit(200);
    }
    return db.select().from(agentLogs).orderBy(desc(agentLogs.createdAt)).limit(500);
  }

  async createLog(data: Omit<InsertLog, "id">): Promise<AgentLog> {
    const [l] = await db.insert(agentLogs).values({ ...data, id: randomUUID() }).returning();
    return l;
  }

  async getIdeas(): Promise<AppIdea[]> {
    return db.select().from(appIdeas).orderBy(desc(appIdeas.score), desc(appIdeas.createdAt));
  }

  async createIdea(data: Omit<InsertIdea, "id">): Promise<AppIdea> {
    const [i] = await db.insert(appIdeas).values({ ...data, id: randomUUID() }).returning();
    return i;
  }

  async updateIdea(id: string, data: Partial<AppIdea>): Promise<AppIdea | undefined> {
    const [i] = await db.update(appIdeas).set(data).where(eq(appIdeas.id, id)).returning();
    return i;
  }

  async deleteIdea(id: string): Promise<void> {
    await db.delete(appIdeas).where(eq(appIdeas.id, id));
  }

  async getDiscoveryRuns(limit = 10): Promise<DiscoveryRun[]> {
    return db.select().from(discoveryRuns).orderBy(desc(discoveryRuns.createdAt)).limit(limit);
  }

  async createDiscoveryRun(data: Omit<InsertDiscoveryRun, "id">): Promise<DiscoveryRun> {
    const [r] = await db.insert(discoveryRuns).values({ ...data, id: randomUUID() }).returning();
    return r;
  }

  async countProjectsCompletedToday(): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const rows = await db.select({ count: sql<number>`count(*)` })
      .from(projects)
      .where(sql`phase = 'uploaded' AND created_at >= ${today}`);
    return Number(rows[0]?.count ?? 0);
  }

  async countRunningProjects(): Promise<number> {
    const rows = await db.select({ count: sql<number>`count(*)` })
      .from(projects)
      .where(eq(projects.runStatus, "running"));
    return Number(rows[0]?.count ?? 0);
  }

  async getApiKeys(): Promise<ApiKey[]> {
    return db.select().from(apiKeys).orderBy(desc(apiKeys.createdAt));
  }

  async createApiKey(name: string): Promise<{ record: ApiKey; plainKey: string }> {
    const rawSecret = randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
    const plainKey = `atlas_${rawSecret}`;
    const prefix = plainKey.slice(0, 12);
    const hash = createHash("sha256").update(plainKey).digest("hex");
    const [record] = await db.insert(apiKeys).values({
      id: randomUUID(),
      name,
      keyPrefix: prefix,
      keyHash: hash,
      active: true,
    }).returning();
    return { record, plainKey };
  }

  async revokeApiKey(id: string): Promise<void> {
    await db.delete(apiKeys).where(eq(apiKeys.id, id));
  }

  async validateApiKey(plainKey: string): Promise<ApiKey | null> {
    const hash = createHash("sha256").update(plainKey).digest("hex");
    const [key] = await db.select().from(apiKeys)
      .where(eq(apiKeys.keyHash, hash));
    if (!key || !key.active) return null;
    await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, key.id));
    return key;
  }
}

export const storage = new DBStorage();
