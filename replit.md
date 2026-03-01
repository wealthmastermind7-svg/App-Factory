# Atlas - Autonomous App Foundry

A production-grade control dashboard for Atlas v1, an autonomous mobile app factory that generates, builds, and deploys React Native/Expo apps through an AI-powered pipeline.

## Architecture

- **Frontend**: React + TypeScript, Vite, Tailwind CSS, Shadcn UI, wouter routing
- **Backend**: Express.js, TypeScript
- **Database**: PostgreSQL via Drizzle ORM
- **Charts**: Recharts
- **AI Engine**: Moonshot Kimi (moonshot-v1-8k) via `server/agents/engine.ts`

## Features

- **Dashboard**: Pipeline overview, revenue charts, project stats, live agent activity
- **Projects**: CRUD for app projects, phase pipeline tracking, kill/promote controls
- **Project Detail**: Phase-by-phase pipeline view, real-time agent banner, metrics with RevenueCat sync, EAS build status, quality scoring, expandable agent output logs
- **Agents**: 11 specialized AI agent cards with Run Now button and live stats — powered by Moonshot Kimi
- **Idea Queue**: App idea management with priority queue
- **Analytics**: Revenue/install charts, conversion tracking, project distribution
- **Logs**: Full agent log feed with filtering by level/agent, expandable Moonshot output viewer

## Agent Engine

`server/agents/engine.ts` — when a project is created or phase advanced, the corresponding agent fires in background:
1. Sets project `runStatus = "running"`
2. Calls Moonshot API with agent-specific system prompt (from `server/agents/prompts.ts`)
3. Stores full output in `agent_logs.output`
4. SentinelQuality: parses score from output, applies kill logic (< 7.5)
5. ready_for_eas: triggers EAS cloud build after Moonshot completes
6. aso: uploads parsed metadata to App Store Connect
7. marketing: syncs RevenueCat metrics
8. Sets `runStatus = "idle"` or `"error"`

Frontend polls `GET /api/projects/:id/status` every 3 seconds while running.

## External Integrations

| Service | File | Purpose | Secret |
|---|---|---|---|
| Moonshot Kimi | `server/agents/engine.ts` | All 11 AI agents | `MOONSHOT_API_KEY` |
| Expo EAS | `server/integrations/eas.ts` | Cloud build trigger + status | `EXPO_TOKEN` |
| RevenueCat | `server/integrations/revenuecat.ts` | Live install/revenue sync | `REVENUECAT_API_KEY` |
| App Store Connect | `server/integrations/asc.ts` | Metadata upload + review submission | `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY` |

All integrations degrade gracefully — if a key is missing, the system logs a warning and continues.

## Key API Routes

- `POST /api/projects` — creates project + fires OrionResearch in background
- `POST /api/projects/:id/advance` — advances phase + fires next agent in background
- `GET /api/projects/:id/status` — lightweight polling: `{ runStatus, phase, qualityScore }`
- `GET /api/projects/:id/build-status` — polls EAS for live build status
- `POST /api/projects/:id/sync-metrics` — pulls live data from RevenueCat
- `POST /api/projects/:id/submit-review` — calls App Store Connect submission API
- `POST /api/agents/:agentName/run` — manually trigger an agent on its phase's oldest project

## Phase Pipeline

research → validation → feasibility → prd → build → review → quality → assets → aso → promo → marketing → ready_for_eas → building → uploaded

## Agents

OrionResearch, VegaValidation, TitanFeasibility, NovaPRD, VulcanExpoBuilder, AegisReviewer, SentinelQuality, GlyphAssets, MercuryASO, EchoPromo, PulseMarketing

## Database Tables

- `projects` — App project records with phase, status, track, quality score, runStatus, easBuildId
- `project_metrics` — Install/conversion/revenue metrics per project
- `agent_logs` — Log entries from each agent run, with `output` column for full Moonshot text
- `app_ideas` — Idea queue for new app concepts

## Quality Gate

- Kill threshold: quality score < 7.5 (SentinelQuality sets status = "killed" automatically)
- Portfolio promotion threshold: quality score ≥ 8.5
