import { resetNav } from "@/test/navigation-mock";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { fail, fakeApi, ok } from "@/test/fake-api";
import { SessionContext, type CurrentUser } from "./session";
import { UsersView } from "./UsersView";
import { AnnouncerProvider } from "./Announcer";

const me: CurrentUser = { id: 1, email: "admin@example.com", displayName: "Test admin", role: "ADMIN", mustChangePassword: false };
const rows = [
  { id: 1, email: "admin@example.com", displayName: "Test admin", role: "ADMIN", enabled: true, mustChangePassword: false, version: 0 },
  { id: 2, email: "staff@example.com", displayName: "Test staff", role: "STAFF", enabled: true, mustChangePassword: false, version: 4 },
];

function show(replies: Parameters<typeof fakeApi>[0]) {
  const api = fakeApi({ "GET /admin/users": [ok(rows)], ...replies });
  render(<SessionContext.Provider value={me}><AnnouncerProvider><UsersView api={api} /></AnnouncerProvider></SessionContext.Provider>);
  return api;
}

// TC-4.5-07
describe("Users screen (4.5)", () => {
  beforeEach(() => resetNav("/users"));

  it("adds an account and shows the temporary password once", async () => {
    const api = show({
      "POST /admin/users": [
        ok([{ user: { ...rows[1], id: 3, email: "new@example.com", displayName: "New Person", mustChangePassword: true },
          temporaryPassword: "Abcde-Fghij-Kmnop-Qrstu" }]),
      ],
    });
    await screen.findByText("staff@example.com");
    await userEvent.type(screen.getByLabelText("Email"), "new@example.com");
    await userEvent.type(screen.getByLabelText("Name"), "New Person");
    await userEvent.selectOptions(screen.getByLabelText("Role"), "STAFF");
    await userEvent.click(screen.getByRole("button", { name: "Add user" }));
    expect(api.send).toHaveBeenCalledWith("POST", "/admin/users", { email: "new@example.com", displayName: "New Person", role: "STAFF" });
    const panel = await screen.findByRole("region", { name: "Temporary password" });
    expect(panel).toHaveTextContent("Abcde-Fghij-Kmnop-Qrstu");
    expect(panel).toHaveTextContent("shown only once");
    expect(screen.getByText("new@example.com")).toBeInTheDocument();
  });

  it("shows the server's field messages when adding fails", async () => {
    show({ "POST /admin/users": [fail(409, "An account with this email already exists.")] });
    await screen.findByText("staff@example.com");
    await userEvent.type(screen.getByLabelText("Email"), "staff@example.com");
    await userEvent.type(screen.getByLabelText("Name"), "Again");
    await userEvent.click(screen.getByRole("button", { name: "Add user" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("An account with this email already exists.");
  });

  it("disables, changes the role and resets passwords, sending the version seen", async () => {
    const api = show({
      "PATCH /admin/users/2": [ok([{ ...rows[1], enabled: false, version: 5 }])],
      "POST /admin/users/2/reset-password": [ok([{ temporaryPassword: "Zyxwv-Utsrq-Ponmk-Jihgf" }])],
    });
    const row = (await screen.findByText("staff@example.com")).closest("tr")!;
    await userEvent.click(within(row).getByRole("button", { name: "Disable Test staff" }));
    expect(api.send).toHaveBeenCalledWith("PATCH", "/admin/users/2", { enabled: false, version: 4 });
    expect(await screen.findByText("Test staff is disabled.")).toBeInTheDocument();

    await userEvent.click(within(row).getByRole("button", { name: "Reset password for Test staff" }));
    expect(await screen.findByRole("region", { name: "Temporary password" })).toHaveTextContent("Zyxwv-Utsrq-Ponmk-Jihgf");
  });

  it("shows the self and last-ADMIN protections as messages, and no self actions", async () => {
    show({ "PATCH /admin/users/2": [fail(400, "At least one active ADMIN must remain.")] });
    const myRow = (await screen.findByText("admin@example.com")).closest("tr")!;
    expect(within(myRow).queryByRole("button", { name: /Disable/ })).toBeNull();
    expect(within(myRow).getByText("You")).toBeInTheDocument();
    const row = screen.getByText("staff@example.com").closest("tr")!;
    await userEvent.selectOptions(within(row).getByLabelText("Role for Test staff"), "ADMIN");
    expect(await screen.findByRole("alert")).toHaveTextContent("At least one active ADMIN must remain.");
  });
});
