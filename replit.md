# Atlas - Autonomous App Foundry

A production-grade control dashboard for Atlas v1, an autonomous 24/7 mobile app factory that discovers ideas, builds, and deploys React Native/Expo apps entirely through AI-powered automation.

## Architecture

- **Frontend**: React + TypeScript, Vite, Tailwind CSS, Shadcn UI, wouter routing
- **Backend**: Express.js, TypeScript
- **Database**: PostgreSQL via Drizzle ORM
- **Charts**: Recharts
- **AI Engine**: Moonshot Kimi (`moonshot-v1-8k` for agents, `moonshot-v1-128k` for KimiScout with web search)

## Autonomous Pipeline Flow

```
KimiScout (web search) → discovers ideas on Reddit/App Store/Product Hunt
    ↓ auto-promotes top ideas (score ≥ 7.5)
Project created with autopilot=true
    ↓ each phase fires automatically
research → validation → feasibility → prd → build → review → quality → assets → aso → promo → marketing → ready_for_eas → building → uploaded
    ↓ (if quality score < 7.5: project killed at quality gate)
    ↓ (if quality score ≥ 7.5: continues through all phases)
App submitted to App Store
```

## Agent Engine (`server/agents/engine.ts`)

When `runAgent(project, phase)` is called:
1. Sets project `runStatus = "running"`
2. Calls Moonshot API with agent-specific prompt (from `server/agents/prompts.ts`)
3. Stores full Moonshot output in `agent_logs.output`
4. Phase-specific post-processing:
   - `quality`: parses score, kills project if score < 7.5
   - `ready_for_eas`: triggers EAS cloud build
   - `aso`: uploads parsed metadata to App Store Connect
   - `marketing`: syncs RevenueCat metrics
5. Sets `runStatus = "idle"` or `"error"`
6. **Auto-pilot chain**: if `project.autopilot === true`, automatically advances to next phase and fires next agent (self-chaining)

## KimiScout Discovery (`server/discovery/scout.ts`)

Uses Moonshot `moonshot-v1-128k` with built-in web search tools (`$web_search`):
- Multi-turn tool-use loop: Kimi autonomously searches Reddit (r/AppIdeas, r/startups), App Store trending, Product Hunt
- Returns JSON array of 5-10 scored app ideas with source and raw context
- Deduplicates against existing ideas and project names before saving

## Scheduler (`server/scheduler.ts`)

Started automatically at server boot via `startScheduler()`:
- **Discovery interval (every 6 hours)**: Calls KimiScout, auto-promotes top ideas (score ≥ 7.5) up to MAX_PARALLEL=5 capacity
- **Health check (every 90 seconds)**: Fixes stuck agents (> 10 min running), re-fires broken auto-pilot chains, enforces parallel cap
- **MAX_PARALLEL = 5**: Maximum concurrent project pipelines

## Features

- **Dashboard**: Pipeline overview, revenue charts, project stats, live agent activity
- **Projects**: CRUD for app projects, phase pipeline tracking, kill/promote controls
- **Project Detail**: Auto-pilot toggle (ON = fully autonomous, OFF = manual), phase-by-phase pipeline, agent running banner, metrics sync, EAS build status, expandable Moonshot output logs
- **Agents**: 11 AI agent cards with Run Now button — powered by Moonshot Kimi
- **Idea Queue**: Discovered ideas from KimiScout with score badges, source tags, raw context accordion, Promote button
- **Scheduler**: Factory floor view — active pipelines, idea queue, discovery history, daily throughput chart, live countdown to next discovery
- **Analytics**: Revenue/install charts, conversion tracking, project distribution
- **Logs**: Full agent log feed with expandable Moonshot output viewer

## External Integrations

| Service | File | Purpose | Secret |
|---|---|---|---|
| Moonshot Kimi | `server/agents/engine.ts` + `server/discovery/scout.ts` | 11 AI agents + web search discovery | `MOONSHOT_API_KEY` |
| Expo EAS | `server/integrations/eas.ts` | Cloud build trigger + status | `EXPO_TOKEN` |
| RevenueCat | `server/integrations/revenuecat.ts` | Live install/revenue sync | `REVENUECAT_API_KEY` |
| App Store Connect | `server/integrations/asc.ts` | Metadata upload + review submission (ES256 JWT auth) | `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY` |

All integrations degrade gracefully — missing keys are logged as warnings.

## Key API Routes

- `POST /api/projects` — creates project (autopilot=true by default) + fires OrionResearch
- `PATCH /api/projects/:id` — update project fields (autopilot toggle)
- `POST /api/projects/:id/advance` — manual phase advance (for autopilot=false projects)
- `GET /api/projects/:id/status` — lightweight polling: `{ runStatus, phase, qualityScore, autopilot }`
- `GET /api/projects/:id/build-status` — polls EAS for live build status
- `POST /api/projects/:id/sync-metrics` — pulls live data from RevenueCat
- `POST /api/projects/:id/submit-review` — calls App Store Connect submission API
- `POST /api/ideas/:id/promote` — converts idea into auto-pilot project
- `POST /api/agents/:agentName/run` — manually trigger an agent on its phase's project
- `GET /api/scheduler/status` — `{ active, queued, appsCompletedToday, lastDiscovery, nextDiscovery }`
- `GET /api/scheduler/discovery-runs` — history of KimiScout runs
- `POST /api/scheduler/discover` — trigger manual discovery run

## Phase Pipeline

research → validation → feasibility → prd → build → review → quality → assets → aso → promo → marketing → ready_for_eas → building → uploaded

## Agents (11 total)

OrionResearch, VegaValidation, TitanFeasibility, NovaPRD, VulcanExpoBuilder, AegisReviewer, SentinelQuality, GlyphAssets, MercuryASO, EchoPromo, PulseMarketing

## Database Tables

- `projects` — App project records with phase, status, track, quality score, runStatus, easBuildId, autopilot
- `project_metrics` — Install/conversion/revenue metrics per project
- `agent_logs` — Log entries from each agent run, with `output` column for full Moonshot text
- `app_ideas` — Ideas from KimiScout or manual entry, with score, source, rawContext fields
- `discovery_runs` — History of KimiScout discovery runs (ideasFound, ideasPromoted, timestamp)

## Quality Gate

- Kill threshold: quality score < 7.5 → status = "killed", autopilot chain breaks
- Portfolio promotion: quality score ≥ 8.5 (manual promote action)
