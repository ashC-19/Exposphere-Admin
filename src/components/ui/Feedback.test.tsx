import { render, screen } from "@testing-library/react";
import { Mail } from "lucide-react";
import { describe, expect, it } from "vitest";
import { Icon } from "./Icon";
import { Spinner } from "./Spinner";

/** Sub-module 1.5: Spinner and Icon (TC-1.5-14, 15). */
describe("Spinner", () => {
  it("is announced as a status named Loading", () => {
    render(<Spinner />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  });

  it("accepts a custom label", () => {
    render(<Spinner label="Checking backend" />);
    expect(screen.getByRole("status", { name: "Checking backend" })).toBeInTheDocument();
  });

  it("stops spinning for reduced-motion users", () => {
    const { container } = render(<Spinner />);
    expect(container.querySelector(".animate-spin")).toHaveClass("motion-reduce:animate-none");
  });
});

describe("Icon", () => {
  it("is decorative without a label", () => {
    const { container } = render(<Icon icon={Mail} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).not.toHaveAttribute("role");
  });

  it("is announced as an image with a label", () => {
    render(<Icon icon={Mail} label="Email" />);
    expect(screen.getByRole("img", { name: "Email" })).toBeInTheDocument();
  });

  it.each([
    ["sm", "16"],
    ["md", "20"],
    ["lg", "24"],
  ] as const)("size %s is %spx with a 1.75 stroke", (size, px) => {
    const { container } = render(<Icon icon={Mail} size={size} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("width", px);
    expect(svg).toHaveAttribute("stroke-width", "1.75");
  });
});
