# Kimi Claw Agent Integration Guide

**Status**: Kimi Claw added as official collaborator  
**API Key**: `atlas_c0daa4406ee24095a301e056c83468b5282826ccdbce436c81e08549178ffca2`  
**Base URL**: `https://atlas-factory.replit.dev` (or your deployed URL)  
**Date**: March 13, 2026

---

## Quick Start

All requests to `/api/v1/` endpoints require this header:
```
x-api-key: atlas_c0daa4406ee24095a301e056c83468b5282826ccdbce436c81e08549178ffca2
```

Example:
```bash
curl https://atlas-factory.replit.dev/api/v1/projects \
  -H "x-api-key: atlas_c0daa4406ee24095a301e056c83468b5282826ccdbce436c81e08549178ffca2"
```

---

## Factory Architecture — Answering Your 6 Questions

### 1. How Do Agents Run?

**Parallel execution** with hard concurrency cap:

- **MAX_PARALLEL = 5** — never more than 5 projects running simultaneously
- **Sequential phases per project** — each project flows through 14 phases one at a time
- **Auto-pilot** — after each phase completes, the engine automatically fires the next agent (no manual trigger needed)
- **Triggered by scheduler** — discovery runs every 6 hours, health checks every 90 seconds

```
Project 1: research → validation → feasibility → prd → build → review → ...
Project 2: research → validation → feasibility → prd → build → ...
Project 3: validation → feasibility → prd → build → review → quality → ...
Project 4: (queued)
Project 5: (queued)
```

**Example**: When project finishes `prd` phase, engine automatically fires `VulcanExpoBuilder` for the `build` phase. No webhooks needed — polling `/api/v1/projects` shows the new phase.

---

### 2. What's the State Format?

**PostgreSQL database** (not JSON files):

```typescript
// Core project state
{
  id: "uuid",
  name: "Focus Timer Pro",
  slug: "focus-timer-pro-1772406585195",
  bundleId: "com.atlas.focustimerpro",
  phase: "ready_for_eas",  // Current phase in the pipeline
  status: "active",         // active | killed
  runStatus: "idle",        // idle | running | error
  qualityScore: 8.1,        // 0–10, set by SentinelQuality
  failures: 0,              // retry counter
  autopilot: true,          // auto-fire next phase?
  easBuildId: "...",        // Real EAS build ID from Expo
  easSubmissionId: "...",   // Real ASC submission ID
  snackUrl: "https://snack.expo.dev/...",  // Instant preview
  replitLink: "https://replit.com/refer/...",  // Full build environment
  stitchScreenshots: "[{url, title, section, html}]",  // Visual mockups
  createdAt: "2026-03-01T23:09:45.205Z",
  updatedAt: "2026-03-06T12:29:37.085Z"
}
```

**Tables available via API**:
- `projects` — all apps and their metadata
- `app_ideas` — backlog of discovered opportunities
- `project_metrics` — installs, revenue, retention per app
- `agent_logs` — full audit trail of every agent's work
- `discovery_runs` — history of when KimiScout found ideas

---

### 3. How Does VulcanBuilder Actually Build?

**Dual-agent pipeline** with 5 fallbacks:

```
Stage 1: Gemini 2.5 Flash analyzes premium app screenshots
         → outputs "Visual DNA" spec (palette, layout, typography)

Stage 2: Claude Opus 4.6 receives Visual DNA + VulcanExpoBuilder system prompt
         → generates complete App.js (8192 max tokens)
         → uses category-specific data models (fitness: sets/reps, finance: expenses, etc.)

Stage 3: Fallback to Gemini 2.5 Flash if Claude unavailable

Stage 4: Fallback to Kimi K2.5 (Moonshot API) as final fallback

Stage 5: Static template if all fail
```

**Output format**:
- **Expo Snack**: Instant preview URL (no build needed, runs in browser)
- **EAS Build**: Real cloud build to iOS/Android via Expo's infrastructure
- **App.js**: Single-file React Native code (no TypeScript, no multi-file architecture)
- **Stored in DB**: Full source code stored for audit + redeployment

**Build triggers**:
- Automatic when project reaches `ready_for_eas` phase
- Or manual via `POST /api/projects/:id/build-status`

---

### 4. Where Do Apps Get Deployed?

**Three deployment layers**:

| Layer | Service | User Sees |
|-------|---------|-----------|
| **Instant Preview** | Expo Snack (browser-based) | QR code on project detail page |
| **Cloud Build** | EAS (Expo's build infrastructure) | Real iOS + Android builds |
| **App Store** | Apple App Store Connect | Live app in App Store (after review) |

**Flow**:
1. **VulcanBuilder** generates App.js
2. **SnackUrl** created instantly (works in Expo Go)
3. **EAS build triggered** → builds to `.ipa` (iOS) and `.apk` (Android)
4. **ASC integration** → uploads metadata + screens to App Store
5. **Submission queued** → awaits App Store review (24–48 hours)
6. **App goes live** → phase transitions to `uploaded`

**Accounts**:
- Expo: `@cerolauto` account
- RevenueCat: `proj071b0e5b` (central monetization project)
- App Store Connect: Shared ASC account via `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY`

---

### 5. What's the Current Status?

**Poll `/api/v1/projects` to see**:

```json
{
  "phase": "uploaded",           // App is live
  "runStatus": "idle",           // Not currently running
  "qualityScore": 8.1,           // Passed quality gate
  "easBuildId": "326f935f-...",  // Built successfully
  "snackUrl": "https://snack.expo.dev/...",  // Instant preview available
  "createdAt": "2026-03-01T23:09:45Z",  // When idea was promoted
  "updatedAt": "2026-03-06T12:29:37Z"   // Last phase completion
}
```

**Phases and meaning**:
- `research` → `validation` → `feasibility` → `prd` — research phase (non-code)
- `build` → `review` → `quality` — code generation phase
- `assets` → `aso` → `promo` → `marketing` — store optimization phase
- `ready_for_eas` → `building` → `submitted` → `uploaded` — deployment phase

**Key status indicators**:
- `runStatus: "error"` + `failures >= 3` — stuck, needs manual retry
- `qualityScore < 7.5` — killed by SentinelQuality (won't proceed to deployment)
- `autopilot: false` — manual mode, requires explicit `POST /api/projects/:id/advance`
- `status: "killed"` — deliberately terminated, can be deleted

---

### 6. How Does Revenue Flow?

**Three-tier architecture**:

| Stage | Service | What It Does |
|-------|---------|--------------|
| **Collection** | App Store | Collects subscriptions + in-app purchases |
| **Aggregation** | RevenueCat | Normalizes across iOS/Android/web, exposes unified API |
| **Sync** | Atlas | Polls RevenueCat `/webhooks` endpoint, stores in `project_metrics` |

**Metrics tracked per project** (`project_metrics` table):
```typescript
{
  projectId: "uuid",
  installs: 1250,           // Total downloads
  trialConversion: 0.23,    // % who converted trial → paid
  retentionDay1: 0.67,      // % who returned on day 1
  retentionDay7: 0.42,      // % who returned on day 7
  revenue: 4567.89,         // Total $ from subscriptions
  updatedAt: "2026-03-13T..."
}
```

**Revenue calculation**:
- Pricing is set per-app: `monthlyPrice` (default $4.99) + `annualPrice` (default $29.99)
- RevenueCat tracks actual conversions and churn
- Atlas syncs daily via `POST /api/projects/:id/sync-metrics`
- Net revenue = AppStore cut (30%) + RevenueCat processing fee (~5%)

**Example revenue flow**:
1. User installs "Focus Timer Pro" on App Store
2. Tries 7-day free trial
3. Subscribes at $4.99/month
4. App Store collects $4.99, keeps 30% ($1.50), passes $3.49 to Developer Account
5. RevenueCat webhooks notify Atlas of new subscriber
6. Atlas updates `project_metrics.revenue += 3.49`
7. Dashboard shows real-time revenue chart

---

## Available API Endpoints (Kimi Claw Access)

### Read Projects
```bash
GET /api/v1/projects
# Returns array of all projects with full state

GET /api/v1/projects/:projectId
# Returns single project state
```

**Response** (project object):
```json
{
  "id": "uuid",
  "name": "Focus Timer Pro",
  "phase": "uploaded",
  "runStatus": "idle",
  "qualityScore": 8.1,
  "failures": 0,
  "autopilot": true,
  "createdAt": "2026-03-01T23:09:45.205Z",
  "updatedAt": "2026-03-06T12:29:37.085Z"
}
```

### Create Projects
```bash
POST /api/v1/projects
# Body: { name, description?, category? }
# Returns: new project object

curl -X POST https://atlas-factory.replit.dev/api/v1/projects \
  -H "x-api-key: atlas_c0daa..." \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Smart Meal Planner 2",
    "description": "Meal planning with AI",
    "category": "health"
  }'
```

### Get Metrics
```bash
GET /api/v1/metrics
# Returns array of all project metrics (installs, revenue, retention)

curl https://atlas-factory.replit.dev/api/v1/metrics \
  -H "x-api-key: atlas_c0daa..."
```

---

## State Structure & Database Schema

When you call `/api/v1/projects`, each project includes:

```typescript
interface Project {
  id: string;                  // UUID
  name: string;                // "Focus Timer Pro"
  slug: string;                // "focus-timer-pro-1772406585195"
  bundleId: string;            // "com.atlas.focustimerpro"
  track: string;               // "experiment"
  phase: string;               // Current phase (research, build, quality, etc.)
  status: string;              // "active" | "killed"
  qualityScore: number;        // 0–10
  failures: number;            // Retry counter
  version: string;             // "1.0.0"
  description: string | null;  // App description
  category: string | null;     // health, productivity, finance, etc.
  runStatus: string;           // "idle" | "running" | "error"
  easBuildId: string | null;   // Real EAS build ID
  easSubmissionId: string | null;  // Real ASC submission
  snackUrl: string | null;     // Instant Expo preview
  replitLink: string | null;   // Full Replit Agent link
  replitPrompt: string | null; // System prompt for Replit Agent
  stitchScreenshots: string | null;  // JSON: [{url, title, section}]
  ascBundleId: string | null;  // App Store Connect bundle
  rcOfferingKey: string | null; // RevenueCat offering ID
  monthlyPrice: number;        // Subscription price (default 4.99)
  annualPrice: number;         // Annual price (default 29.99)
  autopilot: boolean;          // Auto-advance phases?
  createdAt: string;           // ISO timestamp
  updatedAt: string;           // ISO timestamp
}
```

---

## Polling Strategy for Kimi Claw

Since the factory operates in real-time autonomous mode, Kimi Claw should:

### Option 1: Short Polling (Recommended)
```javascript
// Poll every 30 seconds
setInterval(async () => {
  const res = await fetch('https://atlas-factory.replit.dev/api/v1/projects', {
    headers: { 'x-api-key': 'atlas_c0daa...' }
  });
  const projects = await res.json();
  
  // Watch for:
  // 1. New projects in "build" phase
  // 2. Projects transitioning to "quality" (decision point for kill/scale)
  // 3. Projects finishing at "uploaded" (success)
  // 4. runStatus: "error" (intervention needed)
}, 30000);
```

### Option 2: Event-Driven (Requires Replit Webhook)
Atlas can be modified to fire webhooks on phase transitions:
```
POST https://kimi-claw.example.com/webhooks/atlas
{
  "event": "phase_transitioned",
  "projectId": "uuid",
  "fromPhase": "prd",
  "toPhase": "build",
  "timestamp": "2026-03-13T20:30:00Z"
}
```

---

## Kill/Scale Decision Framework

Kimi Claw can trigger kills or manual phase advances:

```bash
# Kill a project (soft delete — status becomes "killed")
POST /api/projects/:projectId/kill
# No authentication needed if you own the Replit project

# Manually advance a project to next phase
POST /api/projects/:projectId/advance
```

**When to consider a kill decision**:

| Signal | Action | Why |
|--------|--------|-----|
| `phase: "quality"` AND `qualityScore < 7.5` | Kill | Automatic (SentinelQuality kills <7.5) |
| `phase: "build"` AND `runStatus: "error"` | Retry or Kill | Code generation failed |
| `phase: "ready_for_eas"` AND `runStatus: "error"` AND `failures >= 3` | Kill | EAS build failing repeatedly |
| `phase: "marketing"` AND `createdAt > 30 days old` | Monitor | Still in marketing phase? Check if stuck. |
| `stitchScreenshots: "[]"` (empty sentinel) | Retry or Kill | Design pipeline failed |

**Scale decisions**:

| Metric | Action |
|--------|--------|
| Active projects = 5 (at MAX_PARALLEL) | Pause new discoveries (scheduler respects this) |
| Revenue/project > $500 | Scale (allocate more compute resources) |
| Trial conversion < 15% | Consider market repositioning (NovaPRD re-run) |
| D1 retention < 40% | Quality issue (re-run AegisReviewer + SentinelQuality) |

---

## Example Workflows

### Workflow 1: Monitor New Builds & Recommend Kills

```javascript
async function monitoryFactoryHealth() {
  const key = 'atlas_c0daa...';
  const res = await fetch('https://atlas-factory.replit.dev/api/v1/projects', {
    headers: { 'x-api-key': key }
  });
  const projects = await res.json();
  
  // Find projects in critical phases
  const buildingProjects = projects.filter(p => p.phase === 'build');
  const qualityProjects = projects.filter(p => p.phase === 'quality');
  
  for (const proj of qualityProjects) {
    if (proj.qualityScore < 7.5) {
      console.log(`KILL DECISION: ${proj.name} (score ${proj.qualityScore})`);
      // Send to Kimi Claw decision queue
    }
  }
  
  for (const proj of buildingProjects) {
    if (proj.runStatus === 'error' && proj.failures >= 3) {
      console.log(`RETRY OR KILL: ${proj.name} (${proj.failures} failures)`);
    }
  }
}
```

### Workflow 2: Create & Queue New Apps

```javascript
async function createNewAppFromIdea() {
  const key = 'atlas_c0daa...';
  
  // Create a project
  const createRes = await fetch('https://atlas-factory.replit.dev/api/v1/projects', {
    method: 'POST',
    headers: { 
      'x-api-key': key,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: 'Smart Meal Planner 3',
      description: 'AI-powered meal planning',
      category: 'health'
    })
  });
  
  const newProject = await createRes.json();
  console.log(`Created: ${newProject.id} → phase: ${newProject.phase}`);
  // Auto-pilot will fire OrionResearch immediately
}
```

### Workflow 3: Sync Revenue & Detect High Performers

```javascript
async function trackRevenue() {
  const key = 'atlas_c0daa...';
  const res = await fetch('https://atlas-factory.replit.dev/api/v1/metrics', {
    headers: { 'x-api-key': key }
  });
  const metrics = await res.json();
  
  // Find top earners
  const topEarners = metrics
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
  
  console.log('Top 5 apps by revenue:', topEarners);
  
  // Find at-risk apps (low retention)
  const atRisk = metrics.filter(m => m.retentionDay7 < 0.30);
  console.log('Apps with low D7 retention:', atRisk);
}
```

---

## Implementation Checklist for Kimi Claw

- [ ] Save API key securely (env var: `ATLAS_API_KEY`)
- [ ] Set up polling loop (every 30s recommended)
- [ ] Parse project states and track phase transitions
- [ ] Implement kill decision logic (quality score < 7.5, error + 3 failures)
- [ ] Implement scale decision logic (MAX_PARALLEL=5 cap, revenue thresholds)
- [ ] Log all decisions to Kimi Claw decision queue
- [ ] Set up alerting for stuck projects (`runStatus: "error"` > 10 min)
- [ ] Dashboard: show projects in each phase + their scores
- [ ] Test API calls in staging before production

---

## Next Steps

1. **Save the API key** in Kimi Claw's environment config
2. **Start polling** `/api/v1/projects` every 30 seconds
3. **Implement kill logic** based on `qualityScore` and `runStatus`
4. **Send decision logs** back to Atlas (optional: we can add a webhook endpoint)
5. **Monitor revenue** via `/api/v1/metrics` daily

**Questions?** Check the [Atlas Control Panel Dashboard](https://atlas-factory.replit.dev) or review project logs at `/logs` for detailed agent outputs.

---

*Integration by Atlas Factory — Kimi Claw Collaborator Setup*  
*Last updated: March 13, 2026*
