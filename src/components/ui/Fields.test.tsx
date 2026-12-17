import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TextArea } from "./TextArea";
import { TextField } from "./TextField";

/** Sub-module 1.5: TextField and TextArea (TC-1.5-10 to 13). */
describe.each([
  ["TextField", TextField, "INPUT"],
  ["TextArea", TextArea, "TEXTAREA"],
] as const)("%s", (_name, Field, tag) => {
  it("has a visible label linked to the control", () => {
    render(<Field label="Full name" name="fullName" />);
    const control = screen.getByLabelText("Full name");
    expect(control.tagName).toBe(tag);
    expect(control).toHaveAttribute("name", "fullName");
  });

  it("required: native required, visible marker hidden from the accessible name", () => {
    render(<Field label="Full name" name="fullName" required />);
    const control = screen.getByRole("textbox", { name: "Full name" });
    expect(control).toBeRequired();
    expect(screen.getByText("*")).toHaveAttribute("aria-hidden", "true");
  });

  it("links hint and error to the control and marks it invalid", () => {
    render(<Field label="Email" name="email" hint="We reply within one business day" error="Enter a valid email address" />);
    const control = screen.getByRole("textbox", { name: "Email" });
    expect(control).toHaveAttribute("aria-invalid", "true");
    expect(control).toHaveAccessibleDescription("We reply within one business day Enter a valid email address");
    expect(screen.getByText("Enter a valid email address")).toHaveClass("text-error");
  });

  it("error is shown as text with a decorative icon, not colour alone", () => {
    const { container } = render(<Field label="Email" name="email" error="Enter a valid email address" />);
    expect(screen.getByText("Enter a valid email address")).toBeVisible();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("is not invalid without an error", () => {
    render(<Field label="Company" name="company" />);
    expect(screen.getByRole("textbox", { name: "Company" })).not.toHaveAttribute("aria-invalid");
  });

  it("accepts typing", async () => {
    const user = userEvent.setup();
    render(<Field label="Company" name="company" />);
    await user.type(screen.getByRole("textbox", { name: "Company" }), "Sample Co");
    expect(screen.getByRole("textbox", { name: "Company" })).toHaveValue("Sample Co");
  });
});

describe("TextField specifics", () => {
  it("supports input types such as email", () => {
    render(<TextField label="Email" name="email" type="email" />);
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAttribute("type", "email");
  });

  it("is 48px tall", () => {
    render(<TextField label="Email" name="email" />);
    expect(screen.getByRole("textbox")).toHaveClass("h-12");
  });
});
