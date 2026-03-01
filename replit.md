# Atlas - Autonomous App Foundry

A production-grade control dashboard for Atlas v1, an autonomous mobile app factory that generates, builds, and deploys React Native/Expo apps through an AI-powered pipeline.

## Architecture

- **Frontend**: React + TypeScript, Vite, Tailwind CSS, Shadcn UI, wouter routing
- **Backend**: Express.js, TypeScript
- **Database**: PostgreSQL via Drizzle ORM
- **Charts**: Recharts

## Features

- **Dashboard**: Pipeline overview, revenue charts, project stats, live agent activity
- **Projects**: CRUD for app projects, phase pipeline tracking, kill/promote controls
- **Project Detail**: Phase-by-phase pipeline view, metrics, quality scoring, logs
- **Agents**: 11 specialized AI agent status cards (OrionResearch → PulseMarketing)
- **Idea Queue**: App idea management with priority queue
- **Analytics**: Revenue/install charts, conversion tracking, project distribution
- **Logs**: Full agent log feed with filtering by level and agent

## Key Design Patterns

- Mobile-optimized responsive layout (sidebar collapses on small screens)
- Shadcn sidebar with Shadcn UI components throughout
- Dark/light mode via CSS variables in index.css
- File-based state per project stored in PostgreSQL

## Phase Pipeline

research → validation → feasibility → prd → build → review → quality → assets → aso → promo → marketing → ready_for_eas → building → uploaded

## Agents

OrionResearch, VegaValidation, TitanFeasibility, NovaPRD, VulcanExpoBuilder, AegisReviewer, SentinelQuality, GlyphAssets, MercuryASO, EchoPromo, PulseMarketing

## Database Tables

- `projects` — App project records with phase, status, track, quality score
- `project_metrics` — Install/conversion/revenue metrics per project
- `agent_logs` — Log entries from each agent run
- `app_ideas` — Idea queue for new app concepts
