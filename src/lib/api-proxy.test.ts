import { describe, expect, it } from "vitest";
import { apiProxyRewrites } from "./api-proxy";

// Demo deployment (TC-D-01..03): the admin forwards API and media calls to the backend, so the sign-in cookie
// belongs to the admin's own site when the two are hosted on different domains.
describe("apiProxyRewrites", () => {
  it("forwards /api/v1 and /media to the backend when API_PROXY_TARGET is set", () => {
    expect(apiProxyRewrites("https://exposphere-api.onrender.com/")).toEqual([
      { source: "/api/v1/:path*", destination: "https://exposphere-api.onrender.com/api/v1/:path*" },
      { source: "/media/:path*", destination: "https://exposphere-api.onrender.com/media/:path*" },
    ]);
  });

  it("adds nothing when the setting is empty or missing (local setup unchanged)", () => {
    expect(apiProxyRewrites(undefined)).toEqual([]);
    expect(apiProxyRewrites("  ")).toEqual([]);
  });

  it("stops with a clear message for an invalid address", () => {
    expect(() => apiProxyRewrites("not a url")).toThrow(/API_PROXY_TARGET/);
    expect(() => apiProxyRewrites("ftp://example.com")).toThrow(/API_PROXY_TARGET/);
    expect(() => apiProxyRewrites("https://example.com/api")).toThrow(/API_PROXY_TARGET/);
  });
});
