import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type Browser, expect, type Page, request, test } from "@playwright/test";
import { API, apiSession, expectNoAxeViolations, requireAccounts, signedIn } from "./support";

/**
 * Sub-module 5.3 in a real browser, on the development backend (8081) with the placeholder seed. Each run uploads one
 * test image, takes a test project through the whole workflow to the public API and back, then deletes both.
 */
const run = Date.now().toString(36);
const fileName = `e2e-${run}.jpg`;
const title = `E2E Test Project ${run}`;
const slug = `e2e-test-project-${run}`;
const photo = readFileSync(resolve(__dirname, "../../exposphere-backend/dev-seed/images/hazy-stage.jpg"));

async function as(browser: Browser, who: "admin" | "staff", path: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await signedIn(page, who, path);
  return page;
}

async function publicStatus(path: string): Promise<number> {
  const api = await request.newContext({ baseURL: API });
  const status = (await api.get(path)).status();
  await api.dispose();
  return status;
}

test.describe.serial("Content management (5.3)", () => {
  let projectUrl = "";

  test.beforeAll(() => requireAccounts());
  test.afterAll(() => removeTestContent()); // a failed run leaves nothing behind

  test("STAFF uploads an image, sees the missing alt text and adds it (TC-5.3-01/02)", async ({ browser }) => {
    const page = await as(browser, "staff", "/media");
    await expect(page.getByRole("heading", { name: "Media" })).toBeVisible();
    await page.getByLabel("Choose images to upload").setInputFiles({ name: fileName, mimeType: "image/jpeg", buffer: photo });
    await expect(page.getByText(`${fileName}: uploaded`)).toBeVisible();
    await expect(page.getByRole("progressbar", { name: `Upload of ${fileName}` })).toHaveAttribute("aria-valuenow", "100");
    const card = page.getByRole("listitem").filter({ hasText: fileName }).filter({ has: page.locator("img") });
    await expect(card.getByText("Alt text missing")).toBeVisible();
    await expectNoAxeViolations(page);

    await card.getByRole("button", { name: `Edit details of ${fileName}` }).click();
    const dialog = page.getByRole("dialog", { name: "Image details" });
    await dialog.getByLabel("Alt text").fill("Test image: an empty stage in blue haze");
    await dialog.getByRole("button", { name: "Save details" }).click();
    await expect(page.getByText("Details saved.")).toBeVisible();
    await expect(card.getByText("Alt text missing")).toHaveCount(0);
  });

  test("STAFF creates the project, completes the checklist and submits it (TC-5.3-03/04)", async ({ browser }) => {
    const page = await as(browser, "staff", "/projects/new");
    await page.getByLabel(/^Title/).fill(title);
    await expect(page.getByLabel(/^Web address/)).toHaveValue(slug);
    await page.getByLabel(/^Category/).selectOption("corporate-events");
    await page.getByLabel(/^Short description/).fill("Automated test project. It is deleted at the end of the test.");
    await page.getByRole("button", { name: "Choose cover image" }).click();
    const picker = page.getByRole("dialog", { name: "Choose the cover image" });
    await picker.getByRole("radio", { name: new RegExp(fileName) }).check();
    await picker.getByRole("button", { name: "Use this image" }).click();
    await expect(page.getByRole("img", { name: "Test image: an empty stage in blue haze" })).toBeVisible();
    await expectNoAxeViolations(page);
    await page.getByRole("button", { name: "Save draft" }).click();

    await expect(page).toHaveURL(/\/projects\/\d+\?saved=1/);
    projectUrl = new URL(page.url()).pathname;
    const checklist = page.getByRole("region", { name: "Before publishing" });
    await expect(checklist).toContainText("Record the client's permission");
    // Archiving is for ADMIN only, so STAFF is offered just the submit step.
    await expect(page.getByRole("group", { name: "Workflow" }).getByRole("button")).toHaveText(["Submit for review"]);

    await page.getByLabel(/^Permission given by/).fill("Sample Client Co. (test)");
    await page.getByLabel("Date of permission").fill("2026-12-01");
    await page.getByLabel("How it was given").selectOption("EMAIL");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Changes saved.")).toBeVisible();
    await expect(checklist).toContainText("Everything needed for publishing is in place.");
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByText("Submitted for review.")).toBeVisible();
    await expect(page.getByRole("group", { name: "Workflow" }).getByRole("button")).toHaveText(["Return to draft"]);
  });

  test("ADMIN approves and publishes; the public API shows it; preview opens the website (TC-5.3-04/05)", async ({ browser }) => {
    const page = await as(browser, "admin", projectUrl);
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("Approved.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByText("Published. The website shows it within 5 minutes.")).toBeVisible();
    expect(await publicStatus(`/api/v1/projects/${slug}`)).toBe(200);

    // The website's preview page is Batch 32; here the test answers for the website and checks the address opened.
    await page.context().route("http://localhost:3000/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>Website</title>" }));
    const popup = page.waitForEvent("popup");
    await page.getByRole("button", { name: /Preview on the website/ }).click();
    const tab = await popup;
    await tab.waitForURL(/\/preview\//);
    const url = new URL(tab.url());
    expect(url.pathname).toBe(`/preview/our-work/${slug}`);
    expect(await publicStatus(`/api/v1/preview/projects/${slug}?token=${url.searchParams.get("token")}`)).toBe(200);
    await tab.close();
  });

  test("an edit warns before leaving and keeps the live version until published (TC-5.3-07)", async ({ browser }) => {
    const page = await as(browser, "admin", projectUrl);
    await page.getByLabel(/^Title/).fill(`${title} (edited)`);
    page.once("dialog", (dialog) => {
      expect(dialog.message()).toBe("You have unsaved changes. Leave without saving?");
      dialog.dismiss();
    });
    await page.getByRole("link", { name: "Back to projects" }).click();
    await expect(page).toHaveURL(new RegExp(`${projectUrl}`));
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/Changes saved\. The website keeps the published version/)).toBeVisible();
    const api = await request.newContext({ baseURL: API });
    expect((await (await api.get(`/api/v1/projects/${slug}`)).json()).respBody[0].title).toBe(title);
    await api.dispose();
  });

  test("ADMIN unpublishes and deletes the project, then the image (TC-5.3-04, clean-up)", async ({ browser }) => {
    const page = await as(browser, "admin", projectUrl);
    await page.getByRole("button", { name: "Unpublish" }).click();
    await expect(page.getByText(/Unpublished\./)).toBeVisible();
    expect(await publicStatus(`/api/v1/projects/${slug}`)).toBe(404);
    await page.getByRole("button", { name: "Delete project" }).click();
    await page.getByRole("dialog", { name: "Delete this project?" }).getByRole("button", { name: "Delete project" }).click();
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.getByText(title)).toHaveCount(0);
    await expectNoAxeViolations(page);

    await page.getByRole("link", { name: "Media" }).click();
    const card = page.getByRole("listitem").filter({ hasText: fileName }).filter({ has: page.locator("img") });
    await card.getByRole("button", { name: `Delete ${fileName}` }).click();
    await page.getByRole("dialog", { name: "Delete this image?" }).getByRole("button", { name: "Delete image" }).click();
    await expect(page.getByText("Image deleted.")).toBeVisible();
    await expect(card).toHaveCount(0);
  });

  test("ADMIN reorders the gallery by keyboard and the order is saved (TC-5.3-06/08)", async ({ browser }) => {
    const page = await as(browser, "admin", "/gallery");
    const images = page.getByRole("list", { name: "Gallery images" }).getByRole("listitem");
    await expect(images.first()).toBeVisible();
    const first = (await images.first().getByText(/^Gallery image \d+$/).textContent())!;
    await expectNoAxeViolations(page);

    const down = page.getByRole("button", { name: `Move ${first} down` });
    await down.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(`${first} moved to position 2 of`)).toBeVisible();
    await page.reload();
    await expect(images.nth(1)).toContainText(first);

    // Put the seed order back.
    await page.getByRole("button", { name: `Move ${first} up` }).click();
    await expect(page.getByText(`${first} moved to position 1 of`)).toBeVisible();
  });
});

/** Deletes every test project ("E2E Test Project …") and test upload ("e2e-….jpg"), unpublishing first if needed. */
async function removeTestContent() {
  const { api, headers } = await apiSession("admin");
  const projects = (await (await api.get("/api/v1/admin/projects?size=100")).json()).respBody as { id: number; title: string }[];
  for (const p of projects.filter((p) => p.title.startsWith("E2E Test Project"))) {
    const detail = (await (await api.get(`/api/v1/admin/projects/${p.id}`)).json()).respBody[0];
    if (detail.live) await api.post(`/api/v1/admin/projects/${p.id}/actions`, { headers, data: { action: "UNPUBLISH", version: detail.version } });
    await api.delete(`/api/v1/admin/projects/${p.id}`, { headers });
  }
  for (let page = 0; page < 10; page++) {
    const media = (await (await api.get(`/api/v1/admin/media?page=${page}&size=100`)).json()).respBody as { id: number; originalName: string | null }[];
    for (const m of media.filter((m) => /^e2e-[a-z0-9]+\.jpg$/.test(m.originalName ?? ""))) {
      await api.delete(`/api/v1/admin/media/${m.id}`, { headers });
    }
    if (media.length < 100) break;
  }
  await api.dispose();
}

test("the new content pages fit a 320 px screen, navigation with all five links (ADMIN)", async ({ page }) => {
  requireAccounts();
  await page.setViewportSize({ width: 320, height: 700 });
  await signedIn(page, "admin", "/projects");
  await expect(page.getByRole("navigation", { name: "Admin" }).getByRole("link")).toHaveCount(5);
  for (const path of ["/projects", "/projects/new", "/gallery", "/media"]) {
    await page.goto(path);
    await expect(page.getByRole("status", { name: /Loading|Checking/ })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
