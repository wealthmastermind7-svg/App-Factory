import type { Project } from "@shared/schema";
import { generatePremiumAppCode } from "./app-template";

/**
 * Publishes app code to the Expo Snack Save API and returns a short snack URL.
 * Falls back to the old URL-parameter approach if the API call fails.
 */
export async function publishToSnack(project: Project, appCode?: string): Promise<string | null> {
  try {
    const code = appCode ?? generatePremiumAppCode(project);
    const name = project.name.slice(0, 50);
    const description = (project.description ?? "An app built by Atlas Factory").slice(0, 100);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000);

    let snackId: string | null = null;

    try {
      const res = await fetch("https://exp.host/--/api/v2/snack/save", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "Snack-Api-Version": "3.0.0",
        },
        body: JSON.stringify({
          manifest: {
            name,
            description,
            sdkVersion: "54.0.0",
          },
          code: {
            "App.js": {
              type: "CODE",
              contents: code,
            },
          },
          dependencies: {
            "expo-status-bar": "~2.0.1",
            "@expo/vector-icons": "^14.0.0",
            "expo-linear-gradient": "~14.0.2",
            "react-native-svg": "~15.8.0",
            "@react-native-async-storage/async-storage": "^1.23.1",
            "expo-haptics": "~14.0.1",
          },
        }),
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json() as { id?: string; hashId?: string };
        snackId = data.id ?? data.hashId ?? null;
      } else {
        const errText = await res.text();
        console.warn(`[Snack] API error ${res.status} for "${name}": ${errText.slice(0, 200)}`);
      }
    } catch (fetchErr) {
      clearTimeout(timeoutId);
      console.warn(`[Snack] API request failed for "${name}":`, fetchErr);
    }

    if (snackId) {
      const snackUrl = `https://snack.expo.dev/${snackId}`;
      console.log(`[Snack] Published snack "${name}": ${snackUrl}`);
      return snackUrl;
    }

    // Fallback: old URL-parameter approach
    console.warn(`[Snack] Falling back to URL-parameter approach for "${name}"`);
    const params = new URLSearchParams({
      platform: "ios",
      name,
      description,
      sdkVersion: "54.0.0",
      dependencies: JSON.stringify({
        "expo-status-bar": "~2.0.1",
        "@expo/vector-icons": "^14.0.0",
        "expo-linear-gradient": "~14.0.2",
        "react-native-svg": "~15.8.0",
        "@react-native-async-storage/async-storage": "^1.23.1",
        "expo-haptics": "~14.0.1",
      }),
      code,
    });
    return `https://snack.expo.dev/?${params.toString()}`;
  } catch (err) {
    console.error(`[Snack] publishToSnack error for "${project.name}":`, err);
    return null;
  }
}
