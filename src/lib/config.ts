/**
 * The one place that reads the app's environment configuration.
 * NEXT_PUBLIC_ values are built into the browser bundle: never put secrets in them.
 */

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

/** Backend base URL, e.g. http://localhost:8080 (no trailing slash). */
export function getApiBaseUrl(raw: string | undefined = process.env.NEXT_PUBLIC_API_BASE_URL): string {
  const value = raw?.trim() ?? "";
  let url: URL | undefined;
  try {
    url = new URL(value);
  } catch {
    url = undefined;
  }
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) {
    throw new ConfigError(
      "NEXT_PUBLIC_API_BASE_URL is not set or invalid. Copy .env.example to .env.local and set it, " +
        "e.g. NEXT_PUBLIC_API_BASE_URL=http://localhost:8080",
    );
  }
  return value.replace(/\/+$/, "");
}
