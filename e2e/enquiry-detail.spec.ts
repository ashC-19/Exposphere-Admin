import { randomUUID } from "node:crypto";
import { type Browser, expect, request, test } from "@playwright/test";
import { API, expectNoAxeViolations, requireAccounts, signedIn } from "./support";

/**
 * Sub-module 4.5 in a real browser. Each run sends one fake enquiry (example.com) through the public API, works on it
 * and deletes it again with the ADMIN delete.
 */
async function createFakeEnquiry(): Promise<string> {
  const api = await request.newContext({ baseURL: API });
  const response = await api.post("/api/v1/enquiries", {
    data: {
      enquiryType: "event",
      fullName: "E2E Test Visitor",
      email: "e2e-visitor@example.com",
      phone: "+91 90000 00000",
      organisation: "Sample Test Co.",
      service: "corporate-events",
      eventDate: "2030-01-15",
      eventLocation: "Mumbai",
      message: "Automated admin test enquiry <b>not real</b>. It is deleted at the end of the test.",
      idempotencyKey: randomUUID(),
      consent: true,
      website: "",
      fillTimeMs: 30000,
    },
  });
  expect(response.status(), await response.text()).toBe(201);
  const reference = (await response.json()).respBody[0].reference as string;
  await api.dispose();
  return reference;
}

test.describe.serial("Enquiry detail and actions", () => {
  let reference = "";

  test.beforeAll(async () => {
    requireAccounts();
    reference = await createFakeEnquiry();
  });

  test("TC-4.5-01 / 02 / 04: STAFF sees the details, changes status, assigns and adds a note", async ({ page }) => {
    await signedIn(page, "staff", `/enquiries/${reference}`);
    await expect(page.getByRole("heading", { name: reference, level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "e2e-visitor@example.com" })).toHaveAttribute("href", "mailto:e2e-visitor@example.com");
    await expect(page.getByText("not real", { exact: false })).toContainText("<b>not real</b>");
    await expect(page.getByRole("button", { name: "Delete enquiry" })).toHaveCount(0); // TC-4.5-06

    await page.getByLabel("New status").selectOption("IN_PROGRESS");
    await page.getByRole("button", { name: "Change status" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Status changed to In progress." })).toBeVisible();
    await expect(page.getByRole("list", { name: "History" })).toContainText("New → In progress");

    const self = (await page.getByLabel("Assigned to").locator("option").allTextContents()).find((t) => t !== "Unassigned")!;
    await page.getByLabel("Assigned to").selectOption({ label: self });
    await page.getByRole("button", { name: "Save assignment" }).click();
    await expect(page.getByRole("status").filter({ hasText: `Assigned to ${self}.` })).toBeVisible();

    const longNote = "Called the visitor. " + "A very long word without spaces ".repeat(3) + "x".repeat(300);
    await page.getByLabel("New note").fill(longNote);
    await page.getByRole("button", { name: "Add note" }).click();
    const note = page.getByRole("list", { name: "Notes" }).getByRole("listitem").last();
    await expect(note).toContainText("Called the visitor.");
    const overflow = await note.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0); // long notes wrap
    await expectNoAxeViolations(page);
  });

  test("TC-4.5-03: a change made elsewhere is reported, not overwritten", async ({ page, browser }) => {
    await signedIn(page, "staff", `/enquiries/${reference}`);
    await expect(page.getByLabel("New status")).toBeVisible();
    await changeStatusElsewhere(browser, reference);
    await page.getByLabel("New status").selectOption("SPAM");
    await page.getByRole("button", { name: "Change status" }).click();
    const alert = page.getByRole("alert").filter({ hasText: /changed/i });
    await expect(alert).toBeVisible();
    await alert.getByRole("button", { name: "Reload enquiry" }).click();
    await expect(page.getByText("Contacted", { exact: true }).first()).toBeVisible();
  });

  test("TC-4.5-05: resend acknowledgement asks first and reports the outcome", async ({ page }) => {
    await signedIn(page, "staff", `/enquiries/${reference}`);
    const opener = page.getByRole("button", { name: "Resend acknowledgement" });
    await opener.click();
    const dialog = page.getByRole("dialog", { name: "Send the acknowledgement again?" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape"); // TC-4.5-08: Escape closes and focus returns
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    await opener.click();
    await dialog.getByRole("button", { name: "Send again" }).click();
    await expect(page.getByRole("status").filter({ hasText: /acknowledgement/i })).toBeVisible();
  });

  test("TC-4.5-06 / 08: ADMIN deletes after typing the reference; focus stays in the dialog", async ({ page }) => {
    await signedIn(page, "admin", `/enquiries/${reference}`);
    await page.getByRole("button", { name: "Delete enquiry" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete this enquiry?" });
    const confirm = dialog.getByRole("button", { name: "Delete permanently" });
    await expect(confirm).toBeDisabled();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
    await expectNoAxeViolations(page);
    await dialog.getByLabel(/Type the reference/).fill(reference);
    await confirm.click();
    await expect(page).toHaveURL(new RegExp(`/enquiries\\?deleted=${reference}$`));
    await expect(page.getByText(`Enquiry ${reference} was deleted.`)).toBeVisible();
    reference = "";
  });

  test.afterAll(async ({ browser }) => {
    if (reference) await deleteAsAdmin(browser, reference); // a failed run leaves nothing behind
  });
});

test("TC-4.5-07: Users screen for ADMIN, axe clean", async ({ page }) => {
  requireAccounts();
  await signedIn(page, "admin", "/users");
  await expect(page.getByRole("table", { name: "Admin accounts" })).toBeVisible();
  await expect(page.getByText("You", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Add a user" })).toBeVisible();
  await page.getByRole("button", { name: "Add user" }).click();
  await expect(page.getByText("Enter the email address.")).toBeVisible();
  await expectNoAxeViolations(page);
});

async function apiSession(who: "staff" | "admin") {
  const api = await request.newContext({ baseURL: API, extraHTTPHeaders: { Origin: "http://localhost:3001" } });
  const csrf = (await (await api.get("/api/v1/auth/csrf")).json()).respBody[0];
  const login = await api.post("/api/v1/auth/login", {
    headers: { [csrf.headerName]: csrf.token },
    data: { email: process.env[`E2E_${who.toUpperCase()}_EMAIL`], password: process.env[`E2E_${who.toUpperCase()}_PASSWORD`] },
  });
  expect(login.ok()).toBe(true);
  const token = (await login.json()).respBody[0].csrfToken as string;
  return { api, headers: { [csrf.headerName]: token } };
}

async function changeStatusElsewhere(_browser: Browser, reference: string) {
  const { api, headers } = await apiSession("staff");
  const detail = (await (await api.get(`/api/v1/admin/enquiries/${reference}`)).json()).respBody[0];
  const response = await api.patch(`/api/v1/admin/enquiries/${reference}/status`, {
    headers,
    data: { status: "CONTACTED", version: detail.version },
  });
  expect(response.ok()).toBe(true);
  await api.dispose();
}

async function deleteAsAdmin(_browser: Browser, reference: string) {
  const { api, headers } = await apiSession("admin");
  await api.delete(`/api/v1/admin/enquiries/${reference}?confirm=${reference}`, { headers });
  await api.dispose();
}
