import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ErrorSummary, RadioGroup, Select, TextField } from "./index";

describe("Select", () => {
  it("has a linked label, placeholder option, error text and 48px height", () => {
    render(<Select label="Service" placeholder="Select a service" options={[{ value: "a", label: "Alpha" }]} error="Pick one" defaultValue="" />);
    const select = screen.getByLabelText("Service");
    expect(select.tagName).toBe("SELECT");
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).toHaveAccessibleDescription("Pick one");
    expect(select.className).toContain("h-12");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Select a service", "Alpha"]);
  });
});

describe("RadioGroup", () => {
  it("is a fieldset with a legend and selects by click", async () => {
    const onChange = vi.fn();
    render(<RadioGroup legend="Enquiry type" name="t" value="a" required onChange={onChange} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />);
    const group = screen.getByRole("radiogroup", { name: "Enquiry type" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "A" })).toBeChecked();
    await userEvent.setup().click(screen.getByRole("radio", { name: "B" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("TextField date type", () => {
  it("renders a native date input", () => {
    render(<TextField label="Event date" type="date" />);
    expect(screen.getByLabelText("Event date")).toHaveAttribute("type", "date");
  });
});

describe("ErrorSummary (TC-2.7-08/10)", () => {
  it("lists errors as links that move focus to the field", async () => {
    render(
      <>
        <ErrorSummary errors={[{ id: "f-name", message: "Enter your full name" }]} />
        <input id="f-name" aria-label="Full name" />
      </>,
    );
    const summary = screen.getByRole("alert");
    expect(summary).toHaveTextContent("There is a problem");
    await userEvent.setup().click(screen.getByRole("link", { name: "Enter your full name" }));
    expect(screen.getByLabelText("Full name")).toHaveFocus();
  });

  it("renders nothing without errors", () => {
    const { container } = render(<ErrorSummary errors={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
