import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, requireAccounts, signedIn } from "./support";

// Sub-module 4.4 in a real browser, on the enquiries in the dev database.
test.describe("Enquiry list", () => {
  test.beforeEach(() => requireAccounts());

  test("TC-4.4-02: filters go into the URL, survive a reload, and clear", async ({ page }) => {
    await signedIn(page, "staff");
    await page.getByLabel("Status").selectOption("NEW");
    await page.getByLabel("Sort").selectOption("oldest");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(/\/enquiries\?status=NEW&sort=oldest$/);
    await expect(page.getByRole("status").filter({ hasText: /enquir/ })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Status")).toHaveValue("NEW");
    await expect(page.getByLabel("Sort")).toHaveValue("oldest");
    await page.getByRole("button", { name: "Clear all" }).first().click();
    await expect(page).toHaveURL(/\/enquiries$/);
  });

  test("TC-4.4-04: a search with no results says so", async ({ page }) => {
    await signedIn(page, "staff", "/enquiries?q=zz-no-such-enquiry-zz");
    await expect(page.getByRole("heading", { name: "No enquiries match" })).toBeVisible();
  });

  test("TC-4.4-01 / 07: table with headers (desktop) or cards (mobile), axe clean, no sideways scroll", async ({ page }, info) => {
    await signedIn(page, "admin");
    await expect(page.getByRole("status").filter({ hasText: /enquir/ })).toBeVisible();
    const count = await page.getByRole("link", { name: /^EXP-\d{4}-/ }).count();
    test.skip(count === 0, "no enquiries in this database");
    if (info.project.name === "desktop") {
      const table = page.getByRole("table");
      await expect(table.getByRole("columnheader", { name: "Assigned to" })).toBeVisible();
      await expect(table.getByRole("cell").first()).toHaveText(/\d{2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2}/);
      await expect(page.getByRole("list", { name: "Enquiries" })).toBeHidden();
    } else {
      await expect(page.getByRole("table")).toBeHidden();
      await expect(page.getByRole("list", { name: "Enquiries" })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
    await expectNoAxeViolations(page);
  });
});
