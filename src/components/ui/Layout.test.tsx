import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Container } from "./Container";
import { Heading } from "./Heading";
import { Section } from "./Section";
import { Text } from "./Text";

/** Sub-module 1.5: Heading, Text, Section, Container (TC-1.5-06 to 09). */
describe("Heading", () => {
  it("keeps the HTML level separate from the visual size", () => {
    render(
      <Heading level={2} size="hero">
        Where every moment matters
      </Heading>,
    );
    const h = screen.getByRole("heading", { level: 2, name: "Where every moment matters" });
    expect(h.tagName).toBe("H2");
    expect(h).toHaveClass("text-hero", "font-heading");
  });

  it.each([
    [1, "text-page"],
    [2, "text-section"],
    [3, "text-h3"],
    [4, "text-h4"],
  ] as const)("level %i defaults to %s", (level, cls) => {
    render(<Heading level={level}>Title</Heading>);
    expect(screen.getByRole("heading", { level })).toHaveClass(cls);
  });
});

describe("Text", () => {
  it.each([
    ["lg", "text-body-lg"],
    ["base", "text-body"],
    ["sm", "text-small"],
    ["label", "text-label"],
  ] as const)("size %s renders %s", (size, cls) => {
    render(<Text size={size}>Copy</Text>);
    expect(screen.getByText("Copy")).toHaveClass(cls);
  });

  it("defaults to a paragraph", () => {
    render(<Text>Copy</Text>);
    expect(screen.getByText("Copy").tagName).toBe("P");
  });

  it("muted tone uses the accessible slate shades on light and dark surfaces", () => {
    render(<Text tone="muted">Secondary</Text>);
    expect(screen.getByText("Secondary")).toHaveClass("text-slate-on-light", "in-data-[surface=dark]:text-slate-on-dark");
  });

  it("can limit line length for readability", () => {
    render(<Text measure>Long copy</Text>);
    expect(screen.getByText("Long copy")).toHaveClass("max-w-[65ch]");
  });
});

describe("Section", () => {
  it.each([
    ["white", "bg-white", undefined],
    ["ivory", "bg-ivory", undefined],
    ["midnight", "bg-midnight", "dark"],
    ["deep-navy", "bg-deep-navy", "dark"],
  ] as const)("tone %s", (tone, bg, surface) => {
    render(
      <Section tone={tone} aria-label="s">
        x
      </Section>,
    );
    const section = screen.getByRole("region", { name: "s" });
    expect(section).toHaveClass(bg, "py-section");
    if (surface) {
      expect(section).toHaveAttribute("data-surface", "dark");
      expect(section).toHaveClass("text-white");
    } else {
      expect(section).not.toHaveAttribute("data-surface");
    }
  });

  it("passes aria-labelledby through", () => {
    render(
      <Section aria-labelledby="t">
        <h2 id="t">Our Services</h2>
      </Section>,
    );
    expect(screen.getByRole("region", { name: "Our Services" })).toBeInTheDocument();
  });
});

describe("Container", () => {
  it("centres content at the content width with site padding", () => {
    render(<Container>inner</Container>);
    expect(screen.getByText("inner")).toHaveClass("mx-auto", "max-w-content", "px-site");
  });

  it("can render a semantic element", () => {
    render(<Container as="main">inner</Container>);
    expect(screen.getByRole("main")).toHaveTextContent("inner");
  });
});
