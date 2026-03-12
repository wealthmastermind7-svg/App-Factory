/**
 * VulcanExpoBuilder — Dedicated app generation agent for Atlas.
 *
 * Structures the K2.5 prompt in SKILL.md format — the exact format K2.5 was
 * trained to process as behavioral skills. This activates K2.5's internal
 * design synthesis engine (Visual DNA Object + Premium Guarantee Checklist)
 * rather than treating design rules as optional suggestions.
 *
 * Two layers:
 * 1. SKILL.md-format system prompt (design constraints, uniqueness enforcement, checklist)
 * 2. Category-aware user prompt (domain data model, 8 realistic sample items, unique UX)
 */

import type { Project } from "@shared/schema";

// ─────────────────────────────────────────────────────────────────────────────
// SECTION A: CATEGORY DATA MODELS
// Domain-specific item field definitions — K2.5 uses these for INITIAL_ITEMS
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORY_DATA_MODELS: Record<string, string> = {
  fitness: `{id, name, muscleGroup, sets, reps, weight, completed}
  Example: {id:'1', name:'Bench Press', muscleGroup:'Chest', sets:4, reps:8, weight:80, completed:false}`,

  finance: `{id, name, amount, category, date, recurring, paid}
  Example: {id:'1', name:'Netflix', amount:15.99, category:'Entertainment', date:'2026-02-28', recurring:true, paid:true}`,

  health: `{id, name, type, dose, time, taken, notes}
  Example: {id:'1', name:'Vitamin D', type:'Supplement', dose:'2000 IU', time:'Morning', taken:false, notes:'Take with food'}`,

  productivity: `{id, name, priority, dueDate, project, done}
  Example: {id:'1', name:'Review Q1 report', priority:'high', dueDate:'2026-03-05', project:'Work', done:false}`,

  food: `{id, name, ingredients, prepTime, calories, servings, cooked}
  Example: {id:'1', name:'Avocado Toast', ingredients:'avocado, sourdough, eggs, lemon', prepTime:10, calories:320, servings:1, cooked:false}`,

  travel: `{id, destination, country, startDate, budget, visited, notes}
  Example: {id:'1', destination:'Bali', country:'Indonesia', startDate:'Jun 2026', budget:2500, visited:false, notes:'Book villa early'}`,

  social: `{id, name, challenge, progress, streak, active}
  Example: {id:'1', name:'Morning Run', challenge:'30 Days Active', progress:60, streak:14, active:true}`,

  education: `{id, title, subject, lessonsTotal, lessonsDone, difficulty, lastStudied}
  Example: {id:'1', title:'React Native Fundamentals', subject:'Mobile Dev', lessonsTotal:24, lessonsDone:9, difficulty:'intermediate', lastStudied:'2026-03-02'}`,

  lifestyle: `{id, mood, note, date, energy, activities}
  Example: {id:'1', mood:'great', note:'Productive morning, clear head', date:'2026-03-03', energy:8, activities:'Yoga, reading'}`,

  utilities: `{id, name, category, status, lastUsed, favorite}
  Example: {id:'1', name:'QR Scanner', category:'Scanner', status:'active', lastUsed:'Today', favorite:true}`,
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION B: CATEGORY SAMPLE DATA
// 8 realistic pre-populated items per category (not "Item 1", "Item 2")
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORY_SAMPLE_DATA: Record<string, string> = {
  fitness: `var INITIAL_ITEMS = [
  {id:'1', name:'Bench Press', muscleGroup:'Chest', sets:4, reps:8, weight:80, completed:false},
  {id:'2', name:'Squat', muscleGroup:'Legs', sets:4, reps:6, weight:100, completed:false},
  {id:'3', name:'Pull-ups', muscleGroup:'Back', sets:3, reps:10, weight:0, completed:true},
  {id:'4', name:'Overhead Press', muscleGroup:'Shoulders', sets:3, reps:10, weight:55, completed:false},
  {id:'5', name:'Deadlift', muscleGroup:'Back', sets:3, reps:5, weight:120, completed:false},
  {id:'6', name:'Bicep Curls', muscleGroup:'Arms', sets:3, reps:12, weight:20, completed:true},
  {id:'7', name:'Plank', muscleGroup:'Core', sets:3, reps:1, weight:0, completed:false},
  {id:'8', name:'Dumbbell Row', muscleGroup:'Back', sets:4, reps:10, weight:30, completed:false},
];`,

  finance: `var INITIAL_ITEMS = [
  {id:'1', name:'Netflix', amount:15.99, category:'Entertainment', date:'Feb 28', recurring:true, paid:true},
  {id:'2', name:'Groceries', amount:87.50, category:'Food', date:'Mar 01', recurring:false, paid:true},
  {id:'3', name:'Gym Membership', amount:49.99, category:'Health', date:'Mar 01', recurring:true, paid:false},
  {id:'4', name:'Spotify', amount:9.99, category:'Entertainment', date:'Mar 02', recurring:true, paid:true},
  {id:'5', name:'Electric Bill', amount:124.00, category:'Utilities', date:'Mar 05', recurring:true, paid:false},
  {id:'6', name:'Coffee Run', amount:6.50, category:'Food', date:'Mar 03', recurring:false, paid:true},
  {id:'7', name:'Cloud Storage', amount:2.99, category:'Tech', date:'Mar 03', recurring:true, paid:true},
  {id:'8', name:'Health Insurance', amount:280.00, category:'Health', date:'Mar 10', recurring:true, paid:false},
];`,

  health: `var INITIAL_ITEMS = [
  {id:'1', name:'Vitamin D', type:'Supplement', dose:'2000 IU', time:'Morning', taken:false, notes:'Take with food'},
  {id:'2', name:'Magnesium', type:'Supplement', dose:'400mg', time:'Night', taken:true, notes:'Helps sleep'},
  {id:'3', name:'Metformin', type:'Medication', dose:'500mg', time:'Morning', taken:false, notes:'With breakfast'},
  {id:'4', name:'Fish Oil', type:'Supplement', dose:'1000mg', time:'Morning', taken:true, notes:'Omega-3'},
  {id:'5', name:'Lisinopril', type:'Medication', dose:'10mg', time:'Evening', taken:false, notes:'Blood pressure'},
  {id:'6', name:'Zinc', type:'Supplement', dose:'15mg', time:'Morning', taken:false, notes:'Immune support'},
  {id:'7', name:'Probiotic', type:'Supplement', dose:'1 capsule', time:'Morning', taken:true, notes:'Empty stomach'},
  {id:'8', name:'Vitamin C', type:'Supplement', dose:'1000mg', time:'Morning', taken:false, notes:'With water'},
];`,

  productivity: `var INITIAL_ITEMS = [
  {id:'1', name:'Review Q1 report', priority:'high', dueDate:'Mar 05', project:'Work', done:false},
  {id:'2', name:'Team standup prep', priority:'medium', dueDate:'Mar 04', project:'Work', done:true},
  {id:'3', name:'Update portfolio site', priority:'low', dueDate:'Mar 10', project:'Personal', done:false},
  {id:'4', name:'Call dentist', priority:'high', dueDate:'Mar 04', project:'Health', done:false},
  {id:'5', name:'Refactor auth module', priority:'high', dueDate:'Mar 06', project:'Dev', done:false},
  {id:'6', name:'Read: Atomic Habits ch.7', priority:'low', dueDate:'Mar 07', project:'Learning', done:true},
  {id:'7', name:'Pay credit card', priority:'high', dueDate:'Mar 05', project:'Finance', done:false},
  {id:'8', name:'Grocery shopping', priority:'medium', dueDate:'Mar 04', project:'Personal', done:false},
];`,

  food: `var INITIAL_ITEMS = [
  {id:'1', name:'Avocado Toast', ingredients:'avocado, sourdough, eggs, lemon, chilli flakes', prepTime:10, calories:320, servings:1, cooked:false},
  {id:'2', name:'Chicken Stir Fry', ingredients:'chicken breast, broccoli, soy sauce, ginger, sesame oil', prepTime:20, calories:480, servings:2, cooked:true},
  {id:'3', name:'Greek Salad', ingredients:'cucumber, tomato, feta, olives, red onion, olive oil', prepTime:10, calories:280, servings:1, cooked:false},
  {id:'4', name:'Overnight Oats', ingredients:'oats, almond milk, chia seeds, banana, honey', prepTime:5, calories:380, servings:1, cooked:true},
  {id:'5', name:'Salmon Pasta', ingredients:'salmon, pasta, cream, garlic, dill, lemon', prepTime:25, calories:620, servings:2, cooked:false},
  {id:'6', name:'Smoothie Bowl', ingredients:'frozen berries, banana, almond milk, granola, coconut', prepTime:8, calories:340, servings:1, cooked:false},
  {id:'7', name:'Beef Tacos', ingredients:'ground beef, taco shells, lettuce, cheese, salsa, lime', prepTime:20, calories:520, servings:3, cooked:false},
  {id:'8', name:'Lentil Soup', ingredients:'red lentils, tomato, carrot, cumin, turmeric, spinach', prepTime:35, calories:290, servings:4, cooked:true},
];`,

  travel: `var INITIAL_ITEMS = [
  {id:'1', destination:'Bali', country:'Indonesia', startDate:'Jun 2026', budget:2500, visited:false, notes:'Book villa early'},
  {id:'2', destination:'Kyoto', country:'Japan', startDate:'Apr 2026', budget:3200, visited:false, notes:'Cherry blossom season'},
  {id:'3', destination:'Lisbon', country:'Portugal', startDate:'Visited', budget:1800, visited:true, notes:'Pastéis de nata — incredible'},
  {id:'4', destination:'Patagonia', country:'Argentina', startDate:'Dec 2026', budget:4000, visited:false, notes:'Torres del Paine trek'},
  {id:'5', destination:'Santorini', country:'Greece', startDate:'Visited', budget:2200, visited:true, notes:'Best sunset of my life'},
  {id:'6', destination:'Morocco', country:'Morocco', startDate:'Sep 2026', budget:1500, visited:false, notes:'Marrakech medina'},
  {id:'7', destination:'Iceland', country:'Iceland', startDate:'Jan 2027', budget:3500, visited:false, notes:'Northern lights'},
  {id:'8', destination:'Thailand', country:'Thailand', startDate:'Visited', budget:2000, visited:true, notes:'Chiang Mai temples'},
];`,

  social: `var INITIAL_ITEMS = [
  {id:'1', name:'Morning Run', challenge:'30 Days Active', progress:60, streak:14, active:true},
  {id:'2', name:'Read Daily', challenge:'100 Books 2026', progress:22, streak:8, active:true},
  {id:'3', name:'No Sugar', challenge:'21 Day Detox', progress:71, streak:15, active:false},
  {id:'4', name:'Meditate', challenge:'Mindful Month', progress:40, streak:0, active:true},
  {id:'5', name:'Cold Shower', challenge:'30 Day Cold', progress:33, streak:5, active:true},
  {id:'6', name:'Step Count', challenge:'>10k Steps Daily', progress:80, streak:22, active:true},
  {id:'7', name:'Journaling', challenge:'365 Day Write', progress:18, streak:3, active:false},
  {id:'8', name:'Gratitude', challenge:'Thankful Year', progress:55, streak:12, active:true},
];`,

  education: `var INITIAL_ITEMS = [
  {id:'1', title:'React Native Fundamentals', subject:'Mobile Dev', lessonsTotal:24, lessonsDone:9, difficulty:'intermediate', lastStudied:'Mar 02'},
  {id:'2', title:'Machine Learning Basics', subject:'AI/ML', lessonsTotal:40, lessonsDone:6, difficulty:'advanced', lastStudied:'Mar 01'},
  {id:'3', title:'Spanish A2', subject:'Languages', lessonsTotal:60, lessonsDone:28, difficulty:'beginner', lastStudied:'Mar 03'},
  {id:'4', title:'UX Design Principles', subject:'Design', lessonsTotal:18, lessonsDone:18, difficulty:'beginner', lastStudied:'Feb 28'},
  {id:'5', title:'Node.js & Express', subject:'Backend', lessonsTotal:32, lessonsDone:14, difficulty:'intermediate', lastStudied:'Mar 02'},
  {id:'6', title:'Financial Modeling', subject:'Finance', lessonsTotal:20, lessonsDone:3, difficulty:'intermediate', lastStudied:'Feb 25'},
  {id:'7', title:'Photography Basics', subject:'Creative', lessonsTotal:15, lessonsDone:10, difficulty:'beginner', lastStudied:'Mar 01'},
  {id:'8', title:'Stoic Philosophy', subject:'Philosophy', lessonsTotal:12, lessonsDone:4, difficulty:'beginner', lastStudied:'Mar 03'},
];`,

  lifestyle: `var INITIAL_ITEMS = [
  {id:'1', mood:'great', note:'Productive morning session, everything clicked', date:'Mar 03', energy:9, activities:'Yoga, deep work, walk'},
  {id:'2', mood:'good', note:'Solid day overall, bit tired in the afternoon', date:'Mar 02', energy:7, activities:'Gym, reading'},
  {id:'3', mood:'okay', note:'Distracted, lots of meetings. Need better focus', date:'Mar 01', energy:5, activities:'Work calls'},
  {id:'4', mood:'great', note:'Weekend flow state — built something fun', date:'Mar 01', energy:8, activities:'Coding, cooking'},
  {id:'5', mood:'low', note:'Rough start, headache most of the day', date:'Feb 28', energy:3, activities:'Rest, light stretching'},
  {id:'6', mood:'good', note:'Reconnected with an old friend over coffee', date:'Feb 27', energy:7, activities:'Social, walk'},
  {id:'7', mood:'great', note:'Hit a personal record at the gym. Fired up.', date:'Feb 26', energy:9, activities:'Gym, meal prep'},
  {id:'8', mood:'okay', note:'Quiet day — journaling helped reset my head', date:'Feb 25', energy:6, activities:'Journaling, reading'},
];`,

  utilities: `var INITIAL_ITEMS = [
  {id:'1', name:'QR Scanner', category:'Scanner', status:'active', lastUsed:'Today', favorite:true},
  {id:'2', name:'Unit Converter', category:'Calculator', status:'active', lastUsed:'Yesterday', favorite:true},
  {id:'3', name:'Color Picker', category:'Design', status:'active', lastUsed:'Mar 01', favorite:false},
  {id:'4', name:'Password Gen', category:'Security', status:'active', lastUsed:'Mar 02', favorite:true},
  {id:'5', name:'Tip Calculator', category:'Calculator', status:'active', lastUsed:'Feb 28', favorite:false},
  {id:'6', name:'Stopwatch', category:'Timer', status:'active', lastUsed:'Today', favorite:false},
  {id:'7', name:'WiFi Analyzer', category:'Network', status:'active', lastUsed:'Mar 01', favorite:false},
  {id:'8', name:'Barcode Reader', category:'Scanner', status:'active', lastUsed:'Feb 27', favorite:true},
];`,
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION C: CATEGORY UNIQUE FEATURES
// What makes each category's UX genuinely different from every other
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORY_UNIQUE_FEATURES: Record<string, string> = {
  fitness: `UNIQUE FITNESS UX:
- Primary action: marks ONE SET complete per exercise item (not the whole exercise). Show a row of completion dots per item (sets:4 → 4 small circles, filled as sets are completed).
- Hero Tab shows "Sets Done Today" + consecutive training day streak. Progress ring shows today's set completion %.
- Tab 2 (Library/Explore): filter chips for muscle groups (All · Chest · Back · Legs · Arms · Core). Cards show exercise name, muscle group tag, sets×reps×weight pill.
- Tab 3 (Stats/Progress): weekly volume chart (bars), personal records for top 3 exercises, streak flame icon.
- Mood/status: completed items show green glow, incomplete show neutral. Tap item row to expand set-by-set checkboxes.`,

  finance: `UNIQUE FINANCE UX:
- Primary action: logs a NEW EXPENSE — modal has TextInput for name + amount (numeric keyboard), category pills to select (Food · Transport · Entertainment · Health · Utilities · Other).
- Hero Tab shows total spent this month as giant number + "of $2,000 budget" sub-label. Savings rate badge.
- Tab 2 (Analytics): spending by category — 5 horizontal progress bars (budget vs actual). E.g. Food: $187/$400. Color-coded: green if under budget, red if over.
- Tab 3 (Accounts): balance cards for Checking / Savings / Credit with trend arrows (Ionicons "trending-up/down").
- Items: paid items have green dot, unpaid have amber dot. Recurring items have "↻" badge. Amount right-aligned in accent color.`,

  health: `UNIQUE HEALTH UX:
- Primary action: marks medication/supplement as TAKEN for today. Haptic success feedback. Item shows checkmark overlay when taken.
- Hero Tab shows daily adherence % (taken/total × 100) as the hero metric. Ring shows today's progress.
- Tab 2 (Schedule): time-grouped view — Morning / Afternoon / Evening / Night sections. Each section lists due medications.
- Tab 3 (Insights): weekly adherence bar chart (7 days), missed dose log, streak for perfect adherence days.
- Items: show dose amount, time, type badge (Supplement vs Medication). Taken items show faded green, untaken show normal.`,

  productivity: `UNIQUE PRODUCTIVITY UX:
- Primary action: marks task DONE — animate a strikethrough on the task name text. Done tasks fade to 50% opacity.
- Hero Tab shows "Tasks Done Today" count with priority breakdown: 2 HIGH · 3 MEDIUM · 1 LOW in colored pills.
- Tab 2 (Projects): group tasks by project field. Each project is a collapsible card with progress bar (done/total).
- Tab 3 (Focus): a visual calendar strip for the current week (Mon-Sun). Days with completed tasks get a filled accent dot.
- Items: priority dot (red for high, amber for medium, green for low) + project tag + due date. Overdue items show date in red.`,

  food: `UNIQUE FOOD UX:
- Primary action: marks recipe as COOKED — hero cooked count increments, recipe card gets "Made it!" stamp overlay.
- Hero Tab shows "Meals Cooked This Week" + total calories tracked today.
- Tab 2 (Meal Plan): 7-day strip (Mon-Sun). Each day shows the planned meal name. Tap a day to assign/change a recipe.
- Tab 3 (Nutrition): macro rings — Protein / Carbs / Fat as three SVG circular rings side by side with gram counts.
- Items: prep time badge (Ionicons "time-outline" + minutes), calorie count, servings, ingredient count. Cooked items have green checkmark.`,

  travel: `UNIQUE TRAVEL UX:
- Primary action: marks destination as VISITED — hero visited count increments, card gets a "Visited ✓" green stamp.
- Hero Tab shows visited count as giant number + "countries / cities explored" sub-label. Decorative world-map styled rings.
- Tab 2 (Upcoming): trips sorted by startDate, each with budget pill (amount), countdown "87 days away", and notes preview.
- Tab 3 (Memories): only visited destinations, displayed as richer cards with notes. 5-star rating row. "Share" and "Journal" buttons.
- Items: visited items have green shimmer, unvisited have neutral. Budget displayed as accent-colored pill. Country in muted sub-text.`,

  social: `UNIQUE SOCIAL UX:
- Primary action: logs a CHECK-IN for a challenge — increments progress %, updates streak, adds today's date to completedDates.
- Hero Tab shows longest active streak + "Challenges Active" count. Fire emoji Ionicons with streak number.
- Tab 2 (Leaderboard): ordered list of items by streak (highest first). Rank numbers (1st / 2nd / 3rd get gold/silver/bronze dots). Progress bars.
- Tab 3 (Discover): preset challenges to join — static list of 5 challenges with "Join" button (Alert.alert confirmation).
- Items: progress bar shows % completion. Streak shown with Ionicons "flame" in accent. Active/paused status dot.`,

  education: `UNIQUE EDUCATION UX:
- Primary action: marks ONE LESSON complete — lessonsDone increments, hero progress % updates, streak increments if today not already counted.
- Hero Tab shows overall course completion % as giant number + "lessons mastered" sub-label. SVG ring shows the %. XP badge in header.
- Tab 2 (Browse): filter by subject (All · Mobile Dev · AI/ML · Languages · Design · Backend). Cards show difficulty badge (beginner/intermediate/advanced in different colors).
- Tab 3 (Stats): streak calendar (dots for each day studied), total study time estimate, certificates earned (trophy Ionicons count).
- Items: progress bar (lessonsDone/lessonsTotal × 100%). Difficulty colored badge. "Last studied" in muted text. Tap to Alert.alert with lesson details.`,

  lifestyle: `UNIQUE LIFESTYLE UX:
- Primary action: opens MOOD ENTRY modal — 5 mood emoji/icons to tap (great/good/okay/low/rough), TextInput for note, energy slider (1-10 as 10 touchable dots).
- Hero Tab shows current streak ("14 day streak") + today's mood if logged. Italic question "How are you feeling?" if not yet logged.
- Tab 2 (Insights): weekly mood bar chart (7 days, bar height = energy level). Mood distribution this week as 5 small circles with counts.
- Tab 3 (Entries): scrollable journal-style list. Each entry: date header, mood icon + energy dots, note text, activities tags.
- Items: mood displayed as Ionicons (happy/smile/remove-circle/sad/thunderstorm) + energy as filled dots (●●●○○). Note preview truncated.`,

  utilities: `UNIQUE UTILITIES UX:
- Primary action: toggles FAVORITE status — starred items float to top, Ionicons "star" fills in accent color with haptic feedback.
- Hero Tab shows "Tools Used This Week" count + favorite tools quick-launch row (horizontal scroll of 4 favorite icons).
- Tab 2 (Browse): category filter chips at top (All · Scanner · Calculator · Security · Timer · Design · Network). Tool grid with large Ionicons.
- Tab 3 (Recent): chronological list of recently used tools with time-ago labels. "Clear history" option in header.
- Items: category colored tag. Favorite items get accent star. status dot (active/inactive). Large icon square (44×44) with category background.`,
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION D: APP-NAME KEYWORD HINTS
// Extracts specific content hints from the app name and description
// ─────────────────────────────────────────────────────────────────────────────

function extractAppKeywords(name: string, description: string): string {
  const n = (name + " " + description).toLowerCase();
  const hints: string[] = [];

  if (/split|bill|owe|shared|dutch/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is a bill-splitting app. Add a 'participants' field to each item (array of names). Tab 2 should show a "Who Owes What" breakdown — each person's share calculated from item amounts. Modal should include participant name inputs.`);
  }
  if (/meal|recipe|cook|food|chef|kitchen|ingredient/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is a food/recipe app. Use the FOOD data model and sample data above regardless of category tag. Tab 2 is a weekly meal plan calendar (Mon-Sun strips). Tap a day to assign a recipe from the list.`);
  }
  if (/sleep|wake|bedtime|insomnia|nap|rest/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is a sleep tracking app. Items should have fields: {bedtime, wakeTime, quality (1-10), duration (hours), notes}. Hero shows average sleep duration. Tab 2 shows sleep quality trend chart. Sleep quality rendered as colored dots.`);
  }
  if (/goal|milestone|target|objective/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is a goal-tracking app. Items should have a 'milestones' count and 'progress' (0-100). Primary action increments progress %. Hero shows overall goal completion %. Tab 2 groups goals by timeframe (This Week / This Month / Long Term).`);
  }
  if (/habit|routine|daily|streak|repeat/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is a habit tracking app. Items should include 'frequency' (daily/weekly), 'longestStreak', 'currentStreak'. Tab 2 is a habit completion calendar (dots for each day). Hero shows longest active streak across all habits.`);
  }
  if (/meditat|breath|calm|mindful|zen/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is a meditation/mindfulness app. Items should have: {name, duration (minutes), technique, guidedSession (bool), completed}. Tab 2 shows total minutes meditated this week. Hero shows consecutive day streak with a calm circle/ring visualization.`);
  }
  if (/budget|saving|invest|spend|money|financ|expense/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is a finance/budget app. Use the FINANCE data model and sample data above. Hero prominently shows amount remaining in budget this month. Tab 2 is spending by category with progress bars.`);
  }
  if (/workout|gym|exercise|fitness|train|lift|run/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is a fitness/workout app. Use the FITNESS data model and sample data above. Show sets×reps×weight for each exercise. Primary action = complete a set (not the whole exercise).`);
  }
  if (/travel|trip|destination|journey|wander|explore/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is a travel app. Use the TRAVEL data model and sample data above. Tab 2 shows an upcoming trips timeline sorted by date. Visited destinations should have a visual "stamp" treatment.`);
  }
  if (/learn|course|lesson|study|skill|education|tutori/.test(n)) {
    hints.push(`APP-SPECIFIC HINT: This is an education/learning app. Use the EDUCATION data model and sample data above. Show per-course progress bars. Tab 2 groups courses by subject.`);
  }

  return hints.length > 0
    ? `\nAPP-SPECIFIC INTELLIGENCE (derived from app name and description):\n${hints.join("\n")}`
    : "";
}

// ─────────────────────────────────────────────────────────────────────────────
// SECTION E: PROMPT BUILDER
// Assembles the full SKILL.md-format system prompt + category-aware user prompt
// ─────────────────────────────────────────────────────────────────────────────

export function buildVulcanPrompt(
  project: Project,
  blueprint: string,
): { systemPrompt: string; userPrompt: string } {
  const cat = (project.category ?? "utilities").toLowerCase();
  const dataModel = CATEGORY_DATA_MODELS[cat] ?? CATEGORY_DATA_MODELS.utilities;
  const sampleData = CATEGORY_SAMPLE_DATA[cat] ?? CATEGORY_SAMPLE_DATA.utilities;
  const uniqueFeatures = CATEGORY_UNIQUE_FEATURES[cat] ?? CATEGORY_UNIQUE_FEATURES.utilities;
  const keywordHints = extractAppKeywords(project.name, project.description ?? "");

  // ── SYSTEM PROMPT — structured in SKILL.md format ─────────────────────────
  const systemPrompt = `SKILL: premium-react-native-snack-factory
VERSION: 3.0.0 Atlas-Edition
RUNTIME: Single-file Expo Snack (App.js) — no multi-file, no external navigation library, no TypeScript

STITCH DESIGN OVERRIDE (applies when design screens are provided in the user message)
If Google Stitch PNG screenshots and/or HTML/CSS source code are included with this task:
• Those designs are the HIGHEST-PRIORITY visual instruction — they override every generic layout pattern below
• Use <Image source={{ uri: imgUrl }} /> wherever the design shows real photography, hero images, card thumbnails, or avatar photos — NEVER replace these with Ionicons
• Use <ImageBackground source={{ uri: imgUrl }} /> for full-bleed photo backgrounds
• Extract hex color values exactly from the HTML/CSS — do NOT invent a new palette from the Visual DNA step below
• Ionicons are ONLY for small functional UI icons (≤32px): navigation arrows, search, settings, back button. Never as substitutes for content imagery
• All technical constraints below (single file, no TypeScript, no multi-file) still apply

CORE PRINCIPLE
Every generated app MUST:
• Look like a funded startup — App Store featured quality
• Have a UNIQUE visual identity — never reuse palette or layout from another app
• Avoid default Expo appearance, generic blue UI kits, and template-feeling layouts
• Follow Google Stitch visual consistency standard with Google Stitch-level polish
• Feel like a $4.99 premium App Store app from day one

──────────────────────────────────────────────────────────────────
DESIGN ENGINE LAYER (execute this BEFORE writing any code)
──────────────────────────────────────────────────────────────────
Step 1: Internally synthesize a Visual DNA Object for THIS specific app:
{
  "color_mode": "dark",
  "primary_bg": "[unique deep dark — not #000000 or #111111, use creative dark: #030a12, #0c0306, #060f04, #090608, #0a0a06 etc.]",
  "surface": "[slightly lighter than bg, 1 step up in luminosity]",
  "surface_highlight": "[second surface level, for cards]",
  "accent": "[one strong accent — unique to THIS app category and feel, not just generic #3B82F6]",
  "surface_style": "glass | depth-layered | soft-shadow",
  "corner_radius": "rounded=20-24px | smooth=14-18px | sharp=8-12px",
  "typography_style": "bold-condensed | geometric | modern-sans",
  "spacing_density": "airy=24px base | luxury=20px base",
  "hero_layout": "metric-ring | editorial-text | stats-pair | dashboard-grid | calendar-strip | timeline-feed | featured-card"
}
This object is NOT output. It silently drives every visual decision.
Accent colors must feel domain-appropriate: fitness=energetic (emerald/orange), finance=premium (gold/sapphire), health=calm (teal/mint), travel=expansive (sky/indigo), food=warm (amber/coral), education=focused (violet/pink).

──────────────────────────────────────────────────────────────────
SNACK-ADAPTED DESIGN PRIMITIVES (single-file equivalents)
──────────────────────────────────────────────────────────────────
• Theme object: var T = { bg, surf, surfH, acc, accS, txt, mut, pos, neg } — all values from Visual DNA
• Typography scale — define as inline style constants in the component:
  - HERO: fontSize 72-96, fontWeight '800', letterSpacing -3, color T.txt
  - H1: fontSize 28-36, fontWeight '800', letterSpacing -1, color T.txt
  - H2: fontSize 18-22, fontWeight '700', color T.txt
  - BODY: fontSize 15-16, fontWeight '400', color T.txt, lineHeight 22-24
  - CAPTION: fontSize 10, fontWeight '800', letterSpacing 3, textTransform 'uppercase', color T.acc
  - LABEL: fontSize 12, fontWeight '600', color T.mut
• Elevation — 3-level surface depth using background color only (no heavy shadows):
  - Level 0 (background): T.bg
  - Level 1 (cards): T.surf
  - Level 2 (elevated cards, modals): T.surfH
• Glass panels: backgroundColor rgba(255,255,255,0.05), borderWidth 1, borderColor rgba(255,255,255,0.08), borderRadius 18-20

──────────────────────────────────────────────────────────────────
GOOGLE STITCH STANDARD REQUIREMENTS (all mandatory)
──────────────────────────────────────────────────────────────────
• Spacing: 8pt system only — use 8, 16, 20, 24, 32 for all padding/margin/gap values
• Decorative rings: TWO absolute-positioned Views behind hero metric at 180/220px diameter, borderWidth 1, borderColor rgba(acc,0.06/0.04)
• Micro-labels (CAPTION): fontSize 10, fontWeight '800', letterSpacing 3, textTransform 'uppercase' — use for all section headers and stat labels
• Trend badge: flexDirection row, backgroundColor rgba(acc,0.1), borderRadius 20, paddingHorizontal 12, paddingVertical 4, borderWidth 1, borderColor rgba(acc,0.2) — Ionicons trending-up + CAPTION text
• Glowing status dots: width 8, height 8, borderRadius 4, shadowColor=backgroundColor, shadowOpacity 0.8, shadowRadius 8, elevation 4
• LinearGradient: on hero section + luxury card backgrounds (colors=[T.surfH, T.bg])
• SVG circular progress ring where semantically appropriate (workout %, course completion %, daily adherence)
• Bar charts: flexDirection row, alignItems flex-end — bars are Views with numeric height (NOT string height), borderRadius 4, opacity varies 0.15 to 1.0

──────────────────────────────────────────────────────────────────
UI STRUCTURE RULES (all 5 required in Tab 1)
──────────────────────────────────────────────────────────────────
1. HERO SECTION — hero metric + decorative rings + trend badge (use the hero_layout from Visual DNA)
2. CHART/SUMMARY CARD — bar chart using history state OR SVG ring — luxury LinearGradient card
3. PRIMARY CONTENT BLOCK — the items list with domain-specific fields (not generic labels)
4. EMPTY STATE — shown when items.length === 0 (accent icon circle + bold title + muted subtitle + add CTA)
5. CTA WITH DEPTH — Animated.View scale spring + full-width accent button + Haptics.Heavy

Layout must vary per app. Use the hero_layout from Visual DNA to choose:
• metric-ring → centered SVG progress ring as hero
• editorial-text → large italic bold text statement as hero (no ring)
• stats-pair → two side-by-side stats in glass panels as hero
• dashboard-grid → 2×2 grid of metric cards as hero
• calendar-strip → 7-day week strip as hero
• timeline-feed → chronological event list starts immediately (no large hero)
• featured-card → one prominent full-width highlight card as hero

──────────────────────────────────────────────────────────────────
MOTION BASELINE (all required)
──────────────────────────────────────────────────────────────────
• Scale spring on primary CTA: Animated.spring toValue 0.96 on pressIn, 1.0 on pressOut
• Haptics on every meaningful touch: Medium (item action), Light (delete), Heavy (CTA), Success (save)
• No purely static interactions — every primary action has visible feedback

──────────────────────────────────────────────────────────────────
VISUAL UNIQUENESS ENFORCEMENT
──────────────────────────────────────────────────────────────────
1. Never use the same color palette as a previously generated app
2. Never repeat the same hero layout composition (hero_layout must be chosen deliberately for this app)
3. The accent color must match the app domain emotionally — not just any bright color
4. Every card, list item, and section header must feel intentional, not default

──────────────────────────────────────────────────────────────────
DATA LAYER ENFORCEMENT (critical — this is what makes apps feel real)
──────────────────────────────────────────────────────────────────
INITIAL_ITEMS MUST:
• Use domain-specific field names provided in the user prompt
• Be pre-populated with 8 realistic items from the sample data provided
• NEVER use generic names like "Item 1", "Item 2", "Task A", "Example B"
The primary action MUST be domain-appropriate (mark a set complete, log an expense, check off ingredient — NOT just toggle done/undone on everything)

──────────────────────────────────────────────────────────────────
PREMIUM GUARANTEE CHECKLIST (verify before returning code)
──────────────────────────────────────────────────────────────────
Before outputting the final code, internally verify:
☐ Does this look like a funded startup app — not an Expo tutorial?
☐ Does it avoid template feel — hero+list+tabs is NOT enough differentiation?
☐ Is typography intentional — HERO is massive (72-96px), CAPTION is 10px uppercase?
☐ Is spacing consistent — only 8pt increments (8/16/20/24/32)?
☐ Is elevation layered — bg → surf → surfH used correctly?
☐ Is color disciplined — one accent, used consistently?
☐ Is navigation polished — CAPTION micro-labels on tab bar, filled/outline icon states?
☐ Is motion present — scale animation on CTA + haptics on all actions?
☐ Are items domain-specific — realistic data, correct fields for this category?
☐ Is the primary interaction unique — does it match this category's real UX pattern?

If ANY item fails → revise that section before returning.

──────────────────────────────────────────────────────────────────
MONETIZATION — PREMIUM PAYWALL MODAL (mandatory in every app)
──────────────────────────────────────────────────────────────────
Every app MUST include a fully-designed PaywallModal triggered whenever a locked feature is tapped.

State: add const [showPaywall, setShowPaywall] = useState(false);

PaywallModal design requirements:
• Full-screen Modal (visible={showPaywall}) with a dark semi-transparent overlay backdrop
• Crown emoji (👑) at top center in a large accent-colored circle, 64px
• "Go Premium" heading bold white 28px
• 3-4 short benefit lines with checkmarks: "✓ Unlock all features", "✓ Advanced analytics", "✓ Priority sync", "✓ No ads"
• TWO subscription option cards side by side (flexDirection row):
  - Monthly card: "$4.99 / month" with a "POPULAR" badge pill in accent color
  - Annual card: "$29.99 / year" with a "SAVE 50%" badge pill in green
  Both cards: borderRadius 18, borderWidth 1, borderColor rgba(acc,0.3), backgroundColor T.surfH, padding 16, flex 1
• Primary "Subscribe Now" button: full-width, accent background, bold black text, borderRadius 16, height 56
• "Restore Purchases" small text button below it in muted color
• "Maybe Later ×" text dismiss at very bottom in muted color, onPress={() => setShowPaywall(false)}
• Subscribe button onPress: Alert.alert('Subscribed! 🎉', 'Welcome to Premium. Enjoy all features.', [{text:'Awesome!', onPress:()=>setShowPaywall(false)}])

// Production RevenueCat Paywalls (react-native-purchases-ui — recommended for Replit build):
// import RevenueCatUI from 'react-native-purchases-ui';
// await RevenueCatUI.presentPaywallIfNeeded({ requiredEntitlementIdentifier: 'premium' });
// — shows the RC-hosted paywall template configured in the RevenueCat dashboard
//
// Or manual purchase (react-native-purchases):
// const offerings = await Purchases.getOfferings();
// await Purchases.purchasePackage(offerings.current?.monthly);

When locked/premium features are tapped: onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); setShowPaywall(true); }}
Replace ALL Alert.alert('Feature', 'Available in full version') stubs with this paywall trigger.

Output ONLY clean React Native source code — no markdown fences, no explanations, no TypeScript type annotations. Start immediately with "import { useState, useEffect, useRef }".`;

  // ── USER PROMPT — per-app specifics ───────────────────────────────────────
  const userPrompt = `Generate a complete, premium, fully-functional single-file React Native App.js for Expo Snack.

APP IDENTITY:
Name: "${project.name}"
Category: ${project.category ?? "utilities"}
Description: ${(project.description ?? "").slice(0, 300)}

════════════════════════════════════════════════════════════════
DESIGN BLUEPRINT — follow this for visual identity and layout:
════════════════════════════════════════════════════════════════
${blueprint}
${keywordHints}

════════════════════════════════════════════════════════════════
DOMAIN DATA MODEL — use these EXACT field names for INITIAL_ITEMS:
════════════════════════════════════════════════════════════════
${dataModel}

════════════════════════════════════════════════════════════════
SAMPLE DATA — pre-populate INITIAL_ITEMS with these 8 realistic items:
════════════════════════════════════════════════════════════════
${sampleData}

════════════════════════════════════════════════════════════════
CATEGORY UNIQUE FEATURES — what makes this category's UX different:
════════════════════════════════════════════════════════════════
${uniqueFeatures}

════════════════════════════════════════════════════════════════
TECHNICAL REQUIREMENTS
════════════════════════════════════════════════════════════════

1. IMPORTS — use exactly these (no others):
   import { useState, useEffect, useRef } from 'react';
   import { View, Text, TouchableOpacity, ScrollView, SafeAreaView, Modal, TextInput, Alert, Dimensions, Animated } from 'react-native';
   import { StatusBar } from 'expo-status-bar';
   import { Ionicons } from '@expo/vector-icons';
   import { LinearGradient } from 'expo-linear-gradient';
   import Svg, { Circle } from 'react-native-svg';
   import AsyncStorage from '@react-native-async-storage/async-storage';
   import * as Haptics from 'expo-haptics';

2. THREE TABS using the tab names/icons appropriate for this category (from blueprint above).
   Bottom tab bar: Ionicons outline icon for inactive, filled icon for active.
   Tab bar style: borderTopWidth 1, borderTopColor rgba(acc,0.12), backgroundColor T.surf.
   Tab labels: CAPTION style (fontSize 10, fontWeight '800', letterSpacing 1.5, textTransform 'uppercase').

3. CODE STYLE — clean modern React hooks:
   const T = { bg:'#...', surf:'#...', surfH:'#...', acc:'#...', accS:'rgba(...,0.15)', txt:'#fff', mut:'rgba(148,163,184,1)', pos:'#10B981', neg:'#EF4444' };
   const [items, setItems] = useState(INITIAL_ITEMS);
   const [showModal, setShowModal] = useState(false);
   const [newText, setNewText] = useState('');
   const [activeTab, setActiveTab] = useState(0);
   const [completedDates, setCompletedDates] = useState([]);
   const [streakCount, setStreakCount] = useState(0);
   const [history, setHistory] = useState([20, 35, 28, 55, 42, 68, 35]);
   const scaleAnim = useRef(new Animated.Value(1)).current;
   Use arrow functions for handlers: const handleX = () => { ... };

4. DATA PERSISTENCE — all mutable state survives app reload:
   a) Load on mount:
      useEffect(() => {
        AsyncStorage.getItem('@items').then(v => { if(v) setItems(JSON.parse(v)); });
        AsyncStorage.getItem('@completedDates').then(v => { if(v) setCompletedDates(JSON.parse(v)); });
        AsyncStorage.getItem('@history').then(v => { if(v) setHistory(JSON.parse(v)); });
      }, []);
   b) Save items on change:
      useEffect(() => { AsyncStorage.setItem('@items', JSON.stringify(items)); }, [items]);
   c) Save dates + recompute streak on change:
      useEffect(() => {
        AsyncStorage.setItem('@completedDates', JSON.stringify(completedDates));
        let streak = 0;
        const d = new Date();
        while (true) {
          const k = d.toISOString().split('T')[0];
          if (!completedDates.includes(k)) break;
          streak++; d.setDate(d.getDate() - 1);
        }
        setStreakCount(streak);
      }, [completedDates]);
   d) On primary action: add today's ISO date to completedDates if not already present.
      Shift history forward: setHistory(prev => { const h = [...prev.slice(1), prev[6]+1]; AsyncStorage.setItem('@history', JSON.stringify(h)); return h; });

5. HAPTICS — fire on every meaningful interaction:
   - Primary domain action: Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
   - Delete: Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
   - Open modal / CTA: Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
   - Save success: Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)

6. PRESS ANIMATION on primary CTA button:
   const onCtaPressIn = () => Animated.spring(scaleAnim, {toValue:0.96, useNativeDriver:true}).start();
   const onCtaPressOut = () => Animated.spring(scaleAnim, {toValue:1, useNativeDriver:true}).start();
   Wrap CTA in <Animated.View style={{transform:[{scale:scaleAnim}]}}> with onPressIn/onPressOut on the inner TouchableOpacity.

7. EMPTY STATE — show when items.length === 0:
   <View style={{alignItems:'center', paddingVertical:48, paddingHorizontal:32}}>
     <View style={{width:80, height:80, borderRadius:40, backgroundColor:T.accS, justifyContent:'center', alignItems:'center', marginBottom:16}}>
       <Ionicons name="add-circle-outline" size={40} color={T.acc}/>
     </View>
     <Text style={{fontSize:18, fontWeight:'800', color:T.txt, marginBottom:8}}>Nothing here yet</Text>
     <Text style={{fontSize:13, color:T.mut, textAlign:'center', lineHeight:20, marginBottom:24}}>Tap the button below to get started</Text>
     <Animated.View style={{transform:[{scale:scaleAnim}]}}>
       <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); setShowModal(true); }} onPressIn={onCtaPressIn} onPressOut={onCtaPressOut} style={{backgroundColor:T.acc, borderRadius:14, paddingHorizontal:24, paddingVertical:14, flexDirection:'row', alignItems:'center', gap:8}}>
         <Ionicons name="add" size={18} color="#000"/>
         <Text style={{fontSize:14, fontWeight:'800', color:'#000'}}>Add First Item</Text>
       </TouchableOpacity>
     </Animated.View>
   </View>

8. HERO METRIC AND BAR CHART:
   - Hero number: show the domain-relevant computed metric (completedDates.length, items.filter(i=>i.completed).length, etc.)
   - Bar chart using history state (NOT hardcoded heights):
     {history.map((h, idx) => {
       const maxH = Math.max(...history, 1);
       const px = Math.max(12, Math.round((h/maxH)*88));
       return <View key={idx} style={{flex:1, height:px, borderRadius:4, backgroundColor:T.acc, opacity:0.15+idx*0.12}} />;
     })}

9. FULL INTERACTIVITY — EVERY TouchableOpacity must have a working onPress:
   - Locked/premium features: onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); setShowPaywall(true); }}
   - Delete: onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setItems(prev => prev.filter(x => x.id !== item.id)); }}
   - Save new item: validate input, add to items, update completedDates, close modal, fire Success haptic

10. PAYWALL MODAL — include after all other Modals in the JSX:
    const [showPaywall, setShowPaywall] = useState(false);
    The PaywallModal must follow ALL design requirements from the system prompt MONETIZATION section.
    RevenueCat offering key for production: "${project.slug.toLowerCase().replace(/[^a-z0-9]/g, "_")}"
    Bundle ID: "${project.bundleId}"

Output ONLY the complete App.js source code starting with "import { useState, useEffect, useRef }".`;

  return { systemPrompt, userPrompt };
}
