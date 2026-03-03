import Anthropic from "@anthropic-ai/sdk";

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

export async function generateClaudeAppCode(
  projectName: string,
  systemPrompt: string,
  userPrompt: string,
  stitchImages?: string[],
): Promise<string | null> {
  const anthropic = getClient();
  if (!anthropic) {
    console.log("[ClaudeCode] Anthropic integration not configured — skipping");
    return null;
  }

  try {
    const hasImages = stitchImages && stitchImages.length > 0;

    if (hasImages) {
      console.log(`[ClaudeCode] Sending Stitch visual reference (${stitchImages!.length} screens) to Claude Opus 4.6 for "${projectName}"...`);
    } else {
      console.log(`[ClaudeCode] claude-opus-4-6 generating code for "${projectName}"...`);
    }

    const userContent: Anthropic.MessageParam["content"] = hasImages
      ? [
          ...stitchImages!.map((b64) => ({
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: "image/png" as const,
              data: b64,
            },
          })),
          {
            type: "text" as const,
            text: `The ${stitchImages!.length} Google Stitch screenshots above show EXACTLY how this app must look — Tab1, Tab2, Tab3 in order. Your React Native code MUST implement this precise visual design: same color palette, same layout structure, same component arrangement, same hero treatment.\n\n${userPrompt}`,
          },
        ]
      : userPrompt;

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
      console.log(`[ClaudeCode] Generated ${code.length} chars of premium React Native code for "${projectName}"`);
      return code;
    }

    console.warn(`[ClaudeCode] Output invalid for "${projectName}" — missing import/export default`);
    return null;
  } catch (err: unknown) {
    console.error(`[ClaudeCode] Failed for "${projectName}":`, err instanceof Error ? err.message : String(err));
    return null;
  }
}
