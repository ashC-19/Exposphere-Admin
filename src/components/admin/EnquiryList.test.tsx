import { nav, resetNav } from "@/test/navigation-mock";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { fakeApi, ok } from "@/test/fake-api";
import { EnquiriesView } from "./EnquiriesView";

const asha = {
  reference: "EXP-2612-ABCDEF",
  receivedAt: "2026-12-16T09:00:00Z",
  fullName: "Asha Rao",
  organisation: "Sample Co.",
  enquiryType: "EVENT",
  serviceSlug: "corporate-events",
  status: "IN_PROGRESS",
  assignee: { id: 2, name: "Test staff" },
};
const ravi = { ...asha, reference: "EXP-2612-GHJKLM", fullName: "Ravi Iyer", organisation: undefined,
  enquiryType: "GENERAL", serviceSlug: undefined, status: "NEW", assignee: undefined };

const page = (items: unknown[], total: number, pages = 1) =>
  ok(items, { headers: { "X-Total-Elements": String(total), "X-Total-Pages": String(pages) } });
const assignees = { "GET /admin/assignees": [ok([{ id: 2, name: "Test staff" }])] };

describe("Enquiry list (4.4)", () => {
  beforeEach(() => {
    resetNav("/enquiries");
    localStorage.clear();
    sessionStorage.clear();
  });

  // TC-4.4-01 / TC-4.4-07
  it("shows the agreed columns in a table, one link per row", async () => {
    render(<EnquiriesView api={fakeApi({ ...assignees, "GET /admin/enquiries?page=0&size=25": [page([asha, ravi], 2)] })} />);
    const table = await screen.findByRole("table", { name: /Enquiries/ });
    const headers = within(table).getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(["Reference", "Received", "Name", "Organisation", "Type", "Service", "Status", "Assigned to"]);
    const row = within(table).getAllByRole("row")[1];
    expect(within(row).getAllByRole("link")).toHaveLength(1);
    expect(within(row).getByRole("link", { name: "EXP-2612-ABCDEF" })).toHaveAttribute("href", "/enquiries/EXP-2612-ABCDEF");
    for (const text of ["16 Dec 2026, 14:30", "Asha Rao", "Sample Co.", "Event enquiry", "Corporate Events", "In progress", "Test staff"]) {
      expect(within(row).getByText(text)).toBeInTheDocument();
    }
    const second = within(table).getAllByRole("row")[2];
    expect(within(second).getByText("Unassigned")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent("2 enquiries");
  });

  // TC-4.4-02
  it("reads filters from the URL and asks the API for them", async () => {
    resetNav("/enquiries", "q=ravi&status=NEW&page=2");
    const api = fakeApi({
      ...assignees,
      "GET /admin/enquiries?q=ravi&status=NEW&page=1&size=25": [page([ravi], 26, 2)],
    });
    render(<EnquiriesView api={api} />);
    expect(await screen.findByText("Ravi Iyer", { selector: "td *, td" })).toBeInTheDocument();
    expect(screen.getByLabelText("Search")).toHaveValue("ravi");
    expect(screen.getByLabelText("Status")).toHaveValue("NEW");
  });

  it("applies filters by putting them in the URL, and clears them all", async () => {
    resetNav("/enquiries", "status=NEW");
    render(<EnquiriesView api={fakeApi({ ...assignees, "GET /admin/enquiries?status=NEW&page=0&size=25": [page([ravi], 1)] })} />);
    await screen.findByRole("table");
    await userEvent.type(screen.getByLabelText("Search"), "ravi");
    await userEvent.selectOptions(screen.getByLabelText("Assigned to"), "none");
    await userEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    expect(nav.push).toHaveBeenCalledWith("/enquiries?q=ravi&status=NEW&assignee=none");
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(nav.push).toHaveBeenLastCalledWith("/enquiries");
  });

  // TC-4.4-04
  it("tells 'no enquiries yet' apart from 'no enquiries match'", async () => {
    const { unmount } = render(<EnquiriesView api={fakeApi({ ...assignees, "GET /admin/enquiries?page=0&size=25": [page([], 0)] })} />);
    expect(await screen.findByRole("heading", { name: "No enquiries yet" })).toBeInTheDocument();
    unmount();
    resetNav("/enquiries", "q=nobody");
    render(<EnquiriesView api={fakeApi({ ...assignees, "GET /admin/enquiries?q=nobody&page=0&size=25": [page([], 0)] })} />);
    expect(await screen.findByRole("heading", { name: "No enquiries match" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Clear all" }).length).toBeGreaterThan(0);
  });

  // TC-4.4-03
  it("pages through results and sorts", async () => {
    resetNav("/enquiries", "page=2&sort=oldest");
    render(<EnquiriesView api={fakeApi({ ...assignees, "GET /admin/enquiries?sort=oldest&page=1&size=25": [page([asha], 60, 3)] })} />);
    const pager = await screen.findByRole("navigation", { name: "Pages" });
    expect(within(pager).getByText("Page 2 of 3")).toBeInTheDocument();
    expect(within(pager).getByRole("link", { name: "Previous page" })).toHaveAttribute("href", "/enquiries?sort=oldest");
    expect(within(pager).getByRole("link", { name: "Next page" })).toHaveAttribute("href", "/enquiries?sort=oldest&page=3");
    expect(screen.getByLabelText("Sort")).toHaveValue("oldest");
  });

  // TC-4.4-05
  it("shows the status as text, not colour alone", async () => {
    render(<EnquiriesView api={fakeApi({ ...assignees, "GET /admin/enquiries?page=0&size=25": [page([ravi], 1)] })} />);
    const table = await screen.findByRole("table");
    expect(within(table).getByText("New")).toHaveAttribute("data-status", "NEW");
  });

  // "new since last visit"
  it("counts enquiries received since the last visit", async () => {
    localStorage.setItem("exposphere-admin:lastVisit", "2026-12-15T00:00:00.000Z");
    render(
      <EnquiriesView
        api={fakeApi({
          ...assignees,
          "GET /admin/enquiries?page=0&size=25": [page([asha, ravi], 2)],
          "GET /admin/enquiries?since=2026-12-15T00%3A00%3A00.000Z&page=0&size=1": [page([ravi], 2)],
        })}
      />,
    );
    expect(await screen.findByText("2 new since your last visit")).toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem("exposphere-admin:lastVisit")).not.toBe("2026-12-15T00:00:00.000Z"));
  });

  // TC-4.5-06: back on the list after a delete
  it("confirms a delete on the list", async () => {
    resetNav("/enquiries", "deleted=EXP-2612-ABCDEF");
    render(<EnquiriesView api={fakeApi({ ...assignees, "GET /admin/enquiries?page=0&size=25": [page([ravi], 1)] })} />);
    expect(await screen.findByText("Enquiry EXP-2612-ABCDEF was deleted.")).toBeInTheDocument();
  });
});
