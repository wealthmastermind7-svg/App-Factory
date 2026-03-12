import Anthropic from "@anthropic-ai/sdk";
import type { StitchScreen } from "./stitch-design";

const CLAUDE_BASE = process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL;
const CLAUDE_KEY = process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;

let client: Anthropic | null = null;

function getClient(): Anthropic | null {
  if (!CLAUDE_BASE || !CLAUDE_KEY) return null;
  if (!client) {
    client = new Anthropic({
      apiKey: CLAUDE_KEY,
      baseURL: CLAUDE_BASE,
    });
  }
  return client;
}

async function fetchImageAsBase64(url: string): Promise<{ data: string; mimeType: string } | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) {
      console.warn(`[ClaudeCode] Image fetch failed: ${res.status} ${url.slice(0, 80)}`);
      return null;
    }
    const buf = await res.arrayBuffer();
    const ct = res.headers.get("content-type") ?? "image/png";
    const mimeType = ct.split(";")[0].trim() as "image/png" | "image/jpeg" | "image/gif" | "image/webp";
    const data = Buffer.from(buf).toString("base64");
    console.log(`[ClaudeCode] Fetched image: ${buf.byteLength} bytes → ${data.length} b64 chars (${mimeType})`);
    return { data, mimeType };
  } catch (err) {
    console.warn(`[ClaudeCode] Image fetch error: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

export async function generateClaudeAppCode(
  projectName: string,
  systemPrompt: string,
  userPrompt: string,
  stitchScreens?: StitchScreen[],
): Promise<string | null> {
  const anthropic = getClient();
  if (!anthropic) {
    console.log("[ClaudeCode] Anthropic integration not configured — skipping");
    return null;
  }

  try {
    const hasScreens = stitchScreens && stitchScreens.length > 0;

    if (hasScreens) {
      console.log(`[ClaudeCode] Fetching ${stitchScreens!.length} Stitch images for "${projectName}"...`);
    } else {
      console.log(`[ClaudeCode] claude-opus-4-6 generating code for "${projectName}"...`);
    }

    let userContent: Anthropic.MessageParam["content"];

    if (hasScreens) {
      // Download all images in parallel
      const imageResults = await Promise.all(
        stitchScreens!.map(s => fetchImageAsBase64(s.screenshotUrl))
      );

      const blocks: Anthropic.ContentBlockParam[] = [];
      let imagesIncluded = 0;

      for (let i = 0; i < stitchScreens!.length; i++) {
        const screen = stitchScreens![i];
        const img = imageResults[i];

        if (img) {
          blocks.push({
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: img.mimeType as "image/png" | "image/jpeg" | "image/gif" | "image/webp",
              data: img.data,
            },
          });
          imagesIncluded++;
        }

        if (screen.htmlCode) {
          blocks.push({
            type: "text" as const,
            text: `[SCREEN ${i + 1} — ${screen.title} — HTML/CSS SOURCE]\n\`\`\`html\n${screen.htmlCode.slice(0, 6000)}\n\`\`\``,
          });
        }
      }

      console.log(`[ClaudeCode] Sending ${imagesIncluded}/${stitchScreens!.length} images + HTML to Claude Opus 4.6 for "${projectName}"...`);

      const hasImages = imagesIncluded > 0;
      const hasCode = stitchScreens!.some(s => s.htmlCode);

      let instrText: string;
      const imageRules = `
CRITICAL IMAGE RULES — override any other instruction in this session:
• When the HTML/CSS source contains <img src="URL"> or background-image: url("URL"), use React Native <Image source={{ uri: 'URL' }} /> — NEVER replace real photography or hero images with Ionicons
• Use <ImageBackground source={{ uri: 'URL' }} style={{...}}> for full-bleed hero backgrounds that show photography in the design
• Ionicons are ONLY for small action/navigation icons (≤32px): arrows, back buttons, search, settings, checkmarks. NEVER use Ionicons as a substitute for content photography, food images, avatar photos, hero backgrounds, or product images shown in the design
• If an <img> URL is a Google/Stitch CDN URL (lh3.googleusercontent.com or similar), use it directly — React Native Image handles remote URLs natively
• Card thumbnails, recipe photos, user avatars, background images — all MUST be Image components with the actual URL from the design, not icon replacements
`;

      if (hasImages && hasCode) {
        instrText = `You have received ${stitchScreens!.length} Google Stitch screen designs above — each as a PNG screenshot PLUS its HTML/CSS source code.

DESIGN FIDELITY — these designs are the highest-priority instruction. They override the generic layout patterns in the system prompt:
• PNG screenshots: exact visual appearance — colors, spacing, layout, which areas have real photography vs icons
• HTML/CSS source: precise hex color values, image URLs, component structure, typography sizes and weights
${imageRules}
Extract every <img src> URL from the HTML. Map each image to the corresponding React Native Image component in the correct screen position shown in the PNG.

Translate this design into React Native code by:
1. Replicating the EXACT color palette (hex values from CSS) — not inventing new colors
2. Matching the layout structure and visual hierarchy shown in the screenshots
3. Using real Image URIs wherever the design shows photography or visual content
4. Only using Ionicons for the small UI action icons (navigation arrows, search icon, etc.)

${userPrompt}`;
      } else if (hasCode) {
        instrText = `You have received ${stitchScreens!.length} Google Stitch screen designs above as HTML/CSS source code.
${imageRules}
Extract exact hex colors from CSS custom properties and inline styles. Extract all <img src> URLs and use them in React Native Image components. Replicate the layout structure faithfully.

${userPrompt}`;
      } else if (hasImages) {
        instrText = `You have received ${stitchScreens!.length} Google Stitch screen designs as PNG screenshots above.
${imageRules}
Replicate the visual layout from the screenshots exactly — matching colors, spacing, and importantly: use Image components wherever the screenshots show photography, not icons.

${userPrompt}`;
      } else {
        instrText = userPrompt;
      }

      blocks.push({ type: "text" as const, text: instrText });
      userContent = blocks;
    } else {
      userContent = userPrompt;
    }

    const message = await anthropic.messages.create({
      model: "claude-opus-4-6",
      max_tokens: 8192,
      system: systemPrompt,
      messages: [
        { role: "user", content: userContent },
      ],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      console.warn(`[ClaudeCode] Unexpected content type for "${projectName}": ${content.type}`);
      return null;
    }

    let code = content.text;
    code = code.replace(/^```(?:jsx?|tsx?|javascript|typescript)?\n?/m, "").replace(/\n?```\s*$/m, "").trim();

    if (code.includes("import") && code.includes("export default")) {
      console.log(`[ClaudeCode] Generated ${code.length} chars for "${projectName}"`);
      return code;
    }

    console.warn(`[ClaudeCode] Output invalid for "${projectName}" — missing import/export default`);
    return null;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[ClaudeCode] Failed for "${projectName}": ${msg}`);
    return null;
  }
}
