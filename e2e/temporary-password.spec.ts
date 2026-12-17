import { expect, test } from "@playwright/test";
import { accounts, API, requireAccounts, signIn } from "./support";

const TEMP_EMAIL = "e2e-temporary@example.com";

// TC-4.3-05: an account with a temporary password must change it before anything else.
test("TC-4.3-05: a temporary password forces a change first", async ({ page, browser }, info) => {
  requireAccounts();
  test.skip(info.project.name !== "desktop", "account state is shared; once per run");

  // As ADMIN, give the fake account a new temporary password (create it on the first run).
  await signIn(page, "admin");
  await expect(page).toHaveURL(/\/enquiries$/);
  const temporary = await page.evaluate(async ({ api, email }) => {
    const csrf = (await (await fetch(`${api}/api/v1/auth/csrf`, { credentials: "include" })).json()).respBody[0].token;
    const headers = { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf };
    const list = (await (await fetch(`${api}/api/v1/admin/users`, { credentials: "include" })).json()).respBody;
    const existing = list.find((u: { email: string }) => u.email === email);
    if (!existing) {
      const created = await fetch(`${api}/api/v1/admin/users`, {
        method: "POST", credentials: "include", headers,
        body: JSON.stringify({ email, displayName: "E2E Temporary", role: "STAFF" }),
      });
      return (await created.json()).respBody[0].temporaryPassword as string;
    }
    const reset = await fetch(`${api}/api/v1/admin/users/${existing.id}/reset-password`, {
      method: "POST", credentials: "include", headers,
    });
    return (await reset.json()).respBody[0].temporaryPassword as string;
  }, { api: API, email: TEMP_EMAIL });

  const context = await browser.newContext();
  const fresh = await context.newPage();
  await fresh.goto("/enquiries");
  await fresh.getByLabel("Email").fill(TEMP_EMAIL);
  await fresh.getByLabel("Password").fill(temporary);
  await fresh.getByRole("button", { name: "Sign in" }).click();
  await expect(fresh).toHaveURL(/\/change-password\?next=%2Fenquiries$/);
  await expect(fresh.getByText(/temporary password/)).toBeVisible();

  // Trying to go elsewhere first comes back to the change page.
  await fresh.goto("/enquiries");
  await expect(fresh).toHaveURL(/\/change-password/);

  const chosen = `E2E-${Date.now()}-Harbour`;
  await fresh.getByLabel("Current password").fill(temporary);
  await fresh.getByLabel(/^New password/).fill(chosen);
  await fresh.getByLabel("Confirm new password").fill(chosen);
  await fresh.getByRole("button", { name: "Change password" }).click();
  await expect(fresh).toHaveURL(/\/enquiries$/);
  await expect(fresh.getByRole("heading", { name: "Enquiries", level: 1 })).toBeVisible();
  await context.close();
  void accounts;
});
