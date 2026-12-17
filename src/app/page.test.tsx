import { describe, expect, it, vi } from "vitest";

const redirect = vi.fn(() => {
  throw new Error("NEXT_REDIRECT");
});
vi.mock("next/navigation", () => ({ redirect }));

// 4.3: the admin home is the enquiry list (the foundation page from 1.1 is replaced).
describe("Admin home", () => {
  it("redirects to the enquiries", async () => {
    const { default: Home } = await import("./page");
    expect(() => Home()).toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/enquiries");
  });
});
