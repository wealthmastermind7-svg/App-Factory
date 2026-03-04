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
      if (hasImages && hasCode) {
        instrText = `You have received ${stitchScreens!.length} Google Stitch screen designs above — each as a PNG screenshot PLUS its HTML/CSS source code. Use BOTH to implement the design:
• PNG images: exact visual appearance — colors, spacing, layout, component hierarchy
• HTML/CSS code: precise color values (hex codes), component structure, typography, and styling details

Translate this design faithfully into React Native code: extract exact hex colors from the HTML, replicate the layout structure, maintain the same visual hierarchy and spacing rhythm.

${userPrompt}`;
      } else if (hasCode) {
        instrText = `You have received ${stitchScreens!.length} Google Stitch screen designs above as HTML/CSS source code. Use this to implement the design:
• Extract exact hex colors from CSS custom properties and inline styles
• Replicate the layout structure in React Native
• Maintain the same visual hierarchy, spacing, and component arrangement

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
