import { nav, resetNav } from "@/test/navigation-mock";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { fail, fakeApi, ok } from "@/test/fake-api";
import { SignInForm } from "./SignInForm";

const user = { id: 1, email: "staff@example.com", displayName: "Test staff", role: "STAFF", mustChangePassword: false };

async function fillAndSubmit(email = "staff@example.com", password = "Correct-Horse-Battery-42") {
  if (email) await userEvent.type(screen.getByLabelText(/Email/), email);
  if (password) await userEvent.type(screen.getByLabelText(/Password/), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

// TC-4.3-02, TC-4.3-03, TC-4.3-04, TC-4.3-05
describe("SignInForm", () => {
  beforeEach(() => resetNav("/sign-in"));

  it("signs in and opens the enquiries page", async () => {
    const api = fakeApi({ "POST /auth/login": [ok([{ user, csrfToken: "t" }])] });
    render(<SignInForm api={api} />);
    await fillAndSubmit();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/enquiries"));
    expect(api.signIn).toHaveBeenCalledWith("staff@example.com", "Correct-Horse-Battery-42");
  });

  it("returns to the page asked for, but only on this site", async () => {
    resetNav("/sign-in", "next=/enquiries/EXP-2612-ABCDEF");
    const api = fakeApi({ "POST /auth/login": [ok([{ user, csrfToken: "t" }])] });
    const first = render(<SignInForm api={api} />);
    await fillAndSubmit();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/enquiries/EXP-2612-ABCDEF"));
    first.unmount();

    resetNav("/sign-in", "next=//evil.example.com");
    render(<SignInForm api={api} />);
    await fillAndSubmit();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/enquiries"));
  });

  it("sends a temporary password to the change page first", async () => {
    resetNav("/sign-in", "next=/users");
    const api = fakeApi({
      "POST /auth/login": [ok([{ user: { ...user, mustChangePassword: true }, csrfToken: "t" }])],
    });
    render(<SignInForm api={api} />);
    await fillAndSubmit();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/change-password?next=%2Fusers"));
  });

  it("shows the server's generic message and moves focus to it", async () => {
    const message = "The email or password is not correct. After 5 failed attempts the account is locked for 15 minutes.";
    const api = fakeApi({ "POST /auth/login": [fail(401, message, { code: "SEC_401" })] });
    render(<SignInForm api={api} />);
    await fillAndSubmit();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(message);
    expect(alert).toHaveFocus();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("checks for empty fields before calling the server", async () => {
    const api = fakeApi({});
    render(<SignInForm api={api} />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter your email address.");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your password.");
    expect(screen.getByLabelText(/Email/)).toHaveAttribute("aria-invalid", "true");
    expect(api.signIn).not.toHaveBeenCalled();
  });

  it("explains an expired session and a sign-out", () => {
    resetNav("/sign-in", "expired=1");
    const { unmount } = render(<SignInForm api={fakeApi({})} />);
    expect(screen.getByRole("status")).toHaveTextContent("Your session has expired. Please sign in again.");
    unmount();
    resetNav("/sign-in", "signedOut=1");
    render(<SignInForm api={fakeApi({})} />);
    expect(screen.getByRole("status")).toHaveTextContent("You have signed out.");
  });

  it("disables the button while signing in", async () => {
    let finish: (v: unknown) => void = () => {};
    const api = fakeApi({});
    api.signIn.mockImplementation(() => new Promise((resolve) => (finish = resolve)) as never);
    render(<SignInForm api={api} />);
    await fillAndSubmit();
    expect(screen.getByRole("button", { name: /Signing in/ })).toBeDisabled();
    finish(ok([{ user, csrfToken: "t" }]));
    await waitFor(() => expect(nav.replace).toHaveBeenCalled());
  });
});
