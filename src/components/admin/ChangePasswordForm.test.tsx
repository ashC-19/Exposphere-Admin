import { nav, resetNav } from "@/test/navigation-mock";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { fail, fakeApi, ok } from "@/test/fake-api";
import { ChangePasswordForm } from "./ChangePasswordForm";

const user = { id: 1, email: "staff@example.com", displayName: "Test staff", role: "STAFF", mustChangePassword: true };

async function fill(current: string, next: string, confirm: string) {
  await userEvent.type(screen.getByLabelText(/Current password/), current);
  await userEvent.type(screen.getByLabelText(/^New password/), next);
  await userEvent.type(screen.getByLabelText(/Confirm new password/), confirm);
  await userEvent.click(screen.getByRole("button", { name: "Change password" }));
}

// TC-4.3-05: a temporary password must be changed before anything else.
describe("ChangePasswordForm", () => {
  beforeEach(() => resetNav("/change-password", "next=/users"));

  it("explains why when the password is temporary", async () => {
    render(<ChangePasswordForm api={fakeApi({ "GET /auth/me": [ok([user])] })} />);
    expect(await screen.findByText(/temporary password/i)).toBeInTheDocument();
  });

  it("changes the password and continues to the page asked for", async () => {
    const api = fakeApi({
      "GET /auth/me": [ok([user])],
      "POST /auth/password": [ok([{ ...user, mustChangePassword: false }])],
    });
    render(<ChangePasswordForm api={api} />);
    await screen.findByLabelText(/Current password/);
    await fill("Temporary-Pass-1234", "Blue-Lantern-Harbour-62", "Blue-Lantern-Harbour-62");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/users"));
    expect(api.send).toHaveBeenCalledWith("POST", "/auth/password", {
      currentPassword: "Temporary-Pass-1234",
      newPassword: "Blue-Lantern-Harbour-62",
    });
  });

  it("checks that both new passwords match", async () => {
    const api = fakeApi({ "GET /auth/me": [ok([user])] });
    render(<ChangePasswordForm api={api} />);
    await screen.findByLabelText(/Current password/);
    await fill("Temporary-Pass-1234", "Blue-Lantern-Harbour-62", "Blue-Lantern-Harbour-63");
    expect(await screen.findByRole("alert")).toHaveTextContent("The new passwords do not match.");
    expect(api.send).not.toHaveBeenCalled();
  });

  it("shows the server's field messages", async () => {
    const api = fakeApi({
      "GET /auth/me": [ok([user])],
      "POST /auth/password": [
        fail(400, "Use at least 12 characters.", { fieldErrors: { newPassword: "Use at least 12 characters." } }),
      ],
    });
    render(<ChangePasswordForm api={api} />);
    await screen.findByLabelText(/Current password/);
    await fill("Temporary-Pass-1234", "short", "short");
    expect(await screen.findByRole("alert")).toHaveTextContent("Use at least 12 characters.");
    expect(screen.getByLabelText(/^New password/)).toHaveAttribute("aria-invalid", "true");
  });
});
