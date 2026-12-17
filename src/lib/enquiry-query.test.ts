import { describe, expect, it } from "vitest";
import { fromSearchParams, hasFilters, toApiPath, toPagePath } from "./enquiry-query";

// TC-4.4-02 / 03: filters live in the URL (bookmarkable) and map onto the API's parameters.
describe("enquiry query", () => {
  it("reads filters from the URL, ignoring unknown and empty values", () => {
    const f = fromSearchParams(new URLSearchParams("q=+asha+&status=NEW&type=&page=2&sort=oldest&evil=1"));
    expect(f).toEqual({ q: "asha", status: "NEW", sort: "oldest", page: 2 });
  });

  it("falls back to page 1 for a bad page number", () => {
    expect(fromSearchParams(new URLSearchParams("page=-3")).page).toBe(1);
    expect(fromSearchParams(new URLSearchParams("page=abc")).page).toBe(1);
  });

  it("builds the API path with a 0-based page and the page size", () => {
    expect(toApiPath({ q: "ravi kumar", status: "NEW", page: 3, sort: "oldest" })).toBe(
      "/admin/enquiries?q=ravi+kumar&status=NEW&sort=oldest&page=2&size=25",
    );
    expect(toApiPath({ page: 1 })).toBe("/admin/enquiries?page=0&size=25");
  });

  it("builds the page URL without defaults", () => {
    expect(toPagePath({ page: 1, sort: "newest" })).toBe("/enquiries");
    expect(toPagePath({ assignee: "none", page: 2 })).toBe("/enquiries?assignee=none&page=2");
  });

  it("knows whether any filter is set (page and sort are not filters)", () => {
    expect(hasFilters({ page: 3, sort: "oldest" })).toBe(false);
    expect(hasFilters({ page: 1, from: "2026-12-01" })).toBe(true);
  });
});
