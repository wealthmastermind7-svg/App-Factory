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
  iconName: string;
  label: string;
  value: string;
  detail: string;
  positive?: boolean;
}

interface ExploreItem {
  iconName: string;
  title: string;
  sub: string;
  pct: number;
}

interface CategoryContent {
  heroNum: string;
  heroLabel: string;
  heroSub: string;
  heroIconName: string;
  itemsLabel: string;
  items: ItemData[];
  exploreTitle: string;
  exploreItems: ExploreItem[];
  stats: Array<{ label: string; value: string }>;
  tabs: [string, string, string];
  tabIcons: [string, string, string];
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
    heroNum: "$12,480", heroLabel: "Total Balance", heroSub: "↑ $1,240 this month", heroIconName: "wallet",
    itemsLabel: "Recent Transactions",
    items: [
      { id: "a", iconName: "cart-outline", label: "Grocery Shopping", value: "-$84.50", detail: "Today", positive: false },
      { id: "b", iconName: "cafe-outline", label: "Morning Coffee", value: "-$5.20", detail: "Today", positive: false },
      { id: "c", iconName: "cash-outline", label: "Salary Deposit", value: "+$3,200", detail: "Yesterday", positive: true },
      { id: "d", iconName: "home-outline", label: "Rent Payment", value: "-$1,500", detail: "Mar 1", positive: false },
      { id: "e", iconName: "phone-portrait-outline", label: "Subscriptions", value: "-$29.99", detail: "Mar 1", positive: false },
    ],
    exploreTitle: "Budget Breakdown",
    exploreItems: [
      { iconName: "home-outline", title: "Housing", sub: "$1,500 / $1,500", pct: 100 },
      { iconName: "restaurant-outline", title: "Food & Dining", sub: "$340 / $500", pct: 68 },
      { iconName: "car-outline", title: "Transport", sub: "$120 / $200", pct: 60 },
      { iconName: "film-outline", title: "Entertainment", sub: "$65 / $150", pct: 43 },
      { iconName: "heart-outline", title: "Health", sub: "$48 / $100", pct: 48 },
    ],
    stats: [{ label: "Saved This Year", value: "$4,200" }, { label: "Active Goals", value: "3" }, { label: "Net Worth", value: "$28.4k" }],
    tabs: ["Wallet", "Budget", "Profile"],
    tabIcons: ["wallet-outline", "pie-chart-outline", "person-outline"],
  },
  health: {
    heroNum: "12", heroLabel: "Day Streak", heroSub: "5 of 5 habits done today", heroIconName: "flame",
    itemsLabel: "Today's Habits",
    items: [
      { id: "a", iconName: "walk-outline", label: "Morning Walk", value: "30 min", detail: "Goal: 30 min" },
      { id: "b", iconName: "water-outline", label: "Drink Water", value: "8 glasses", detail: "Goal: 8 glasses" },
      { id: "c", iconName: "body-outline", label: "Meditation", value: "10 min", detail: "Goal: 10 min" },
      { id: "d", iconName: "book-outline", label: "Evening Reading", value: "20 min", detail: "Goal: 20 min" },
      { id: "e", iconName: "moon-outline", label: "Sleep 7+ hrs", value: "8h 12m", detail: "Goal: 7 hours" },
    ],
    exploreTitle: "Weekly Overview",
    exploreItems: [
      { iconName: "moon-outline", title: "Sleep Quality", sub: "8.2 hrs average", pct: 82 },
      { iconName: "fitness-outline", title: "Activity", sub: "6,240 steps avg", pct: 62 },
      { iconName: "nutrition-outline", title: "Nutrition", sub: "1,840 kcal avg", pct: 78 },
      { iconName: "body-outline", title: "Mindfulness", sub: "12 min average", pct: 60 },
      { iconName: "water-outline", title: "Hydration", sub: "6.4 glasses avg", pct: 80 },
    ],
    stats: [{ label: "Current Streak", value: "12 days" }, { label: "Best Streak", value: "31 days" }, { label: "Habits Done", value: "284" }],
    tabs: ["Today", "Progress", "Profile"],
    tabIcons: ["today-outline", "stats-chart-outline", "person-outline"],
  },
  productivity: {
    heroNum: "7", heroLabel: "Done Today", heroSub: "3 tasks remaining", heroIconName: "flash",
    itemsLabel: "Today's Tasks",
    items: [
      { id: "a", iconName: "document-text-outline", label: "Review project specs", value: "High", detail: "Due today" },
      { id: "b", iconName: "mail-outline", label: "Reply to team emails", value: "Medium", detail: "Due today" },
      { id: "c", iconName: "flag-outline", label: "Finalize Q1 goals", value: "High", detail: "Due today" },
      { id: "d", iconName: "bar-chart-outline", label: "Weekly report draft", value: "Low", detail: "Due Friday" },
      { id: "e", iconName: "call-outline", label: "Client check-in call", value: "High", detail: "Due Friday" },
    ],
    exploreTitle: "Projects",
    exploreItems: [
      { iconName: "rocket-outline", title: "Product Launch", sub: "8 of 12 tasks done", pct: 67 },
      { iconName: "phone-portrait-outline", title: "App Redesign", sub: "4 of 10 tasks done", pct: 40 },
      { iconName: "trending-up-outline", title: "Q1 Marketing", sub: "14 of 15 tasks done", pct: 93 },
      { iconName: "people-outline", title: "Partner Outreach", sub: "2 of 8 tasks done", pct: 25 },
      { iconName: "reader-outline", title: "Documentation", sub: "6 of 6 done", pct: 100 },
    ],
    stats: [{ label: "Tasks Done", value: "142" }, { label: "Focus Hours", value: "38h" }, { label: "Streak", value: "9 days" }],
    tabs: ["Tasks", "Projects", "Profile"],
    tabIcons: ["checkmark-circle-outline", "briefcase-outline", "person-outline"],
  },
  education: {
    heroNum: "68%", heroLabel: "Course Progress", heroSub: "3 lessons to go", heroIconName: "school",
    itemsLabel: "Active Courses",
    items: [
      { id: "a", iconName: "code-slash-outline", label: "Python Fundamentals", value: "Lesson 8", detail: "12 left" },
      { id: "b", iconName: "color-palette-outline", label: "UI/UX Design", value: "Lesson 4", detail: "20 left" },
      { id: "c", iconName: "stats-chart-outline", label: "Data Analysis", value: "Lesson 12", detail: "8 left" },
      { id: "d", iconName: "globe-outline", label: "Web Development", value: "Lesson 2", detail: "28 left" },
      { id: "e", iconName: "hardware-chip-outline", label: "Machine Learning", value: "Starting", detail: "30 left" },
    ],
    exploreTitle: "Browse Topics",
    exploreItems: [
      { iconName: "code-slash-outline", title: "Programming", sub: "240+ lessons", pct: 100 },
      { iconName: "color-palette-outline", title: "Design", sub: "180+ lessons", pct: 75 },
      { iconName: "briefcase-outline", title: "Business", sub: "120+ lessons", pct: 50 },
      { iconName: "flask-outline", title: "Science", sub: "90+ lessons", pct: 38 },
      { iconName: "language-outline", title: "Languages", sub: "60+ lessons", pct: 25 },
    ],
    stats: [{ label: "Lessons Done", value: "84" }, { label: "Streak", value: "21 days" }, { label: "Certificates", value: "2" }],
    tabs: ["Learn", "Explore", "Profile"],
    tabIcons: ["book-outline", "search-outline", "person-outline"],
  },
  travel: {
    heroNum: "12", heroLabel: "Countries", heroSub: "Next: Bali, Indonesia", heroIconName: "airplane",
    itemsLabel: "Travel Log",
    items: [
      { id: "a", iconName: "location-outline", label: "Paris, France", value: "2023", detail: "7 days" },
      { id: "b", iconName: "location-outline", label: "New York, USA", value: "2023", detail: "5 days" },
      { id: "c", iconName: "location-outline", label: "Tokyo, Japan", value: "2022", detail: "10 days" },
      { id: "d", iconName: "location-outline", label: "Rome, Italy", value: "2022", detail: "6 days" },
      { id: "e", iconName: "airplane-outline", label: "Bali, Indonesia", value: "Upcoming", detail: "Apr 2026" },
    ],
    exploreTitle: "Top Destinations",
    exploreItems: [
      { iconName: "snow-outline", title: "Swiss Alps", sub: "Adventure · 12 days", pct: 92 },
      { iconName: "sunny-outline", title: "Maldives", sub: "Beach · 7 days", pct: 88 },
      { iconName: "business-outline", title: "Singapore", sub: "City · 5 days", pct: 85 },
      { iconName: "flower-outline", title: "Kyoto", sub: "Culture · 8 days", pct: 90 },
      { iconName: "paw-outline", title: "Serengeti", sub: "Safari · 9 days", pct: 78 },
    ],
    stats: [{ label: "Countries", value: "12" }, { label: "Miles Flown", value: "48.2k" }, { label: "Trips Taken", value: "24" }],
    tabs: ["Trips", "Explore", "Profile"],
    tabIcons: ["airplane-outline", "compass-outline", "person-outline"],
  },
  social: {
    heroNum: "2.4k", heroLabel: "Followers", heroSub: "+128 this week", heroIconName: "star",
    itemsLabel: "Recent Activity",
    items: [
      { id: "a", iconName: "heart-outline", label: "Sarah liked your post", value: "2m ago", detail: "Photo" },
      { id: "b", iconName: "chatbubble-outline", label: "Marco commented", value: "15m ago", detail: '"Love this!"' },
      { id: "c", iconName: "person-add-outline", label: "Alex started following", value: "1h ago", detail: "New follower" },
      { id: "d", iconName: "repeat-outline", label: "Your post was shared", value: "3h ago", detail: "12 shares" },
      { id: "e", iconName: "camera-outline", label: "New story mention", value: "5h ago", detail: "Tap to view" },
    ],
    exploreTitle: "Trending",
    exploreItems: [
      { iconName: "fitness-outline", title: "Fitness & Health", sub: "12.4k posts today", pct: 95 },
      { iconName: "restaurant-outline", title: "Food & Recipes", sub: "8.2k posts today", pct: 78 },
      { iconName: "airplane-outline", title: "Travel", sub: "6.8k posts today", pct: 65 },
      { iconName: "musical-notes-outline", title: "Music", sub: "5.1k posts today", pct: 49 },
      { iconName: "game-controller-outline", title: "Gaming", sub: "4.4k posts today", pct: 42 },
    ],
    stats: [{ label: "Followers", value: "2,400" }, { label: "Posts", value: "84" }, { label: "Likes", value: "12.1k" }],
    tabs: ["Feed", "Discover", "Profile"],
    tabIcons: ["home-outline", "search-outline", "person-outline"],
  },
  lifestyle: {
    heroNum: "12", heroLabel: "Day Streak", heroSub: "Feeling great today", heroIconName: "happy",
    itemsLabel: "Journal Entries",
    items: [
      { id: "a", iconName: "sunny-outline", label: "Morning Gratitude", value: "Happy", detail: "Today · 7:30 AM" },
      { id: "b", iconName: "moon-outline", label: "Evening Reflection", value: "Calm", detail: "Yesterday · 9:00 PM" },
      { id: "c", iconName: "heart-outline", label: "Self-Care Reminder", value: "Motivated", detail: "2 days ago" },
      { id: "d", iconName: "leaf-outline", label: "Mindful Moment", value: "Peaceful", detail: "3 days ago" },
      { id: "e", iconName: "star-outline", label: "Weekly Review", value: "Proud", detail: "4 days ago" },
    ],
    exploreTitle: "Wellness Insights",
    exploreItems: [
      { iconName: "happy-outline", title: "Mood Trends", sub: "Mostly positive this week", pct: 82 },
      { iconName: "leaf-outline", title: "Mindfulness", sub: "14 min average daily", pct: 70 },
      { iconName: "bed-outline", title: "Sleep Quality", sub: "7.5 hrs average", pct: 75 },
      { iconName: "fitness-outline", title: "Activity", sub: "5 active days", pct: 71 },
      { iconName: "nutrition-outline", title: "Nutrition", sub: "On track", pct: 65 },
    ],
    stats: [{ label: "Streak", value: "12 days" }, { label: "Entries", value: "48" }, { label: "Mood Avg", value: "8.4/10" }],
    tabs: ["Journal", "Insights", "Profile"],
    tabIcons: ["book-outline", "analytics-outline", "person-outline"],
  },
  utilities: {
    heroNum: "8", heroLabel: "Tools Used", heroSub: "Today's activity", heroIconName: "apps",
    itemsLabel: "Recent Activity",
    items: [
      { id: "a", iconName: "color-wand-outline", label: "Image Converter", value: "Done", detail: "2 files converted" },
      { id: "b", iconName: "qr-code-outline", label: "QR Generator", value: "Done", detail: "3 codes created" },
      { id: "c", iconName: "calculator-outline", label: "Unit Converter", value: "Active", detail: "Last used 5m ago" },
      { id: "d", iconName: "timer-outline", label: "Pomodoro Timer", value: "Active", detail: "2 sessions today" },
      { id: "e", iconName: "share-social-outline", label: "File Sharer", value: "Ready", detail: "Tap to share" },
    ],
    exploreTitle: "Tool Categories",
    exploreItems: [
      { iconName: "color-palette-outline", title: "Media Tools", sub: "Image, video, audio", pct: 90 },
      { iconName: "calculator-outline", title: "Converters", sub: "Units, currency, files", pct: 80 },
      { iconName: "shield-outline", title: "Privacy Tools", sub: "Encrypt, secure, protect", pct: 70 },
      { iconName: "timer-outline", title: "Productivity", sub: "Timers, reminders, focus", pct: 65 },
      { iconName: "wifi-outline", title: "Network Tools", sub: "Ping, scan, analyze", pct: 50 },
    ],
    stats: [{ label: "Tools Used", value: "8" }, { label: "Actions", value: "42" }, { label: "Saved", value: "1.2 GB" }],
    tabs: ["Tools", "Categories", "Profile"],
    tabIcons: ["apps-outline", "grid-outline", "person-outline"],
  },
};

function getContent(cat: string, name: string, desc: string | null): CategoryContent {
  if (CONTENT[cat]) return CONTENT[cat];
  return {
    heroNum: "100%", heroLabel: name.slice(0, 20), heroSub: (desc ?? "").slice(0, 50), heroIconName: "apps",
    itemsLabel: "Features",
    items: [
      { id: "a", iconName: "flash-outline", label: "Quick Actions", value: "Ready", detail: "Tap to begin" },
      { id: "b", iconName: "stats-chart-outline", label: "Dashboard", value: "Active", detail: "View stats" },
      { id: "c", iconName: "notifications-outline", label: "Notifications", value: "3 new", detail: "View all" },
      { id: "d", iconName: "settings-outline", label: "Settings", value: "Done", detail: "Configured" },
      { id: "e", iconName: "bulb-outline", label: "Tips", value: "5 new", detail: "Learn more" },
    ],
    exploreTitle: "Features",
    exploreItems: [
      { iconName: "rocket-outline", title: "Get Started", sub: "Complete your setup", pct: 80 },
      { iconName: "trending-up-outline", title: "Analytics", sub: "Track your progress", pct: 60 },
      { iconName: "flag-outline", title: "Goals", sub: "Set and achieve goals", pct: 40 },
      { iconName: "link-outline", title: "Integrations", sub: "Connect your apps", pct: 30 },
      { iconName: "chatbubbles-outline", title: "Community", sub: "Join discussions", pct: 20 },
    ],
    stats: [{ label: "Days Active", value: "28" }, { label: "Actions", value: "142" }, { label: "Goals", value: "6" }],
    tabs: ["Home", "Explore", "Profile"],
    tabIcons: ["home-outline", "search-outline", "person-outline"],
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

  const tab0Active = c.tabIcons[0].replace("-outline", "");
  const tab1Active = c.tabIcons[1].replace("-outline", "");
  const tab2Active = c.tabIcons[2].replace("-outline", "");

  return `import { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity,
  ScrollView, SafeAreaView, Modal, TextInput, Alert, Dimensions, Animated,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

var SCREEN_W = Dimensions.get('window').width;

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

var INITIAL_ITEMS = ${itemsJson};
var EXPLORE = ${exploreJson};
var STATS = ${statsJson};

function HomeScreen(props) {
  var items = props.items;
  var setItems = props.setItems;
  var checked = props.checked;
  var onToggle = props.onToggle;
  var showModal = props.showModal;
  var setShowModal = props.setShowModal;
  var newText = props.newText;
  var setNewText = props.setNewText;
  var history = props.history;
  var streakCount = props.streakCount;
  var scaleAnim = props.scaleAnim;

  function onCtaPressIn() { Animated.spring(scaleAnim, { toValue: 0.96, useNativeDriver: true }).start(); }
  function onCtaPressOut() { Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start(); }

  function saveItem() {
    if (newText.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      var defaultItem = INITIAL_ITEMS[0];
      setItems(items.concat([{
        id: String(Date.now()),
        iconName: defaultItem ? defaultItem.iconName : 'add-circle-outline',
        label: newText.trim(),
        value: 'New',
        detail: 'Added by you',
      }]));
      setNewText('');
      setShowModal(false);
    }
  }

  var maxH = Math.max.apply(null, history.concat([1]));

  return (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>

      {/* Hero Section with Decorative Rings */}
      <View style={{ alignItems: 'center', paddingTop: 32, paddingBottom: 8 }}>
        <Text style={{ fontSize: 10, color: T.acc, letterSpacing: 3, textTransform: 'uppercase', fontWeight: '800', marginBottom: 8 }}>
          ${c.heroLabel.toUpperCase()}
        </Text>
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 1, borderColor: T.accS }} />
          <View style={{ position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 1, borderColor: 'rgba(255,255,255,0.02)' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 40 }}>
            <Ionicons name="${c.heroIconName}" size={36} color={T.acc} />
            <Text style={{ fontSize: 72, fontWeight: '800', color: T.txt, letterSpacing: -3, lineHeight: 80 }}>
              {streakCount || checked.filter(function(id) { return items.map(function(i) { return i.id; }).indexOf(id) !== -1; }).length || 0}
            </Text>
          </View>
        </View>
        {/* Trend Badge */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: T.accS, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: T.acc, marginTop: -8 }}>
          <Ionicons name="trending-up" size={11} color={T.acc} />
          <Text style={{ fontSize: 10, color: T.acc, fontWeight: '700', letterSpacing: 1 }}>${c.heroSub}</Text>
        </View>
      </View>

      {/* 7-Day History Chart Card */}
      <LinearGradient
        colors={[T.surfH, T.bg]}
        style={{ marginHorizontal: 20, marginTop: 24, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', padding: 20, height: 120, overflow: 'hidden' }}
      >
        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          {history.map(function(h, idx) {
            var px = Math.max(12, Math.round((h / maxH) * 88));
            return (
              <View key={idx} style={{ flex: 1, height: px, borderRadius: 4, backgroundColor: T.acc, opacity: 0.15 + idx * 0.12 }} />
            );
          })}
        </View>
        <Text style={{ fontSize: 10, color: T.mut, letterSpacing: 2.5, textTransform: 'uppercase', fontWeight: '800' }}>7-DAY HISTORY</Text>
        <Text style={{ fontSize: 13, color: T.txt, fontStyle: 'italic', marginTop: 4 }}>${c.itemsLabel}</Text>
      </LinearGradient>

      {/* Primary CTA Button */}
      <View style={{ marginHorizontal: 20, marginTop: 20, flexDirection: 'row', gap: 10 }}>
        <Animated.View style={{ flex: 1, transform: [{ scale: scaleAnim }] }}>
          <TouchableOpacity
            onPress={function() { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); setShowModal(true); }}
            onPressIn={onCtaPressIn}
            onPressOut={onCtaPressOut}
            style={{ backgroundColor: T.acc, borderRadius: 14, height: 52, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
          >
            <Ionicons name="add" size={18} color="#000" />
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#000', letterSpacing: 0.5 }}>Add New</Text>
          </TouchableOpacity>
        </Animated.View>
        <TouchableOpacity
          onPress={function() { Alert.alert('All Items', 'You have ' + items.length + ' items total.'); }}
          style={{ flex: 1, backgroundColor: T.surf, borderRadius: 14, height: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' }}
        >
          <Text style={{ fontSize: 14, fontWeight: '700', color: T.txt }}>View All</Text>
        </TouchableOpacity>
      </View>

      {/* Items List or Empty State */}
      <View style={{ paddingHorizontal: 20, marginTop: 24 }}>
        <Text style={{ fontSize: 10, color: T.mut, letterSpacing: 2.5, textTransform: 'uppercase', fontWeight: '800', marginBottom: 14 }}>
          ${c.itemsLabel.toUpperCase()}
        </Text>
        {items.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 16 }}>
            <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: T.accS, justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
              <Ionicons name="add-circle-outline" size={40} color={T.acc} />
            </View>
            <Text style={{ fontSize: 18, fontWeight: '800', color: T.txt, marginBottom: 8 }}>Nothing here yet</Text>
            <Text style={{ fontSize: 13, color: T.mut, textAlign: 'center', lineHeight: 20, marginBottom: 24 }}>
              Tap "Add New" above to start tracking
            </Text>
          </View>
        ) : items.map(function(item) {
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
                borderColor: active ? T.acc : 'rgba(255,255,255,0.06)',
              }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: T.surfH, justifyContent: 'center', alignItems: 'center', marginRight: 14 }}>
                <Ionicons name={item.iconName} size={22} color={T.acc} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: T.txt }}>{item.label}</Text>
                <Text style={{ fontSize: 12, color: T.mut, marginTop: 2 }}>{item.detail}</Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: item.positive === false ? T.neg : item.positive === true ? T.pos : T.sub, marginRight: 10 }}>
                {item.value}
              </Text>
              <TouchableOpacity
                onPress={function() { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setItems(items.filter(function(i) { return i.id !== item.id; })); }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="trash-outline" size={15} color={T.mut} />
              </TouchableOpacity>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Add New Modal */}
      <Modal visible={showModal} transparent={true} animationType="fade">
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.82)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <View style={{ backgroundColor: T.surf, borderRadius: 24, padding: 24, width: '100%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: T.txt, marginBottom: 6, letterSpacing: -0.5 }}>Add New Item</Text>
            <Text style={{ fontSize: 13, color: T.mut, marginBottom: 20 }}>Give your new item a name</Text>
            <TextInput
              value={newText}
              onChangeText={setNewText}
              placeholder="Enter name..."
              placeholderTextColor={T.mut}
              style={{ backgroundColor: T.surfH, borderRadius: 12, padding: 14, color: T.txt, fontSize: 16, borderWidth: 1, borderColor: T.acc, marginBottom: 16 }}
            />
            <TouchableOpacity
              onPress={saveItem}
              style={{ backgroundColor: T.acc, borderRadius: 12, padding: 14, alignItems: 'center', marginBottom: 10 }}
            >
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#000' }}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={function() { setShowModal(false); setNewText(''); }} style={{ padding: 12, alignItems: 'center' }}>
              <Text style={{ fontSize: 14, color: T.mut }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function ExploreScreen() {
  return (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 28 }}>
        <Text style={{ fontSize: 36, fontWeight: '800', color: T.txt, letterSpacing: -1, marginBottom: 4 }}>
          ${c.exploreTitle}
        </Text>
        <Text style={{ fontSize: 14, color: T.mut, marginBottom: 28 }}>
          Detailed breakdown and analytics
        </Text>
        {EXPLORE.map(function(item, i) {
          return (
            <TouchableOpacity
              key={i}
              onPress={function() { Alert.alert(item.title, item.sub + ' — tap to explore more.'); }}
              style={{ borderRadius: 20, marginBottom: 12, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' }}
            >
              <LinearGradient colors={[T.surfH, T.bg]} style={{ padding: 20 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', justifyContent: 'center', alignItems: 'center', marginRight: 14 }}>
                    <Ionicons name={item.iconName} size={22} color={T.acc} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: T.txt }}>{item.title}</Text>
                    <Text style={{ fontSize: 12, color: T.mut, marginTop: 2 }}>{item.sub}</Text>
                  </View>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: T.acc }}>{item.pct}%</Text>
                </View>
                <View style={{ height: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' }}>
                  <LinearGradient colors={[T.acc, T.surfH]} start={{x:0,y:0}} end={{x:1,y:0}} style={{ width: item.pct + '%', height: '100%', borderRadius: 3 }} />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

function ProfileScreen() {
  return (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 36 }}>

        {/* Avatar + Name */}
        <View style={{ alignItems: 'center', marginBottom: 32 }}>
          <TouchableOpacity
            onPress={function() { Alert.alert('Edit Profile', 'Customize your profile in the full version.'); }}
            style={{ alignItems: 'center' }}
          >
            <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: T.accS, borderWidth: 2, borderColor: T.acc, justifyContent: 'center', alignItems: 'center', marginBottom: 14 }}>
              <Ionicons name="person-circle" size={64} color={T.acc} />
            </View>
          </TouchableOpacity>
          <Text style={{ fontSize: 24, fontWeight: '800', color: T.txt, letterSpacing: -0.5 }}>Atlas User</Text>
          <Text style={{ fontSize: 13, color: T.mut, marginTop: 3 }}>Member since 2025</Text>
          <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: T.accS, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: T.acc }}>
            <Ionicons name="star" size={11} color={T.acc} />
            <Text style={{ fontSize: 10, color: T.acc, fontWeight: '800', letterSpacing: 1.5 }}>PRO MEMBER</Text>
          </View>
        </View>

        {/* SVG Progress Ring */}
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <View style={{ width: 140, height: 140, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={140} height={140} style={{ position: 'absolute' }}>
              <Circle cx={70} cy={70} r={60} stroke='rgba(255,255,255,0.06)' strokeWidth={8} fill='none' />
              <Circle cx={70} cy={70} r={60} stroke={T.acc} strokeWidth={8} fill='none' strokeDasharray={376} strokeDashoffset={94} strokeLinecap='round' transform='rotate(-90 70 70)' />
            </Svg>
            <Text style={{ fontSize: 28, fontWeight: '800', color: T.acc }}>75%</Text>
            <Text style={{ fontSize: 9, color: T.mut, letterSpacing: 2, textTransform: 'uppercase', fontWeight: '700' }}>Score</Text>
          </View>
        </View>

        {/* Stat Cards */}
        <View style={{ flexDirection: 'row', marginBottom: 28, gap: 10 }}>
          {STATS.map(function(s, i) {
            return (
              <LinearGradient key={i} colors={[T.surfH, T.bg]} style={{ flex: 1, borderRadius: 18, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' }}>
                <Text style={{ fontSize: 20, fontWeight: '800', color: T.acc }}>{s.value}</Text>
                <Text style={{ fontSize: 10, color: T.mut, marginTop: 4, textAlign: 'center', lineHeight: 14 }}>{s.label}</Text>
              </LinearGradient>
            );
          })}
        </View>

        {/* Glowing Status Card */}
        <View style={{ backgroundColor: T.surf, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', padding: 16, marginBottom: 20, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: T.pos, shadowColor: T.pos, shadowOpacity: 0.9, shadowRadius: 8, elevation: 4 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: T.txt }}>Account Status</Text>
            <Text style={{ fontSize: 10, color: T.mut, letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 }}>Active — All systems running</Text>
          </View>
          <Ionicons name="shield-checkmark" size={20} color={T.acc} />
        </View>

        {/* Menu Rows */}
        {[
          { iconName: 'notifications-outline', label: 'Notifications', sub: '3 new alerts' },
          { iconName: 'shield-checkmark-outline', label: 'Privacy & Security', sub: 'All secure' },
          { iconName: 'moon-outline', label: 'Appearance', sub: 'Dark mode on' },
          { iconName: 'chatbubble-outline', label: 'Help & Support', sub: 'Get assistance' },
          { iconName: 'star-outline', label: 'Rate the App', sub: 'Share your feedback' },
        ].map(function(m, i) {
          return (
            <TouchableOpacity
              key={i}
              onPress={function() { Alert.alert(m.label, m.sub + ' — available in the full version.'); }}
              style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: T.surf, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: T.surfH, justifyContent: 'center', alignItems: 'center', marginRight: 14 }}>
                <Ionicons name={m.iconName} size={20} color={T.acc} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: T.txt }}>{m.label}</Text>
                <Text style={{ fontSize: 12, color: T.mut, marginTop: 1 }}>{m.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={T.mut} />
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

export default function App() {
  var tabs = [
    { id: 'home', label: '${c.tabs[0]}', icon: '${c.tabIcons[0]}', iconActive: '${tab0Active}' },
    { id: 'explore', label: '${c.tabs[1]}', icon: '${c.tabIcons[1]}', iconActive: '${tab1Active}' },
    { id: 'profile', label: '${c.tabs[2]}', icon: '${c.tabIcons[2]}', iconActive: '${tab2Active}' },
  ];

  var _tab = useState('home');
  var tab = _tab[0];
  var setTab = _tab[1];

  var _items = useState(INITIAL_ITEMS);
  var items = _items[0];
  var setItems = _items[1];

  var _checked = useState([]);
  var checked = _checked[0];
  var setChecked = _checked[1];

  var _showModal = useState(false);
  var showModal = _showModal[0];
  var setShowModal = _showModal[1];

  var _newText = useState('');
  var newText = _newText[0];
  var setNewText = _newText[1];

  var _completedDates = useState([]);
  var completedDates = _completedDates[0];
  var setCompletedDates = _completedDates[1];

  var _streakCount = useState(0);
  var streakCount = _streakCount[0];
  var setStreakCount = _streakCount[1];

  var _history = useState([20, 35, 28, 55, 42, 68, 35]);
  var history = _history[0];
  var setHistory = _history[1];

  var scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(function() {
    AsyncStorage.getItem('@atlas_items').then(function(v) { if (v) setItems(JSON.parse(v)); });
    AsyncStorage.getItem('@atlas_dates').then(function(v) { if (v) setCompletedDates(JSON.parse(v)); });
    AsyncStorage.getItem('@atlas_history').then(function(v) { if (v) setHistory(JSON.parse(v)); });
  }, []);

  useEffect(function() {
    AsyncStorage.setItem('@atlas_items', JSON.stringify(items));
  }, [items]);

  useEffect(function() {
    AsyncStorage.setItem('@atlas_dates', JSON.stringify(completedDates));
    var streak = 0;
    var d = new Date();
    while (true) {
      var k = d.toISOString().split('T')[0];
      if (completedDates.indexOf(k) === -1) break;
      streak++;
      d.setDate(d.getDate() - 1);
    }
    setStreakCount(streak);
  }, [completedDates]);

  function toggle(id) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setChecked(function(prev) {
      return prev.indexOf(id) !== -1 ? prev.filter(function(x) { return x !== id; }) : prev.concat([id]);
    });
    var today = new Date().toISOString().split('T')[0];
    if (completedDates.indexOf(today) === -1) {
      setCompletedDates(function(prev) { return prev.concat([today]); });
    }
    setHistory(function(prev) {
      var h = prev.slice(1).concat([prev[prev.length - 1] + 1]);
      AsyncStorage.setItem('@atlas_history', JSON.stringify(h));
      return h;
    });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: T.bg }}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={{
        paddingHorizontal: 24, paddingTop: 14, paddingBottom: 12,
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)',
      }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: T.acc, letterSpacing: -0.5 }}>
          ${safeName}
        </Text>
        <TouchableOpacity
          onPress={function() { Alert.alert('Notifications', 'You have 3 new notifications.'); }}
          style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: T.accS, borderWidth: 1, borderColor: T.acc, justifyContent: 'center', alignItems: 'center' }}
        >
          <Ionicons name="notifications" size={18} color={T.acc} />
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        {tab === 'home' && <HomeScreen
          items={items}
          setItems={setItems}
          checked={checked}
          onToggle={toggle}
          showModal={showModal}
          setShowModal={setShowModal}
          newText={newText}
          setNewText={setNewText}
          history={history}
          streakCount={streakCount}
          scaleAnim={scaleAnim}
        />}
        {tab === 'explore' && <ExploreScreen />}
        {tab === 'profile' && <ProfileScreen />}
      </View>

      {/* Bottom Tab Bar */}
      <View style={{
        flexDirection: 'row',
        backgroundColor: T.surf,
        paddingBottom: 24,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: T.accS,
      }}>
        {tabs.map(function(t2) {
          var active = tab === t2.id;
          return (
            <TouchableOpacity
              key={t2.id}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 2 }}
              onPress={function() { setTab(t2.id); }}
            >
              <View style={{
                width: 40, height: 40, borderRadius: 13,
                backgroundColor: active ? T.accS : 'transparent',
                justifyContent: 'center', alignItems: 'center', marginBottom: 2,
              }}>
                <Ionicons name={active ? t2.iconActive : t2.icon} size={22} color={active ? T.acc : T.mut} />
              </View>
              <Text style={{ fontSize: 10, fontWeight: '700', color: active ? T.acc : T.mut, letterSpacing: 1, textTransform: 'uppercase' }}>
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
