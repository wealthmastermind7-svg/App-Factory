import type { Project } from "@shared/schema";
import { generatePremiumAppCode } from "./app-template";

/**
 * Creates a shareable Expo Snack URL with premium app code embedded as a URL parameter.
 * If appCode is provided (e.g. AI-generated), it uses that. Otherwise falls back to
 * the premium category-specific template from app-template.ts.
 */
export async function publishToSnack(project: Project, appCode?: string): Promise<string | null> {
  try {
    const code = appCode ?? generatePremiumAppCode(project);
    const name = project.name.slice(0, 50);
    const description = (project.description ?? "An app built by Atlas Factory").slice(0, 100);

    const params = new URLSearchParams({
      platform: "ios",
      name,
      description,
      sdkVersion: "51.0.0",
      dependencies: JSON.stringify({
        "expo-status-bar": "~1.12.1",
      }),
      code,
    });

    const snackUrl = `https://snack.expo.dev/?${params.toString()}`;

    console.log(`[Snack] Preview URL generated for "${project.name}" (${snackUrl.length} chars)`);
    return snackUrl;
  } catch (err) {
    console.error(`[Snack] publishToSnack error for "${project.name}":`, err);
    return null;
  }
}
