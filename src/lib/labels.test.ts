import { describe, expect, it } from "vitest";
import { enquiryTypeLabel, formatIst, serviceName, statusLabel } from "./labels";

describe("labels", () => {
  // TC-4.4-01: India time, DD MMM YYYY, HH:mm
  it("formats times in India time", () => {
    expect(formatIst("2026-12-16T09:00:00Z")).toBe("16 Dec 2026, 14:30");
    expect(formatIst("2026-12-31T20:15:00Z")).toBe("01 Jan 2027, 01:45");
  });

  it("names types, services and statuses as the website does", () => {
    expect(enquiryTypeLabel("EXISTING_PROJECT")).toBe("Existing project / client enquiry");
    expect(serviceName("corporate-events")).toBe("Corporate Events");
    expect(serviceName("unknown-service")).toBe("unknown-service");
    expect(serviceName(undefined)).toBe("—");
    expect(statusLabel("IN_PROGRESS")).toBe("In progress");
  });
});
