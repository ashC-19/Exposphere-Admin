import { describe, expect, it } from "vitest";
import { ACTION_LABELS, CATEGORY_OPTIONS, contentStatusLabel, moveItem, websiteUrl } from "./content";

describe("content helpers (5.3)", () => {
  it("moves an item to a new position without losing any", () => {
    expect(moveItem([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
    expect(moveItem([1, 2, 3, 4], 3, 0)).toEqual([4, 1, 2, 3]);
    expect(moveItem([1, 2, 3], 1, 1)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 2, 9)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });

  it("names statuses, actions and the 8 service categories", () => {
    expect(contentStatusLabel("IN_REVIEW")).toBe("In review");
    expect(contentStatusLabel("PUBLISHED")).toBe("Published");
    expect(ACTION_LABELS.SUBMIT).toBe("Submit for review");
    expect(ACTION_LABELS.UNPUBLISH).toBe("Unpublish");
    expect(CATEGORY_OPTIONS).toHaveLength(8);
    expect(CATEGORY_OPTIONS[0]).toEqual({ value: "exhibitions-trade-shows", label: "Exhibitions & Trade Shows" });
  });

  it("reads the website address for previews", () => {
    expect(websiteUrl("http://localhost:3000/")).toBe("http://localhost:3000");
    expect(websiteUrl(undefined)).toBe("http://localhost:3000");
    expect(websiteUrl("javascript:alert(1)")).toBe("http://localhost:3000");
  });
});
