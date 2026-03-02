import type { Project } from "@shared/schema";

function generateAppCode(project: Project): string {
  const appName = project.name.replace(/`/g, "\\`").replace(/\$/g, "\\$");
  const description = (project.description ?? "Coming soon")
    .slice(0, 120)
    .replace(/`/g, "\\`")
    .replace(/\$/g, "\\$");

  return [
    `import { View, Text, StyleSheet } from 'react-native';`,
    `import { StatusBar } from 'expo-status-bar';`,
    ``,
    `export default function App() {`,
    `  return (`,
    `    <View style={styles.container}>`,
    `      <StatusBar style="dark" />`,
    `      <View style={styles.content}>`,
    `        <Text style={styles.emoji}>🚀</Text>`,
    `        <Text style={styles.title}>${appName}</Text>`,
    `        <Text style={styles.subtitle}>${description}</Text>`,
    `        <View style={styles.badge}>`,
    `          <Text style={styles.badgeText}>Built by Atlas Factory</Text>`,
    `        </View>`,
    `      </View>`,
    `    </View>`,
    `  );`,
    `}`,
    ``,
    `const styles = StyleSheet.create({`,
    `  container: { flex: 1, backgroundColor: '#ffffff' },`,
    `  content: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },`,
    `  emoji: { fontSize: 64, marginBottom: 16 },`,
    `  title: { fontSize: 26, fontWeight: '800', color: '#111827', textAlign: 'center', marginBottom: 12 },`,
    `  subtitle: { fontSize: 15, color: '#6b7280', textAlign: 'center', lineHeight: 22, marginBottom: 24 },`,
    `  badge: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#f3f4f6', borderRadius: 20 },`,
    `  badgeText: { fontSize: 11, color: '#9ca3af', letterSpacing: 0.5 },`,
    `});`,
  ].join("\n");
}

/**
 * Creates a shareable Expo Snack URL with the app code embedded as a URL parameter.
 * No API call needed — Snack renders the code from the URL directly.
 * The URL can be opened in a browser → Snack shows QR code → scan in Expo Go.
 */
export async function publishToSnack(project: Project): Promise<string | null> {
  try {
    const code = generateAppCode(project);
    const name = project.name.slice(0, 50);
    const description = (project.description ?? "An app built by Atlas Factory").slice(0, 100);

    // Build the Snack URL with code embedded as a query parameter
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
