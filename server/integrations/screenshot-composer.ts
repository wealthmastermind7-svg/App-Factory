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

const CANVAS_W = 1290;
const CANVAS_H = 2796;
const HEADER_H = 980;
const MOCKUP_Y = HEADER_H;
const MOCKUP_H = CANVAS_H - HEADER_H;

const CATEGORY_GRADIENTS: Record<string, { from: string; to: string }> = {
  productivity: { from: "#4F46E5", to: "#7C3AED" },
  finance:      { from: "#0369A1", to: "#0E7490" },
  health:       { from: "#059669", to: "#0284C7" },
  fitness:      { from: "#DC2626", to: "#D97706" },
  education:    { from: "#7C3AED", to: "#2563EB" },
  food:         { from: "#EA580C", to: "#D97706" },
  travel:       { from: "#0891B2", to: "#0E7490" },
  social:       { from: "#DB2777", to: "#7C3AED" },
  entertainment:{ from: "#9333EA", to: "#EC4899" },
  utilities:    { from: "#475569", to: "#334155" },
  lifestyle:    { from: "#BE185D", to: "#9333EA" },
  business:     { from: "#1D4ED8", to: "#1E40AF" },
  games:        { from: "#7C2D12", to: "#DC2626" },
};

function getGradient(category: string): { from: string; to: string } {
  const key = category.toLowerCase().replace(/[^a-z]/g, "");
  for (const [k, v] of Object.entries(CATEGORY_GRADIENTS)) {
    if (key.includes(k)) return v;
  }
  return { from: "#4F46E5", to: "#7C3AED" };
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length > maxChars) {
      if (current) lines.push(current.trim());
      current = word;
    } else {
      current = (current + " " + word).trim();
    }
  }
  if (current) lines.push(current.trim());
  return lines;
}

function buildHeaderSvg(
  headline: string,
  subline: string,
  category: string,
  gradient: { from: string; to: string },
): string {
  const headlineLines = wrapText(headline.toUpperCase(), 22);
  const headlineFontSize = headlineLines.length > 2 ? 68 : 80;
  const headlineLineH = headlineFontSize * 1.15;
  const headlineY = 340;

  const headlineSvgLines = headlineLines
    .map((line, i) => {
      const y = headlineY + i * headlineLineH;
      return `<text x="645" y="${y}" font-size="${headlineFontSize}" font-weight="800" fill="white" text-anchor="middle" font-family="'SF Pro Display', 'Helvetica Neue', Arial, sans-serif" letter-spacing="-1">${escapeXml(line)}</text>`;
    })
    .join("\n");

  const sublineY = headlineY + headlineLines.length * headlineLineH + 28;
  const sublineSvg = subline
    ? `<text x="645" y="${sublineY}" font-size="32" font-weight="400" fill="rgba(255,255,255,0.82)" text-anchor="middle" font-family="'SF Pro Display', 'Helvetica Neue', Arial, sans-serif">${escapeXml(subline)}</text>`
    : "";

  const categoryLabel = `<text x="645" y="250" font-size="24" font-weight="600" fill="rgba(255,255,255,0.6)" text-anchor="middle" font-family="'SF Pro Display', 'Helvetica Neue', Arial, sans-serif" letter-spacing="4">${escapeXml(category.toUpperCase())}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${HEADER_H}">
  <defs>
    <linearGradient id="grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${gradient.from}"/>
      <stop offset="100%" stop-color="${gradient.to}"/>
    </linearGradient>
    <filter id="glow">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="${CANVAS_W}" height="${HEADER_H}" fill="url(#grad)"/>
  <ellipse cx="200" cy="150" rx="280" ry="180" fill="rgba(255,255,255,0.06)"/>
  <ellipse cx="1100" cy="820" rx="350" ry="220" fill="rgba(255,255,255,0.04)"/>
  ${categoryLabel}
  ${headlineSvgLines}
  ${sublineSvg}
</svg>`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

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

export async function composeScreenshots(
  screenshots: ScreenshotInput[],
  appTitle: string,
  appSubtitle: string,
  category: string,
): Promise<ComposedScreenshot[]> {
  const gradient = getGradient(category);
  const results: ComposedScreenshot[] = [];

  for (let i = 0; i < Math.min(screenshots.length, 10); i++) {
    const { url, title } = screenshots[i];
    try {
      const headline = i === 0 ? appTitle : title;
      const subline = i === 0 ? appSubtitle : "";

      const headerSvg = buildHeaderSvg(headline, subline, category, gradient);
      const headerBuf = await sharp(Buffer.from(headerSvg)).png().toBuffer();

      const mockupRaw = await fetchImageBuffer(url);

      let canvas: sharp.Sharp;

      if (mockupRaw) {
        const mockupResized = await sharp(mockupRaw)
          .resize(CANVAS_W, MOCKUP_H, { fit: "contain", background: { r: 15, g: 15, b: 25, alpha: 1 } })
          .png()
          .toBuffer();

        canvas = sharp({
          create: { width: CANVAS_W, height: CANVAS_H, channels: 4, background: { r: 15, g: 15, b: 25, alpha: 1 } },
        });

        canvas = canvas.composite([
          { input: headerBuf, left: 0, top: 0 },
          { input: mockupResized, left: 0, top: MOCKUP_Y },
        ]);
      } else {
        canvas = sharp({
          create: { width: CANVAS_W, height: CANVAS_H, channels: 4, background: { r: 15, g: 15, b: 25, alpha: 1 } },
        });
        canvas = canvas.composite([
          { input: headerBuf, left: 0, top: 0 },
        ]);
      }

      const pngBuf = await canvas.png({ compressionLevel: 6 }).toBuffer();
      const md5 = createHash("md5").update(pngBuf).digest("hex");
      const fileName = `screenshot-${i + 1}-${Date.now()}.png`;

      results.push({ buffer: pngBuf, md5, fileName, fileSize: pngBuf.length });
      console.log(`[ScreenshotComposer] Composed screenshot ${i + 1}: ${fileName} (${Math.round(pngBuf.length / 1024)}KB)`);
    } catch (err) {
      console.error(`[ScreenshotComposer] Failed to compose screenshot ${i + 1}:`, err);
    }
  }

  return results;
}
