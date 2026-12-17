import { randomUUID } from "node:crypto";
import { expect, request, test } from "@playwright/test";
import { API, requireAccounts, signedIn } from "./support";

/**
 * TC-4.6-01 in the browser: a website enquiry (the same request the Contact form sends) is found in the list, worked
 * to Closed by STAFF and deleted by ADMIN. Desktop only; the fake enquiry is gone at the end.
 */
test("TC-4.6-01: website enquiry → list → detail → assign → note → statuses → Closed → delete", async ({ page }, info) => {
  requireAccounts();
  test.skip(info.project.name !== "desktop", "one full run is enough");

  const api = await request.newContext({ baseURL: API });
  const sent = await api.post("/api/v1/enquiries", {
    data: {
      enquiryType: "proposal", fullName: "E2E Flow Visitor", email: "e2e-flow@example.com",
      organisation: "Sample Flow Co.", service: "brand-activations", proposalDeadline: "2030-02-01",
      message: "Automated full-flow test enquiry, not real. Deleted at the end of the test.",
      idempotencyKey: randomUUID(), consent: true, website: "", fillTimeMs: 30000,
    },
  });
  expect(sent.status()).toBe(201);
  const reference = (await sent.json()).respBody[0].reference as string;
  await api.dispose();

  await signedIn(page, "staff");
  await page.getByLabel("Search").fill(reference);
  await page.getByRole("button", { name: "Apply filters" }).click();
  const row = page.getByRole("table").getByRole("row").filter({ hasText: reference });
  await expect(row).toContainText("New");
  await expect(row).toContainText("Proposal request");
  await row.getByRole("link", { name: reference }).click();
  await expect(page.getByRole("heading", { name: reference, level: 1 })).toBeVisible();

  const self = (await page.getByLabel("Assigned to").locator("option").allTextContents()).find((t) => t !== "Unassigned")!;
  await page.getByLabel("Assigned to").selectOption({ label: self });
  await page.getByRole("button", { name: "Save assignment" }).click();
  await expect(page.getByRole("status").filter({ hasText: `Assigned to ${self}.` })).toBeVisible();
  await page.getByLabel("New note").fill("Proposal drafted.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByRole("list", { name: "Notes" })).toContainText("Proposal drafted.");

  for (const [value, label] of [["IN_PROGRESS", "In progress"], ["CONTACTED", "Contacted"], ["CLOSED", "Closed"]]) {
    await page.getByLabel("New status").selectOption(value);
    if (value === "CLOSED") await page.getByLabel(/Reason/).fill("Proposal accepted");
    await page.getByRole("button", { name: "Change status" }).click();
    await expect(page.getByRole("status").filter({ hasText: `Status changed to ${label}.` })).toBeVisible();
  }
  const history = page.getByRole("list", { name: "History" });
  await expect(history.getByRole("listitem")).toHaveCount(4);
  await expect(history).toContainText("Contacted → Closed");
  await expect(page.getByText("Reason: Proposal accepted")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await signedIn(page, "admin", `/enquiries/${reference}`);
  await page.getByRole("button", { name: "Delete enquiry" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this enquiry?" });
  await dialog.getByLabel(/Type the reference/).fill(reference);
  await dialog.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByText(`Enquiry ${reference} was deleted.`)).toBeVisible();
  await page.goto(`/enquiries/${reference}`);
  await expect(page.getByRole("alert").filter({ hasText: /not found/i })).toBeVisible();
});
