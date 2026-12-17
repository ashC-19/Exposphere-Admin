import { resetNav } from "@/test/navigation-mock";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { asset } from "@/test/content-data";
import { fail, fakeApi, ok } from "@/test/fake-api";
import { AnnouncerProvider } from "./Announcer";
import { MediaLibraryView } from "./MediaLibraryView";
import { SessionContext, type CurrentUser } from "./session";

const staff: CurrentUser = { id: 2, email: "staff@example.com", displayName: "Test staff", role: "STAFF", mustChangePassword: false };


function show(replies: Parameters<typeof fakeApi>[0]) {
  const api = fakeApi({ "GET /admin/media?page=0&size=24": [ok([asset(1), asset(2, { altText: null })], { headers: { "X-Total-Pages": "1" } })], ...replies });
  render(
    <SessionContext.Provider value={staff}>
      <AnnouncerProvider>
        <MediaLibraryView api={api} />
      </AnnouncerProvider>
    </SessionContext.Provider>,
  );
  return api;
}

describe("Media library (5.3)", () => {
  beforeEach(() => resetNav("/media"));

  // TC-5.3-01
  it("uploads several files with a progress bar each, and shows the backend's message for a refused one", async () => {
    const api = show({
      "UPLOAD /admin/media good.jpg": [ok([asset(3, { originalName: "good.jpg", altText: null })])],
      "UPLOAD /admin/media bad.gif": [fail(400, "Upload a JPEG, PNG or WebP image.", { fieldErrors: { file: "Upload a JPEG, PNG or WebP image." } })],
    });
    await screen.findByText("photo-1.jpg");
    const files = [new File(["a"], "good.jpg", { type: "image/jpeg" }), new File(["b"], "bad.gif", { type: "image/gif" })];
    // A refused type can still arrive (dropped, or "All files" in the picker): don't let the test filter it out.
    await userEvent.setup({ applyAccept: false }).upload(screen.getByLabelText("Choose images to upload"), files);
    expect(api.upload).toHaveBeenCalledTimes(2);
    const uploads = screen.getByRole("list", { name: "Uploads" });
    expect(await within(uploads).findByText("good.jpg: uploaded")).toBeInTheDocument();
    expect(within(uploads).getByText("bad.gif: Upload a JPEG, PNG or WebP image.")).toBeInTheDocument();
    expect(within(uploads).getAllByRole("progressbar")[0]).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText("good.jpg")).toBeInTheDocument();
    expect(await screen.findByText("1 of 2 images uploaded.")).toBeInTheDocument();
  });

  // TC-5.3-02
  it("flags missing alt text and saves details with the version read", async () => {
    const api = show({ "PATCH /admin/media/2": [ok([asset(2, { altText: "Guests at a gala", version: 1 })])] });
    const card = (await screen.findByText("photo-2.jpg")).closest("li")!;
    expect(within(card).getByText("Alt text missing")).toBeInTheDocument();
    await userEvent.click(within(card).getByRole("button", { name: "Edit details of photo-2.jpg" }));
    const dialog = screen.getByRole("dialog", { name: "Image details" });
    await userEvent.type(within(dialog).getByLabelText(/Alt text/), "Guests at a gala");
    await userEvent.click(within(dialog).getByRole("checkbox", { name: /stock photo/i }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Save details" }));
    expect(api.send).toHaveBeenCalledWith("PATCH", "/admin/media/2", {
      altText: "Guests at a gala", caption: "", credit: "", stock: true, version: 0,
    });
    expect(await screen.findByText("Details saved.")).toBeInTheDocument();
    expect(within(card).queryByText("Alt text missing")).not.toBeInTheDocument();
  });

  it("shows the in-use message when a delete is refused, and removes the image when it is not", async () => {
    show({
      "DELETE /admin/media/1": [fail(409, 'This image is in use by project "Summit". Remove it there first.')],
      "DELETE /admin/media/2": [ok([])],
    });
    const first = (await screen.findByText("photo-1.jpg")).closest("li")!;
    await userEvent.click(within(first).getByRole("button", { name: "Delete photo-1.jpg" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Delete this image?" })).getByRole("button", { name: "Delete image" }));
    expect(await screen.findByText('This image is in use by project "Summit". Remove it there first.')).toBeInTheDocument();

    const second = screen.getByText("photo-2.jpg").closest("li")!;
    await userEvent.click(within(second).getByRole("button", { name: "Delete photo-2.jpg" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Delete this image?" })).getByRole("button", { name: "Delete image" }));
    expect(await screen.findByText("Image deleted.")).toBeInTheDocument();
    expect(screen.queryByText("photo-2.jpg")).not.toBeInTheDocument();
  });

  // TC-5.7-03: names, alt text and captions are shown as text, never as markup
  it("shows script-like file names and alt text as plain text", async () => {
    const attack = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';
    show({ "GET /admin/media?page=0&size=24": [ok([asset(1, { originalName: attack, altText: attack, caption: attack })], { headers: { "X-Total-Pages": "1" } })] });
    expect(await screen.findAllByText(attack, { exact: false })).not.toHaveLength(0);
    expect(document.querySelector("main script, ul script")).toBeNull();
    expect(document.querySelector('img[src="x"]')).toBeNull();
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });
});
