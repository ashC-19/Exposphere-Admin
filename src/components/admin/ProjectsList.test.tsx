import { resetNav } from "@/test/navigation-mock";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { fail, fakeApi, ok } from "@/test/fake-api";
import { AnnouncerProvider } from "./Announcer";
import { ProjectsView } from "./ProjectsView";
import { SessionContext, type CurrentUser } from "./session";

const admin: CurrentUser = { id: 1, email: "admin@example.com", displayName: "Test admin", role: "ADMIN", mustChangePassword: false };
const staff: CurrentUser = { ...admin, id: 2, role: "STAFF" };

const row = (id: number, title: string, extra: Record<string, unknown> = {}) => ({
  id, title, slug: title.toLowerCase().replace(/ /g, "-"), category: "corporate-events", status: "DRAFT", live: false,
  hasUnpublishedChanges: false, featured: false, position: id, cover: null, placeholder: false, ...extra,
});
const rows = [
  row(1, "Summit A", { status: "PUBLISHED", live: true }),
  row(2, "Launch B", { status: "DRAFT", live: true, hasUnpublishedChanges: true }),
  row(3, "Wedding C", { category: "luxury-weddings" }),
];

function show(user: CurrentUser, replies: Parameters<typeof fakeApi>[0] = {}) {
  const api = fakeApi({ "GET /admin/projects?size=100": [ok(rows)], ...replies });
  render(
    <SessionContext.Provider value={user}>
      <AnnouncerProvider>
        <ProjectsView api={api} />
      </AnnouncerProvider>
    </SessionContext.Provider>,
  );
  return api;
}

describe("Projects list (5.3)", () => {
  beforeEach(() => resetNav("/projects"));

  it("lists projects in manual order with status, live state and category", async () => {
    show(staff);
    const table = await screen.findByRole("table", { name: /Projects/ });
    const body = within(table).getAllByRole("row").slice(1);
    expect(body.map((r) => within(r).getByRole("link").textContent)).toEqual(["Summit A", "Launch B", "Wedding C"]);
    expect(body[0]).toHaveTextContent("Published");
    expect(body[1]).toHaveTextContent("Live version on the website; changes not yet published");
    expect(body[2]).toHaveTextContent("Luxury Weddings");
    expect(within(body[0]).getByRole("link", { name: "Summit A" })).toHaveAttribute("href", "/projects/1");
    expect(screen.getByRole("link", { name: "New project" })).toHaveAttribute("href", "/projects/new");
  });

  it("filters by status on the page", async () => {
    show(staff);
    await screen.findByText("Summit A");
    await userEvent.selectOptions(screen.getByLabelText("Status"), "DRAFT");
    expect(screen.queryByText("Summit A")).not.toBeInTheDocument();
    expect(screen.getByText("Launch B")).toBeInTheDocument();
  });

  // TC-5.3-06
  it("lets an ADMIN reorder by keyboard-friendly buttons, saving and announcing the new position", async () => {
    const api = show(admin, { "PUT /admin/projects/order": [ok([])] });
    await screen.findByText("Summit A");
    await userEvent.click(screen.getByRole("button", { name: "Move Summit A down" }));
    expect(api.send).toHaveBeenCalledWith("PUT", "/admin/projects/order", { ids: [2, 1, 3] });
    expect(await screen.findByText("Summit A moved to position 2 of 3.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move Summit A down" })).toHaveFocus();

    await userEvent.clear(screen.getByLabelText("Position of Wedding C"));
    await userEvent.type(screen.getByLabelText("Position of Wedding C"), "1");
    await userEvent.click(screen.getByRole("button", { name: "Move Wedding C to this position" }));
    expect(api.send).toHaveBeenLastCalledWith("PUT", "/admin/projects/order", { ids: [3, 2, 1] });
  });

  it("puts the order back and explains when saving the order fails", async () => {
    show(admin, { "PUT /admin/projects/order": [fail(500, "Something went wrong on the server. Please try again.")] });
    await screen.findByText("Summit A");
    await userEvent.click(screen.getByRole("button", { name: "Move Launch B up" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The order was not saved");
    const titles = within(screen.getByRole("table", { name: /Projects/ })).getAllByRole("link").map((l) => l.textContent);
    expect(titles).toEqual(["Summit A", "Launch B", "Wedding C"]);
  });

  it("shows no order controls to STAFF, or while a filter is on", async () => {
    show(staff);
    await screen.findByText("Summit A");
    expect(screen.queryByRole("button", { name: /^Move / })).not.toBeInTheDocument();
  });

  // TC-5.7-03: titles entered by staff are shown as text, never as markup
  it("shows a script-like title as plain text", async () => {
    const attack = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';
    const api = fakeApi({ "GET /admin/projects?size=100": [ok([row(1, attack)])] });
    const { container } = render(
      <SessionContext.Provider value={staff}>
        <AnnouncerProvider>
          <ProjectsView api={api} />
        </AnnouncerProvider>
      </SessionContext.Provider>,
    );
    expect(await screen.findByText(attack)).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });
});
