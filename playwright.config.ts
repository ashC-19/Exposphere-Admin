import { defineConfig, devices } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";

// Admin E2E (4.3–4.6): a production build of the admin app on port 3001 against a running backend.
// E2E_API_BASE_URL (default http://localhost:8081) is a backend started for the tests on the dev database.
// Fake accounts (example.com) and their generated passwords are read from the git-ignored .env.e2e.local.
const accounts: Record<string, string> = {};
if (existsSync(".env.e2e.local")) {
  for (const line of readFileSync(".env.e2e.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) accounts[match[1]] = match[2];
  }
}
Object.assign(process.env, accounts);
const api = process.env.E2E_API_BASE_URL ?? "http://localhost:8081";

export default defineConfig({
  testDir: "./e2e",
  // Sign-in attempts share one per-address limit on the backend: run one test at a time.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3001", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, hasTouch: true } },
  ],
  webServer: {
    command: "npm run build && npm run start",
    url: "http://localhost:3001/sign-in",
    reuseExistingServer: false,
    timeout: 240_000,
    env: { NEXT_PUBLIC_API_BASE_URL: api },
  },
});
