import sharp from "sharp";
import { createHash } from "crypto";

export interface ScreenshotInput {
  url: string;
  title: string;
  section?: string;
}

export interface ComposedScreenshot {
  buffer: Buffer;
  md5: string;
  fileName: string;
  fileSize: number;
}

// iPhone 6.5" Display — required ASC dimensions
export const CANVAS_W = 1242;
export const CANVAS_H = 2688;

// ─── Color palette per category ───────────────────────────────────────────

interface Palette {
  primary: string;
  secondary: string;
  accent: string;
  dark: string;
  light: string;
}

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

function svgText(
  text: string,
  x: number,
  y: number,
  opts: { size: number; weight?: string; fill?: string; anchor?: string; spacing?: number; maxChars?: number; lineH?: number },
): string {
  const { size, weight = "700", fill = "white", anchor = "middle", spacing = 0, maxChars = 24, lineH = size * 1.2 } = opts;
  const lines = wrapText(text, maxChars);
  const font = `'Helvetica Neue', Arial, sans-serif`;
  return lines
    .map((line, i) => {
      const yy = y + i * lineH;
      return `<text x="${x}" y="${yy}" font-size="${size}" font-weight="${weight}" fill="${esc(fill)}" text-anchor="${anchor}" font-family="${font}" letter-spacing="${spacing}">${esc(line)}</text>`;
    })
    .join("\n");
}

// hex to rgba string
function hexAlpha(hex: string, a: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// ─── Template definitions ──────────────────────────────────────────────────
// Each template returns an SVG string + phone placement config.

interface PhoneRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  bgHex: string; // fill behind phone when using contain fit
}

interface Template {
  svg: string;
  phone: PhoneRegion;
}

// TEMPLATE 0 — HERO GRADIENT
// Full diagonal gradient, large centered headline, phone bottom 58%
function tplHero(p: Palette, headline: string, subline: string, category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneY = Math.round(H * 0.4);
  const phoneH = H - phoneY - 80;
  const phoneW = Math.round(phoneH * 0.462);
  const phoneX = Math.round((W - phoneW) / 2);

  const titleLines = wrapText(headline.toUpperCase(), 18);
  const titleSize = titleLines.length > 2 ? 88 : 102;
  const titleY = 260;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.12}" font-size="${titleSize}" font-weight="800" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-2">${esc(l)}</text>`
  ).join("\n");

  const badgeY = 170;
  const subY = titleY + titleLines.length * titleSize * 1.12 + 44;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g0" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.18)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g0)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <ellipse cx="160" cy="200" rx="320" ry="200" fill="${hexAlpha("#ffffff", 0.05)}"/>
  <ellipse cx="${W - 80}" cy="${H * 0.38}" rx="260" ry="180" fill="${hexAlpha("#ffffff", 0.04)}"/>
  <rect x="${W / 2 - 80}" y="${badgeY - 22}" width="160" height="34" rx="17" fill="${hexAlpha("#ffffff", 0.18)}"/>
  <text x="${W / 2}" y="${badgeY}" font-size="18" font-weight="600" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="4">${esc(category.toUpperCase())}</text>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${subY}" font-size="38" font-weight="400" fill="${hexAlpha("#ffffff", 0.8)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.primary } };
}

// TEMPLATE 1 — SPLIT PANEL
// Left 52% solid primary with feature text; right 48% lighter; phone tall right side
function tplSplit(p: Palette, headline: string, _subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const splitX = Math.round(W * 0.52);
  const phoneW = 520;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = splitX + Math.round(((W - splitX) - phoneW) / 2);
  const phoneY = Math.round((H - phoneH) / 2);

  const titleLines = wrapText(headline, 14);
  const titleSize = titleLines.length > 2 ? 72 : 84;
  const titleY = Math.round(H * 0.32);
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${splitX / 2}" y="${titleY + i * titleSize * 1.15}" font-size="${titleSize}" font-weight="800" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-1">${esc(l)}</text>`
  ).join("\n");

  const dotY = Math.round(H * 0.22);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g1l" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${p.light}"/>
  <rect width="${splitX}" height="${H}" fill="url(#g1l)"/>
  <circle cx="${splitX / 2}" cy="${dotY}" r="48" fill="${hexAlpha("#ffffff", 0.15)}"/>
  <circle cx="${splitX / 2}" cy="${dotY}" r="26" fill="${hexAlpha("#ffffff", 0.25)}"/>
  <text x="${splitX / 2}" y="${dotY + 9}" font-size="28" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">★</text>
  ${titleSvg}
  <rect x="${splitX / 2 - 60}" y="${titleY + titleLines.length * titleSize * 1.15 + 24}" width="120" height="4" rx="2" fill="${hexAlpha("#ffffff", 0.4)}"/>
  <circle cx="${splitX + 15}" cy="${H / 2 - 60}" r="100" fill="${hexAlpha(p.primary, 0.08)}"/>
  <circle cx="${splitX + 15}" cy="${H / 2 + 80}" r="60" fill="${hexAlpha(p.secondary, 0.06)}"/>
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.light } };
}

// TEMPLATE 2 — DARK PREMIUM
// Very dark background, radial accent glow, bold white text top, phone large center
function tplDark(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 760;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.38);

  const titleLines = wrapText(headline.toUpperCase(), 16);
  const titleSize = titleLines.length > 2 ? 82 : 96;
  const titleY = 220;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.1}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-2">${esc(l)}</text>`
  ).join("\n");

  const accentY = titleY + titleLines.length * titleSize * 1.1 + 36;

  const glowCx = W / 2;
  const glowCy = phoneY + phoneH / 2;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="glow2" cx="50%" cy="${Math.round((glowCy / H) * 100)}%" r="45%">
      <stop offset="0%" stop-color="${hexAlpha(p.primary, 0.35)}"/>
      <stop offset="60%" stop-color="${hexAlpha(p.secondary, 0.12)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
    <radialGradient id="topglow" cx="50%" cy="0%" r="50%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.1)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${p.dark}"/>
  <rect width="${W}" height="${H}" fill="url(#glow2)"/>
  <rect width="${W}" height="${H}" fill="url(#topglow)"/>
  <line x1="0" y1="${phoneY - 1}" x2="${W}" y2="${phoneY - 1}" stroke="${hexAlpha("#ffffff", 0.04)}" stroke-width="1"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${accentY}" font-size="36" font-weight="500" fill="${p.accent}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <ellipse cx="${W / 2}" cy="${glowCy}" rx="${Math.round(phoneW * 0.55)}" ry="40" fill="${hexAlpha(p.primary, 0.3)}"/>
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.dark } };
}

// TEMPLATE 3 — MINIMAL FLOAT
// Light background, primary colored headline, phone floating with padded area
function tplMinimal(p: Palette, headline: string, subline: string, category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const phoneW = 700;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(H * 0.42);

  const titleLines = wrapText(headline, 18);
  const titleSize = titleLines.length > 2 ? 76 : 90;
  const titleY = 220;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.15}" font-size="${titleSize}" font-weight="800" fill="${p.primary}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-1">${esc(l)}</text>`
  ).join("\n");

  const subY = titleY + titleLines.length * titleSize * 1.15 + 36;
  const pillY = H - 140;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="bggrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.light}"/>
      <stop offset="100%" stop-color="white"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bggrad)"/>
  <rect x="0" y="0" width="8" height="${H}" fill="${p.primary}"/>
  <circle cx="${W - 80}" cy="120" r="180" fill="${hexAlpha(p.primary, 0.06)}"/>
  <circle cx="80" cy="${H - 200}" r="120" fill="${hexAlpha(p.secondary, 0.05)}"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${subY}" font-size="34" font-weight="400" fill="${hexAlpha(p.secondary, 0.7)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  <rect x="${W / 2 - 100}" y="${pillY}" width="200" height="48" rx="24" fill="${p.primary}"/>
  <text x="${W / 2}" y="${pillY + 31}" font-size="22" font-weight="600" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="2">${esc(category.toUpperCase())}</text>
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: p.light } };
}

// TEMPLATE 4 — BOLD TOP + WHITE BOTTOM
// Top 44% solid primary with large text/number badge; bottom 56% white; phone crossing boundary centered
function tplBoldTop(p: Palette, headline: string, subline: string, _category: string): Template {
  const W = CANVAS_W, H = CANVAS_H;
  const splitY = Math.round(H * 0.44);
  const phoneW = 820;
  const phoneH = Math.round(phoneW / 0.462);
  const phoneX = Math.round((W - phoneW) / 2);
  const phoneY = Math.round(splitY - phoneH * 0.3);

  const titleLines = wrapText(headline.toUpperCase(), 18);
  const titleSize = titleLines.length > 2 ? 76 : 88;
  const titleY = 200;
  const titleSvg = titleLines.map((l, i) =>
    `<text x="${W / 2}" y="${titleY + i * titleSize * 1.12}" font-size="${titleSize}" font-weight="900" fill="white" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-1">${esc(l)}</text>`
  ).join("\n");

  const subY = titleY + titleLines.length * titleSize * 1.12 + 32;
  const featureY = splitY + phoneH * 0.72 + 60;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="g4" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="white"/>
  <rect width="${W}" height="${splitY}" fill="url(#g4)"/>
  <ellipse cx="${W * 0.85}" cy="${splitY * 0.3}" rx="220" ry="160" fill="${hexAlpha("#ffffff", 0.07)}"/>
  <ellipse cx="${W * 0.1}" cy="${splitY * 0.9}" rx="180" ry="120" fill="${hexAlpha("#ffffff", 0.06)}"/>
  ${titleSvg}
  ${subline ? `<text x="${W / 2}" y="${subY}" font-size="34" font-weight="400" fill="${hexAlpha("#ffffff", 0.75)}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">${esc(subline)}</text>` : ""}
  ${featureY < H - 60 ? `
  <rect x="${W / 2 - 160}" y="${featureY}" width="320" height="52" rx="12" fill="${hexAlpha(p.primary, 0.08)}"/>
  <text x="${W / 2}" y="${featureY + 34}" font-size="24" font-weight="600" fill="${p.primary}" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif">✦  Premium Feature  ✦</text>
  ` : ""}
</svg>`;

  return { svg, phone: { x: phoneX, y: phoneY, w: phoneW, h: phoneH, bgHex: "white" } };
}

const TEMPLATES = [tplHero, tplSplit, tplDark, tplMinimal, tplBoldTop];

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
// Draws a realistic iPhone frame (Dynamic Island, rounded body, home indicator)
// on top of the composited mockup so ASC screenshots look like real phone screens.

function buildPhoneFrameSvg(px: number, py: number, pw: number, ph: number): string {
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

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${CANVAS_H}">
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${rx}" ry="${rx}"
        fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="${strokeW}"/>
  <rect x="${px + innerInset}" y="${py + innerInset}" width="${pw - innerInset * 2}" height="${ph - innerInset * 2}"
        rx="${Math.max(0, rx - innerInset)}" ry="${Math.max(0, rx - innerInset)}"
        fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="${Math.max(3, strokeW - 2)}"/>
  <rect x="${diX}" y="${diY}" width="${diW}" height="${diH}" rx="${diRx}" ry="${diRx}"
        fill="black"/>
  <rect x="${hiX}" y="${hiY}" width="${hiW}" height="${hiH}" rx="${hiRx}" ry="${hiRx}"
        fill="rgba(255,255,255,0.55)"/>
</svg>`;
}

// ─── Stitch-first composer (1290×2796, iPhone 15 Pro Max) ────────────────
// Clean gallery style: gradient bg, large centered phone frame, caption below.
// This is the primary composer for ASC screenshots — shows the actual Stitch
// mockups exactly as they appear in the Atlas project gallery.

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
  const lines = wrapText(caption, 26);
  const fontSize = 52;
  const lineH = fontSize * 1.25;
  const totalTextH = lines.length * lineH;
  const textY = captionAreaY + Math.round((ch - captionAreaY - totalTextH) / 2) + fontSize;

  const textSvg = lines
    .map((line, i) => `<text x="${cw / 2}" y="${textY + i * lineH}" font-size="${fontSize}" font-weight="700" fill="rgba(255,255,255,0.95)" text-anchor="middle" font-family="'Helvetica Neue',Arial,sans-serif" letter-spacing="-0.5">${esc(line)}</text>`)
    .join("\n  ");

  const dividerY = captionAreaY + 20;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}">
  <defs>
    <linearGradient id="bgG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="45%" r="42%">
      <stop offset="0%" stop-color="${hexAlpha(p.accent, 0.20)}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
  </defs>
  <rect width="${cw}" height="${ch}" fill="url(#bgG)"/>
  <rect width="${cw}" height="${ch}" fill="url(#glow)"/>
  <line x1="${Math.round(cw * 0.1)}" y1="${dividerY}" x2="${Math.round(cw * 0.9)}" y2="${dividerY}" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
  ${textSvg}
</svg>`;
}

export async function composeStitchScreenshots(
  screenshots: ScreenshotInput[],
  appTitle: string,
  category: string,
  captions?: string[],
): Promise<ComposedScreenshot[]> {
  const palette = getPalette(category);
  const CW = STITCH_CANVAS_W;
  const CH = STITCH_CANVAS_H;

  // Phone region: horizontally centered, top padding ~3.5%, height ~82% of canvas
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

      // Place Stitch mockup inside the phone screen area (inset for bezel)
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

        // Clip to rounded rect matching the phone's inner radius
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

      // iPhone bezel frame on top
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

// ─── Main composer ───────────────────────────────────────────────────────

export async function composeScreenshots(
  screenshots: ScreenshotInput[],
  appTitle: string,
  appSubtitle: string,
  category: string,
  captions?: string[],
): Promise<ComposedScreenshot[]> {
  const palette = getPalette(category);
  const results: ComposedScreenshot[] = [];

  for (let i = 0; i < Math.min(screenshots.length, 10); i++) {
    const { url, title } = screenshots[i];
    try {
      const captionText = captions?.[i];
      const headline = i === 0 ? appTitle : (captionText ?? title);
      const subline = i === 0 ? appSubtitle : "";

      const tplFn = TEMPLATES[i % TEMPLATES.length];
      const { svg, phone } = tplFn(palette, headline, subline, category);

      const svgBuf = await sharp(Buffer.from(svg)).png().toBuffer();

      const bg = hexToRgb(phone.bgHex);
      const baseCanvas = sharp({
        create: { width: CANVAS_W, height: CANVAS_H, channels: 4, background: { r: bg.r, g: bg.g, b: bg.b, alpha: 1 } },
      });

      const layers: sharp.OverlayOptions[] = [{ input: svgBuf, left: 0, top: 0 }];

      const mockupRaw = await fetchImageBuffer(url);
      if (mockupRaw) {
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
        layers.push({ input: resized, left: clampedLeft, top: clampedTop });
      }

      // iPhone bezel frame — drawn on top of the mockup
      const frameSvg = buildPhoneFrameSvg(phone.x, phone.y, phone.w, phone.h);
      const frameBuf = await sharp(Buffer.from(frameSvg)).png().toBuffer();
      layers.push({ input: frameBuf, left: 0, top: 0 });

      const pngBuf = await baseCanvas.composite(layers).png({ compressionLevel: 6 }).toBuffer();
      const md5 = createHash("md5").update(pngBuf).digest("hex");
      const fileName = `screenshot-${i + 1}-${Date.now()}.png`;

      results.push({ buffer: pngBuf, md5, fileName, fileSize: pngBuf.length });
      console.log(`[ScreenshotComposer] Screenshot ${i + 1} (tpl:${i % TEMPLATES.length}, caption:"${headline.slice(0, 20)}"): ${Math.round(pngBuf.length / 1024)}KB`);
    } catch (err) {
      console.error(`[ScreenshotComposer] Failed screenshot ${i + 1}:`, err);
    }
  }

  return results;
}
