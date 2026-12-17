import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EmptyState, ErrorState, LoadingState } from "./States";

// TC-4.3-07: loading, empty and error states, announced to screen readers.
describe("States", () => {
  it("announces loading politely", () => {
    render(<LoadingState label="Loading enquiries…" />);
    expect(screen.getByRole("status", { name: "Loading enquiries…" })).toBeInTheDocument();
  });

  it("announces errors with text and offers a retry", async () => {
    const retry = vi.fn();
    render(<ErrorState message="The server could not be reached." onRetry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("The server could not be reached.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });

  it("shows an empty state with a heading", () => {
    render(<EmptyState title="No enquiries yet">New enquiries appear here.</EmptyState>);
    expect(screen.getByRole("heading", { name: "No enquiries yet" })).toBeInTheDocument();
    expect(screen.getByText("New enquiries appear here.")).toBeInTheDocument();
  });
});
