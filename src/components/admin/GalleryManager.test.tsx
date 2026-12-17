import { resetNav } from "@/test/navigation-mock";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { asset } from "@/test/content-data";
import { fakeApi, ok } from "@/test/fake-api";
import { AnnouncerProvider } from "./Announcer";
import { GalleryView } from "./GalleryView";
import { SessionContext, type CurrentUser } from "./session";

const admin: CurrentUser = { id: 1, email: "admin@example.com", displayName: "Test admin", role: "ADMIN", mustChangePassword: false };
const ref = (id: number, alt: string | null = `Stage photo ${id}`) => ({ id, url: `/media/${id}.jpg`, width: 1600, height: 900, altText: alt, stock: false });
const item = (id: number, extra: Record<string, unknown> = {}) => ({
  id, asset: ref(id), caption: null, category: null, project: null, featured: false, position: id,
  permission: { givenBy: null, date: null, method: null, note: null, documentRef: null },
  status: "DRAFT", live: false, allowedActions: ["SUBMIT", "ARCHIVE"], publishProblems: [], placeholder: false, version: 0, ...extra,
});

function show(replies: Parameters<typeof fakeApi>[0] = {}, user = admin) {
  const api = fakeApi({
    "GET /admin/gallery?size=100": [ok([item(1, { status: "PUBLISHED", live: true, allowedActions: ["UNPUBLISH", "ARCHIVE"] }), item(2, {
      asset: ref(2, null), publishProblems: [{ field: "assetId", message: "Add alt text to every image in the media library." }],
    })])],
    "GET /admin/projects?size=100": [ok([{ id: 8, title: "Other Launch", slug: "other-launch", status: "PUBLISHED" }])],
    "GET /admin/media?page=0&size=24": [ok([asset(5), asset(6)], { headers: { "X-Total-Pages": "1" } })],
    ...replies,
  });
  render(
    <SessionContext.Provider value={user}>
      <AnnouncerProvider>
        <GalleryView api={api} />
      </AnnouncerProvider>
    </SessionContext.Provider>,
  );
  return api;
}

// TC-5.3-08
describe("Gallery manager (5.3)", () => {
  beforeEach(() => resetNav("/gallery"));

  it("adds library images to the gallery as drafts", async () => {
    const api = show({ "POST /admin/gallery": [ok([item(5)]), ok([item(6)])] });
    await screen.findByText("Gallery image 1");
    await userEvent.click(screen.getByRole("button", { name: "Add images from the library" }));
    const picker = screen.getByRole("dialog", { name: "Add images to the gallery" });
    await userEvent.click(await within(picker).findByRole("checkbox", { name: /photo-5\.jpg/ }));
    await userEvent.click(within(picker).getByRole("checkbox", { name: /photo-6\.jpg/ }));
    await userEvent.click(within(picker).getByRole("button", { name: "Add to the gallery" }));
    expect(api.send).toHaveBeenCalledWith("POST", "/admin/gallery", { assetId: 5, featured: false });
    expect(api.send).toHaveBeenCalledWith("POST", "/admin/gallery", { assetId: 6, featured: false });
    expect(await screen.findByText("2 images added as drafts.")).toBeInTheDocument();
    expect(screen.getByText("Gallery image 6")).toBeInTheDocument();
  });

  it("edits category, project link, featured and permission for an offline image", async () => {
    const api = show({ "PUT /admin/gallery/2": [ok([item(2, { category: "luxury-weddings", version: 1 })])] });
    const card = (await screen.findByText("Gallery image 2")).closest("li")!;
    expect(within(card).getByText("Add alt text to every image in the media library.")).toBeInTheDocument();
    await userEvent.click(within(card).getByRole("button", { name: "Edit Gallery image 2" }));
    const dialog = screen.getByRole("dialog", { name: "Gallery image details" });
    await userEvent.selectOptions(within(dialog).getByLabelText("Category"), "luxury-weddings");
    await userEvent.selectOptions(within(dialog).getByLabelText("Linked project (optional)"), "8");
    await userEvent.type(within(dialog).getByLabelText(/Permission given by/), "Sample Client Co.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save details" }));
    expect(api.send).toHaveBeenCalledWith("PUT", "/admin/gallery/2", expect.objectContaining({
      assetId: 2, category: "luxury-weddings", projectId: 8, featured: false, version: 0,
      permission: expect.objectContaining({ givenBy: "Sample Client Co." }),
    }));
    expect(await screen.findByText("Details saved.")).toBeInTheDocument();
  });

  it("runs workflow steps and shows that a live image must be unpublished before editing", async () => {
    const api = show({ "POST /admin/gallery/1/actions": [ok([item(1, { status: "APPROVED", allowedActions: ["RETURN", "PUBLISH", "ARCHIVE"], version: 1 })])] });
    const card = (await screen.findByText("Gallery image 1")).closest("li")!;
    expect(within(card).queryByRole("button", { name: "Edit Gallery image 1" })).not.toBeInTheDocument();
    expect(within(card).getByText("Unpublish to change it.")).toBeInTheDocument();
    await userEvent.click(within(card).getByRole("button", { name: "Unpublish Gallery image 1" }));
    expect(api.send).toHaveBeenCalledWith("POST", "/admin/gallery/1/actions", { action: "UNPUBLISH", version: 0 });
    expect(await screen.findByText("Unpublished. The website stops showing it within 5 minutes.")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Publish Gallery image 1" })).toBeInTheDocument();
  });

  it("reorders for ADMIN", async () => {
    const api = show({ "PUT /admin/gallery/order": [ok([])] });
    await screen.findByText("Gallery image 1");
    await userEvent.click(screen.getByRole("button", { name: "Move Gallery image 2 up" }));
    expect(api.send).toHaveBeenCalledWith("PUT", "/admin/gallery/order", { ids: [2, 1] });
    expect(await screen.findByText("Gallery image 2 moved to position 1 of 2.")).toBeInTheDocument();
  });
});
