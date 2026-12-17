import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AnnouncerProvider, useAnnounce } from "./Announcer";

function Trigger() {
  const announce = useAnnounce();
  return <button onClick={() => announce("Status changed to Contacted.")}>Save</button>;
}

// TC-4.3-07: feedback after an action is visible and read out (live region), and goes away by itself.
describe("Announcer", () => {
  it("shows and announces a message, then hides it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <AnnouncerProvider>
        <Trigger />
      </AnnouncerProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveTextContent("Status changed to Contacted.");
    act(() => vi.advanceTimersByTime(6000));
    expect(region).toBeEmptyDOMElement();
    vi.useRealTimers();
  });
});
