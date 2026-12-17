import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";

/** Sub-module 1.5: Button (TC-1.5-01 to 05). */
describe("Button", () => {
  it("defaults to the primary variant (gold with navy text)", () => {
    render(<Button>Discuss Your Event</Button>);
    const button = screen.getByRole("button", { name: "Discuss Your Event" });
    expect(button).toHaveAttribute("data-variant", "primary");
    expect(button).toHaveClass("bg-gold", "text-midnight");
  });

  it.each([
    ["secondary", "border-midnight"],
    ["dark", "bg-midnight"],
    ["text", "underline-offset-4"],
  ] as const)("renders the %s variant", (variant, cls) => {
    render(<Button variant={variant}>Label</Button>);
    const button = screen.getByRole("button", { name: "Label" });
    expect(button).toHaveAttribute("data-variant", variant);
    expect(button).toHaveClass(cls);
  });

  it("is at least 48px tall (touch target)", () => {
    render(<Button variant="text">Label</Button>);
    expect(screen.getByRole("button")).toHaveClass("min-h-12");
  });

  it("renders a type=button element by default", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });

  it("renders a link with button styling when given href", () => {
    render(<Button href="/contact">Discuss Your Event</Button>);
    const link = screen.getByRole("link", { name: "Discuss Your Event" });
    expect(link).toHaveAttribute("href", "/contact");
    expect(link).toHaveClass("bg-gold");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("can be reached with Tab and triggered with Enter and Space", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Send</Button>);
    await user.tab();
    expect(screen.getByRole("button")).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("disabled button cannot be clicked", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Send
      </Button>,
    );
    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("disabled link is not rendered as a link", () => {
    render(
      <Button href="/contact" disabled>
        Discuss Your Event
      </Button>,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Discuss Your Event").closest("[aria-disabled]")).toHaveAttribute("aria-disabled", "true");
  });

  it("optional arrow is decorative", () => {
    const { container } = render(<Button arrow>Explore Services</Button>);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", { name: "Explore Services" })).toBeInTheDocument();
  });

  it("adapts outline and text variants on dark surfaces", () => {
    render(
      <>
        <Button variant="secondary" tone="dark">
          A
        </Button>
        <Button variant="text" tone="dark">
          B
        </Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "A" })).toHaveClass("border-white", "text-white");
    expect(screen.getByRole("button", { name: "B" })).toHaveClass("text-gold");
  });
});
