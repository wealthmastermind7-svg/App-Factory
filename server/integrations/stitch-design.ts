import { spawn } from "child_process";
import { parseGeminiSpec } from "./gemini-design";

const STITCH_API_KEY = process.env.STITCH_API_KEY;

interface McpResponse {
  id: number | string;
  result?: unknown;
  error?: { message: string };
}

function buildScreenDescription(
  appName: string,
  tabName: string,
  tabLayout: string,
  spec: Record<string, string>,
  isHero: boolean,
): string {
  const bg = spec.PALETTE_BG ?? "#1A1A2E";
  const acc = spec.PALETTE_ACC ?? "#7C3AED";
  const surf = spec.PALETTE_SURF ?? "#16213E";
  const heroType = spec.HERO_TYPE ?? "METRIC_RING";
  const heroDetail = spec.HERO_DETAIL ?? "";
  const cardStyle = spec.CARD_STYLE ?? "";
  const brandFeel = spec.BRAND_FEEL ?? "premium";

  if (isHero) {
    return `Mobile app screen for "${appName}", tab: ${tabName}. Dark premium UI with background color ${bg}, accent color ${acc}, surface cards in ${surf}. ${brandFeel} brand feel. Hero section: ${heroType} style — ${heroDetail}. ${tabLayout}. Card treatment: ${cardStyle}. Bottom navigation bar with 3 tabs. Haptic-ready touch targets with proper 8pt spacing system. App Store quality design.`;
  }
  return `Mobile app screen for "${appName}", tab: ${tabName}. Same color palette — background ${bg}, accent ${acc}, surface ${surf}. ${brandFeel} brand feel. ${tabLayout}. Card style: ${cardStyle}. Bottom navigation bar visible. Clean, structured list layout with domain-specific data rows. Micro-label section headers in uppercase. Premium, funded-startup aesthetic.`;
}

export async function generateStitchScreens(
  appName: string,
  geminiSpec: string,
  tabs: { name: string; description: string }[],
): Promise<string[]> {
  if (!STITCH_API_KEY) {
    console.log("[StitchDesign] STITCH_API_KEY not set — skipping");
    return [];
  }

  console.log(`[StitchDesign] Generating ${tabs.length} screens for "${appName}"...`);

  return new Promise((resolve) => {
    const timeoutId = setTimeout(() => {
      console.warn(`[StitchDesign] Timeout for "${appName}" — returning empty`);
      child.kill();
      resolve([]);
    }, 45_000);

    const parsed = parseGeminiSpec(geminiSpec);
    const images: string[] = [];
    let msgId = 1;
    let buffer = "";
    let projectId: string | null = null;
    let phase: "init" | "create_project" | "generating" | "done" = "init";
    let screenQueue: { name: string; description: string; isHero: boolean }[] = [];
    let currentScreenIdx = 0;
    let pendingScreenId: string | null = null;
    let screenPhase: "generate" | "get_image" = "generate";

    const child = spawn("npx", ["-y", "stitch-mcp"], {
      env: { ...process.env, STITCH_API_KEY },
      stdio: ["pipe", "pipe", "pipe"],
    });

    child.stderr.on("data", (d: Buffer) => {
      const msg = d.toString().trim();
      if (msg) console.log(`[StitchDesign] stderr: ${msg.slice(0, 120)}`);
    });

    function send(obj: object) {
      const line = JSON.stringify(obj) + "\n";
      child.stdin.write(line);
    }

    function nextId() {
      return msgId++;
    }

    function finish() {
      clearTimeout(timeoutId);
      try { child.kill(); } catch {}
      resolve(images);
    }

    function processNextScreen() {
      if (currentScreenIdx >= screenQueue.length) {
        console.log(`[StitchDesign] Generated ${images.length} screens for "${appName}"`);
        finish();
        return;
      }

      const screen = screenQueue[currentScreenIdx];
      if (screenPhase === "generate") {
        send({
          jsonrpc: "2.0",
          id: nextId(),
          method: "tools/call",
          params: {
            name: "generate_screen_from_text",
            arguments: {
              projectId,
              name: screen.name,
              description: buildScreenDescription(
                appName,
                screen.name,
                screen.description,
                parsed,
                screen.isHero,
              ),
            },
          },
        });
      }
    }

    child.stdout.on("data", (chunk: Buffer) => {
      buffer += chunk.toString();
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        let msg: McpResponse;
        try {
          msg = JSON.parse(trimmed);
        } catch {
          continue;
        }

        if (msg.error) {
          console.warn(`[StitchDesign] MCP error for "${appName}": ${msg.error.message}`);
          finish();
          return;
        }

        const result = msg.result as Record<string, unknown> | undefined;

        if (phase === "init") {
          // Received initialized — create project
          phase = "create_project";
          send({
            jsonrpc: "2.0",
            id: nextId(),
            method: "tools/call",
            params: {
              name: "create_project",
              arguments: { name: appName, description: `Atlas app: ${appName}` },
            },
          });
          return;
        }

        if (phase === "create_project") {
          // Extract projectId from result
          const content = (result?.content as Array<{ type: string; text: string }> | undefined);
          const text = content?.[0]?.text ?? "";
          const match = text.match(/"?id"?\s*[:=]\s*"?([a-zA-Z0-9_-]+)"?/) ??
                        text.match(/project[_\s]?id[^a-zA-Z0-9]*([a-zA-Z0-9_-]+)/i);
          if (match) {
            projectId = match[1];
          } else {
            // Try JSON parse of the text content
            try {
              const parsed2 = JSON.parse(text);
              projectId = parsed2.id ?? parsed2.projectId ?? parsed2.project_id ?? null;
            } catch {}
          }

          if (!projectId) {
            console.warn(`[StitchDesign] Could not extract projectId for "${appName}" — raw: ${text.slice(0, 200)}`);
            finish();
            return;
          }

          // Set up screen queue
          screenQueue = tabs.slice(0, 3).map((t, i) => ({
            name: t.name,
            description: t.description,
            isHero: i === 0,
          }));
          phase = "generating";
          screenPhase = "generate";
          currentScreenIdx = 0;
          processNextScreen();
          return;
        }

        if (phase === "generating") {
          if (screenPhase === "generate") {
            // Extract screenId
            const content = (result?.content as Array<{ type: string; text: string }> | undefined);
            const text = content?.[0]?.text ?? "";
            let screenId: string | null = null;
            const m = text.match(/"?id"?\s*[:=]\s*"?([a-zA-Z0-9_-]+)"?/) ??
                      text.match(/screen[_\s]?id[^a-zA-Z0-9]*([a-zA-Z0-9_-]+)/i);
            if (m) {
              screenId = m[1];
            } else {
              try {
                const p = JSON.parse(text);
                screenId = p.id ?? p.screenId ?? p.screen_id ?? null;
              } catch {}
            }

            if (!screenId) {
              console.warn(`[StitchDesign] No screenId for screen ${currentScreenIdx} of "${appName}" — raw: ${text.slice(0, 200)}`);
              // Skip this screen, move on
              currentScreenIdx++;
              processNextScreen();
              return;
            }

            pendingScreenId = screenId;
            screenPhase = "get_image";
            send({
              jsonrpc: "2.0",
              id: nextId(),
              method: "tools/call",
              params: {
                name: "get_screen_image",
                arguments: { screenId: pendingScreenId },
              },
            });
            return;
          }

          if (screenPhase === "get_image") {
            // Extract base64 image
            const content = (result?.content as Array<{ type: string; text?: string; data?: string; mimeType?: string }> | undefined);
            let b64: string | null = null;

            if (content) {
              for (const block of content) {
                if (block.type === "image" && block.data) {
                  b64 = block.data;
                  break;
                }
                if (block.type === "text" && block.text) {
                  // Some implementations return base64 in a text block
                  const m = block.text.match(/data:image\/[a-z]+;base64,([A-Za-z0-9+/=]+)/);
                  if (m) { b64 = m[1]; break; }
                  // Or raw base64
                  if (/^[A-Za-z0-9+/]{100,}={0,2}$/.test(block.text.trim())) {
                    b64 = block.text.trim();
                    break;
                  }
                }
              }
            }

            if (b64) {
              images.push(b64);
            } else {
              console.warn(`[StitchDesign] No image data for screen ${currentScreenIdx} of "${appName}"`);
            }

            currentScreenIdx++;
            screenPhase = "generate";
            pendingScreenId = null;
            processNextScreen();
            return;
          }
        }
      }
    });

    child.on("error", (err) => {
      console.warn(`[StitchDesign] Spawn error for "${appName}": ${err.message}`);
      clearTimeout(timeoutId);
      resolve([]);
    });

    child.on("close", (code) => {
      if (phase !== "done") {
        console.log(`[StitchDesign] Process closed (code ${code}) with ${images.length} images for "${appName}"`);
        clearTimeout(timeoutId);
        resolve(images);
      }
    });

    // Send MCP initialize
    send({
      jsonrpc: "2.0",
      id: nextId(),
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "atlas-stitch-client", version: "1.0.0" },
      },
    });
  });
}
