import { resetNav } from "@/test/navigation-mock";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { fail, fakeApi, ok } from "@/test/fake-api";
import { AdminShell } from "./AdminShell";
import { UsersView } from "./UsersView";

const admin = { id: 1, email: "admin@example.com", displayName: "Test admin", role: "ADMIN", mustChangePassword: false };

// TC-4.3-07: every data view has loading, empty and error states.
describe("UsersView", () => {
  beforeEach(() => resetNav("/users"));

  const shell = (replies: Parameters<typeof fakeApi>[0]) =>
    render(
      <AdminShell api={fakeApi({ "GET /auth/me": [ok([admin])], ...replies })}>
        <UsersView api={fakeApi(replies)} />
      </AdminShell>,
    );

  it("lists accounts", async () => {
    shell({
      "GET /admin/users": [
        ok([{ id: 1, email: "admin@example.com", displayName: "Test admin", role: "ADMIN", enabled: true,
          mustChangePassword: false, version: 0 }]),
      ],
    });
    expect(await screen.findByRole("heading", { name: "Users", level: 1 })).toBeInTheDocument();
    expect(await screen.findByText("admin@example.com")).toBeInTheDocument();
  });

  it("shows an error with a retry", async () => {
    shell({ "GET /admin/users": [fail(500, "Something went wrong on the server. Please try again."), ok([])] });
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on the server.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "No accounts yet" })).toBeInTheDocument();
  });
});

describe("EnquiriesView", () => {
  beforeEach(() => resetNav("/enquiries"));

  it("shows an empty state when there are no enquiries", async () => {
    const { EnquiriesView } = await import("./EnquiriesView");
    render(<EnquiriesView api={fakeApi({ "GET /admin/enquiries": [ok([], { headers: { "X-Total-Elements": "0" } })] })} />);
    expect(screen.getByRole("status", { name: "Loading enquiries…" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "No enquiries yet" })).toBeInTheDocument();
  });

  it("shows an error with a retry", async () => {
    const { EnquiriesView } = await import("./EnquiriesView");
    render(<EnquiriesView api={fakeApi({ "GET /admin/enquiries": [fail(0, "The server could not be reached.", { kind: "network" })] })} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The server could not be reached.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
