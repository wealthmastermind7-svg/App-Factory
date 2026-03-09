import LZString from "lz-string";
import { parseGeminiSpec } from "./gemini-design";
import type { StitchScreen } from "./stitch-design";
import type { Project } from "@shared/schema";

const CATEGORY_DATA_MODELS: Record<string, string> = {
  food: `users (id, email, password_hash, created_at)
recipes (id, user_id, title, description, ingredients jsonb, steps jsonb, category, prep_time, calories, image_url, created_at)
meal_plans (id, user_id, week_start date, meals jsonb, created_at)
shopping_lists (id, user_id, meal_plan_id, items jsonb, completed_at)
favorites (id, user_id, recipe_id, created_at)`,

  fitness: `users (id, email, password_hash, weight_kg, height_cm, fitness_goal, created_at)
workouts (id, user_id, name, type, duration_min, calories_burned, completed_at)
exercises (id, workout_id, name, sets, reps, weight_kg, duration_sec, order_index)
progress_logs (id, user_id, metric, value, recorded_at)
workout_plans (id, user_id, name, weeks jsonb, active boolean)`,

  finance: `users (id, email, password_hash, currency, monthly_budget, created_at)
accounts (id, user_id, name, type, balance, institution, updated_at)
transactions (id, account_id, user_id, amount, category, merchant, note, occurred_at)
budgets (id, user_id, category, monthly_limit, created_at)
goals (id, user_id, name, target_amount, current_amount, target_date)`,

  health: `users (id, email, password_hash, dob date, height_cm, created_at)
health_logs (id, user_id, metric, value, unit, recorded_at)
medications (id, user_id, name, dosage, frequency, start_date, end_date)
reminders (id, user_id, title, body, scheduled_at, repeat_cron)
mood_entries (id, user_id, mood_score, notes, factors text[], recorded_at)`,

  productivity: `users (id, email, password_hash, timezone, created_at)
projects (id, user_id, name, color, archived boolean, created_at)
tasks (id, project_id, user_id, title, description, priority, status, due_at, completed_at)
time_logs (id, task_id, user_id, duration_sec, started_at, ended_at)
tags (id, user_id, name, color)
task_tags (task_id, tag_id)`,

  education: `users (id, email, password_hash, level, learning_goal, created_at)
courses (id, title, description, category, difficulty, created_at)
lessons (id, course_id, title, content text, order_index, duration_min)
progress (id, user_id, lesson_id, completed boolean, score real, completed_at)
flashcards (id, user_id, front, back, deck_id, ease_factor, next_review_at)
decks (id, user_id, name, description, created_at)`,

  social: `users (id, email, password_hash, display_name, bio, avatar_url, created_at)
posts (id, user_id, content text, media_urls text[], created_at)
comments (id, post_id, user_id, content, created_at)
likes (post_id, user_id, created_at)
follows (follower_id, following_id, created_at)
notifications (id, user_id, type, data jsonb, read boolean, created_at)`,

  travel: `users (id, email, password_hash, home_currency, created_at)
trips (id, user_id, destination, start_date, end_date, budget, status, created_at)
itinerary_items (id, trip_id, type, title, location, starts_at, ends_at, cost, notes)
expenses (id, trip_id, user_id, amount, currency, category, occurred_at)
packing_lists (id, trip_id, items jsonb, created_at)`,

  utilities: `users (id, email, password_hash, preferences jsonb, created_at)
items (id, user_id, title, description, data jsonb, status, created_at, updated_at)
categories (id, user_id, name, color, icon, created_at)
tags (id, user_id, name, created_at)
item_tags (item_id, tag_id)
activity_logs (id, user_id, action, item_id, created_at)`,
};

export function buildReplitPrompt(
  project: Project,
  geminiSpec: string,
  stitchScreens: StitchScreen[],
  prdContent?: string,
): string {
  const spec = geminiSpec ? parseGeminiSpec(geminiSpec) : {};
  const cat = (project.category ?? "utilities").toLowerCase();
  const dataModels = CATEGORY_DATA_MODELS[cat] ?? CATEGORY_DATA_MODELS.utilities;

  const paletteBg  = spec.PALETTE_BG   ?? "#0A0A0F";
  const paletteAcc = spec.PALETTE_ACC  ?? "#7C3AED";
  const paletteSurf = spec.PALETTE_SURF ?? "#141420";
  const brandFeel  = spec.BRAND_FEEL   ?? "premium dark";
  const heroType   = spec.HERO_TYPE    ?? "dashboard";
  const heroDetail = spec.HERO_DETAIL  ?? "";
  const cardStyle  = spec.CARD_STYLE   ?? "rounded elevated dark";
  const tab1 = spec.TAB1_NAME ?? "Home";
  const tab2 = spec.TAB2_NAME ?? "Browse";
  const tab3 = spec.TAB3_NAME ?? "Profile";

  const screenSections = stitchScreens
    .slice(0, 3)
    .map((s, i) => {
      const code = s.htmlCode ? s.htmlCode.slice(0, 2500) : "(no HTML reference available)";
      return `### Screen ${i + 1} — ${s.title}\n\`\`\`html\n${code}\n\`\`\``;
    })
    .join("\n\n");

  const prdSection = prdContent
    ? `\n## Product Requirements\n${prdContent.slice(0, 1800)}`
    : "";

  const prompt = `⚠️ CRITICAL REQUIREMENTS — READ BEFORE ANYTHING ELSE ⚠️

Bundle ID: ${project.bundleId}
You MUST use this EXACT bundle ID in:
- app.json → expo.ios.bundleIdentifier: "${project.bundleId}"
- app.json → expo.android.package: "${project.bundleId}"
- eas.json (if present)
Do NOT use "app.replit.*" format. Do NOT generate a new bundle ID. This is non-negotiable.

App Name: ${project.name}

---

Build a complete production iOS/Android app called "${project.name}".

## Concept
${project.description ?? `A ${cat} app for mobile users.`}
Category: ${cat} | Bundle ID: ${project.bundleId}

## Tech Stack
- React Native + Expo SDK 54 (TypeScript) — frontend
- Express.js REST API — backend
- PostgreSQL via Replit built-in DB (DATABASE_URL env var, use Drizzle ORM)
- JWT authentication (email + password, bcrypt, access + refresh tokens)
- react-native-purchases — RevenueCat SDK for entitlement checks and customer info
- react-native-purchases-ui — RevenueCat Paywalls UI (present hosted paywall templates)
- Push notifications via Expo Notifications
- AsyncStorage for offline caching

## Visual Design (Google Stitch mockups)
Background: ${paletteBg} | Accent: ${paletteAcc} | Surface: ${paletteSurf}
Brand feel: ${brandFeel} | Hero: ${heroType} — ${heroDetail}
Cards: ${cardStyle}
Bottom tab navigation: ${tab1} | ${tab2} | ${tab3}

## Screen Designs (HTML/CSS reference — extract exact hex colors and layout from these)
${screenSections || "(Stitch mockups not available — infer design from brand spec above)"}

## PostgreSQL Data Models (Drizzle ORM)
\`\`\`sql
${dataModels}
\`\`\`
${prdSection}

## Required Features
1. Auth: register, login, JWT refresh, logout (store tokens in SecureStore)
2. Full CRUD for core domain entities via REST API with Drizzle + PostgreSQL
3. RevenueCat Paywalls — use react-native-purchases-ui for the paywall UI:
   - Initialize: Purchases.configure({ apiKey: REVENUECAT_IOS_API_KEY })
   - When a locked feature is tapped: await RevenueCatUI.presentPaywallIfNeeded({ requiredEntitlementIdentifier: 'premium' })
   - Check entitlement: (await Purchases.getCustomerInfo()).entitlements.active['premium']
   - DO NOT build a custom PaywallModal — use RevenueCatUI.presentPaywallIfNeeded exclusively
4. Trial management: 7-day free trial is configured server-side in App Store Connect; RevenueCat reads it automatically
5. Real-time UI: optimistic updates, loading skeletons, error states
6. Offline mode: cache last API response in AsyncStorage, show stale banner
7. Push notifications: request permission on onboarding, send via Expo Push API
8. App Store compliance: privacy manifest, NSPhotoLibraryUsageDescription, etc.

## Architecture Rules
- Multi-file project structure: separate screens/, components/, hooks/, api/, db/ folders
- Backend: Express routes in server/routes.ts, Drizzle schema in shared/schema.ts
- Frontend: wouter for routing, TanStack Query for data fetching, Zod for validation
- All API endpoints require JWT auth middleware except /auth/register and /auth/login
- Use environment variables for all secrets (DATABASE_URL, JWT_SECRET, REVENUECAT_API_KEY)
- TypeScript strict mode throughout
- Bundle ID: MUST be "${project.bundleId}" in app.json and eas.json — exact match required, no changes allowed
`;

  return prompt;
}

export function generateReplitLink(
  project: Project,
  geminiSpec: string,
  stitchScreens: StitchScreen[],
  prdContent?: string,
): string {
  const prompt = buildReplitPrompt(project, geminiSpec, stitchScreens, prdContent);
  const compressed = LZString.compressToEncodedURIComponent(prompt);
  // Double-encode so any '+' characters in LZ output become '%2B' in the URL.
  // This survives redirect chains (mobile Safari, auth redirects) where '+' gets
  // interpreted as a space, causing Replit's decompression to fail silently.
  const safeCompressed = encodeURIComponent(compressed);
  const url = `https://replit.com/?stack=Build&prompt=${safeCompressed}`;
  console.log(`[ReplitLink] Generated for "${project.name}": ${prompt.length} chars → ${safeCompressed.length} char URL param`);
  return url;
}
