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
  // Optional second phone for dual-phone layouts (different screenshot)
  secondPhone?: PhoneRegion;
  // Tilt direction per phone (undefined = no tilt)
  phoneTilt?: "left" | "right";
  secondPhoneTilt?: "left" | "right";
}

// ─── Pre-tilt dimension helper ─────────────────────────────────────────────
// Computes pre-transform phone dimensions so that after matrixTilt (sx=0.87, sy=0.97)
// the visible phone looks like a real iPhone (AR = 9:19.5 = 0.462 width:height).
function preTiltDims(visibleW: number): { pw: number; ph: number } {
  const sx = 0.87, sy = 0.97;
  return {
    pw: Math.round(visibleW / sx),
    ph: Math.round(visibleW / (0.462 * sy)),
  };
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
// Single phone with subtle 3D perspective tilt, right-aligned bold headline, rich gradient bg
// Phone uses pre-tilt compensated dimensions so it looks like a real iPhone after the transform
function tplTiltRight(p: Palette, headline: string, subline: string, category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  // Pre-tilt dims: after matrixTilt(sx=0.87,sy=0.97), visible AR = 0.462 (iPhone)
  const { pw: phoneW, ph: phoneH } = preTiltDims(660);
  const phoneX = Math.round(W * 0.06);
  const phoneY = Math.round((H - phoneH) / 2) + 40;

  // Text panel: right 44% of canvas — center text within it to prevent overflow
  const panelLeft = Math.round(W * 0.56);
  const panelCX = Math.round((panelLeft + W) / 2);  // ~969
  const titleLines = wrapText(headline, 9);
  const titleSize = titleLines.length > 2 ? 88 : 96;
  const titleY = Math.round(H * 0.24);

  const titleSvg = titleLines.map((l, i) =>
    `<text x="${panelCX}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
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
    <clipPath id="clipTR"><rect x="${panelLeft}" y="0" width="${W - panelLeft}" height="${H}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g7)"/>
  <rect width="${W}" height="${H}" fill="url(#glow7)"/>
  <rect x="${panelLeft + 8}" y="${catY - 22}" width="200" height="38" rx="19" fill="${hexAlpha("#ffffff", 0.15)}"/>
  <text x="${panelLeft + 16}" y="${catY}" font-size="20" font-weight="700" fill="white" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="4">${esc(category.toUpperCase())}</text>
  <g clip-path="url(#clipTR)">${titleSvg}</g>
  <rect x="${panelLeft + 8}" y="${subY - titleSize * 0.95}" width="${Math.round(W * 0.38)}" height="4" rx="2" fill="${hexAlpha(p.accent, 0.6)}"/>
  ${subline ? `<text x="${panelCX}" y="${subY}" font-size="34" font-weight="400" fill="${hexAlpha("#ffffff", 0.7)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <circle cx="${Math.round(W * 0.22)}" cy="${H - 180}" r="180" fill="${hexAlpha(p.primary, 0.12)}"/>
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark }, phoneTilt: "right" };
}

// TEMPLATE 8 — DUO PHONE
// Two phones: large one front-left (current screenshot), smaller behind-right (next screenshot).
// Pre-tilt compensated dims so both look like real iPhones after the perspective transform.
function tplDuoPhone(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;

  // Front phone — left-centre, larger; pre-tilt dims so visible = proper iPhone AR
  const { pw: frontW, ph: frontH } = preTiltDims(580);
  const frontX = Math.round(W * 0.03);
  const frontY = Math.round((H - frontH) / 2) + 50;

  // Back phone — right, smaller; also pre-tilt compensated
  const { pw: backW, ph: backH } = preTiltDims(460);
  const backX = Math.round(W * 0.47);
  const backY = frontY + Math.round(frontH * 0.07);

  const titleLines = wrapText(headline, 20);
  const titleSize = titleLines.length > 2 ? 88 : 106;
  const titleY = Math.round(H * 0.08);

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

  return {
    svg,
    phone: { x: frontX, y: frontY, w: frontW, h: frontH, bgHex: p.primary },
    phoneTilt: "left",
    secondPhone: { x: backX, y: backY, w: backW, h: backH, bgHex: p.primary },
    secondPhoneTilt: "right",
  };
}

// TEMPLATE 9 — TILT LEFT (mirror of TiltRight: phone on right, text on left)
function tplTiltLeft(p: Palette, headline: string, subline: string, category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const { pw: phoneW, ph: phoneH } = preTiltDims(660);
  const phoneX = Math.round(W * 0.37);
  const phoneY = Math.round((H - phoneH) / 2) + 40;

  // Text panel: left 36% of canvas — center text within it to prevent overflow
  const panelRight = Math.round(W * 0.36);
  const panelCX = Math.round(panelRight / 2);  // ~224
  const titleLines = wrapText(headline, 9);
  const titleSize = titleLines.length > 2 ? 84 : 92;
  const titleY = Math.round(H * 0.24);
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${panelCX}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");
  const catY = Math.round(H * 0.14);
  const subY = titleY + titleLines.length * titleSize * 1.08 + 44;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g9" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.dark}"/>
      <stop offset="55%" stop-color="${darkenHex(p.primary, 0.3)}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
    <radialGradient id="glow9" cx="25%" cy="50%" r="55%">
      <stop offset="0%" stop-color="${hexAlpha(p.primary, 0.35)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
    <clipPath id="clipTL"><rect x="0" y="0" width="${panelRight}" height="${H}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g9)"/>
  <rect width="${W}" height="${H}" fill="url(#glow9)"/>
  <rect x="16" y="${catY - 22}" width="200" height="38" rx="19" fill="${hexAlpha("#ffffff", 0.15)}"/>
  <text x="24" y="${catY}" font-size="20" font-weight="700" fill="white" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="4">${esc(category.toUpperCase())}</text>
  <g clip-path="url(#clipTL)">${titleSvg}</g>
  <rect x="16" y="${subY - titleSize * 0.95}" width="${Math.round(W * 0.34)}" height="4" rx="2" fill="${hexAlpha(p.accent, 0.6)}"/>
  ${subline ? `<text x="${panelCX}" y="${subY}" font-size="34" font-weight="400" fill="${hexAlpha("#ffffff", 0.7)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <circle cx="${Math.round(W * 0.78)}" cy="${H - 180}" r="180" fill="${hexAlpha(p.primary, 0.12)}"/>
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark }, phoneTilt: "left" };
}

// TEMPLATE 10 — TOP PHONE + BOTTOM TEXT
// Phone sits in the top 60% of the canvas; oversized bold text fills the bottom third.
function tplTopPhoneBottom(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 820;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = 48;

  const textZoneY = phoneY + phoneH + 32;
  const textZoneH = H - textZoneY;
  const titleLines = wrapText(headline, 18);
  const titleSize = Math.min(120, Math.floor(textZoneH / (titleLines.length * 1.15)));
  const titleY = textZoneY + Math.round(textZoneH * 0.28);
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.1}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");
  const subY = titleY + titleLines.length * titleSize * 1.1 + 36;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="gTB" x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stop-color="${darkenHex(p.primary, 0.15)}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
    <radialGradient id="glTB" cx="50%" cy="25%" r="45%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.2)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gTB)"/>
  <rect width="${W}" height="${H}" fill="url(#glTB)"/>
  <line x1="${Math.round(W * 0.08)}" y1="${textZoneY + 12}" x2="${Math.round(W * 0.92)}" y2="${textZoneY + 12}" stroke="${hexAlpha('#ffffff', 0.18)}" stroke-width="1.5"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${subY}" font-size="34" font-weight="400" fill="${hexAlpha('#ffffff', 0.65)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.primary } };
}

// TEMPLATE 11 — SIDE TEXT LEFT
// Phone right-aligned, large centered text block on left half. Light/dark halves.
function tplSideTextLeft(p: Palette, headline: string, _subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const splitX = Math.round(W * 0.52);
  const phoneW = 510;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = splitX + Math.round(((W - splitX) - phoneW) / 2);
  const phoneY = Math.round((H - phoneH) / 2);

  const titleLines = wrapText(headline, 13);
  const titleSize = titleLines.length > 2 ? 96 : 116;
  const titleY = Math.round(H * 0.30);
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${splitX / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="${p.primary}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");
  const features = ["Simple & powerful", "Built for you", "Always in sync"];
  const featY = titleY + titleLines.length * titleSize * 1.08 + 56;
  const featSvg = features.map((f, i) => `
  <rect x="${Math.round(splitX * 0.12)}" y="${featY + i * 72 - 20}" width="${Math.round(splitX * 0.76)}" height="56" rx="14" fill="${hexAlpha(p.primary, 0.07)}"/>
  <text x="${splitX / 2}" y="${featY + i * 72 + 12}" font-size="28" font-weight="600" fill="${p.primary}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(f)}</text>`).join("\n");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="gSL" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.light}"/>
      <stop offset="100%" stop-color="white"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${p.dark}"/>
  <rect width="${splitX}" height="${H}" fill="url(#gSL)"/>
  <circle cx="${splitX / 2}" cy="${H * 0.78}" r="160" fill="${hexAlpha(p.primary, 0.06)}"/>
  ${titleSvg}
  ${featSvg}
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark } };
}

// TEMPLATE 12 — BUBBLE BG
// Dark bg with large translucent circles; phone centered, headline above.
function tplBubbleBg(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 780;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.33);

  const titleLines = wrapText(headline.toUpperCase(), 13);
  const titleSize = titleLines.length > 2 ? 96 : 116;
  const titleY = 200;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");
  const subY = titleY + titleLines.length * titleSize * 1.08 + 40;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="gBb1" cx="20%" cy="30%" r="60%">
      <stop offset="0%" stop-color="${hexAlpha(p.primary, 0.55)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
    <radialGradient id="gBb2" cx="80%" cy="70%" r="60%">
      <stop offset="0%" stop-color="${hexAlpha(p.secondary, 0.40)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${p.dark}"/>
  <rect width="${W}" height="${H}" fill="url(#gBb1)"/>
  <rect width="${W}" height="${H}" fill="url(#gBb2)"/>
  <circle cx="${Math.round(W * 0.88)}" cy="${Math.round(H * 0.10)}" r="220" fill="${hexAlpha(p.accent, 0.07)}"/>
  <circle cx="${Math.round(W * 0.10)}" cy="${Math.round(H * 0.70)}" r="190" fill="${hexAlpha(p.primary, 0.09)}"/>
  <circle cx="${Math.round(W * 0.75)}" cy="${Math.round(H * 0.85)}" r="140" fill="${hexAlpha(p.secondary, 0.08)}"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${subY}" font-size="34" font-weight="400" fill="${hexAlpha(p.accent, 0.85)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark } };
}

// TEMPLATE 13 — DIAGONAL SPLIT
// Canvas split diagonally: primary top-left, secondary bottom-right. Phone centered, text top.
function tplDiagSplit(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 780;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.30);
  const titleLines = wrapText(headline, 16);
  const titleSize = titleLines.length > 2 ? 94 : 112;
  const titleY = 170;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");
  const subY = titleY + titleLines.length * titleSize * 1.08 + 40;
  const diagPoly = `0,0 ${W},0 ${W},${Math.round(H * 0.55)} 0,${Math.round(H * 0.72)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="gDS1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${darkenHex(p.primary, 0.2)}"/>
    </linearGradient>
    <linearGradient id="gDS2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${darkenHex(p.secondary, 0.3)}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gDS2)"/>
  <polygon points="${diagPoly}" fill="url(#gDS1)"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${subY}" font-size="34" font-weight="400" fill="${hexAlpha('#ffffff', 0.72)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <ellipse cx="${W / 2}" cy="${phoneY + phoneH * 0.5}" rx="${Math.round(phoneW * 0.55)}" ry="42" fill="${hexAlpha('#000000', 0.18)}"/>
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.primary } };
}

// TEMPLATE 14 — PILL BADGES
// Dark gradient bg, phone center, 4 feature pill badges floating around it.
function tplPillBadges(p: Palette, headline: string, _subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 760;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round((H - phoneH) / 2) + 20;

  const titleLines = wrapText(headline, 18);
  const titleSize = titleLines.length > 2 ? 86 : 104;
  const titleY = 152;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");

  const pillData = [
    { x: 30, y: Math.round(H * 0.32), label: "✦ Smart", color: hexAlpha(p.primary, 0.85) },
    { x: 30, y: Math.round(H * 0.52), label: "✦ Fast", color: hexAlpha(p.secondary, 0.85) },
    { x: W - 220, y: Math.round(H * 0.32), label: "✦ Secure", color: hexAlpha(p.accent, 0.18) },
    { x: W - 220, y: Math.round(H * 0.52), label: "✦ Simple", color: hexAlpha(p.primary, 0.7) },
  ];
  const pillSvg = pillData.map(pill => `
  <rect x="${pill.x}" y="${pill.y}" width="180" height="52" rx="26" fill="${pill.color}"/>
  <text x="${pill.x + 90}" y="${pill.y + 34}" font-size="26" font-weight="700" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(pill.label)}</text>`).join("\n");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="gPB" cx="50%" cy="50%" r="65%">
      <stop offset="0%" stop-color="${hexAlpha(p.primary, 0.38)}"/>
      <stop offset="60%" stop-color="${hexAlpha(p.secondary, 0.14)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${p.dark}"/>
  <rect width="${W}" height="${H}" fill="url(#gPB)"/>
  ${titleSvg}
  ${pillSvg}
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark } };
}

// TEMPLATE 15 — GLASS CARD
// Gradient bg, frosted glass card sits in lower half, phone floats out of top of card.
function tplGlassCard(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 740;
  const phoneH = Math.round(phoneW / 0.462);
  const cardY = Math.round(H * 0.48);
  const cardH = H - cardY;
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = cardY - Math.round(phoneH * 0.58);

  const titleLines = wrapText(headline, 17);
  const titleSize = titleLines.length > 2 ? 92 : 110;
  const titleY = Math.round(H * 0.14);
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");
  const subCardY = cardY + Math.round(cardH * 0.62);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="gGC" x1="0.15" y1="0" x2="0.85" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="50%" stop-color="${darkenHex(p.secondary, 0.15)}"/>
      <stop offset="100%" stop-color="${p.dark}"/>
    </linearGradient>
    <filter id="blurGC" x="-5%" y="-5%" width="110%" height="110%">
      <feGaussianBlur stdDeviation="28"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gGC)"/>
  <circle cx="${Math.round(W * 0.25)}" cy="${Math.round(H * 0.20)}" r="260" fill="${hexAlpha(p.accent, 0.14)}"/>
  <circle cx="${Math.round(W * 0.80)}" cy="${Math.round(H * 0.35)}" r="200" fill="${hexAlpha(p.secondary, 0.15)}"/>
  <!-- glass blur background -->
  <rect x="0" y="${cardY}" width="${W}" height="${cardH}" rx="40" fill="${hexAlpha('#ffffff', 0.09)}" filter="url(#blurGC)"/>
  <!-- glass card -->
  <rect x="0" y="${cardY}" width="${W}" height="${cardH}" rx="40" fill="${hexAlpha('#ffffff', 0.12)}" stroke="${hexAlpha('#ffffff', 0.22)}" stroke-width="1.5"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${subCardY}" font-size="36" font-weight="500" fill="${hexAlpha('#ffffff', 0.80)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.primary } };
}

// TEMPLATE 16 — DUO SIDE BY SIDE
// Two phones side by side (no tilt), equal size, different screenshots. Text at top.
function tplDuoSideBySide(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const gap = 42;
  const sideMargin = 30;
  const phoneW = Math.round((W - sideMargin * 2 - gap) / 2);  // ~570px
  const phoneH = Math.round(phoneW / 0.462);                   // ~1234px
  const phoneY = Math.round(H * 0.26);
  const phone1X = sideMargin;
  const phone2X = sideMargin + phoneW + gap;

  const titleLines = wrapText(headline, 22);
  const titleSize = titleLines.length > 2 ? 84 : 100;
  const titleY = Math.round(H * 0.11);
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");
  const subY = titleY + titleLines.length * titleSize * 1.08 + 36;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="gSBS" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="50%" stop-color="${darkenHex(p.secondary, 0.1)}"/>
      <stop offset="100%" stop-color="${p.dark}"/>
    </linearGradient>
    <radialGradient id="glSBS" cx="50%" cy="55%" r="48%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.15)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gSBS)"/>
  <rect width="${W}" height="${H}" fill="url(#glSBS)"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${subY}" font-size="34" font-weight="400" fill="${hexAlpha('#ffffff', 0.72)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <!-- Separator between phones -->
  <rect x="${phone1X + phoneW + Math.round(gap / 2) - 1}" y="${phoneY + Math.round(phoneH * 0.15)}" width="2" height="${Math.round(phoneH * 0.7)}" rx="1" fill="${hexAlpha('#ffffff', 0.12)}"/>
</svg>`;
  return {
    svg,
    phone: { x: phone1X, y: phoneY, w: phoneW, h: phoneH, bgHex: p.primary },
    secondPhone: { x: phone2X, y: phoneY, w: phoneW, h: phoneH, bgHex: p.primary },
  };
}

// TEMPLATE 17 — EDITORIAL
// Deep navy, massive left-aligned single-word hero, coloured second line, phone below.
// Inspired by minimal editorial app stores (one bold keyword per screen).
function tplEditorial(p: Palette, headline: string, _subline: string, category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 740;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.42);
  const leftPad = 88;

  const words = headline.toUpperCase().split(" ");
  const word1 = words[0] ?? "APP";
  const word2 = words.slice(1, 3).join(" ");
  const heroSize = word1.length > 8 ? 160 : 200;
  const heroY = Math.round(H * 0.26);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="gEd" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stop-color="#0d1422"/>
      <stop offset="100%" stop-color="#060810"/>
    </linearGradient>
    <clipPath id="cpEd"><rect width="${W}" height="${H}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gEd)" clip-path="url(#cpEd)"/>
  <rect x="${leftPad}" y="${Math.round(H * 0.105)}" width="72" height="6" rx="3" fill="${p.primary}"/>
  <text x="${leftPad}" y="${Math.round(H * 0.105) + 56}" font-size="22" font-weight="700" fill="${hexAlpha('#ffffff', 0.30)}" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="6" clip-path="url(#cpEd)">${esc(category.toUpperCase())}</text>
  <text x="${leftPad}" y="${heroY}" font-size="${heroSize}" font-weight="900" fill="white" text-anchor="start" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-6" clip-path="url(#cpEd)">${esc(word1)}</text>
  ${word2 ? `<text x="${leftPad}" y="${heroY + heroSize * 1.0}" font-size="${Math.round(heroSize * 0.62)}" font-weight="900" fill="${p.primary}" text-anchor="start" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3" clip-path="url(#cpEd)">${esc(word2)}.</text>` : `<text x="${leftPad + Math.round(word1.length * heroSize * 0.50)}" y="${heroY}" font-size="${heroSize}" font-weight="900" fill="${p.primary}" text-anchor="start" font-family="'Helvetica Neue',Arial,sans-serif" clip-path="url(#cpEd)">.</text>`}
  <circle cx="${W / 2}" cy="${phoneY + phoneH * 0.55}" r="380" fill="${hexAlpha(p.primary, 0.055)}" clip-path="url(#cpEd)"/>
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: '#08101e' } };
}

// TEMPLATE 18 — MINIMAL HERO
// True black bg, phone dead-center, 2-word small-caps label above, ultra-clean.
// Inspired by fitness/premium app store aesthetics (FitForge, etc.)
function tplMinimalHero(p: Palette, headline: string, _subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 800;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.32);

  const labelWords = headline.toUpperCase().split(" ").slice(0, 3).join(" ");
  const labelSize = labelWords.length > 16 ? 44 : 52;
  const labelY = Math.round(H * 0.18);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="gMH" cx="50%" cy="55%" r="55%">
      <stop offset="0%" stop-color="${hexAlpha(p.primary, 0.18)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
    <clipPath id="cpMH"><rect width="${W}" height="${H}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="#070809"/>
  <rect width="${W}" height="${H}" fill="url(#gMH)"/>
  <!-- accent bar -->
  <rect x="${Math.round((W - 60) / 2)}" y="${labelY - 56}" width="60" height="5" rx="2.5" fill="${p.primary}"/>
  <!-- label -->
  <text x="${W / 2}" y="${labelY}" font-size="${labelSize}" font-weight="800" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="4" clip-path="url(#cpMH)">${esc(labelWords)}</text>
  <!-- thin rule -->
  <rect x="${Math.round(W * 0.28)}" y="${labelY + 28}" width="${Math.round(W * 0.44)}" height="1.5" rx="0.75" fill="${hexAlpha('#ffffff', 0.12)}"/>
  <!-- ground glow -->
  <ellipse cx="${W / 2}" cy="${phoneY + phoneH + 20}" rx="${Math.round(phoneW * 0.52)}" ry="38" fill="${hexAlpha(p.primary, 0.22)}" clip-path="url(#cpMH)"/>
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: '#070809' } };
}

// TEMPLATE 19 — BOLD STACKED
// Dark bg, giant stacked all-caps text fills top 40% with one accent word, phone in lower half.
// Inspired by document-scanner / utility app screenshot styles.
function tplBoldStacked(p: Palette, headline: string, _subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 680;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.47);

  const words = headline.toUpperCase().split(" ");
  // Pair into lines of ~2 words each, 4 lines max
  const lineChunks: string[] = [];
  let buf = "";
  for (const w of words) {
    if (buf && (buf + " " + w).length > 10) { lineChunks.push(buf); buf = w; }
    else { buf = buf ? buf + " " + w : w; }
    if (lineChunks.length >= 3) { buf = words.slice(words.indexOf(w)).join(" "); break; }
  }
  if (buf) lineChunks.push(buf);
  const stackLines = lineChunks.slice(0, 4);
  const stackSize = 148;
  const stackStartY = Math.round(H * 0.13) + stackSize;
  // Accent: colour the last line in primary
  const stackSvg = stackLines.map((l, i) => {
    const isAccent = i === stackLines.length - 1 && stackLines.length > 1;
    const fill = isAccent ? p.primary : "white";
    return `<text x="${W / 2}" y="${stackStartY + i * stackSize * 1.05}" font-size="${stackSize}" font-weight="900" fill="${fill}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-4">${esc(l)}</text>`;
  }).join("\n");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <clipPath id="cpBS"><rect width="${W}" height="${H}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="${darkenHex(p.dark, 0.2)}"/>
  <!-- dot-grid texture -->
  ${Array.from({ length: 8 }, (_, row) => Array.from({ length: 6 }, (_, col) =>
    `<circle cx="${Math.round(col * W / 5 + W / 10)}" cy="${Math.round(row * H / 7 + H / 14)}" r="3" fill="${hexAlpha('#ffffff', 0.03)}"/>`
  ).join("")).join("")}
  ${stackSvg}
  <rect x="${Math.round(W * 0.06)}" y="${stackStartY + stackLines.length * stackSize * 1.05 + 8}" width="${Math.round(W * 0.88)}" height="2" rx="1" fill="${hexAlpha(p.primary, 0.35)}" clip-path="url(#cpBS)"/>
  <ellipse cx="${W / 2}" cy="${phoneY + phoneH * 0.5}" rx="350" ry="280" fill="${hexAlpha(p.primary, 0.07)}" clip-path="url(#cpBS)"/>
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark } };
}

// TEMPLATE 20 — SOFT FLOAT
// Light cream/white background, phone floating with drop shadow, dark-colour headline above.
// Inspired by iOS-native light-mode screenshot aesthetics (warm, approachable, consumer apps).
function tplSoftFloat(p: Palette, headline: string, _subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 760;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.30);

  const titleLines = wrapText(headline, 16);
  const titleSize = titleLines.length > 2 ? 96 : 118;
  const titleY = Math.round(H * 0.13) + titleSize;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.08}" font-size="${titleSize}" font-weight="900" fill="${darkenHex(p.primary, 0.15)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-3">${esc(l)}</text>`
  ).join("\n");

  const subY = titleY + titleLines.length * titleSize * 1.08 + 30;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="gSF" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="${lightenHex(p.light, 0.55)}"/>
      <stop offset="100%" stop-color="white"/>
    </linearGradient>
    <radialGradient id="blob1SF" cx="20%" cy="30%" r="45%">
      <stop offset="0%" stop-color="${hexAlpha(p.primary, 0.10)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
    <radialGradient id="blob2SF" cx="85%" cy="65%" r="40%">
      <stop offset="0%" stop-color="${hexAlpha(p.secondary, 0.08)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
    <filter id="shadowSF" x="-10%" y="-5%" width="120%" height="115%">
      <feDropShadow dx="0" dy="32" stdDeviation="48" flood-color="${hexAlpha(p.primary, 0.20)}"/>
    </filter>
    <clipPath id="cpSF"><rect width="${W}" height="${H}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gSF)"/>
  <rect width="${W}" height="${H}" fill="url(#blob1SF)"/>
  <rect width="${W}" height="${H}" fill="url(#blob2SF)"/>
  <!-- phone shadow -->
  <ellipse cx="${W / 2}" cy="${phoneY + phoneH + 40}" rx="${Math.round(phoneW * 0.45)}" ry="48" fill="${hexAlpha(p.primary, 0.12)}" clip-path="url(#cpSF)"/>
  ${titleSvg}
  <!-- small pill row -->
  <rect x="${Math.round((W - 260) / 2)}" y="${subY}" width="260" height="52" rx="26" fill="${hexAlpha(p.primary, 0.10)}"/>
  <text x="${W / 2}" y="${subY + 34}" font-size="26" font-weight="700" fill="${darkenHex(p.primary, 0.1)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="1">✦ Free to download</text>
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: 'white' } };
}

// TEMPLATE 21 — COLOR BLOCK
// Solid bold primary-colour background, large phone centred, minimal caps label top.
// Inspired by premium editorial brands (Elevate property app, etc.) — one solid colour, let the app speak.
function tplColorBlock(p: Palette, headline: string, _subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 820;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.27);

  const labelWords = headline.toUpperCase().split(" ").slice(0, 4).join(" ");
  const labelLines = wrapText(labelWords, 16);
  const labelSize = 78;
  const labelY = Math.round(H * 0.10) + labelSize;
  const labelSvg = labelLines.map((l, i) =>
    `<text x="${W / 2}" y="${labelY + i * labelSize * 1.1}" font-size="${labelSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="2">${esc(l)}</text>`
  ).join("\n");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="gCB" x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0%" stop-color="${darkenHex(p.primary, 0.08)}"/>
      <stop offset="100%" stop-color="${darkenHex(p.secondary, 0.12)}"/>
    </linearGradient>
    <clipPath id="cpCB"><rect width="${W}" height="${H}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#gCB)"/>
  <!-- subtle noise circles -->
  <circle cx="${Math.round(W * 0.85)}" cy="${Math.round(H * 0.08)}" r="280" fill="${hexAlpha('#ffffff', 0.05)}" clip-path="url(#cpCB)"/>
  <circle cx="${Math.round(W * 0.10)}" cy="${Math.round(H * 0.88)}" r="220" fill="${hexAlpha('#000000', 0.08)}" clip-path="url(#cpCB)"/>
  <!-- thin top border accent -->
  <rect x="0" y="0" width="${W}" height="8" fill="${hexAlpha('#ffffff', 0.15)}" clip-path="url(#cpCB)"/>
  ${labelSvg}
  <!-- rule below label -->
  <rect x="${Math.round(W * 0.35)}" y="${labelY + labelLines.length * labelSize * 1.1 + 14}" width="${Math.round(W * 0.30)}" height="3" rx="1.5" fill="${hexAlpha('#ffffff', 0.30)}" clip-path="url(#cpCB)"/>
</svg>`;
  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.primary } };
}

const TEMPLATES = [
  tplCinematic,      // 0  gradient, giant word hero, phone bottom
  tplSideTextLeft,   // 1  white left text + features, dark right
  tplDarkGlow,       // 2  near-black, radial glow, phone center
  tplFloatCard,      // 3  white bg, elevated card, pill badges
  tplBoldBand,       // 4  gradient band top, white bottom, phone crossing
  tplDiagSplit,      // 5  diagonal two-color split, phone centered
  tplNeon,           // 6  dark, neon accent headline, glow
  tplTiltRight,      // 7  phone tilted right, text right (iPhone AR preserved)
  tplDuoPhone,       // 8  two tilted phones, front+back (different screenshots)
  tplTopPhoneBottom, // 9  phone fills top, bold text at bottom
  tplSplitBold,      // 10 left gradient + bullets, right dark
  tplBubbleBg,       // 11 dark bg with big circle blobs
  tplTiltLeft,       // 12 phone tilted left, text left (iPhone AR preserved)
  tplFullColor,      // 13 solid gradient, caption below phone
  tplPillBadges,     // 14 dark, floating feature pill badges
  tplGlassCard,      // 15 frosted glass card, phone floats above
  tplDuoSideBySide,  // 16 two phones side by side (different screenshots)
  tplEditorial,      // 17 deep navy, left-aligned single-word hero
  tplMinimalHero,    // 18 true black, phone centered, small-caps label
  tplBoldStacked,    // 19 giant stacked text top, phone lower half
  tplSoftFloat,      // 20 light/cream bg, phone with drop shadow
  tplColorBlock,     // 21 solid primary color, large phone, minimal text
];

export const TEMPLATE_NAMES: string[] = [
  "Cinematic",     // 0
  "Side Text",     // 1
  "Dark Glow",     // 2
  "Float Card",    // 3
  "Bold Band",     // 4
  "Diagonal",      // 5
  "Neon",          // 6
  "Tilt Right",    // 7
  "Duo Phone",     // 8
  "Top Bottom",    // 9
  "Split Bold",    // 10
  "Bubble Bg",     // 11
  "Tilt Left",     // 12
  "Full Color",    // 13
  "Pill Badges",   // 14
  "Glass Card",    // 15
  "Duo Side",      // 16
  "Editorial",     // 17
  "Minimal Hero",  // 18
  "Bold Stacked",  // 19
  "Soft Float",    // 20
  "Color Block",   // 21
];

// ─── Style Packs ─────────────────────────────────────────────────────────────
// A style pack is a curated sequence of template indices — one per screenshot.
// Rather than repeating one template, each screenshot in a pack uses a different
// layout, creating a beautiful varied set that flows together visually.

export interface StylePack {
  name: string;
  description: string;
  sequence: number[]; // template index for each screenshot position (wraps if >10)
}

export const STYLE_PACKS: StylePack[] = [
  {
    name: "Showcase",
    description: "Varied phone layouts — cinematic hero, duo phone, tilt, glass",
    sequence: [0, 3, 7, 8, 15, 4, 9, 12, 1, 14],
  },
  {
    name: "Editorial",
    description: "Magazine-style minimal — bold word, stacked text, color block",
    sequence: [17, 19, 21, 18, 17, 21, 19, 18, 17, 21],
  },
  {
    name: "Bold & Colorful",
    description: "High-impact layouts — full color, neon, split, diagonal",
    sequence: [13, 6, 10, 5, 16, 11, 2, 4, 7, 12],
  },
  {
    name: "Clean & Light",
    description: "Elegant, approachable — soft float, float card, side text",
    sequence: [20, 3, 1, 15, 20, 9, 3, 14, 1, 20],
  },
  {
    name: "Dynamic Angles",
    description: "Tilted devices and kinetic energy throughout",
    sequence: [7, 12, 8, 5, 16, 7, 12, 8, 5, 16],
  },
  {
    name: "Minimal Dark",
    description: "Ultra-clean dark — minimal hero, dark glow, editorial",
    sequence: [18, 2, 17, 6, 18, 2, 19, 17, 6, 18],
  },
];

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
// Realistic iPhone 15 Pro-style housing: metallic side rail, screen cutout via
// even-odd fill, Dynamic Island, volume/power buttons, specular highlights.

function buildPhoneFrameSvg(
  px: number, py: number, pw: number, ph: number, cw: number, ch: number,
  tiltTransform?: string,
): string {
  // Bezel sizes — px,py,pw,ph is the SCREEN area; housing extends outward
  const sB = Math.round(pw * 0.048);      // side bezel width
  const tB = Math.round(pw * 0.118);      // top bezel (Dynamic Island area)
  const bB = Math.round(pw * 0.065);      // bottom bezel (home indicator)

  const hx = px - sB, hy = py - tB;
  const hw = pw + sB * 2, hh = ph + tB + bB;
  const hrx = Math.round(hw * 0.115);     // housing corner radius (iPhone 15 style)
  const srx = Math.round(pw * 0.064);     // screen corner radius

  const sid = `fr${Math.abs(px)}x${Math.abs(py)}`;

  // Helper: SVG path for a rounded rect (clockwise)
  const rrp = (x: number, y: number, w: number, h: number, r: number): string =>
    `M${x+r},${y} h${w-2*r} a${r},${r},0,0,1,${r},${r} v${h-2*r} a${r},${r},0,0,1,-${r},${r} h${-(w-2*r)} a${r},${r},0,0,1,-${r},-${r} v${-(h-2*r)} a${r},${r},0,0,1,${r},-${r}z`;

  // Dynamic Island (sits inside screen area, top center)
  const diW = Math.round(pw * 0.285), diH = Math.round(pw * 0.038);
  const diRx = Math.round(diH / 2);
  const diX = px + Math.round((pw - diW) / 2);
  const diY = py + Math.round(pw * 0.032);

  // Home indicator (bottom bezel)
  const hiW = Math.round(pw * 0.32), hiH = Math.max(5, Math.round(pw * 0.0045));
  const hiRx = Math.round(hiH / 2);
  const hiX = px + Math.round((pw - hiW) / 2);
  const hiY = py + ph + Math.round(bB * 0.54);

  // Side buttons (protrude outward from housing)
  const btnW = Math.round(sB * 0.52);
  const btnH = Math.round(hh * 0.066);
  const silH = Math.round(hh * 0.026);
  const lX = hx - btnW + 2;                             // left side
  const silY = hy + Math.round(hh * 0.128);
  const volUY = hy + Math.round(hh * 0.220);
  const volDY = volUY + btnH + Math.round(hh * 0.028);
  const rX = hx + hw - 2;                               // right side
  const pwrH = Math.round(hh * 0.098);
  const pwrY = hy + Math.round(hh * 0.215);

  const defs = `
    <linearGradient id="${sid}mg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%"   stop-color="#3d3d3f"/>
      <stop offset="10%"  stop-color="#2a2a2c"/>
      <stop offset="48%"  stop-color="#1a1a1c"/>
      <stop offset="90%"  stop-color="#2a2a2c"/>
      <stop offset="100%" stop-color="#3d3d3f"/>
    </linearGradient>
    <linearGradient id="${sid}mv" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%"   stop-color="rgba(255,255,255,0.14)"/>
      <stop offset="28%"  stop-color="rgba(255,255,255,0.03)"/>
      <stop offset="72%"  stop-color="rgba(0,0,0,0.06)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.22)"/>
    </linearGradient>
    <radialGradient id="${sid}sv" cx="50%" cy="50%" r="68%" gradientUnits="objectBoundingBox">
      <stop offset="76%" stop-color="rgba(0,0,0,0)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.42)"/>
    </radialGradient>
    <radialGradient id="${sid}gl" cx="0%" cy="0%" r="100%" gradientUnits="objectBoundingBox">
      <stop offset="0%"   stop-color="rgba(255,255,255,0.13)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
    </radialGradient>
    <linearGradient id="${sid}btn" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%"   stop-color="#2e2e30"/>
      <stop offset="50%"  stop-color="#3a3a3c"/>
      <stop offset="100%" stop-color="#2e2e30"/>
    </linearGradient>
    <filter id="${sid}drop" x="-28%" y="-14%" width="156%" height="140%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="32" result="blur"/>
      <feOffset dx="0" dy="36" result="off"/>
      <feFlood flood-color="rgba(0,0,0,0.58)" result="clr"/>
      <feComposite in="clr" in2="off" operator="in" result="shad"/>
      <feMerge><feMergeNode in="shad"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`;

  const els = `
  <!-- Drop shadow ghost -->
  <path d="${rrp(hx, hy, hw, hh, hrx)}" fill="rgba(0,0,0,0.0)" filter="url(#${sid}drop)"/>

  <!-- Housing body: even-odd donut (housing path + screen path = punch-out) -->
  <path d="${rrp(hx, hy, hw, hh, hrx)} ${rrp(px, py, pw, ph, srx)}" fill-rule="evenodd" fill="url(#${sid}mg)"/>
  <!-- Vertical shading overlay on housing -->
  <path d="${rrp(hx, hy, hw, hh, hrx)} ${rrp(px, py, pw, ph, srx)}" fill-rule="evenodd" fill="url(#${sid}mv)"/>

  <!-- Outer housing rim highlight -->
  <rect x="${hx}" y="${hy}" width="${hw}" height="${hh}" rx="${hrx}" ry="${hrx}"
        fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.8"/>
  <!-- Inner housing rim shadow -->
  <rect x="${hx+2}" y="${hy+2}" width="${hw-4}" height="${hh-4}" rx="${hrx-1}" ry="${hrx-1}"
        fill="none" stroke="rgba(0,0,0,0.38)" stroke-width="1.5"/>

  <!-- Screen edge inner shadow -->
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${srx}" ry="${srx}"
        fill="none" stroke="rgba(0,0,0,0.62)" stroke-width="3"/>
  <!-- Screen vignette (edges slightly darker) -->
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${srx}" ry="${srx}"
        fill="url(#${sid}sv)"/>
  <!-- Screen glass highlight (top-left shimmer) -->
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${srx}" ry="${srx}"
        fill="url(#${sid}gl)"/>

  <!-- Dynamic Island -->
  <rect x="${diX}" y="${diY}" width="${diW}" height="${diH}" rx="${diRx}" ry="${diRx}"
        fill="#000000"/>
  <rect x="${diX + Math.round(diW*0.22)}" y="${diY + 2}" width="${Math.round(diW*0.3)}"
        height="${Math.round(diH*0.3)}" rx="2" fill="rgba(255,255,255,0.15)"/>

  <!-- Home indicator bar -->
  <rect x="${hiX}" y="${hiY}" width="${hiW}" height="${hiH}" rx="${hiRx}" ry="${hiRx}"
        fill="rgba(255,255,255,0.48)"/>

  <!-- Silent switch (left) -->
  <rect x="${lX}" y="${silY}" width="${btnW}" height="${silH}" rx="2" fill="url(#${sid}btn)"/>
  <rect x="${lX}" y="${silY}" width="${btnW}" height="${silH}" rx="2" fill="none"
        stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
  <!-- Volume up (left) -->
  <rect x="${lX}" y="${volUY}" width="${btnW}" height="${btnH}" rx="2" fill="url(#${sid}btn)"/>
  <rect x="${lX}" y="${volUY}" width="${btnW}" height="${btnH}" rx="2" fill="none"
        stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
  <!-- Volume down (left) -->
  <rect x="${lX}" y="${volDY}" width="${btnW}" height="${btnH}" rx="2" fill="url(#${sid}btn)"/>
  <rect x="${lX}" y="${volDY}" width="${btnW}" height="${btnH}" rx="2" fill="none"
        stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
  <!-- Power button (right) -->
  <rect x="${rX}" y="${pwrY}" width="${btnW}" height="${pwrH}" rx="2" fill="url(#${sid}btn)"/>
  <rect x="${rX}" y="${pwrY}" width="${btnW}" height="${pwrH}" rx="2" fill="none"
        stroke="rgba(255,255,255,0.12)" stroke-width="1"/>`;

  const inner = tiltTransform ? `<g transform="${tiltTransform}">${els}</g>` : els;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}">
  <defs>${defs}
  </defs>${inner}
</svg>`;
}

// ─── 3D-Tilt helper: returns an SVG matrix transform string for Y-axis perspective tilt ──
// Balanced values: noticeable depth without hexagonal distortion from extreme shear.
function matrixTilt(px: number, py: number, pw: number, ph: number, dir: "left" | "right"): string {
  const sx = 0.87;
  const shearX = dir === "right" ? 0.10 : -0.10;
  const shearY = dir === "right" ? -0.03 : 0.03;
  const sy = 0.97;
  const cx = px + pw / 2;
  const cy = py + ph / 2;
  const tx = cx - sx * cx - shearX * cy;
  const ty = cy - shearY * cx - sy * cy;
  return `matrix(${sx},${shearY},${shearX},${sy},${tx.toFixed(1)},${ty.toFixed(1)})`;
}

// ─── Stitch composer ─────────────────────────────────────────────────────
// Clean gallery style: gradient bg, large centered phone frame, premium caption below.

export const STITCH_CANVAS_W = 1242;
export const STITCH_CANVAS_H = 2688;

// buildStitchFrameSvg — delegates to the shared realistic iPhone frame builder.
// px,py,pw,ph are the SCREEN area; housing is computed outward from those bounds.
function buildStitchFrameSvg(cw: number, ch: number, px: number, py: number, pw: number, ph: number): string {
  return buildPhoneFrameSvg(px, py, pw, ph, cw, ch);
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

  // Screen area dimensions — buildPhoneFrameSvg will add housing outward from these.
  // Use ~77% of canvas width so the housing (+ side buttons) fits within CW.
  const screenW = Math.round(CW * 0.77);   // ≈ 956px
  const screenH = Math.round(screenW / 0.462);

  // Top bezel height (matching formula in buildPhoneFrameSvg)
  const topBezelH = Math.round(screenW * 0.118);
  // Position screen so housing top sits at ~30px from canvas top
  const screenX = Math.round((CW - screenW) / 2);
  const screenY = topBezelH + 30;

  // Bottom of housing = screenY + screenH + botBezel; caption starts below that
  const botBezelH = Math.round(screenW * 0.065);
  const captionAreaY = screenY + screenH + botBezelH + 24;

  const results: ComposedScreenshot[] = [];

  for (let i = 0; i < Math.min(screenshots.length, 10); i++) {
    const { url, title } = screenshots[i];
    try {
      const captionText = captions?.[i] ?? title;
      // Use AI caption even for screenshot 0; fall back to appTitle if absent
      const caption = captionText !== title ? captionText : (i === 0 ? appTitle : captionText);

      const bgSvg = buildStitchBackgroundSvg(CW, CH, palette, caption, captionAreaY);
      const bgBuf = await sharp(Buffer.from(bgSvg)).png().toBuffer();

      const bg = hexToRgb(palette.primary);
      const baseCanvas = sharp({
        create: { width: CW, height: CH, channels: 4, background: { r: bg.r, g: bg.g, b: bg.b, alpha: 1 } },
      });

      const layers: sharp.OverlayOptions[] = [{ input: bgBuf, left: 0, top: 0 }];

      const mockupRaw = await fetchImageBuffer(url);
      if (mockupRaw) {
        const scrRx = Math.round(screenW * 0.064);
        const resized = await sharp(mockupRaw)
          .resize(screenW, screenH, { fit: "cover", position: "top" })
          .png()
          .toBuffer();

        const clipMask = Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${screenW}" height="${screenH}">
            <rect width="${screenW}" height="${screenH}" rx="${scrRx}" ry="${scrRx}" fill="white"/>
          </svg>`
        );
        const clipped = await sharp(resized)
          .composite([{ input: clipMask, blend: "dest-in" }])
          .png()
          .toBuffer();

        layers.push({ input: clipped, left: screenX, top: screenY });
      }

      // Use the full realistic iPhone frame (housing extends outward from screen bounds)
      const frameSvg = buildStitchFrameSvg(CW, CH, screenX, screenY, screenW, screenH);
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

  // Resize to fill screen area (cover = crop to fill, no letterbox)
  const resized = await sharp(mockupRaw)
    .resize(phone.w, phone.h, { fit: "cover", position: "top" })
    .png()
    .toBuffer();

  // Clip screenshot to rounded screen corners
  const scrRx = Math.round(phone.w * 0.064);
  const clipMask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${phone.w}" height="${phone.h}">
      <rect width="${phone.w}" height="${phone.h}" rx="${scrRx}" ry="${scrRx}" fill="white"/>
    </svg>`
  );
  const clipped = await sharp(resized)
    .composite([{ input: clipMask, blend: "dest-in" }])
    .png()
    .toBuffer();

  const clampedLeft = Math.max(0, Math.min(phone.x, CANVAS_W - 1));
  const clampedTop = Math.max(0, Math.min(phone.y, CANVAS_H - 1));

  if (tiltDir) {
    const transform = matrixTilt(phone.x, phone.y, phone.w, phone.h, tiltDir);
    const tiltSvg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${CANVAS_W}" height="${CANVAS_H}">
      <image href="data:image/png;base64,${clipped.toString("base64")}" x="${phone.x}" y="${phone.y}" width="${phone.w}" height="${phone.h}" transform="${transform}"/>
    </svg>`;
    const tiltBuf = await sharp(Buffer.from(tiltSvg)).png().toBuffer();
    layers.push({ input: tiltBuf, left: 0, top: 0 });
  } else {
    layers.push({ input: clipped, left: clampedLeft, top: clampedTop });
  }
}

export async function composeScreenshots(
  screenshots: ScreenshotInput[],
  appTitle: string,
  appSubtitle: string,
  category: string,
  captions?: string[],
  packIndex?: number,
): Promise<ComposedScreenshot[]> {
  const palette = getPaletteForScreens(screenshots, category);
  const results: ComposedScreenshot[] = [];
  const n = Math.min(screenshots.length, 10);

  // Resolve the template sequence for this pack
  const pack = packIndex !== undefined ? STYLE_PACKS[packIndex % STYLE_PACKS.length] : null;

  for (let i = 0; i < n; i++) {
    const { url, title } = screenshots[i];
    // Next screenshot URL for dual-phone layouts (wraps around)
    const nextUrl = screenshots[(i + 1) % screenshots.length].url;

    try {
      const captionText = captions?.[i];
      // AI captions take priority even on screenshot 0 — they're premium marketing copy,
      // not the app name. Only fall back to appTitle if no caption was generated.
      const headline = captionText ?? (i === 0 ? appTitle : title);
      const subline = i === 0 ? appSubtitle : "";

      // If a pack is selected, use its curated sequence; otherwise classic rotation
      const tplIdx = pack
        ? pack.sequence[i % pack.sequence.length] % TEMPLATES.length
        : i % TEMPLATES.length;
      const tpl = TEMPLATES[tplIdx](palette, headline, subline, category);
      const { svg, phone, secondPhone, phoneTilt, secondPhoneTilt } = tpl;

      const svgBuf = await sharp(Buffer.from(svg)).png().toBuffer();

      const bg = hexToRgb(phone.bgHex);
      const baseCanvas = sharp({
        create: { width: CANVAS_W, height: CANVAS_H, channels: 4, background: { r: bg.r, g: bg.g, b: bg.b, alpha: 1 } },
      });

      const layers: sharp.OverlayOptions[] = [{ input: svgBuf, left: 0, top: 0 }];

      if (secondPhone) {
        // ── Dual-phone layout ──────────────────────────────────────────────
        // Render second phone FIRST (it goes behind the primary phone)
        const secondTilt = secondPhoneTilt
          ? matrixTilt(secondPhone.x, secondPhone.y, secondPhone.w, secondPhone.h, secondPhoneTilt)
          : undefined;
        await compositePhone(nextUrl, secondPhone, layers, secondPhoneTilt);
        const secondFrameSvg = buildPhoneFrameSvg(
          secondPhone.x, secondPhone.y, secondPhone.w, secondPhone.h, CANVAS_W, CANVAS_H, secondTilt
        );
        const secondFrameBuf = await sharp(Buffer.from(secondFrameSvg)).png().toBuffer();
        layers.push({ input: secondFrameBuf, left: 0, top: 0 });

        // Render primary phone on top
        const primaryTilt = phoneTilt
          ? matrixTilt(phone.x, phone.y, phone.w, phone.h, phoneTilt)
          : undefined;
        await compositePhone(url, phone, layers, phoneTilt);
        const primaryFrameSvg = buildPhoneFrameSvg(
          phone.x, phone.y, phone.w, phone.h, CANVAS_W, CANVAS_H, primaryTilt
        );
        const primaryFrameBuf = await sharp(Buffer.from(primaryFrameSvg)).png().toBuffer();
        layers.push({ input: primaryFrameBuf, left: 0, top: 0 });
      } else {
        // ── Single-phone layout ───────────────────────────────────────────
        const tiltTransform = phoneTilt
          ? matrixTilt(phone.x, phone.y, phone.w, phone.h, phoneTilt)
          : undefined;
        await compositePhone(url, phone, layers, phoneTilt);
        const frameSvg = buildPhoneFrameSvg(
          phone.x, phone.y, phone.w, phone.h, CANVAS_W, CANVAS_H, tiltTransform
        );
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
