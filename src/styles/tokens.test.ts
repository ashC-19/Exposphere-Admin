import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Sub-module 1.4: design tokens (TC-1.4-01 to 04). */
const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");

function token(name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`token --${name} not defined`);
  return match[1].trim();
}

// WCAG 2.x relative luminance and contrast ratio
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(fg: string, bg: string): number {
  const [a, b] = [luminance(token(`color-${fg}`)), luminance(token(`color-${bg}`))];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("brand colours", () => {
  it.each([
    ["midnight", "#101B2D"],
    ["deep-navy", "#1E3450"],
    ["gold", "#C5A46D"],
    ["gold-dark", "#8A672D"],
    ["ivory", "#F5F1E9"],
    ["white", "#FFFFFF"],
    ["slate", "#697386"],
    ["slate-on-light", "#636C7E"],
    ["slate-on-dark", "#AEB5C2"],
    ["error", "#B42318"],
    ["error-on-dark", "#F4A49A"],
  ])("--color-%s is %s", (name, hex) => {
    expect(token(`color-${name}`).toUpperCase()).toBe(hex);
  });
});

describe("approved text pairs meet WCAG AA (4.5:1)", () => {
  it.each([
    ["midnight", "white"],
    ["midnight", "ivory"],
    ["midnight", "gold"], // primary button text
    ["white", "midnight"],
    ["white", "deep-navy"],
    ["ivory", "midnight"],
    ["ivory", "deep-navy"],
    ["gold", "midnight"],
    ["gold", "deep-navy"],
    ["gold-dark", "white"],
    ["gold-dark", "ivory"],
    ["slate", "white"],
    ["slate-on-light", "white"],
    ["slate-on-light", "ivory"],
    ["slate-on-dark", "midnight"],
    ["slate-on-dark", "deep-navy"],
    ["error", "white"],
    ["error", "ivory"],
    ["error-on-dark", "midnight"],
    ["error-on-dark", "deep-navy"],
  ])("%s on %s", (fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("focus rings are visible (3:1)", () => {
  it.each([
    ["midnight", "white"],
    ["midnight", "ivory"],
    ["gold", "midnight"],
    ["gold", "deep-navy"],
  ])("%s ring on %s", (ring, bg) => {
    expect(contrast(ring, bg)).toBeGreaterThanOrEqual(3);
  });

  it("light surfaces use the navy ring, dark surfaces the gold ring", () => {
    expect(css).toMatch(/--focus-ring-color:\s*var\(--color-midnight\)/);
    expect(css).toMatch(/\[data-surface="dark"\][^{]*\{[^}]*--focus-ring-color:\s*var\(--color-gold\)/);
  });
});

describe("brand rule: Champagne Gold is never text on light surfaces", () => {
  it.each(["white", "ivory"])("gold on %s fails even 3:1, so gold-dark must be used", (bg) => {
    expect(contrast("gold", bg)).toBeLessThan(3);
    expect(contrast("gold-dark", bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("type scale matches the approved mobile/desktop sizes", () => {
  it.each([
    ["hero", 40, 64],
    ["page", 36, 52],
    ["section", 30, 42],
    ["h3", 24, 30],
    ["h4", 20, 22],
    ["body-lg", 17, 18],
  ])("--text-%s is fluid from %ipx to %ipx", (name, min, max) => {
    const m = token(`text-${name}`).match(/^clamp\(([\d.]+)rem,.*,\s*([\d.]+)rem\)$/);
    expect(m).not.toBeNull();
    expect(Number(m![1]) * 16).toBe(min);
    expect(Number(m![2]) * 16).toBe(max);
  });

  it.each([
    ["body", 16],
    ["small", 14],
    ["label", 12],
  ])("--text-%s is %ipx", (name, px) => {
    expect(Number(token(`text-${name}`).replace("rem", "")) * 16).toBe(px);
  });
});

describe("shape, layout and motion", () => {
  it("radii are 8 / 12 / 16px", () => {
    expect(token("radius-control")).toBe("0.5rem");
    expect(token("radius-card")).toBe("0.75rem");
    expect(token("radius-feature")).toBe("1rem");
  });

  it("content width is 1280px", () => {
    expect(token("container-content")).toBe("80rem");
  });

  it("fonts: Manrope for headings, Inter for body", () => {
    expect(token("font-heading")).toContain("var(--font-manrope)");
    expect(token("font-body")).toContain("var(--font-inter)");
  });

  it("motion is switched off for reduced-motion users", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*transition-duration:\s*0\.01ms !important/);
  });

  it("has no dark-mode colour switching", () => {
    expect(css).not.toMatch(/prefers-color-scheme/);
  });
});
