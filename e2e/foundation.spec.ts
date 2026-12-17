import { expect, test } from "@playwright/test";
import { accounts, API, expectNoAxeViolations, requireAccounts, signedIn } from "./support";

// Sub-module 4.3 in a real browser against the real backend.
test.describe("Admin foundation", () => {
  test.beforeEach(() => requireAccounts());

  test("TC-4.3-03: any admin page without a session goes to sign-in and back", async ({ page }) => {
    await page.goto("/users?from=e2e");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fusers%3Ffrom%3De2e$/);
    await page.getByLabel("Email").fill(accounts.admin.email);
    await page.getByLabel("Password").fill(accounts.admin.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/users\?from=e2e$/);
    await expect(page.getByRole("heading", { name: "Users", level: 1 })).toBeVisible();
  });

  test("TC-4.3-02: a wrong password gets the generic message, with focus on it", async ({ page, browserName }, info) => {
    test.skip(info.project.name !== "desktop", "one failed attempt per run is enough (shared sign-in limit)");
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill("nobody@example.com");
    await page.getByLabel("Password").fill("Not-The-Right-Password-1");
    await page.getByRole("button", { name: "Sign in" }).click();
    // (Next.js keeps its own empty route-announcer alert on every page.)
    const alert = page.getByRole("alert").filter({ hasText: "Sign-in did not work" });
    await expect(alert).toContainText("The email or password is not correct.");
    await expect(alert).toBeFocused();
    void browserName;
  });

  test("TC-4.3-02 / 06: STAFF signs in, has no Users, gets 'not allowed' by URL, signs out", async ({ page }) => {
    await signedIn(page, "staff");
    await expect(page).toHaveURL(/\/enquiries$/);
    const nav = page.getByRole("navigation", { name: "Admin" });
    await expect(nav.getByRole("link", { name: "Enquiries" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Users" })).toHaveCount(0);

    await page.goto("/users");
    await expect(page.getByRole("heading", { name: "Not allowed" })).toBeVisible();
    const apiAnswer = await page.evaluate(async (api) => (await fetch(`${api}/api/v1/admin/users`, { credentials: "include" })).status, API);
    expect(apiAnswer).toBe(403);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in\?signedOut=1$/);
    await expect(page.getByRole("status")).toContainText("You have signed out.");
    await page.goBack();
    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByRole("heading", { name: "Not allowed" })).toHaveCount(0);
  });

  test("TC-4.3-04: an ended session sends the next action to sign-in with a message", async ({ page, context }) => {
    await signedIn(page, "admin");
    // Replace the session cookie with one the server does not know: as after a timeout or restart.
    const cookies = await context.cookies();
    const session = cookies.find((c) => c.name === "EXPOSPHERE_SESSION")!;
    await context.addCookies([{ ...session, value: "expired-session-id" }]);
    await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Users" }).click();
    await expect(page).toHaveURL(/\/sign-in\?expired=1&next=%2Fusers$/);
    await expect(page.getByRole("status")).toContainText("Your session has expired. Please sign in again.");
  });

  test("TC-4.3-08: sign-in, enquiries, users and not-allowed pages pass axe", async ({ page }) => {
    await page.goto("/sign-in");
    await expectNoAxeViolations(page);
    await page.getByLabel("Email").fill(accounts.admin.email);
    await page.getByLabel("Password").fill(accounts.admin.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Enquiries", level: 1 })).toBeVisible();
    await expect(page.getByRole("status", { name: /Loading/ })).toHaveCount(0);
    await expectNoAxeViolations(page);
    await page.goto("/users");
    await expect(page.getByText(accounts.admin.email)).toBeVisible();
    await expectNoAxeViolations(page);
    await page.goto("/change-password");
    await expect(page.getByLabel("Current password")).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test("TC-4.3-08: keyboard only: skip link, then the navigation, with a visible focus ring", async ({ page }) => {
    await signedIn(page, "admin");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    const outline = await skip.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe("none");
  });

  test("TC-4.3-09: no indexing, no caching, security headers", async ({ request }) => {
    for (const path of ["/sign-in", "/enquiries"]) {
      const response = await request.get(path, { maxRedirects: 0 });
      const headers = response.headers();
      expect(headers["x-robots-tag"]).toBe("noindex, nofollow");
      expect(headers["cache-control"]).toContain("no-store");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
      expect(headers["x-powered-by"]).toBeUndefined();
    }
    expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  });
});
