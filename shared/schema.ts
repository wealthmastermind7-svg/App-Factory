import { pgTable, text, varchar, integer, real, timestamp, boolean, serial } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const projects = pgTable("projects", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  bundleId: text("bundle_id").notNull(),
  track: text("track").notNull().default("experiment"),
  phase: text("phase").notNull().default("research"),
  status: text("status").notNull().default("active"),
  qualityScore: real("quality_score").notNull().default(0),
  failures: integer("failures").notNull().default(0),
  version: text("version").notNull().default("1.0.0"),
  description: text("description"),
  category: text("category"),
  runStatus: text("run_status").notNull().default("idle"),
  easBuildId: text("eas_build_id"),
  easSubmissionId: text("eas_submission_id"),
  snackUrl: text("snack_url"),
  replitLink: text("replit_link"),
  replitPrompt: text("replit_prompt"),
  stitchScreenshots: text("stitch_screenshots"),
  ascBundleId: text("asc_bundle_id"),
  rcOfferingKey: text("rc_offering_key"),
  monthlyPrice: real("monthly_price").default(4.99),
  annualPrice: real("annual_price").default(29.99),
  autopilot: boolean("autopilot").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const projectMetrics = pgTable("project_metrics", {
  id: varchar("id").primaryKey(),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  installs: integer("installs").notNull().default(0),
  trialConversion: real("trial_conversion").notNull().default(0),
  retentionDay1: real("retention_day1").notNull().default(0),
  retentionDay7: real("retention_day7").notNull().default(0),
  revenue: real("revenue").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const agentLogs = pgTable("agent_logs", {
  id: varchar("id").primaryKey(),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  agent: text("agent").notNull(),
  phase: text("phase").notNull(),
  message: text("message").notNull(),
  level: text("level").notNull().default("info"),
  output: text("output"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const appIdeas = pgTable("app_ideas", {
  id: varchar("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull().default("queued"),
  priority: integer("priority").notNull().default(0),
  score: real("score").notNull().default(0),
  source: text("source"),
  rawContext: text("raw_context"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const discoveryRuns = pgTable("discovery_runs", {
  id: varchar("id").primaryKey(),
  ideasFound: integer("ideas_found").notNull().default(0),
  ideasPromoted: integer("ideas_promoted").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  createdAt: true,
  updatedAt: true,
});
export const insertMetricsSchema = createInsertSchema(projectMetrics).omit({
  updatedAt: true,
});
export const insertLogSchema = createInsertSchema(agentLogs).omit({
  createdAt: true,
});
export const insertIdeaSchema = createInsertSchema(appIdeas).omit({
  createdAt: true,
});
export const insertDiscoveryRunSchema = createInsertSchema(discoveryRuns).omit({
  createdAt: true,
});

export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type ProjectMetrics = typeof projectMetrics.$inferSelect;
export type InsertMetrics = z.infer<typeof insertMetricsSchema>;
export type AgentLog = typeof agentLogs.$inferSelect;
export type InsertLog = z.infer<typeof insertLogSchema>;
export type AppIdea = typeof appIdeas.$inferSelect;
export type InsertIdea = z.infer<typeof insertIdeaSchema>;
export type DiscoveryRun = typeof discoveryRuns.$inferSelect;
export type InsertDiscoveryRun = z.infer<typeof insertDiscoveryRunSchema>;

export type User = { id: string; username: string; password: string };
export type InsertUser = { username: string; password: string };

export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertConversationSchema = createInsertSchema(conversations).omit({ id: true, createdAt: true });
export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });
export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

export const apiKeys = pgTable("api_keys", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  keyPrefix: text("key_prefix").notNull(),
  keyHash: text("key_hash").notNull(),
  active: boolean("active").notNull().default(true),
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertApiKeySchema = createInsertSchema(apiKeys).omit({ createdAt: true, lastUsedAt: true });
export type ApiKey = typeof apiKeys.$inferSelect;
export type InsertApiKey = z.infer<typeof insertApiKeySchema>;

export const PHASES = [
  "research", "validation", "feasibility", "prd",
  "build", "review", "quality", "assets",
  "aso", "promo", "marketing", "ready_for_eas",
  "building", "submitting", "uploaded"
] as const;

export const AGENTS = [
  "OrionResearch", "VegaValidation", "TitanFeasibility",
  "NovaPRD", "VulcanExpoBuilder", "AegisReviewer",
  "SentinelQuality", "GlyphAssets", "MercuryASO",
  "EchoPromo", "PulseMarketing"
] as const;

export type Phase = typeof PHASES[number];
export type AgentName = typeof AGENTS[number];
