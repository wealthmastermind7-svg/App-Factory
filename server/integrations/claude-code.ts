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
): Promise<string | null> {
  const anthropic = getClient();
  if (!anthropic) {
    console.log("[ClaudeCode] Anthropic integration not configured — skipping");
    return null;
  }

  try {
    console.log(`[ClaudeCode] claude-opus-4-6 generating code for "${projectName}"...`);

    const message = await anthropic.messages.create({
      model: "claude-opus-4-6",
      max_tokens: 8192,
      system: systemPrompt,
      messages: [
        { role: "user", content: userPrompt },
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
