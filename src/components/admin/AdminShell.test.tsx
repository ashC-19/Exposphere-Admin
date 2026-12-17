import { nav, resetNav } from "@/test/navigation-mock";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, fakeApi, ok } from "@/test/fake-api";
import { AdminShell } from "./AdminShell";
import { RequireRole } from "./RequireRole";

const staff = { id: 2, email: "staff@example.com", displayName: "Test staff", role: "STAFF", mustChangePassword: false };
const admin = { ...staff, id: 1, displayName: "Test admin", role: "ADMIN" };

describe("AdminShell", () => {
  beforeEach(() => resetNav("/enquiries"));

  it("checks the session before showing anything private", async () => {
    const api = fakeApi({ "GET /auth/me": [ok([staff])] });
    render(<AdminShell api={api}><p>Private content</p></AdminShell>);
    expect(screen.getByRole("status", { name: "Checking your session…" })).toBeInTheDocument();
    expect(screen.queryByText("Private content")).toBeNull();
    expect(await screen.findByText("Private content")).toBeInTheDocument();
  });

  // TC-4.3-06
  it("shows Users in the navigation for ADMIN only", async () => {
    const { unmount } = render(<AdminShell api={fakeApi({ "GET /auth/me": [ok([staff])] })}><p>x</p></AdminShell>);
    const navStaff = await screen.findByRole("navigation", { name: "Admin" });
    expect(within(navStaff).getByRole("link", { name: "Enquiries" })).toHaveAttribute("aria-current", "page");
    expect(within(navStaff).queryByRole("link", { name: "Users" })).toBeNull();
    // 5.3: content screens for both roles
    expect(within(navStaff).getAllByRole("link").map((l) => l.textContent)).toEqual(["Enquiries", "Projects", "Gallery", "Media"]);
    unmount();

    render(<AdminShell api={fakeApi({ "GET /auth/me": [ok([admin])] })}><p>x</p></AdminShell>);
    const navAdmin = await screen.findByRole("navigation", { name: "Admin" });
    expect(within(navAdmin).getByRole("link", { name: "Users" })).toHaveAttribute("href", "/users");
    expect(screen.getByText("Test admin")).toBeInTheDocument();
  });

  // TC-4.3-03 / TC-4.3-04
  it("sends an ended session to sign in, remembering the page", async () => {
    resetNav("/enquiries/EXP-2612-ABCDEF", "tab=notes");
    const api = fakeApi({ "GET /auth/me": [fail(401, "Your session has expired.", { code: "SEC_440" })] });
    render(<AdminShell api={api}><p>x</p></AdminShell>);
    // the shell registers the API's session listener; call it as the API would
    await waitFor(() => expect(api.setListeners).toHaveBeenCalled());
    api.setListeners.mock.calls[0][0].onSessionEnded?.("expired");
    expect(nav.replace).toHaveBeenCalledWith(
      "/sign-in?expired=1&next=%2Fenquiries%2FEXP-2612-ABCDEF%3Ftab%3Dnotes",
    );
  });

  // TC-4.3-05
  it("sends a temporary password to the change page first", async () => {
    const api = fakeApi({ "GET /auth/me": [ok([{ ...staff, mustChangePassword: true }])] });
    render(<AdminShell api={api}><p>Private content</p></AdminShell>);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/change-password?next=%2Fenquiries"));
    expect(screen.queryByText("Private content")).toBeNull();
  });

  it("offers a retry when the server cannot be reached", async () => {
    const api = fakeApi({
      "GET /auth/me": [fail(0, "The server could not be reached.", { kind: "network" }), ok([staff])],
    });
    render(<AdminShell api={api}><p>Private content</p></AdminShell>);
    expect(await screen.findByRole("alert")).toHaveTextContent("The server could not be reached.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Private content")).toBeInTheDocument();
  });

  // TC-4.3-02
  it("signs out and leaves nothing private in memory", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, replace: assign });
    const api = fakeApi({ "GET /auth/me": [ok([staff])], "POST /auth/logout": [ok([])] });
    render(<AdminShell api={api}><p>x</p></AdminShell>);
    await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/sign-in?signedOut=1"));
    expect(api.signOut).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("has a skip link to the main content", async () => {
    render(<AdminShell api={fakeApi({ "GET /auth/me": [ok([staff])] })}><p>x</p></AdminShell>);
    expect(await screen.findByRole("link", { name: "Skip to main content" })).toHaveAttribute("href", "#main");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
  });
});

// TC-4.3-06: typing the URL of an ADMIN page as STAFF shows "not allowed".
describe("RequireRole", () => {
  beforeEach(() => resetNav("/users"));

  it("shows a not-allowed page to STAFF", async () => {
    render(
      <AdminShell api={fakeApi({ "GET /auth/me": [ok([staff])] })}>
        <RequireRole role="ADMIN"><p>User list</p></RequireRole>
      </AdminShell>,
    );
    expect(await screen.findByRole("heading", { name: "Not allowed" })).toBeInTheDocument();
    expect(screen.queryByText("User list")).toBeNull();
  });

  it("shows the page to ADMIN", async () => {
    render(
      <AdminShell api={fakeApi({ "GET /auth/me": [ok([admin])] })}>
        <RequireRole role="ADMIN"><p>User list</p></RequireRole>
      </AdminShell>,
    );
    expect(await screen.findByText("User list")).toBeInTheDocument();
  });
});
