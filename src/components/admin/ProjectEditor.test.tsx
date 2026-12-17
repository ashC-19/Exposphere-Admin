import { nav, resetNav } from "@/test/navigation-mock";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { asset } from "@/test/content-data";
import { fail, fakeApi, ok } from "@/test/fake-api";
import { AnnouncerProvider } from "./Announcer";
import { ProjectEditor } from "./ProjectEditor";
import { SessionContext, type CurrentUser } from "./session";

const admin: CurrentUser = { id: 1, email: "admin@example.com", displayName: "Test admin", role: "ADMIN", mustChangePassword: false };
const ref = (id: number) => ({ id, url: `/media/${String(id).padStart(32, "0")}.jpg`, width: 1600, height: 900, altText: `Stage photo ${id}`, stock: false });

const project = (extra: Record<string, unknown> = {}) => ({
  id: 7, title: "Sample Summit", slug: "sample-summit", category: "corporate-events", shortDescription: "A short line.",
  overview: "Overview.", challenge: null, approach: null, execution: null, outcome: null, clientName: null, location: null,
  eventDate: null, cover: ref(1), featured: false, position: 0, seoTitle: null, seoDescription: null,
  services: ["brand-activations"], images: [{ asset: ref(1), caption: "Stage" }], relatedProjects: [],
  permission: { givenBy: null, date: null, method: null, note: null, documentRef: null },
  status: "APPROVED", live: false, hasUnpublishedChanges: false, slugLocked: false,
  allowedActions: ["RETURN", "PUBLISH", "ARCHIVE"],
  publishProblems: [{ field: "permission", message: "Record the client's permission: who gave it, the date and how (email, written or verbal)." }],
  placeholder: false, version: 3, ...extra,
});
const others = [
  { id: 7, title: "Sample Summit", slug: "sample-summit", category: "corporate-events", status: "APPROVED" },
  { id: 8, title: "Other Launch", slug: "other-launch", category: "brand-activations", status: "PUBLISHED" },
];

function show(id: number | null, replies: Parameters<typeof fakeApi>[0] = {}, user = admin) {
  const api = fakeApi({
    "GET /admin/projects?size=100": [ok(others)],
    ...(id ? { [`GET /admin/projects/${id}`]: [ok([project()])] } : {}),
    "GET /admin/media?page=0&size=24": [ok([asset(1), asset(3)], { headers: { "X-Total-Pages": "1" } })],
    ...replies,
  });
  render(
    <SessionContext.Provider value={user}>
      <AnnouncerProvider>
        <ProjectEditor id={id} api={api} />
      </AnnouncerProvider>
    </SessionContext.Provider>,
  );
  return api;
}

describe("Project editor (5.3)", () => {
  beforeEach(() => resetNav("/projects/new"));
  afterEach(() => vi.restoreAllMocks());

  // TC-5.3-03
  it("creates a project: suggested address, counters, pickers, services and permission record", async () => {
    const api = show(null, { "POST /admin/projects": [ok([project({ id: 9, status: "DRAFT" })])] });
    const title = await screen.findByLabelText(/^Title/);
    await userEvent.type(title, "Annual Summit 2026");
    expect(screen.getByLabelText(/^Web address/)).toHaveValue("annual-summit-2026");
    expect(screen.getByText("18 of 150 characters")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText(/^Category/), "corporate-events");
    await userEvent.type(screen.getByLabelText(/^Short description/), "A one-line summary.");
    await userEvent.click(screen.getByRole("checkbox", { name: "Brand Activations" }));

    await userEvent.click(screen.getByRole("button", { name: "Choose cover image" }));
    const picker = screen.getByRole("dialog", { name: "Choose the cover image" });
    await userEvent.click(await within(picker).findByRole("radio", { name: /photo-3\.jpg/ }));
    await userEvent.click(within(picker).getByRole("button", { name: "Use this image" }));
    expect(screen.getByRole("img", { name: "Stage photo 3" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Add case-study images" }));
    const multi = screen.getByRole("dialog", { name: "Add case-study images" });
    await userEvent.click(await within(multi).findByRole("checkbox", { name: /photo-1\.jpg/ }));
    await userEvent.click(within(multi).getByRole("button", { name: "Add selected images" }));
    await userEvent.type(screen.getByLabelText("Caption for image 1"), "Main stage");

    await userEvent.type(screen.getByLabelText(/^Permission given by/), "Sample Client Co.");
    await userEvent.type(screen.getByLabelText(/^Date of permission/), "2026-12-01");
    await userEvent.selectOptions(screen.getByLabelText(/^How it was given/), "EMAIL");
    await userEvent.click(screen.getByRole("checkbox", { name: "Other Launch" }));
    await userEvent.click(screen.getByRole("button", { name: "Save draft" }));

    expect(api.send).toHaveBeenCalledWith("POST", "/admin/projects", expect.objectContaining({
      title: "Annual Summit 2026",
      slug: "annual-summit-2026",
      category: "corporate-events",
      shortDescription: "A one-line summary.",
      coverAssetId: 3,
      services: ["brand-activations"],
      images: [{ assetId: 1, caption: "Main stage" }],
      relatedProjectIds: [8],
      permission: { givenBy: "Sample Client Co.", date: "2026-12-01", method: "EMAIL", note: "", documentRef: "" },
      featured: false,
    }));
    expect(nav.replace).toHaveBeenCalledWith("/projects/9?saved=1");
  });

  it("shows the server's field errors on the fields and in a summary", async () => {
    show(null, {
      "POST /admin/projects": [fail(400, "This field is required.", {
        fieldErrors: { title: "This field is required.", slug: "Another project already uses this address." },
      })],
    });
    await userEvent.click(await screen.findByRole("button", { name: "Save draft" }));
    const summary = await screen.findByRole("alert");
    expect(within(summary).getByRole("link", { name: "Another project already uses this address." })).toHaveAttribute("href", "#project-slug");
    expect(screen.getByLabelText(/^Web address/)).toHaveAccessibleDescription(/Another project already uses this address/);
  });

  // TC-5.3-02, TC-5.3-04
  it("lists what stops publishing and offers only the backend's allowed actions", async () => {
    const api = show(7, { "POST /admin/projects/7/actions": [ok([project({ status: "PUBLISHED", live: true, allowedActions: ["UNPUBLISH", "ARCHIVE"], publishProblems: [], version: 4 })])] });
    const checklist = await screen.findByRole("region", { name: "Before publishing" });
    expect(checklist).toHaveTextContent("Record the client's permission");
    const actions = screen.getByRole("group", { name: "Workflow" });
    expect(within(actions).getAllByRole("button").map((b) => b.textContent)).toEqual(["Return to draft", "Publish", "Archive"]);
    await userEvent.click(within(actions).getByRole("button", { name: "Publish" }));
    expect(api.send).toHaveBeenCalledWith("POST", "/admin/projects/7/actions", { action: "PUBLISH", version: 3 });
    expect(await screen.findByText("Published. The website shows it within 5 minutes.")).toBeInTheDocument();
    expect(screen.getAllByText("Published").length).toBeGreaterThan(0);
  });

  it("shows STAFF only the submit step when the backend allows only that", async () => {
    show(7, { "GET /admin/projects/7": [ok([project({ status: "DRAFT", allowedActions: ["SUBMIT"] })])] }, { ...admin, role: "STAFF" });
    const actions = await screen.findByRole("group", { name: "Workflow" });
    expect(within(actions).getAllByRole("button").map((b) => b.textContent)).toEqual(["Submit for review"]);
  });

  // TC-5.3-05
  it("opens the website preview in a new tab", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    show(7, { "POST /admin/projects/7/preview-link": [ok([{ token: "t", expiresAt: "x", path: "/preview/our-work/sample-summit?token=t" }])] });
    await userEvent.click(await screen.findByRole("button", { name: /Preview on the website/ }));
    expect(open).toHaveBeenCalledWith("http://localhost:3000/preview/our-work/sample-summit?token=t", "_blank", "noopener,noreferrer");
  });

  // TC-5.3-07
  it("explains a conflict with a reload, and warns before leaving with unsaved changes", async () => {
    show(7, {
      "PUT /admin/projects/7": [fail(409, "Someone else changed this project. Reload it to see the latest version.", { code: "RES_412" })],
    });
    const title = await screen.findByLabelText(/^Title/);
    await userEvent.type(title, " Plus");
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await userEvent.click(screen.getByRole("link", { name: "Back to projects" }));
    expect(confirm).toHaveBeenCalledWith("You have unsaved changes. Leave without saving?");

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Someone else changed this project.");
    expect(within(alert).getByRole("button", { name: "Reload project" })).toBeInTheDocument();
  });

  it("keeps the address fixed once the project has been published", async () => {
    show(7, { "GET /admin/projects/7": [ok([project({ slugLocked: true })])] });
    expect(await screen.findByLabelText(/^Web address/)).toHaveAttribute("readonly");
  });
});
