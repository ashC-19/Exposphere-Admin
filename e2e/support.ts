import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

export const API = process.env.E2E_API_BASE_URL ?? "http://localhost:8081";

export const accounts = {
  admin: { email: process.env.E2E_ADMIN_EMAIL ?? "", password: process.env.E2E_ADMIN_PASSWORD ?? "" },
  staff: { email: process.env.E2E_STAFF_EMAIL ?? "", password: process.env.E2E_STAFF_PASSWORD ?? "" },
};

/** Skip when the fake accounts were not created on this machine (.env.e2e.local, see README). */
export function requireAccounts() {
  test.skip(!accounts.admin.password || !accounts.staff.password, "E2E accounts not set up (.env.e2e.local)");
}

export async function signIn(page: Page, who: keyof typeof accounts, path = "/enquiries") {
  await page.goto(path);
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByLabel("Email").fill(accounts[who].email);
  await page.getByLabel("Password").fill(accounts[who].password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Signed in and the page finished checking the session and loading its data. */
export async function signedIn(page: Page, who: keyof typeof accounts, path = "/enquiries") {
  await signIn(page, who, path);
  await expect(page.getByRole("navigation", { name: "Admin" })).toBeVisible();
  await expect(page.getByRole("status", { name: /Loading|Checking/ })).toHaveCount(0);
}

export async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}
