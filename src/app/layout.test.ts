import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Manrope: () => ({ variable: "font-manrope" }),
  Inter: () => ({ variable: "font-inter" }),
}));

// TC-4.3-09: never indexed (metadata as well as the X-Robots-Tag header).
describe("Root layout metadata", () => {
  it("tells search engines not to index or follow", async () => {
    const { metadata } = await import("./layout");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
