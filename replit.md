# Atlas — Autonomous App Factory

## Recent Changes (Mar 2026)
- **Expo Snack removed**: All projects now show the Replit card as the only build output
- **Replit referral links**: All Replit Agent URLs go through `https://replit.com/refer/wealthmastermin?stack=Build&prompt=...`
- **Onboarding spec in Gemini**: Gemini now outputs 5–8 onboarding screen specs per app (per category best practices)
- **Stitch generates all screens**: Onboarding screens (5–8) + 3 main-tab screens = up to 11 screens per project
- **Screenshot gallery**: Screenshots stored as JSON in `stitch_screenshots` DB column; displayed as horizontal-scroll phone frames above Replit card on project detail page
- **DB column added**: `stitch_screenshots text` added to projects table

A fully autonomous 24/7 mobile app factory dashboard that uses AI agents to discover market opportunities, build React Native/Expo apps, and ship them to the App Store — with zero human intervention required.

## Architecture Overview

### Autonomous Pipeline
Atlas runs 5 parallel pipelines continuously. Each project flows through 14 phases, fully automated:

```
research → validation → feasibility → prd → build → review →
quality → assets → aso → promo → marketing → ready_for_eas →
building → uploaded
```

- **Auto-pilot** (`project.autopilot = true`): after each phase completes, the engine automatically fires the next agent
- **Quality gate** (phase `quality`): `SentinelQuality` scores the project 0–10. Score < 7.5 → project killed automatically
- **MAX_PARALLEL = 5**: enforced in both the engine and scheduler — never exceeds 5 simultaneous running projects

### KimiScout — Discovery Engine
File: `server/discovery/scout.ts`

- Uses Moonshot `moonshot-v1-128k` with the built-in `$web_search` tool (web-search agents)
- Autonomously browses Reddit (r/AppIdeas, r/startups, r/entrepreneur), App Store trending, and Product Hunt
- Runs a multi-turn tool use loop — Moonshot calls its own web search, returns results, continues until JSON output is produced
- Each idea includes: `title`, `description`, `category`, `source`, `score` (0–10), `rawContext`
- Deduplicates against existing ideas and projects before saving
- Only ideas scoring ≥ 6.0 are saved; only ≥ 7.5 are auto-promoted

### Scheduler
File: `server/scheduler.ts`

- **Discovery cycle**: every 6 hours (first run 30s after server boot)
  1. `runDiscovery()` from KimiScout
  2. Auto-promotes top-scored ideas (≥ 7.5) up to fill remaining parallel capacity
  3. Logs discovery run to `discovery_runs` table
- **Health check**: every 90 seconds
  - Finds projects stuck running > 10 minutes → marks `runStatus: "error"`
  - Re-fires stalled auto-pilot chains (idle autopilot projects idle > 5 min)
  - Enforces MAX_PARALLEL cap

### Agent Engine
File: `server/agents/engine.ts`

11 AI agents across three model tiers:

**Code generation — dual-agent pipeline** (`ready_for_eas` phase):

Stage 1 — Design: **Gemini 2.5 Flash** (multimodal, uses reference images)
- File: `server/integrations/gemini-design.ts` — `generateGeminiDesignSpec()`
- Analyzes 4+ premium app screenshots to produce a unique Visual DNA spec per app
- Spec covers: palette, hero layout type, card style, typography scale, unique elements, brand feel
- Uses `AI_INTEGRATIONS_GEMINI_BASE_URL` + `AI_INTEGRATIONS_GEMINI_API_KEY`

Stage 2 — Code: **Claude Opus 4.6** (primary, best complex code reasoning)
- File: `server/integrations/claude-code.ts` — `generateClaudeAppCode()`
- Receives Gemini design spec + VulcanExpoBuilder prompt → generates complete App.js
- Uses `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` + `AI_INTEGRATIONS_ANTHROPIC_API_KEY` (Replit-managed)
- `max_tokens: 8192`, model: `claude-opus-4-6`

Stage 3 — Fallback: **Gemini 2.5 Flash** (code gen if Claude unavailable)
- File: `server/integrations/gemini-design.ts` — `generateGeminiAppCode()`

Stage 4 — Fallback: **Kimi K2.5** (final fallback)
- Uses `MOONSHOT_API_KEY`, 240s timeout

Stage 5 — Static: `generatePremiumAppCode()` from `server/integrations/app-template.ts`

**VulcanExpoBuilder prompt** (`server/agents/vulcan-expo-builder.ts`):
- `buildVulcanPrompt(project, blueprint)` — builds system + user prompt in SKILL.md format
- Category-specific data models: fitness (muscleGroup/sets/reps/weight), finance (amount/category/date/recurring), health (dose/time/taken), education (lessonsTotal/lessonsDone/difficulty), travel (destination/country/budget/visited), etc.
- 8 realistic pre-populated INITIAL_ITEMS per category (e.g., "Bench Press", "Netflix", "Avocado Toast")
- App-name keyword detection: "sleep/wake" → bedtime fields, "split/bill" → participants, "habit/streak" → frequency/longestStreak
- Domain-unique primary interactions: fitness marks one SET complete, finance logs expense with amount+category, travel stamps destinations visited

**Research/web search** (`moonshot-v1-128k` with `$web_search` tool):
- `OrionResearch` — market research
- `VegaValidation` — idea validation
- `TitanFeasibility` — technical feasibility
- `NovaPRD` — product requirements
- `AegisReviewer` — code review
- `SentinelQuality` — quality gate (score/kill)

**Lightweight analysis** (`moonshot-v1-8k`, 4096 tokens):
- `GlyphAssets` — icon/splash asset specs
- `MercuryASO` — App Store metadata
- `EchoPromo` — promotional copy
- `PulseMarketing` — marketing strategy

### Expo Snack Preview — Instant QR Codes
File: `server/integrations/snack.ts`

Generates an instant Expo Go preview URL for every project (no API key or build needed):
- Builds a `https://snack.expo.dev/?platform=ios&name=...&code=...` URL with the app source code embedded as query parameters
- Stored in `projects.snackUrl` (column: `snack_url`)
- **Backfill**: On server startup (10s delay), all projects without a `snackUrl` get one automatically (1.5s rate limit)
- **Pipeline hook**: Fires at the `ready_for_eas` phase before the EAS build begins
- **UI**: Project detail page shows an "Expo Go Preview" card with a 160×160 QR code (rendered by `qrcode.react`) and an "Open in Expo Snack" link

### EAS Integration — Real Cloud Builds
File: `server/integrations/eas.ts`

Full real build triggering (no simulation):
1. Find or create Expo project via GraphQL (`@cerolauto/slug`)
2. Generate minimal React Native source (App.tsx, app.json, eas.json, etc.)
3. Archive as `.tar.gz` using system `tar`
4. Get presigned GCS upload URL via `uploadSession.createUploadSession(EAS_BUILD_GCS_PROJECT_SOURCES)` GraphQL mutation
5. Upload archive to GCS via PUT
6. Call `build.createIosBuild(appId, job: { type: MANAGED, projectArchive: { type: GCS, bucketKey } })` mutation
7. Store real EAS build ID in `projects.easBuildId`

### RevenueCat Integration
File: `server/integrations/revenuecat.ts`

- Creates app in RevenueCat project `proj071b0e5b` using `{ type: "app_store", app_store: { bundle_id: "..." } }`
- Syncs subscriber metrics (installs, revenue, trial conversion)

### App Store Connect Integration
File: `server/integrations/asc.ts`

- Authenticates via ASC API key (JWT with ES256)
- Uploads metadata (title, subtitle, keywords, description)
- Submits for App Store review

## Database Schema
File: `shared/schema.ts`

| Table | Key columns |
|-------|-------------|
| `projects` | id, name, slug, bundleId, phase, status, qualityScore, autopilot, runStatus, easBuildId, snackUrl |
| `app_ideas` | id, title, description, category, status, score, source, rawContext |
| `agent_logs` | id, projectId, agent, phase, message, level, output |
| `project_metrics` | projectId, installs, revenue, trialConversion, retentionDay1/7 |
| `discovery_runs` | id, ideasFound, ideasPromoted, createdAt |

## API Routes
File: `server/routes.ts`

- `GET/POST /api/projects` — list / create projects
- `GET /api/projects/:slug` — get project
- `PATCH /api/projects/:id` — update (autopilot, name, etc.)
- `DELETE /api/projects/:id` — delete
- `POST /api/projects/:id/kill` — manual kill
- `POST /api/projects/:id/advance` — manual phase advance
- `GET /api/projects/:id/status` — lightweight polling
- `GET /api/projects/:id/build-status` — EAS build status
- `POST /api/projects/:id/submit-review` — ASC review submission
- `POST /api/projects/:id/sync-metrics` — RevenueCat sync
- `GET/POST /api/ideas` — list / create ideas
- `POST /api/ideas/:id/promote` — promote idea → project
- `DELETE /api/ideas/:id` — delete idea
- `GET /api/scheduler/status` — `{ active, queued, appsCompletedToday, maxParallel:5, nextDiscovery, lastDiscovery, discoveryRunning }`
- `GET /api/scheduler/discovery-runs` — last 10 discovery runs
- `POST /api/scheduler/discover` — trigger manual discovery
- `GET /api/metrics` / `GET /api/metrics/:projectId`
- `GET /api/analytics/revenue`
- `GET /api/logs`
- `POST /api/agents/:agentName/run` — manual agent trigger

## Frontend Pages
All in `client/src/pages/`:

- `/` — Dashboard: KPIs, pipeline overview, recent logs
- `/projects` — Project list with phase/status indicators
- `/projects/:slug` — Project detail: auto-pilot toggle, phase progress, logs, metrics, EAS build status
- `/ideas` — Idea Queue: score badges, source tags, rawContext accordion, promote button, 30s auto-refresh
- `/scheduler` — Factory Floor: live countdown, active pipelines, top ideas, discovery history, 7-day chart
- `/agents` — Agent roster with manual trigger
- `/analytics` — Revenue charts
- `/logs` — Global log stream

## Environment Variables Required

| Secret | Purpose |
|--------|---------|
| `MOONSHOT_API_KEY` | KimiScout discovery + all 11 agents |
| `EXPO_TOKEN` | EAS cloud builds (account: `@cerolauto`) |
| `REVENUECAT_API_KEY` | Revenue tracking (project: `proj071b0e5b`) |
| `ASC_KEY_ID` | App Store Connect API key ID |
| `ASC_ISSUER_ID` | App Store Connect issuer ID |
| `ASC_PRIVATE_KEY` | App Store Connect private key (ES256) |
| `DATABASE_URL` | PostgreSQL (auto-configured by Replit) |

## Running the Project

Start: `npm run dev` (workflow: "Start application")
- Express backend on port 5000
- Vite frontend served by Express
- Scheduler starts 30s after boot (discovery) then every 6h
- Health check every 90s

Database sync: `npm run db:push`
