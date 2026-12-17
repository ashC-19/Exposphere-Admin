import { describe, expect, it } from "vitest";
import { securityHeaders } from "./security-headers";

// TC-4.3-09: never indexed, never cached, not framed; a content security policy in production.
describe("securityHeaders", () => {
  const get = (headers: { key: string; value: string }[], key: string) =>
    headers.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;

  it("blocks indexing, caching and framing", () => {
    const headers = securityHeaders("http://localhost:8080", false);
    expect(get(headers, "X-Robots-Tag")).toBe("noindex, nofollow");
    expect(get(headers, "Cache-Control")).toBe("no-store");
    expect(get(headers, "X-Frame-Options")).toBe("DENY");
    expect(get(headers, "X-Content-Type-Options")).toBe("nosniff");
    expect(get(headers, "Referrer-Policy")).toBe("no-referrer");
    expect(get(headers, "Permissions-Policy")).toContain("camera=()");
  });

  it("adds a content security policy in production that only allows the API", () => {
    const csp = get(securityHeaders("https://api.example.com", true), "Content-Security-Policy")!;
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'self' https://api.example.com");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("leaves the policy out in development, where Next.js needs eval for fast refresh", () => {
    expect(get(securityHeaders("http://localhost:8080", false), "Content-Security-Policy")).toBeUndefined();
  });
});
