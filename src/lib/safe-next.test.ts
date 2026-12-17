import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

// TC-4.3-03: after sign-in the user returns to the page asked for, but only to a path on this site.
describe("safeNext", () => {
  it.each(["/enquiries", "/enquiries/EXP-2612-ABCDEF?tab=notes", "/users"])("keeps %s", (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    null,
    "",
    "enquiries",
    "//evil.example.com",
    "/\\evil.example.com",
    "https://evil.example.com/enquiries",
    "/sign-in",
    "/sign-in?next=/users",
    "/enquiries\nSet-Cookie: x",
    "javascript:alert(1)",
  ])("refuses %s", (path) => {
    expect(safeNext(path)).toBeNull();
  });
});
