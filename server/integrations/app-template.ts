/**
 * Generates premium, fully-functional React Native app code.
 * Each category gets its own dark color palette, oversized typography,
 * and real interactive content (habit lists, transactions, tasks, etc.).
 */

interface AppProject {
  name: string;
  description: string | null;
  category: string | null;
}

interface Theme {
  bg: string;
  surf: string;
  surfH: string;
  acc: string;
  accS: string;
  txt: string;
  sub: string;
  mut: string;
  pos: string;
  neg: string;
}

interface ItemData {
  id: string;
  icon: string;
  label: string;
  value: string;
  detail: string;
  positive?: boolean;
}

interface ExploreItem {
  icon: string;
  title: string;
  sub: string;
  pct: number;
}

interface CategoryContent {
  heroNum: string;
  heroLabel: string;
  heroSub: string;
  heroIcon: string;
  itemsLabel: string;
  items: ItemData[];
  exploreTitle: string;
  exploreItems: ExploreItem[];
  stats: Array<{ label: string; value: string }>;
  tabs: [string, string, string];
}

const THEMES: Record<string, Theme> = {
  finance: {
    bg: "#060412", surf: "#100D28", surfH: "#1A1740",
    acc: "#7C3AED", accS: "rgba(124,58,237,0.15)",
    txt: "#F5F3FF", sub: "#C4B5FD", mut: "#6B7280",
    pos: "#10B981", neg: "#EF4444",
  },
  health: {
    bg: "#021008", surf: "#071C10", surfH: "#0D2B1A",
    acc: "#10B981", accS: "rgba(16,185,129,0.15)",
    txt: "#F0FDF4", sub: "#6EE7B7", mut: "#4B5563",
    pos: "#10B981", neg: "#EF4444",
  },
  productivity: {
    bg: "#030810", surf: "#071220", surfH: "#0F1E35",
    acc: "#3B82F6", accS: "rgba(59,130,246,0.15)",
    txt: "#EFF6FF", sub: "#93C5FD", mut: "#4B5563",
    pos: "#10B981", neg: "#EF4444",
  },
  education: {
    bg: "#09030F", surf: "#13072A", surfH: "#1E0D40",
    acc: "#EC4899", accS: "rgba(236,72,153,0.15)",
    txt: "#FDF2F8", sub: "#F9A8D4", mut: "#6B7280",
    pos: "#A78BFA", neg: "#EF4444",
  },
  travel: {
    bg: "#00080F", surf: "#031525", surfH: "#062540",
    acc: "#0EA5E9", accS: "rgba(14,165,233,0.15)",
    txt: "#F0F9FF", sub: "#7DD3FC", mut: "#4B5563",
    pos: "#10B981", neg: "#EF4444",
  },
  social: {
    bg: "#0F0402", surf: "#1F0A04", surfH: "#2D1208",
    acc: "#F97316", accS: "rgba(249,115,22,0.15)",
    txt: "#FFF7ED", sub: "#FDBA74", mut: "#6B7280",
    pos: "#10B981", neg: "#EF4444",
  },
  lifestyle: {
    bg: "#08030F", surf: "#130726", surfH: "#1E0E3C",
    acc: "#A855F7", accS: "rgba(168,85,247,0.15)",
    txt: "#FAF5FF", sub: "#D8B4FE", mut: "#6B7280",
    pos: "#10B981", neg: "#EF4444",
  },
  utilities: {
    bg: "#030303", surf: "#0A0A0A", surfH: "#141414",
    acc: "#22D3EE", accS: "rgba(34,211,238,0.15)",
    txt: "#ECFEFF", sub: "#67E8F9", mut: "#4B5563",
    pos: "#10B981", neg: "#EF4444",
  },
};

const CONTENT: Record<string, CategoryContent> = {
  finance: {
    heroNum: "$12,480", heroLabel: "Total Balance", heroSub: "↑ $1,240 this month", heroIcon: "💳",
    itemsLabel: "Recent Transactions",
    items: [
      { id: "a", icon: "🛒", label: "Grocery Shopping", value: "-$84.50", detail: "Today", positive: false },
      { id: "b", icon: "☕", label: "Morning Coffee", value: "-$5.20", detail: "Today", positive: false },
      { id: "c", icon: "💰", label: "Salary Deposit", value: "+$3,200", detail: "Yesterday", positive: true },
      { id: "d", icon: "🏠", label: "Rent Payment", value: "-$1,500", detail: "Mar 1", positive: false },
      { id: "e", icon: "📱", label: "Subscriptions", value: "-$29.99", detail: "Mar 1", positive: false },
    ],
    exploreTitle: "Budget Breakdown",
    exploreItems: [
      { icon: "🏠", title: "Housing", sub: "$1,500 / $1,500", pct: 100 },
      { icon: "🍔", title: "Food & Dining", sub: "$340 / $500", pct: 68 },
      { icon: "🚗", title: "Transport", sub: "$120 / $200", pct: 60 },
      { icon: "🎭", title: "Entertainment", sub: "$65 / $150", pct: 43 },
      { icon: "❤️", title: "Health", sub: "$48 / $100", pct: 48 },
    ],
    stats: [{ label: "Saved This Year", value: "$4,200" }, { label: "Active Goals", value: "3" }, { label: "Net Worth", value: "$28.4k" }],
    tabs: ["Wallet", "Budget", "Profile"],
  },
  health: {
    heroNum: "12", heroLabel: "Day Streak", heroSub: "5 of 5 habits done today", heroIcon: "🔥",
    itemsLabel: "Today's Habits",
    items: [
      { id: "a", icon: "🚶", label: "Morning Walk", value: "30 min", detail: "Goal: 30 min" },
      { id: "b", icon: "💧", label: "Drink Water", value: "8 glasses", detail: "Goal: 8 glasses" },
      { id: "c", icon: "🧘", label: "Meditation", value: "10 min", detail: "Goal: 10 min" },
      { id: "d", icon: "📖", label: "Evening Reading", value: "20 min", detail: "Goal: 20 min" },
      { id: "e", icon: "😴", label: "Sleep 7+ hrs", value: "8h 12m", detail: "Goal: 7 hours" },
    ],
    exploreTitle: "Weekly Overview",
    exploreItems: [
      { icon: "😴", title: "Sleep Quality", sub: "8.2 hrs average", pct: 82 },
      { icon: "🏃", title: "Activity", sub: "6,240 steps avg", pct: 62 },
      { icon: "🥗", title: "Nutrition", sub: "1,840 kcal avg", pct: 78 },
      { icon: "🧘", title: "Mindfulness", sub: "12 min average", pct: 60 },
      { icon: "💧", title: "Hydration", sub: "6.4 glasses avg", pct: 80 },
    ],
    stats: [{ label: "Current Streak", value: "12 days" }, { label: "Best Streak", value: "31 days" }, { label: "Habits Done", value: "284" }],
    tabs: ["Today", "Progress", "Profile"],
  },
  productivity: {
    heroNum: "7", heroLabel: "Done Today", heroSub: "3 tasks remaining", heroIcon: "⚡",
    itemsLabel: "Today's Tasks",
    items: [
      { id: "a", icon: "📋", label: "Review project specs", value: "High", detail: "Due today" },
      { id: "b", icon: "✉️", label: "Reply to team emails", value: "Medium", detail: "Due today" },
      { id: "c", icon: "🎯", label: "Finalize Q1 goals", value: "High", detail: "Due today" },
      { id: "d", icon: "📊", label: "Weekly report draft", value: "Low", detail: "Due Friday" },
      { id: "e", icon: "📞", label: "Client check-in call", value: "High", detail: "Due Friday" },
    ],
    exploreTitle: "Projects",
    exploreItems: [
      { icon: "🚀", title: "Product Launch", sub: "8 of 12 tasks done", pct: 67 },
      { icon: "📱", title: "App Redesign", sub: "4 of 10 tasks done", pct: 40 },
      { icon: "📈", title: "Q1 Marketing", sub: "14 of 15 tasks done", pct: 93 },
      { icon: "🤝", title: "Partner Outreach", sub: "2 of 8 tasks done", pct: 25 },
      { icon: "📚", title: "Documentation", sub: "6 of 6 done", pct: 100 },
    ],
    stats: [{ label: "Tasks Done", value: "142" }, { label: "Focus Hours", value: "38h" }, { label: "Streak", value: "9 days" }],
    tabs: ["Tasks", "Projects", "Profile"],
  },
  education: {
    heroNum: "68%", heroLabel: "Course Progress", heroSub: "3 lessons to go", heroIcon: "🎓",
    itemsLabel: "Active Courses",
    items: [
      { id: "a", icon: "🐍", label: "Python Fundamentals", value: "Lesson 8", detail: "12 left" },
      { id: "b", icon: "🎨", label: "UI/UX Design", value: "Lesson 4", detail: "20 left" },
      { id: "c", icon: "📊", label: "Data Analysis", value: "Lesson 12", detail: "8 left" },
      { id: "d", icon: "🌐", label: "Web Development", value: "Lesson 2", detail: "28 left" },
      { id: "e", icon: "🤖", label: "Machine Learning", value: "Starting", detail: "30 left" },
    ],
    exploreTitle: "Browse Topics",
    exploreItems: [
      { icon: "💻", title: "Programming", sub: "240+ lessons", pct: 100 },
      { icon: "🎨", title: "Design", sub: "180+ lessons", pct: 75 },
      { icon: "📈", title: "Business", sub: "120+ lessons", pct: 50 },
      { icon: "🔬", title: "Science", sub: "90+ lessons", pct: 38 },
      { icon: "🌍", title: "Languages", sub: "60+ lessons", pct: 25 },
    ],
    stats: [{ label: "Lessons Done", value: "84" }, { label: "Streak", value: "21 days" }, { label: "Certificates", value: "2" }],
    tabs: ["Learn", "Explore", "Profile"],
  },
  travel: {
    heroNum: "12", heroLabel: "Countries", heroSub: "Next: Bali, Indonesia", heroIcon: "✈️",
    itemsLabel: "Travel Log",
    items: [
      { id: "a", icon: "🗼", label: "Paris, France", value: "2023", detail: "7 days" },
      { id: "b", icon: "🗽", label: "New York, USA", value: "2023", detail: "5 days" },
      { id: "c", icon: "⛩️", label: "Tokyo, Japan", value: "2022", detail: "10 days" },
      { id: "d", icon: "🏛️", label: "Rome, Italy", value: "2022", detail: "6 days" },
      { id: "e", icon: "🏖️", label: "Bali, Indonesia", value: "Upcoming", detail: "Apr 2026" },
    ],
    exploreTitle: "Top Destinations",
    exploreItems: [
      { icon: "🏔️", title: "Swiss Alps", sub: "Adventure · 12 days", pct: 92 },
      { icon: "🏝️", title: "Maldives", sub: "Beach · 7 days", pct: 88 },
      { icon: "🏙️", title: "Singapore", sub: "City · 5 days", pct: 85 },
      { icon: "🌸", title: "Kyoto", sub: "Culture · 8 days", pct: 90 },
      { icon: "🦁", title: "Serengeti", sub: "Safari · 9 days", pct: 78 },
    ],
    stats: [{ label: "Countries", value: "12" }, { label: "Miles Flown", value: "48.2k" }, { label: "Trips Taken", value: "24" }],
    tabs: ["Trips", "Explore", "Profile"],
  },
  social: {
    heroNum: "2.4k", heroLabel: "Followers", heroSub: "+128 this week", heroIcon: "🌟",
    itemsLabel: "Recent Activity",
    items: [
      { id: "a", icon: "❤️", label: "Sarah liked your post", value: "2m ago", detail: "Photo" },
      { id: "b", icon: "💬", label: "Marco commented", value: "15m ago", detail: '"Love this!"' },
      { id: "c", icon: "👥", label: "Alex started following", value: "1h ago", detail: "New follower" },
      { id: "d", icon: "🔁", label: "Your post was shared", value: "3h ago", detail: "12 shares" },
      { id: "e", icon: "📸", label: "New story mention", value: "5h ago", detail: "Tap to view" },
    ],
    exploreTitle: "Trending",
    exploreItems: [
      { icon: "🏋️", title: "Fitness & Health", sub: "12.4k posts today", pct: 95 },
      { icon: "🍕", title: "Food & Recipes", sub: "8.2k posts today", pct: 78 },
      { icon: "✈️", title: "Travel", sub: "6.8k posts today", pct: 65 },
      { icon: "🎵", title: "Music", sub: "5.1k posts today", pct: 49 },
      { icon: "🎮", title: "Gaming", sub: "4.4k posts today", pct: 42 },
    ],
    stats: [{ label: "Followers", value: "2,400" }, { label: "Posts", value: "84" }, { label: "Likes", value: "12.1k" }],
    tabs: ["Feed", "Discover", "Profile"],
  },
};

function getContent(cat: string, name: string, desc: string | null): CategoryContent {
  if (CONTENT[cat]) return CONTENT[cat];
  return {
    heroNum: "100%", heroLabel: name.slice(0, 20), heroSub: (desc ?? "").slice(0, 50), heroIcon: "✨",
    itemsLabel: "Features",
    items: [
      { id: "a", icon: "⚡", label: "Quick Actions", value: "Ready", detail: "Tap to begin" },
      { id: "b", icon: "📊", label: "Dashboard", value: "Active", detail: "View stats" },
      { id: "c", icon: "🔔", label: "Notifications", value: "3 new", detail: "View all" },
      { id: "d", icon: "⚙️", label: "Settings", value: "Done", detail: "Configured" },
      { id: "e", icon: "💡", label: "Tips", value: "5 new", detail: "Learn more" },
    ],
    exploreTitle: "Features",
    exploreItems: [
      { icon: "🚀", title: "Get Started", sub: "Complete your setup", pct: 80 },
      { icon: "📈", title: "Analytics", sub: "Track your progress", pct: 60 },
      { icon: "🎯", title: "Goals", sub: "Set and achieve goals", pct: 40 },
      { icon: "🔗", title: "Integrations", sub: "Connect your apps", pct: 30 },
      { icon: "💬", title: "Community", sub: "Join discussions", pct: 20 },
    ],
    stats: [{ label: "Days Active", value: "28" }, { label: "Actions", value: "142" }, { label: "Goals", value: "6" }],
    tabs: ["Home", "Explore", "Profile"],
  };
}

export function generatePremiumAppCode(project: AppProject): string {
  const safeName = (project.name ?? "App")
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"');

  const cat = (project.category ?? "utilities").toLowerCase();
  const t = THEMES[cat] ?? THEMES.utilities;
  const c = getContent(cat, project.name, project.description);

  const itemsJson = JSON.stringify(c.items);
  const exploreJson = JSON.stringify(c.exploreItems);
  const statsJson = JSON.stringify(c.stats);

  return `import { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, SafeAreaView, Dimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

var W = Dimensions.get('window').width;

var T = {
  bg: '${t.bg}',
  surf: '${t.surf}',
  surfH: '${t.surfH}',
  acc: '${t.acc}',
  accS: '${t.accS}',
  txt: '${t.txt}',
  sub: '${t.sub}',
  mut: '${t.mut}',
  pos: '${t.pos}',
  neg: '${t.neg}',
};

var ITEMS = ${itemsJson};
var EXPLORE = ${exploreJson};
var STATS = ${statsJson};

function HomeScreen(props) {
  var checked = props.checked;
  var onToggle = props.onToggle;
  return (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 4 }}>
        <Text style={{ fontSize: 12, color: T.sub, letterSpacing: 2, textTransform: 'uppercase', fontWeight: '600' }}>
          ${'${c.heroLabel}'.toUpperCase()}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 }}>
          <Text style={{ fontSize: 16, marginRight: 8 }}>${c.heroIcon}</Text>
          <Text style={{ fontSize: 72, fontWeight: '800', color: T.txt, letterSpacing: -3, lineHeight: 80 }}>
            ${c.heroNum}
          </Text>
        </View>
        <Text style={{ fontSize: 14, color: T.pos, marginTop: 6, fontWeight: '600' }}>
          ${c.heroSub}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', marginHorizontal: 24, marginTop: 24, marginBottom: 20 }}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: T.acc, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginRight: 10 }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>+ Add New</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, backgroundColor: T.surf, borderRadius: 14, paddingVertical: 14, alignItems: 'center' }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: T.txt }}>View All</Text>
        </TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 24 }}>
        <Text style={{ fontSize: 11, color: T.mut, letterSpacing: 1.5, textTransform: 'uppercase', fontWeight: '700', marginBottom: 12 }}>
          ${c.itemsLabel.toUpperCase()}
        </Text>
        {ITEMS.map(function(item) {
          var active = checked.indexOf(item.id) !== -1;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={function() { onToggle(item.id); }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: active ? T.accS : T.surf,
                borderRadius: 18,
                padding: 16,
                marginBottom: 10,
                borderWidth: 1,
                borderColor: active ? T.acc : 'rgba(255,255,255,0.04)',
              }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: T.surfH, justifyContent: 'center', alignItems: 'center', marginRight: 14 }}>
                <Text style={{ fontSize: 22 }}>{item.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: T.txt }}>{item.label}</Text>
                <Text style={{ fontSize: 12, color: T.mut, marginTop: 2 }}>{item.detail}</Text>
              </View>
              <Text style={{
                fontSize: 13,
                fontWeight: '700',
                color: item.positive === false ? T.neg : item.positive === true ? T.pos : T.sub,
              }}>
                {item.value}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

function ExploreScreen() {
  return (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 28 }}>
        <Text style={{ fontSize: 40, fontWeight: '800', color: T.txt, letterSpacing: -1, marginBottom: 4 }}>
          ${c.exploreTitle}
        </Text>
        <Text style={{ fontSize: 14, color: T.mut, marginBottom: 28 }}>
          Detailed breakdown and analytics
        </Text>
        {EXPLORE.map(function(item, i) {
          return (
            <View key={i} style={{ backgroundColor: T.surf, borderRadius: 20, padding: 20, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.04)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
                <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: T.surfH, justifyContent: 'center', alignItems: 'center', marginRight: 14 }}>
                  <Text style={{ fontSize: 22 }}>{item.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: T.txt }}>{item.title}</Text>
                  <Text style={{ fontSize: 12, color: T.mut, marginTop: 2 }}>{item.sub}</Text>
                </View>
                <Text style={{ fontSize: 16, fontWeight: '800', color: T.acc }}>{item.pct}%</Text>
              </View>
              <View style={{ height: 6, backgroundColor: T.surfH, borderRadius: 3, overflow: 'hidden' }}>
                <View style={{ width: item.pct + '%', height: '100%', backgroundColor: T.acc, borderRadius: 3 }} />
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

function ProfileScreen() {
  return (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 36 }}>
        <View style={{ alignItems: 'center', marginBottom: 36 }}>
          <View style={{
            width: 96, height: 96, borderRadius: 48,
            backgroundColor: T.accS, borderWidth: 2, borderColor: T.acc,
            justifyContent: 'center', alignItems: 'center', marginBottom: 16,
          }}>
            <Text style={{ fontSize: 40 }}>👤</Text>
          </View>
          <Text style={{ fontSize: 26, fontWeight: '800', color: T.txt, letterSpacing: -0.5 }}>Atlas User</Text>
          <Text style={{ fontSize: 13, color: T.mut, marginTop: 4 }}>Member since 2025</Text>
          <View style={{ marginTop: 10, backgroundColor: T.accS, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20 }}>
            <Text style={{ fontSize: 11, color: T.acc, fontWeight: '700', letterSpacing: 1 }}>PRO MEMBER</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', marginBottom: 28 }}>
          {STATS.map(function(s, i) {
            return (
              <View key={i} style={{
                flex: 1,
                backgroundColor: T.surf,
                borderRadius: 18,
                padding: 16,
                alignItems: 'center',
                marginRight: i < STATS.length - 1 ? 10 : 0,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.04)',
              }}>
                <Text style={{ fontSize: 22, fontWeight: '800', color: T.acc }}>{s.value}</Text>
                <Text style={{ fontSize: 10, color: T.mut, marginTop: 4, textAlign: 'center', lineHeight: 14 }}>{s.label}</Text>
              </View>
            );
          })}
        </View>

        {[
          { icon: '🔔', label: 'Notifications', sub: '3 new alerts' },
          { icon: '🔐', label: 'Privacy & Security', sub: 'All secure' },
          { icon: '🌙', label: 'Appearance', sub: 'Dark mode on' },
          { icon: '💬', label: 'Help & Support', sub: 'Get assistance' },
          { icon: '⭐', label: 'Rate the App', sub: 'Share your feedback' },
        ].map(function(m, i) {
          return (
            <TouchableOpacity key={i} style={{
              flexDirection: 'row', alignItems: 'center',
              backgroundColor: T.surf, borderRadius: 16, padding: 16, marginBottom: 10,
              borderWidth: 1, borderColor: 'rgba(255,255,255,0.04)',
            }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: T.surfH, justifyContent: 'center', alignItems: 'center', marginRight: 14 }}>
                <Text style={{ fontSize: 18 }}>{m.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: T.txt }}>{m.label}</Text>
                <Text style={{ fontSize: 12, color: T.mut, marginTop: 1 }}>{m.sub}</Text>
              </View>
              <Text style={{ color: T.mut, fontSize: 20, fontWeight: '300' }}>›</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

export default function App() {
  var tabs = [
    { id: 'home', label: '${c.tabs[0]}', icon: '⊹' },
    { id: 'explore', label: '${c.tabs[1]}', icon: '◈' },
    { id: 'profile', label: '${c.tabs[2]}', icon: '◎' },
  ];
  var _tab = useState('home');
  var tab = _tab[0];
  var setTab = _tab[1];
  var _checked = useState([]);
  var checked = _checked[0];
  var setChecked = _checked[1];

  function toggle(id) {
    setChecked(function(prev) {
      return prev.indexOf(id) !== -1 ? prev.filter(function(x) { return x !== id; }) : prev.concat([id]);
    });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: T.bg }}>
      <StatusBar style="light" />

      <View style={{
        paddingHorizontal: 24, paddingTop: 14, paddingBottom: 10,
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)',
      }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: T.txt, letterSpacing: -0.5 }}>
          ${safeName}
        </Text>
        <View style={{ backgroundColor: T.accS, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 }}>
          <Text style={{ fontSize: 11, color: T.acc, fontWeight: '700', letterSpacing: 0.5 }}>PRO</Text>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {tab === 'home' && <HomeScreen checked={checked} onToggle={toggle} />}
        {tab === 'explore' && <ExploreScreen />}
        {tab === 'profile' && <ProfileScreen />}
      </View>

      <View style={{
        flexDirection: 'row',
        backgroundColor: T.surf,
        paddingBottom: 20,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.05)',
      }}>
        {tabs.map(function(t2) {
          var active = tab === t2.id;
          return (
            <TouchableOpacity
              key={t2.id}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}
              onPress={function() { setTab(t2.id); }}
            >
              <View style={{
                width: 38, height: 38, borderRadius: 12,
                backgroundColor: active ? T.accS : 'transparent',
                justifyContent: 'center', alignItems: 'center', marginBottom: 2,
              }}>
                <Text style={{ fontSize: 18, color: active ? T.acc : T.mut }}>{t2.icon}</Text>
              </View>
              <Text style={{ fontSize: 11, fontWeight: active ? '700' : '500', color: active ? T.acc : T.mut }}>
                {t2.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}
`;
}
