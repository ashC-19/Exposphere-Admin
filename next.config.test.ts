import { describe, expect, it } from "vitest";
import nextConfig from "./next.config";

// TC-4.3-09: the security headers apply to every page (static assets keep Next.js's own caching).
describe("next.config headers", () => {
  it("adds the security headers to every route", async () => {
    const rules = await nextConfig.headers!();
    expect(rules[0].source).toBe("/:path*");
    const keys = rules[0].headers.map((h) => h.key);
    expect(keys).toEqual(expect.arrayContaining(["X-Robots-Tag", "Cache-Control", "X-Frame-Options"]));
  });

  it("hides the Next.js version header", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
