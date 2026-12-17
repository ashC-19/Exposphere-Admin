import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

// TC-4.5-08: Tab and Shift+Tab stay inside the open dialog.
describe("ConfirmDialog", () => {
  it("wraps focus from the last control to the first and back", async () => {
    render(
      <ConfirmDialog open title="Sure?" confirmLabel="Yes" onConfirm={vi.fn()} onCancel={vi.fn()}>
        <input aria-label="Typed" />
      </ConfirmDialog>,
    );
    const typed = screen.getByLabelText("Typed");
    const yes = screen.getByRole("button", { name: "Yes" });
    yes.focus();
    await userEvent.tab();
    expect(typed).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(yes).toHaveFocus();
  });
});
