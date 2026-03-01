import { db } from "./db";
import { projects, projectMetrics, agentLogs, appIdeas } from "@shared/schema";
import { randomUUID } from "crypto";
import { count } from "drizzle-orm";

export async function seedDatabase() {
  const [{ count: existing }] = await db.select({ count: count() }).from(projects);
  if (Number(existing) > 0) return;

  const seedProjects = [
    {
      id: randomUUID(),
      name: "FocusFlow",
      slug: "focusflow-ab12",
      bundleId: "com.atlas.focusflow",
      track: "portfolio",
      phase: "uploaded",
      status: "active",
      qualityScore: 9.1,
      failures: 0,
      version: "1.2.0",
      description: "Pomodoro-based deep work timer with AI session planning",
      category: "productivity",
    },
    {
      id: randomUUID(),
      name: "SleepSense",
      slug: "sleepsense-cd34",
      bundleId: "com.atlas.sleepsense",
      track: "portfolio",
      phase: "building",
      status: "active",
      qualityScore: 8.7,
      failures: 1,
      version: "1.0.0",
      description: "AI-powered sleep tracking and optimization app",
      category: "health",
    },
    {
      id: randomUUID(),
      name: "BudgetBot",
      slug: "budgetbot-ef56",
      bundleId: "com.atlas.budgetbot",
      track: "experiment",
      phase: "quality",
      status: "active",
      qualityScore: 7.8,
      failures: 0,
      version: "1.0.0",
      description: "Automated budget tracking with smart categorization",
      category: "finance",
    },
    {
      id: randomUUID(),
      name: "LexiLearn",
      slug: "lexilearn-gh78",
      bundleId: "com.atlas.lexilearn",
      track: "experiment",
      phase: "validation",
      status: "active",
      qualityScore: 0,
      failures: 0,
      version: "1.0.0",
      description: "Vocabulary builder with spaced repetition AI",
      category: "education",
    },
    {
      id: randomUUID(),
      name: "MoodMap",
      slug: "moodmap-ij90",
      bundleId: "com.atlas.moodmap",
      track: "experiment",
      phase: "review",
      status: "killed",
      qualityScore: 6.2,
      failures: 3,
      version: "1.0.0",
      description: "Mood tracking with pattern detection",
      category: "health",
    },
  ];

  await db.insert(projects).values(seedProjects);

  const metricsData = [
    { id: randomUUID(), projectId: seedProjects[0].id, installs: 1847, trialConversion: 8.3, retentionDay1: 42, retentionDay7: 28, revenue: 3240 },
    { id: randomUUID(), projectId: seedProjects[1].id, installs: 562, trialConversion: 6.1, retentionDay1: 35, retentionDay7: 19, revenue: 890 },
    { id: randomUUID(), projectId: seedProjects[2].id, installs: 89, trialConversion: 3.4, retentionDay1: 22, retentionDay7: 11, revenue: 120 },
    { id: randomUUID(), projectId: seedProjects[3].id, installs: 12, trialConversion: 0, retentionDay1: 0, retentionDay7: 0, revenue: 0 },
    { id: randomUUID(), projectId: seedProjects[4].id, installs: 43, trialConversion: 1.8, retentionDay1: 14, retentionDay7: 4, revenue: 18 },
  ];

  await db.insert(projectMetrics).values(metricsData);

  const logsData = [
    { id: randomUUID(), projectId: seedProjects[0].id, agent: "MercuryASO", phase: "uploaded", message: "App metadata uploaded successfully. Screenshots processed for all device sizes. Pricing tier T2 configured.", level: "success" },
    { id: randomUUID(), projectId: seedProjects[0].id, agent: "VulcanExpoBuilder", phase: "building", message: "EAS build completed. IPA uploaded to App Store Connect. Build number 47 registered.", level: "success" },
    { id: randomUUID(), projectId: seedProjects[0].id, agent: "SentinelQuality", phase: "quality", message: "Quality score: 9.1/10. All checks passed. RevenueCat integrated, paywall verified, onboarding complete.", level: "success" },
    { id: randomUUID(), projectId: seedProjects[1].id, agent: "VulcanExpoBuilder", phase: "building", message: "EAS cloud build initiated for iOS. Estimated completion in 8 minutes.", level: "info" },
    { id: randomUUID(), projectId: seedProjects[1].id, agent: "GlyphAssets", phase: "assets", message: "App icon generated at 1024x1024. 6 screenshot variants created for iPhone 14 Pro Max.", level: "success" },
    { id: randomUUID(), projectId: seedProjects[2].id, agent: "SentinelQuality", phase: "quality", message: "Quality scoring in progress. RevenueCat check passed. Paywall component detected. Feature screen count: 3.", level: "info" },
    { id: randomUUID(), projectId: seedProjects[3].id, agent: "VegaValidation", phase: "validation", message: "Market validation underway. Checking App Store competition density for vocabulary apps.", level: "info" },
    { id: randomUUID(), projectId: seedProjects[4].id, agent: "SentinelQuality", phase: "review", message: "Quality score 6.2 — below experiment threshold of 7.5. Third failure recorded. Project flagged for kill.", level: "error" },
    { id: randomUUID(), projectId: seedProjects[0].id, agent: "PulseMarketing", phase: "marketing", message: "TikTok hook scripts generated. Instagram captions written. Hashtag sets compiled for FocusFlow launch.", level: "success" },
    { id: randomUUID(), projectId: seedProjects[1].id, agent: "NovaPRD", phase: "prd", message: "PRD generated: 12 user stories, 3 core screens, monetization strategy defined. Hard paywall with 7-day trial.", level: "success" },
  ];

  await db.insert(agentLogs).values(logsData);

  const ideasData = [
    { id: randomUUID(), title: "HabitStack – AI-powered habit bundling app", description: "Helps users bundle habits together using behavioral science principles. AI suggests optimal habit pairs based on existing routines.", category: "health", status: "queued", priority: 8 },
    { id: randomUUID(), title: "ReelScript – TikTok script generator", description: "AI tool that generates viral TikTok scripts based on trending topics, target audience, and creator style preferences.", category: "entertainment", status: "processing", priority: 9 },
    { id: randomUUID(), title: "ColdCloser – Sales email optimizer", description: "Analyzes cold email sequences and rewrites them with AI to improve open rates and response rates for B2B sales.", category: "productivity", status: "queued", priority: 6 },
    { id: randomUUID(), title: "PocketCFO – Micro-business finance tracker", description: "Simple financial tracking for freelancers and solopreneurs. Auto-categorizes expenses, tracks invoices, estimates quarterly taxes.", category: "finance", status: "queued", priority: 7 },
  ];

  await db.insert(appIdeas).values(ideasData);

  console.log("Database seeded successfully");
}
