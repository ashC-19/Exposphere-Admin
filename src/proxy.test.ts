import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "./proxy";

const request = (path: string, cookie?: string) =>
  new NextRequest(new URL(path, "http://localhost:3001"), {
    headers: cookie ? { cookie } : {},
  });

// TC-4.3-03: without a session cookie every admin page sends the user to sign in, then back to the page asked for.
// The cookie only shows that a session may exist; every page still asks the backend (/auth/me), which decides.
describe("proxy", () => {
  it("sends visitors without a session to sign in, remembering the page", () => {
    const response = proxy(request("/enquiries/EXP-2612-ABCDEF?tab=notes"));
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("next")).toBe("/enquiries/EXP-2612-ABCDEF?tab=notes");
  });

  it("lets requests with a session cookie through", () => {
    const response = proxy(request("/users", "EXPOSPHERE_SESSION=abc"));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("always lets the sign-in page through", () => {
    expect(proxy(request("/sign-in")).headers.get("location")).toBeNull();
  });

  it("does not run for static files", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/_next/static/chunk.js")).toBe(false);
    expect(matcher.test("/robots.txt")).toBe(false);
    expect(matcher.test("/enquiries")).toBe(true);
  });

  // Demo deployment (TC-D-04): forwarded backend calls are checked by the backend, never redirected to sign-in.
  it("does not run for API and media calls forwarded to the backend", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/api/v1/auth/csrf")).toBe(false);
    expect(matcher.test("/media/abc.webp")).toBe(false);
    expect(matcher.test("/apiary")).toBe(true);
    expect(matcher.test("/media-library")).toBe(true);
  });
});
