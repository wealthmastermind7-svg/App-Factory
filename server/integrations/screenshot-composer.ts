import sharp from "sharp";
import { createHash } from "crypto";
import type { ScreenshotInput } from "./screenshot-captions";

export type { ScreenshotInput };

export interface ComposedScreenshot {
  buffer: Buffer;
  md5: string;
  fileName: string;
  fileSize: number;
}

// iPhone 6.5" Display — required ASC dimensions
export const CANVAS_W = 1242;
export const CANVAS_H = 2688;

// ─── Color palette ────────────────────────────────────────────────────────

interface Palette {
  primary: string;
  secondary: string;
  accent: string;
  dark: string;
  light: string;
}

// ─── Tailwind 3 color map (most used shades) ──────────────────────────────

const TW_COLORS: Record<string, Record<string, string>> = {
  slate:  { "50":"#f8fafc","100":"#f1f5f9","200":"#e2e8f0","300":"#cbd5e1","400":"#94a3b8","500":"#64748b","600":"#475569","700":"#334155","800":"#1e293b","900":"#0f172a","950":"#020617" },
  gray:   { "50":"#f9fafb","100":"#f3f4f6","200":"#e5e7eb","300":"#d1d5db","400":"#9ca3af","500":"#6b7280","600":"#4b5563","700":"#374151","800":"#1f2937","900":"#111827","950":"#030712" },
  zinc:   { "50":"#fafafa","100":"#f4f4f5","200":"#e4e4e7","300":"#d4d4d8","400":"#a1a1aa","500":"#71717a","600":"#52525b","700":"#3f3f46","800":"#27272a","900":"#18181b","950":"#09090b" },
  red:    { "50":"#fef2f2","100":"#fee2e2","200":"#fecaca","300":"#fca5a5","400":"#f87171","500":"#ef4444","600":"#dc2626","700":"#b91c1c","800":"#991b1b","900":"#7f1d1d","950":"#450a0a" },
  orange: { "50":"#fff7ed","100":"#ffedd5","200":"#fed7aa","300":"#fdba74","400":"#fb923c","500":"#f97316","600":"#ea580c","700":"#c2410c","800":"#9a3412","900":"#7c2d12","950":"#431407" },
  amber:  { "50":"#fffbeb","100":"#fef3c7","200":"#fde68a","300":"#fcd34d","400":"#fbbf24","500":"#f59e0b","600":"#d97706","700":"#b45309","800":"#92400e","900":"#78350f","950":"#451a03" },
  yellow: { "50":"#fefce8","100":"#fef9c3","200":"#fef08a","300":"#fde047","400":"#facc15","500":"#eab308","600":"#ca8a04","700":"#a16207","800":"#854d0e","900":"#713f12","950":"#422006" },
  lime:   { "50":"#f7fee7","100":"#ecfccb","200":"#d9f99d","300":"#bef264","400":"#a3e635","500":"#84cc16","600":"#65a30d","700":"#4d7c0f","800":"#3f6212","900":"#365314","950":"#1a2e05" },
  green:  { "50":"#f0fdf4","100":"#dcfce7","200":"#bbf7d0","300":"#86efac","400":"#4ade80","500":"#22c55e","600":"#16a34a","700":"#15803d","800":"#166534","900":"#14532d","950":"#052e16" },
  emerald:{ "50":"#ecfdf5","100":"#d1fae5","200":"#a7f3d0","300":"#6ee7b7","400":"#34d399","500":"#10b981","600":"#059669","700":"#047857","800":"#065f46","900":"#064e3b","950":"#022c22" },
  teal:   { "50":"#f0fdfa","100":"#ccfbf1","200":"#99f6e4","300":"#5eead4","400":"#2dd4bf","500":"#14b8a6","600":"#0d9488","700":"#0f766e","800":"#115e59","900":"#134e4a","950":"#042f2e" },
  cyan:   { "50":"#ecfeff","100":"#cffafe","200":"#a5f3fc","300":"#67e8f9","400":"#22d3ee","500":"#06b6d4","600":"#0891b2","700":"#0e7490","800":"#155e75","900":"#164e63","950":"#083344" },
  sky:    { "50":"#f0f9ff","100":"#e0f2fe","200":"#bae6fd","300":"#7dd3fc","400":"#38bdf8","500":"#0ea5e9","600":"#0284c7","700":"#0369a1","800":"#075985","900":"#0c4a6e","950":"#082f49" },
  blue:   { "50":"#eff6ff","100":"#dbeafe","200":"#bfdbfe","300":"#93c5fd","400":"#60a5fa","500":"#3b82f6","600":"#2563eb","700":"#1d4ed8","800":"#1e40af","900":"#1e3a8a","950":"#172554" },
  indigo: { "50":"#eef2ff","100":"#e0e7ff","200":"#c7d2fe","300":"#a5b4fc","400":"#818cf8","500":"#6366f1","600":"#4f46e5","700":"#4338ca","800":"#3730a3","900":"#312e81","950":"#1e1b4b" },
  violet: { "50":"#f5f3ff","100":"#ede9fe","200":"#ddd6fe","300":"#c4b5fd","400":"#a78bfa","500":"#8b5cf6","600":"#7c3aed","700":"#6d28d9","800":"#5b21b6","900":"#4c1d95","950":"#2e1065" },
  purple: { "50":"#faf5ff","100":"#f3e8ff","200":"#e9d5ff","300":"#d8b4fe","400":"#c084fc","500":"#a855f7","600":"#9333ea","700":"#7e22ce","800":"#6b21a8","900":"#581c87","950":"#3b0764" },
  fuchsia:{ "50":"#fdf4ff","100":"#fae8ff","200":"#f5d0fe","300":"#f0abfc","400":"#e879f9","500":"#d946ef","600":"#c026d3","700":"#a21caf","800":"#86198f","900":"#701a75","950":"#4a044e" },
  pink:   { "50":"#fdf2f8","100":"#fce7f3","200":"#fbcfe8","300":"#f9a8d4","400":"#f472b6","500":"#ec4899","600":"#db2777","700":"#be185d","800":"#9d174d","900":"#831843","950":"#500724" },
  rose:   { "50":"#fff1f2","100":"#ffe4e6","200":"#fecdd3","300":"#fda4af","400":"#fb7185","500":"#f43f5e","600":"#e11d48","700":"#be123c","800":"#9f1239","900":"#881337","950":"#4c0519" },
};

// Parse Tailwind class like "bg-indigo-600" → hex color
function twClassToHex(cls: string): string | null {
  const m = cls.match(/^(?:bg|text|border|from|to|via)-([a-z]+)-(\d+)$/);
  if (!m) return null;
  const [, name, shade] = m;
  return TW_COLORS[name]?.[shade] ?? null;
}

// Determine luminance of a hex color (0=dark, 1=light)
function luminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const toLinear = (c: number) => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

// Darken a hex color by mixing with black
function darkenHex(hex: string, amount: number): string {
  const r = Math.round(parseInt(hex.slice(1, 3), 16) * (1 - amount));
  const g = Math.round(parseInt(hex.slice(3, 5), 16) * (1 - amount));
  const b = Math.round(parseInt(hex.slice(5, 7), 16) * (1 - amount));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

// Lighten a hex color by mixing with white
function lightenHex(hex: string, amount: number): string {
  const r = Math.round(parseInt(hex.slice(1, 3), 16) + (255 - parseInt(hex.slice(1, 3), 16)) * amount);
  const g = Math.round(parseInt(hex.slice(3, 5), 16) + (255 - parseInt(hex.slice(3, 5), 16)) * amount);
  const b = Math.round(parseInt(hex.slice(5, 7), 16) + (255 - parseInt(hex.slice(5, 7), 16)) * amount);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

export function extractPaletteFromHtml(screens: ScreenshotInput[]): Palette | null {
  const bgFreq: Record<string, number> = {};
  const textFreq: Record<string, number> = {};
  const accentFreq: Record<string, number> = {};

  for (const s of screens) {
    if (!s.html) continue;
    const classes = s.html.match(/class="[^"]*"/g) ?? [];
    for (const attr of classes) {
      const tokens = attr.replace(/class="|"/g, "").split(/\s+/);
      for (const tok of tokens) {
        const hex = twClassToHex(tok);
        if (!hex) continue;
        const lum = luminance(hex);
        if (tok.startsWith("bg-")) {
          if (lum > 0.7) {
            // very light — skip as bg primary but count as light
          } else if (lum < 0.03) {
            // near black — skip as primary
          } else {
            bgFreq[hex] = (bgFreq[hex] ?? 0) + 1;
          }
        } else if (tok.startsWith("text-")) {
          if (lum > 0.05 && lum < 0.8) {
            textFreq[hex] = (textFreq[hex] ?? 0) + 1;
          }
        } else if (tok.startsWith("from-") || tok.startsWith("to-") || tok.startsWith("via-")) {
          if (lum > 0.05) {
            accentFreq[hex] = (accentFreq[hex] ?? 0) + 1;
          }
        }
      }
    }
  }

  const bgRanked = Object.entries(bgFreq).sort((a, b) => b[1] - a[1]).map(([h]) => h);
  const textRanked = Object.entries(textFreq).sort((a, b) => b[1] - a[1]).map(([h]) => h);
  const accentRanked = Object.entries(accentFreq).sort((a, b) => b[1] - a[1]).map(([h]) => h);

  if (bgRanked.length === 0 && textRanked.length === 0) return null;

  const primary = bgRanked[0] ?? textRanked[0] ?? "#4F46E5";
  const secondary = bgRanked[1] ?? accentRanked[0] ?? darkenHex(primary, 0.15);
  const accent = accentRanked[0] ?? lightenHex(primary, 0.6);
  const dark = darkenHex(primary, 0.75);
  const light = lightenHex(primary, 0.88);

  console.log(`[Palette] Extracted from HTML: primary=${primary}, secondary=${secondary}, accent=${accent}`);
  return { primary, secondary, accent, dark, light };
}

// ─── Category fallback palettes ───────────────────────────────────────────

const PALETTES: Record<string, Palette> = {
  productivity: { primary: "#4F46E5", secondary: "#7C3AED", accent: "#A5F3FC", dark: "#0F0E1A", light: "#EEF2FF" },
  finance:      { primary: "#0369A1", secondary: "#0E7490", accent: "#FCD34D", dark: "#0A1628", light: "#EFF6FF" },
  health:       { primary: "#059669", secondary: "#0D9488", accent: "#D9F99D", dark: "#022C22", light: "#ECFDF5" },
  fitness:      { primary: "#DC2626", secondary: "#EA580C", accent: "#FDE68A", dark: "#1C0505", light: "#FEF2F2" },
  education:    { primary: "#7C3AED", secondary: "#2563EB", accent: "#BAE6FD", dark: "#14073A", light: "#F5F3FF" },
  food:         { primary: "#EA580C", secondary: "#D97706", accent: "#FEF9C3", dark: "#1C0A00", light: "#FFF7ED" },
  travel:       { primary: "#0891B2", secondary: "#0369A1", accent: "#A7F3D0", dark: "#042830", light: "#ECFEFF" },
  social:       { primary: "#DB2777", secondary: "#9333EA", accent: "#FDE68A", dark: "#1A0514", light: "#FDF2F8" },
  entertainment:{ primary: "#9333EA", secondary: "#EC4899", accent: "#FDE68A", dark: "#0F0014", light: "#FAF5FF" },
  utilities:    { primary: "#475569", secondary: "#334155", accent: "#93C5FD", dark: "#0F172A", light: "#F8FAFC" },
  lifestyle:    { primary: "#BE185D", secondary: "#9333EA", accent: "#FDE68A", dark: "#1A0514", light: "#FDF2F8" },
  business:     { primary: "#1D4ED8", secondary: "#1E40AF", accent: "#BAE6FD", dark: "#0A0F2E", light: "#EFF6FF" },
  games:        { primary: "#DC2626", secondary: "#7C2D12", accent: "#FDE68A", dark: "#180A0A", light: "#FFF7ED" },
};

function getPalette(category: string): Palette {
  const key = category.toLowerCase().replace(/[^a-z]/g, "");
  for (const [k, v] of Object.entries(PALETTES)) {
    if (key.includes(k)) return v;
  }
  return PALETTES.productivity;
}

function getPaletteForScreens(screens: ScreenshotInput[], category: string): Palette {
  return extractPaletteFromHtml(screens) ?? getPalette(category);
}

// ─── SVG helpers ──────────────────────────────────────────────────────────

function esc(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > maxChars) {
      if (cur) lines.push(cur.trim());
      cur = w;
    } else {
      cur = (cur + " " + w).trim();
    }
  }
  if (cur) lines.push(cur.trim());
  return lines;
}

// hex to rgba string
function hexAlpha(hex: string, a: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// ─── Template definitions ──────────────────────────────────────────────────
// 7 premium templates with oversized display typography (≥110px, w800-900, tight kerning)

interface PhoneRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  bgHex: string;
}

interface Template {
  svg: string;
  phone: PhoneRegion;
}

// TEMPLATE 0 — CINEMATIC
// Full diagonal gradient, one giant 1–2 word headline dead center, phone below
function tplCinematic(p: Palette, headline: string, subline: string, category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneY = Math.round(H * 0.42);
  const phoneH = H - phoneY - 60;
  const phoneW = Math.round(phoneH * 0.462);
  const phoneX = Math.round((W - phoneW) / 2);

  // Shorten to 2 words max for the giant hero word
  const words = headline.toUpperCase().split(" ").slice(0, 3);
  const heroLines = words.length > 2 ? [words.slice(0, 2).join(" "), words.slice(2).join(" ")] : [words.join(" ")];
  const heroSize = heroLines.some(l => l.length > 10) ? 128 : 150;
  const heroY = Math.round(H * 0.19);

  const heroSvg = heroLines.map((l, i) =>
    `<text x="${W / 2}" y="${heroY + i * heroSize * 1.05}" font-size="${heroSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-4">${esc(l)}</text>`
  ).join("\n");

  const pillY = heroY + heroLines.length * heroSize * 1.05 + 28;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g0" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="50%" stop-color="${p.secondary}"/>
      <stop offset="100%" stop-color="${darkenHex(p.secondary, 0.25)}"/>
    </linearGradient>
    <radialGradient id="glow0" cx="50%" cy="38%" r="55%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.22)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g0)"/>
  <rect width="${W}" height="${H}" fill="url(#glow0)"/>
  <ellipse cx="100" cy="180" rx="360" ry="200" fill="${hexAlpha("#ffffff", 0.04)}"/>
  <ellipse cx="${W - 60}" cy="${H * 0.3}" rx="280" ry="180" fill="${hexAlpha("#ffffff", 0.03)}"/>
  <rect x="${W / 2 - 90}" y="${Math.round(H * 0.1) - 22}" width="180" height="36" rx="18" fill="${hexAlpha("#ffffff", 0.2)}"/>
  <text x="${W / 2}" y="${Math.round(H * 0.1)}" font-size="19" font-weight="700" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="5">${esc(category.toUpperCase())}</text>
  ${heroSvg}
  ${subline ? `<text x="${W / 2}" y="${pillY}" font-size="38" font-weight="400" fill="${hexAlpha("#ffffff", 0.75)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.primary } };
}

// TEMPLATE 1 — SPLIT BOLD
// Left half: gradient with huge 2-line headline + 3 bullet points; Right half: dark with tall phone
function tplSplitBold(p: Palette, headline: string, _subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const splitX = Math.round(W * 0.50);
  const phoneW = 530;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = splitX + Math.round(((W - splitX) - phoneW) / 2);
  const phoneY = Math.round((H - phoneH) / 2);

  const titleLines = wrapText(headline, 12);
  const titleSize = titleLines.length > 2 ? 100 : 118;
  const titleY = Math.round(H * 0.28);
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${splitX / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");

  const bulletsY = titleY + titleLines.length * titleSize * 1.08 + 52;
  const bullets = ["✦ Instant results", "✦ Smart & simple", "✦ Always with you"];
  const bulletSvg = bullets.map((b, i) =>
    `<text x="${splitX / 2}" y="${bulletsY + i * 64}" font-size="34" font-weight="500" fill="${hexAlpha("#ffffff", 0.85)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(b)}</text>`
  ).join("\n");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${p.dark}"/>
  <rect width="${splitX}" height="${H}" fill="url(#g1)"/>
  <circle cx="${splitX / 2}" cy="${Math.round(H * 0.14)}" r="52" fill="${hexAlpha("#ffffff", 0.14)}"/>
  <circle cx="${splitX / 2}" cy="${Math.round(H * 0.14)}" r="28" fill="${hexAlpha("#ffffff", 0.22)}"/>
  <text x="${splitX / 2}" y="${Math.round(H * 0.14) + 11}" font-size="30" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">★</text>
  ${titleSvg}
  <rect x="${splitX / 2 - 55}" y="${titleY + titleLines.length * titleSize * 1.08 + 16}" width="110" height="5" rx="2.5" fill="${hexAlpha("#ffffff", 0.35)}"/>
  ${bulletSvg}
  <circle cx="${splitX + W * 0.25}" cy="${H * 0.5}" r="240" fill="${hexAlpha(p.primary, 0.07)}"/>
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark } };
}

// TEMPLATE 2 — DARK GLOW
// Near-black bg, dramatic radial color glow behind phone, large white headline at top, stat badge
function tplDarkGlow(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 780;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.37);

  const titleLines = wrapText(headline.toUpperCase(), 14);
  const titleSize = titleLines.length > 2 ? 100 : 120;
  const titleY = 210;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");

  const accentLineY = titleY + titleLines.length * titleSize * 1.08 + 24;
  const glowCy = phoneY + phoneH * 0.48;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="glow2a" cx="50%" cy="${Math.round((glowCy / H) * 100)}%" r="48%">
      <stop offset="0%" stop-color="${hexAlpha(p.primary, 0.45)}"/>
      <stop offset="55%" stop-color="${hexAlpha(p.secondary, 0.15)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
    <radialGradient id="topglow2" cx="50%" cy="0%" r="55%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.08)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${p.dark}"/>
  <rect width="${W}" height="${H}" fill="url(#glow2a)"/>
  <rect width="${W}" height="${H}" fill="url(#topglow2)"/>
  ${titleSvg}
  <rect x="${Math.round(W * 0.1)}" y="${accentLineY}" width="${Math.round(W * 0.8)}" height="3" rx="1.5" fill="${p.primary}" opacity="0.7"/>
  ${subline ? `<text x="${W / 2}" y="${accentLineY + 52}" font-size="36" font-weight="500" fill="${p.accent}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <ellipse cx="${W / 2}" cy="${glowCy}" rx="${Math.round(phoneW * 0.52)}" ry="50" fill="${hexAlpha(p.primary, 0.35)}"/>
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark } };
}

// TEMPLATE 3 — FLOAT CARD
// Soft white background, huge primary-colored headline, phone in elevated soft-shadow card
function tplFloatCard(p: Palette, headline: string, subline: string, category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const cardPad = 48;
  const phoneW = 660;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const cardY = Math.round(H * 0.38);
  const cardH = phoneH + cardPad * 2;
  const phoneY = cardY + cardPad;

  const titleLines = wrapText(headline, 16);
  const titleSize = titleLines.length > 2 ? 90 : 110;
  const titleY = 200;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.1}" font-size="${titleSize}" font-weight="900" fill="${p.primary}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");

  const subY = titleY + titleLines.length * titleSize * 1.1 + 36;

  const pillLabels = [category, "Free", "Top Rated"];
  const pillW = 190, pillH = 52, pillGap = 16;
  const pillsTotal = pillLabels.length * pillW + (pillLabels.length - 1) * pillGap;
  const pillStartX = Math.round((W - pillsTotal) / 2);
  const pillY = cardY + cardH + 52;

  const pillSvg = pillLabels.map((label, i) => {
    const px = pillStartX + i * (pillW + pillGap);
    return `
  <rect x="${px}" y="${pillY}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="${hexAlpha(p.primary, 0.1)}"/>
  <text x="${px + pillW / 2}" y="${pillY + 33}" font-size="24" font-weight="700" fill="${p.primary}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="1">${esc(label.toUpperCase())}</text>`;
  }).join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="bg3" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.light}"/>
      <stop offset="100%" stop-color="white"/>
    </linearGradient>
    <filter id="shadow3" x="-8%" y="-4%" width="116%" height="108%">
      <feDropShadow dx="0" dy="16" stdDeviation="32" flood-color="${hexAlpha(p.primary, 0.18)}"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg3)"/>
  <rect x="0" y="0" width="10" height="${H}" fill="${p.primary}"/>
  <circle cx="${W - 60}" cy="140" r="200" fill="${hexAlpha(p.primary, 0.05)}"/>
  <circle cx="80" cy="${H - 160}" r="140" fill="${hexAlpha(p.secondary, 0.04)}"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${subY}" font-size="36" font-weight="400" fill="${hexAlpha(p.secondary, 0.65)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <rect x="${cardPad}" y="${cardY}" width="${W - cardPad * 2}" height="${cardH}" rx="40" fill="white" filter="url(#shadow3)"/>
  ${pillSvg}
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: "white" } };
}

// TEMPLATE 4 — BOLD BAND
// Top 40% solid primary band; huge number watermark + headline; phone crosses boundary; clean bottom
function tplBoldBand(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const splitY = Math.round(H * 0.40);
  const phoneW = 820;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(splitY - phoneH * 0.28);

  const titleLines = wrapText(headline.toUpperCase(), 16);
  const titleSize = titleLines.length > 2 ? 88 : 106;
  const titleY = 188;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.1}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-2">${esc(l)}</text>`
  ).join("\n");

  const featureY = phoneY + phoneH + 64;
  const subCapY = H - 90;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g4" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="white"/>
  <rect width="${W}" height="${splitY}" fill="url(#g4)"/>
  <text x="${W * 0.78}" y="${splitY * 0.85}" font-size="320" font-weight="900" fill="${hexAlpha("#ffffff", 0.07)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">01</text>
  <ellipse cx="${W * 0.12}" cy="${splitY * 0.85}" rx="200" ry="130" fill="${hexAlpha("#ffffff", 0.06)}"/>
  ${titleSvg}
  ${featureY < H - 60 ? `
  <rect x="${W / 2 - 180}" y="${featureY}" width="360" height="56" rx="14" fill="${hexAlpha(p.primary, 0.07)}"/>
  <text x="${W / 2}" y="${featureY + 37}" font-size="26" font-weight="700" fill="${p.primary}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="1">✦  PREMIUM QUALITY  ✦</text>
  ` : ""}
  ${subCapY > featureY + 100 ? `<text x="${W / 2}" y="${subCapY}" font-size="28" font-weight="400" fill="${hexAlpha("#000000", 0.3)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline || "Your life, upgraded")}</text>` : ""}
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: "white" } };
}

// TEMPLATE 5 — FULL COLOR
// 100% solid primary bg, phone large and centered, oversized caption at bottom
function tplFullColor(p: Palette, headline: string, _subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 860;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round((H - phoneH) / 2) - 80;

  const captionLines = wrapText(headline, 20);
  const captionSize = captionLines.length > 2 ? 72 : 88;
  const captionY = phoneY + phoneH + 64 + captionSize;

  const captionSvg = captionLines.map((l, i) =>
    `<text x="${W / 2}" y="${captionY + i * captionSize * 1.08}" font-size="${captionSize}" font-weight="800" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-2">${esc(l)}</text>`
  ).join("\n");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g5" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g5)"/>
  <circle cx="${W - 80}" cy="160" r="280" fill="${hexAlpha("#ffffff", 0.06)}"/>
  <circle cx="80" cy="80" r="140" fill="${hexAlpha("#ffffff", 0.04)}"/>
  <circle cx="${W / 2}" cy="${phoneY + phoneH + 40}" rx="420" r="160" fill="${hexAlpha(p.accent, 0.1)}"/>
  ${captionSvg}
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.primary } };
}

// TEMPLATE 6 — NEON
// Very dark bg, neon accent-colored huge headline, phone floating, blurred glow blob
function tplNeon(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 740;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.36);

  const titleLines = wrapText(headline.toUpperCase(), 14);
  const titleSize = titleLines.length > 2 ? 108 : 130;
  const titleY = 200;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.06}" font-size="${titleSize}" font-weight="900" fill="${p.accent}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");

  const accentY = titleY + titleLines.length * titleSize * 1.06 + 28;
  const glowCy = phoneY + phoneH * 0.5;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="glowN" cx="50%" cy="${Math.round((glowCy / H) * 100)}%" r="50%">
      <stop offset="0%" stop-color="${hexAlpha(p.primary, 0.50)}"/>
      <stop offset="60%" stop-color="${hexAlpha(p.secondary, 0.18)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
    <radialGradient id="topGlowN" cx="50%" cy="10%" r="45%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.12)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${p.dark}"/>
  <rect width="${W}" height="${H}" fill="url(#glowN)"/>
  <rect width="${W}" height="${H}" fill="url(#topGlowN)"/>
  ${titleSvg}
  <rect x="${Math.round(W * 0.12)}" y="${accentY}" width="${Math.round(W * 0.76)}" height="2" fill="${p.accent}" opacity="0.5"/>
  ${subline ? `<text x="${W / 2}" y="${accentY + 50}" font-size="34" font-weight="500" fill="${hexAlpha("#ffffff", 0.6)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <ellipse cx="${W / 2}" cy="${glowCy}" rx="${Math.round(phoneW * 0.5)}" ry="55" fill="${hexAlpha(p.primary, 0.4)}"/>
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark } };
}

// TEMPLATE 7 — TILT RIGHT
// Single phone with subtle 3D perspective tilt, left-aligned bold headline, rich gradient bg
function tplTiltRight(p: Palette, headline: string, subline: string, category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 720;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round(W * 0.10);
  const phoneY = Math.round((H - phoneH) / 2) + 60;

  const titleLines = wrapText(headline, 14);
  const titleSize = titleLines.length > 2 ? 100 : 118;
  const titleX = Math.round(W * 0.56);
  const titleY = Math.round(H * 0.24);

  const titleSvg = titleLines.map((l, i) =>
    `<text x="${titleX}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="start" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");

  const catY = Math.round(H * 0.14);
  const subY = titleY + titleLines.length * titleSize * 1.08 + 44;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g7" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.dark}"/>
      <stop offset="55%" stop-color="${darkenHex(p.primary, 0.3)}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
    <radialGradient id="glow7" cx="75%" cy="50%" r="55%">
      <stop offset="0%" stop-color="${hexAlpha(p.primary, 0.35)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g7)"/>
  <rect width="${W}" height="${H}" fill="url(#glow7)"/>
  <rect x="${titleX - 16}" y="${catY - 22}" width="200" height="38" rx="19" fill="${hexAlpha("#ffffff", 0.15)}"/>
  <text x="${titleX - 8}" y="${catY}" font-size="20" font-weight="700" fill="white" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="4">${esc(category.toUpperCase())}</text>
  ${titleSvg}
  <rect x="${titleX - 16}" y="${subY - titleSize * 0.95}" width="${Math.round(W * 0.38)}" height="4" rx="2" fill="${hexAlpha(p.accent, 0.6)}"/>
  ${subline ? `<text x="${titleX}" y="${subY}" font-size="34" font-weight="400" fill="${hexAlpha("#ffffff", 0.7)}" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <circle cx="${Math.round(W * 0.22)}" cy="${H - 180}" r="180" fill="${hexAlpha(p.primary, 0.12)}"/>
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark } };
}

// TEMPLATE 8 — DUO PHONE
// Two phones: large one front-left, smaller one behind-right. Classic AppScreens-style dual layout.
function tplDuoPhone(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;

  // Front phone — left-centre, larger
  const frontW = 640;
  const frontH = Math.round(frontW / 0.462);
  const frontX = Math.round(W * 0.04);
  const frontY = Math.round((H - frontH) / 2) + 60;

  // Back phone — right, smaller and slightly behind
  const backW = Math.round(frontW * 0.75);
  const backH = Math.round(backW / 0.462);
  const backX = Math.round(W * 0.48);
  const backY = frontY + Math.round(frontH * 0.08);

  const titleLines = wrapText(headline, 20);
  const titleSize = titleLines.length > 2 ? 88 : 106;
  const titleY = Math.round(H * 0.09);

  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");

  const dotY = H - 96;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g8" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${darkenHex(p.secondary, 0.2)}"/>
    </linearGradient>
    <radialGradient id="glow8" cx="50%" cy="60%" r="52%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.18)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g8)"/>
  <rect width="${W}" height="${H}" fill="url(#glow8)"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${titleY + titleLines.length * titleSize * 1.08 + 36}" font-size="34" font-weight="400" fill="${hexAlpha("#ffffff", 0.72)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <circle cx="${W / 2}" cy="${H * 0.6}" r="300" fill="${hexAlpha("#000000", 0.08)}"/>
  <circle cx="${dotY - 30}" cy="${dotY}" r="7" fill="${hexAlpha("#ffffff", 0.5)}"/>
  <circle cx="${dotY + 4}" cy="${dotY}" r="11" fill="white"/>
  <circle cx="${dotY + 34}" cy="${dotY}" r="7" fill="${hexAlpha("#ffffff", 0.5)}"/>
</svg>`;

  // Return front phone coords as the primary — back phone is rendered separately in composeScreenshots
  return { svg, phone: { x: frontX, y: frontY, w: frontW, h: frontH, bgHex: p.primary } };
}

const TEMPLATES = [tplCinematic, tplSplitBold, tplDarkGlow, tplFloatCard, tplBoldBand, tplFullColor, tplNeon, tplTiltRight, tplDuoPhone];

// ─── Image fetch ─────────────────────────────────────────────────────────

async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30_000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return null;
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  } catch {
    return null;
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const c = hex.replace("#", "");
  return {
    r: parseInt(c.slice(0, 2), 16),
    g: parseInt(c.slice(2, 4), 16),
    b: parseInt(c.slice(4, 6), 16),
  };
}

// ─── iPhone bezel frame overlay ──────────────────────────────────────────

function buildPhoneFrameSvg(px: number, py: number, pw: number, ph: number, cw: number, ch: number): string {
  const rx = Math.round(pw * 0.09);
  const strokeW = Math.max(6, Math.round(pw * 0.008));

  const diW = Math.round(pw * 0.26);
  const diH = Math.round(pw * 0.035);
  const diRx = Math.round(diH / 2);
  const diX = px + Math.round((pw - diW) / 2);
  const diY = py + Math.round(pw * 0.038);

  const hiW = Math.round(pw * 0.30);
  const hiH = Math.max(4, Math.round(pw * 0.005));
  const hiRx = Math.round(hiH / 2);
  const hiX = px + Math.round((pw - hiW) / 2);
  const hiY = py + ph - Math.round(ph * 0.022) - hiH;

  const innerInset = strokeW + 2;
  const sid = `fr_${px}_${py}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}">
  <defs>
    <linearGradient id="${sid}_sh" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="rgba(255,255,255,0.18)"/>
      <stop offset="40%" stop-color="rgba(255,255,255,0.04)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.10)"/>
    </linearGradient>
    <clipPath id="${sid}_clip">
      <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${rx}" ry="${rx}"/>
    </clipPath>
    <filter id="${sid}_shadow" x="-15%" y="-8%" width="130%" height="120%">
      <feDropShadow dx="0" dy="40" stdDeviation="50" flood-color="rgba(0,0,0,0.55)"/>
    </filter>
  </defs>
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${rx}" ry="${rx}"
        fill="none" filter="url(#${sid}_shadow)"/>
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${rx}" ry="${rx}"
        fill="url(#${sid}_sh)" clip-path="url(#${sid}_clip)"/>
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${rx}" ry="${rx}"
        fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="${strokeW}"/>
  <rect x="${px + innerInset}" y="${py + innerInset}" width="${pw - innerInset * 2}" height="${ph - innerInset * 2}"
        rx="${Math.max(0, rx - innerInset)}" ry="${Math.max(0, rx - innerInset)}"
        fill="none" stroke="rgba(0,0,0,0.30)" stroke-width="${Math.max(3, strokeW - 2)}"/>
  <rect x="${diX}" y="${diY}" width="${diW}" height="${diH}" rx="${diRx}" ry="${diRx}"
        fill="black"/>
  <rect x="${hiX}" y="${hiY}" width="${hiW}" height="${hiH}" rx="${hiRx}" ry="${hiRx}"
        fill="rgba(255,255,255,0.55)"/>
</svg>`;
}

// ─── 3D-Tilt helper: returns an SVG matrix transform string for mild Y-axis perspective tilt ──
// scaleX slightly narrowed, small shear-Y, translateX to re-centre
function matrixTilt(px: number, py: number, pw: number, ph: number, dir: "left" | "right"): string {
  // Perspective coefficients — subtle so phones still look natural
  const sx = 0.91;
  const shearX = dir === "right" ? 0.08 : -0.08;
  const shearY = dir === "right" ? -0.02 : 0.02;
  const sy = 0.97;
  const cx = px + pw / 2;
  const cy = py + ph / 2;
  // Translate to origin, apply matrix, translate back
  const tx = cx - sx * cx - shearX * cy;
  const ty = cy - shearY * cx - sy * cy;
  return `matrix(${sx},${shearY},${shearX},${sy},${tx.toFixed(1)},${ty.toFixed(1)})`;
}

// ─── Stitch composer ─────────────────────────────────────────────────────
// Clean gallery style: gradient bg, large centered phone frame, premium caption below.

export const STITCH_CANVAS_W = 1242;
export const STITCH_CANVAS_H = 2688;

function buildStitchFrameSvg(
  cw: number,
  ch: number,
  px: number,
  py: number,
  pw: number,
  ph: number,
): string {
  const rx = Math.round(pw * 0.09);
  const strokeW = Math.max(6, Math.round(pw * 0.010));

  const diW = Math.round(pw * 0.28);
  const diH = Math.round(pw * 0.038);
  const diRx = Math.round(diH / 2);
  const diX = px + Math.round((pw - diW) / 2);
  const diY = py + Math.round(pw * 0.042);

  const hiW = Math.round(pw * 0.28);
  const hiH = Math.max(4, Math.round(pw * 0.006));
  const hiRx = Math.round(hiH / 2);
  const hiX = px + Math.round((pw - hiW) / 2);
  const hiY = py + ph - Math.round(ph * 0.020) - hiH;

  const innerInset = strokeW + 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}">
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${rx}" ry="${rx}"
        fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="${strokeW}"/>
  <rect x="${px + innerInset}" y="${py + innerInset}" width="${pw - innerInset * 2}" height="${ph - innerInset * 2}"
        rx="${Math.max(0, rx - innerInset)}" ry="${Math.max(0, rx - innerInset)}"
        fill="none" stroke="rgba(0,0,0,0.40)" stroke-width="${Math.max(3, strokeW - 2)}"/>
  <rect x="${diX}" y="${diY}" width="${diW}" height="${diH}" rx="${diRx}" ry="${diRx}"
        fill="black"/>
  <rect x="${hiX}" y="${hiY}" width="${hiW}" height="${hiH}" rx="${hiRx}" ry="${hiRx}"
        fill="rgba(255,255,255,0.50)"/>
</svg>`;
}

function buildStitchBackgroundSvg(
  cw: number,
  ch: number,
  p: Palette,
  caption: string,
  captionAreaY: number,
): string {
  const lines = wrapText(caption, 22);
  const fontSize = 100;
  const lineH = fontSize * 1.18;
  const totalTextH = lines.length * lineH;
  const textY = captionAreaY + Math.round((ch - captionAreaY - totalTextH) / 2) + fontSize;

  const textSvg = lines
    .map((line, i) => `<text x="${cw / 2}" y="${textY + i * lineH}" font-size="${fontSize}" font-weight="900" fill="rgba(255,255,255,0.95)" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-2">${esc(line)}</text>`)
    .join("\n  ");

  const dividerY = captionAreaY + 28;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}">
  <defs>
    <linearGradient id="bgG" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="50%" stop-color="${p.secondary}"/>
      <stop offset="100%" stop-color="${darkenHex(p.secondary, 0.2)}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="45%" r="50%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.22)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${cw}" height="${ch}" fill="url(#bgG)"/>
  <rect width="${cw}" height="${ch}" fill="url(#glow)"/>
  <line x1="${Math.round(cw * 0.1)}" y1="${dividerY}" x2="${Math.round(cw * 0.9)}" y2="${dividerY}" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
  ${textSvg}
</svg>`;
}

export async function composeStitchScreenshots(
  screenshots: ScreenshotInput[],
  appTitle: string,
  category: string,
  captions?: string[],
): Promise<ComposedScreenshot[]> {
  const palette = getPaletteForScreens(screenshots, category);
  const CW = STITCH_CANVAS_W;
  const CH = STITCH_CANVAS_H;

  const hPad = Math.round(CW * 0.065);
  const phoneW = CW - hPad * 2;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = hPad;
  const topPad = Math.round(CH * 0.035);
  const phoneY = topPad;

  const captionAreaY = phoneY + phoneH + 20;

  const results: ComposedScreenshot[] = [];

  for (let i = 0; i < Math.min(screenshots.length, 10); i++) {
    const { url, title } = screenshots[i];
    try {
      const captionText = captions?.[i] ?? title;
      const caption = i === 0 ? appTitle : captionText;

      const bgSvg = buildStitchBackgroundSvg(CW, CH, palette, caption, captionAreaY);
      const bgBuf = await sharp(Buffer.from(bgSvg)).png().toBuffer();

      const bg = hexToRgb(palette.primary);
      const baseCanvas = sharp({
        create: { width: CW, height: CH, channels: 4, background: { r: bg.r, g: bg.g, b: bg.b, alpha: 1 } },
      });

      const layers: sharp.OverlayOptions[] = [{ input: bgBuf, left: 0, top: 0 }];

      const bezelInset = Math.round(phoneW * 0.012);
      const screenX = phoneX + bezelInset;
      const screenY = phoneY + bezelInset;
      const screenW = phoneW - bezelInset * 2;
      const screenH = phoneH - bezelInset * 2;

      const mockupRaw = await fetchImageBuffer(url);
      if (mockupRaw) {
        const resized = await sharp(mockupRaw)
          .resize(screenW, screenH, {
            fit: "cover",
            position: "top",
          })
          .png()
          .toBuffer();

        const innerRx = Math.max(0, Math.round(phoneW * 0.09) - bezelInset);
        const clipMask = Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${screenW}" height="${screenH}">
            <rect width="${screenW}" height="${screenH}" rx="${innerRx}" ry="${innerRx}" fill="white"/>
          </svg>`
        );
        const clipped = await sharp(resized)
          .composite([{ input: clipMask, blend: "dest-in" }])
          .png()
          .toBuffer();

        layers.push({ input: clipped, left: screenX, top: screenY });
      }

      const frameSvg = buildStitchFrameSvg(CW, CH, phoneX, phoneY, phoneW, phoneH);
      const frameBuf = await sharp(Buffer.from(frameSvg)).png().toBuffer();
      layers.push({ input: frameBuf, left: 0, top: 0 });

      const pngBuf = await baseCanvas.composite(layers).png({ compressionLevel: 6 }).toBuffer();
      const md5 = createHash("md5").update(pngBuf).digest("hex");
      const fileName = `stitch-screenshot-${i + 1}-${Date.now()}.png`;

      results.push({ buffer: pngBuf, md5, fileName, fileSize: pngBuf.length });
      console.log(`[ScreenshotComposer] Stitch screenshot ${i + 1} ("${caption.slice(0, 24)}"): ${Math.round(pngBuf.length / 1024)}KB`);
    } catch (err) {
      console.error(`[ScreenshotComposer] Stitch screenshot ${i + 1} failed:`, err);
    }
  }

  return results;
}

// ─── Utility: composite a single phone screen into a canvas layer ────────────
async function compositePhone(
  url: string,
  phone: PhoneRegion,
  layers: sharp.OverlayOptions[],
  tiltDir?: "left" | "right",
): Promise<void> {
  const mockupRaw = await fetchImageBuffer(url);
  if (!mockupRaw) return;

  const phoneBg = hexToRgb(phone.bgHex);
  const resized = await sharp(mockupRaw)
    .resize(phone.w, phone.h, {
      fit: "contain",
      background: { r: phoneBg.r, g: phoneBg.g, b: phoneBg.b, alpha: 0 },
    })
    .png()
    .toBuffer();

  const clampedLeft = Math.max(0, Math.min(phone.x, CANVAS_W - 1));
  const clampedTop = Math.max(0, Math.min(phone.y, CANVAS_H - 1));

  if (tiltDir) {
    // Wrap the resized phone in an SVG that applies the matrix tilt
    const transform = matrixTilt(phone.x, phone.y, phone.w, phone.h, tiltDir);
    const tiltSvg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${CANVAS_W}" height="${CANVAS_H}">
      <image href="data:image/png;base64,${resized.toString("base64")}" x="${phone.x}" y="${phone.y}" width="${phone.w}" height="${phone.h}" transform="${transform}"/>
    </svg>`;
    const tiltBuf = await sharp(Buffer.from(tiltSvg)).png().toBuffer();
    layers.push({ input: tiltBuf, left: 0, top: 0 });
  } else {
    layers.push({ input: resized, left: clampedLeft, top: clampedTop });
  }
}

export async function composeScreenshots(
  screenshots: ScreenshotInput[],
  appTitle: string,
  appSubtitle: string,
  category: string,
  captions?: string[],
): Promise<ComposedScreenshot[]> {
  const palette = getPaletteForScreens(screenshots, category);
  const results: ComposedScreenshot[] = [];

  for (let i = 0; i < Math.min(screenshots.length, 10); i++) {
    const { url, title } = screenshots[i];
    try {
      const captionText = captions?.[i];
      const headline = i === 0 ? appTitle : (captionText ?? title);
      const subline = i === 0 ? appSubtitle : "";

      const tplIdx = i % TEMPLATES.length;
      const tplFn = TEMPLATES[tplIdx];
      const { svg, phone } = tplFn(palette, headline, subline, category);

      const svgBuf = await sharp(Buffer.from(svg)).png().toBuffer();

      const bg = hexToRgb(phone.bgHex);
      const baseCanvas = sharp({
        create: { width: CANVAS_W, height: CANVAS_H, channels: 4, background: { r: bg.r, g: bg.g, b: bg.b, alpha: 1 } },
      });

      const layers: sharp.OverlayOptions[] = [{ input: svgBuf, left: 0, top: 0 }];

      if (tplFn === tplDuoPhone) {
        // DuoPhone: render back phone first (smaller, behind), then front phone on top
        const backW = Math.round(phone.w * (0.75 / 0.85)); // back phone from template
        const backH = Math.round(backW / 0.462);
        const backX = Math.round(CANVAS_W * 0.48);
        const backY = phone.y + Math.round(phone.h * 0.08);
        const backPhone: PhoneRegion = { x: backX, y: backY, w: backW, h: backH, bgHex: phone.bgHex };

        // Back phone at 80% opacity — render as slightly dimmed
        await compositePhone(url, backPhone, layers);
        const backFrameSvg = buildPhoneFrameSvg(backX, backY, backW, backH, CANVAS_W, CANVAS_H);
        const backFrameBuf = await sharp(Buffer.from(backFrameSvg)).png().toBuffer();
        layers.push({ input: backFrameBuf, left: 0, top: 0 });

        // Front phone
        await compositePhone(url, phone, layers);
        const frontFrameSvg = buildPhoneFrameSvg(phone.x, phone.y, phone.w, phone.h, CANVAS_W, CANVAS_H);
        const frontFrameBuf = await sharp(Buffer.from(frontFrameSvg)).png().toBuffer();
        layers.push({ input: frontFrameBuf, left: 0, top: 0 });
      } else if (tplFn === tplTiltRight) {
        // TiltRight: apply perspective tilt transform
        await compositePhone(url, phone, layers, "right");
        const frameSvg = buildPhoneFrameSvg(phone.x, phone.y, phone.w, phone.h, CANVAS_W, CANVAS_H);
        const frameBuf = await sharp(Buffer.from(frameSvg)).png().toBuffer();
        layers.push({ input: frameBuf, left: 0, top: 0 });
      } else {
        // Standard single phone
        await compositePhone(url, phone, layers);
        const frameSvg = buildPhoneFrameSvg(phone.x, phone.y, phone.w, phone.h, CANVAS_W, CANVAS_H);
        const frameBuf = await sharp(Buffer.from(frameSvg)).png().toBuffer();
        layers.push({ input: frameBuf, left: 0, top: 0 });
      }

      const pngBuf = await baseCanvas.composite(layers).png({ compressionLevel: 6 }).toBuffer();
      const md5 = createHash("md5").update(pngBuf).digest("hex");
      const fileName = `screenshot-${i + 1}-${Date.now()}.png`;

      results.push({ buffer: pngBuf, md5, fileName, fileSize: pngBuf.length });
      console.log(`[ScreenshotComposer] Screenshot ${i + 1} (tpl:${tplIdx}, caption:"${headline.slice(0, 20)}"): ${Math.round(pngBuf.length / 1024)}KB`);
    } catch (err) {
      console.error(`[ScreenshotComposer] Failed screenshot ${i + 1}:`, err);
    }
  }

  return results;
}
