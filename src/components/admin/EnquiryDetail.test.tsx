import { nav, resetNav } from "@/test/navigation-mock";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, fakeApi, ok } from "@/test/fake-api";
import { SessionContext, type CurrentUser } from "./session";
import { EnquiryDetail } from "./EnquiryDetail";
import { AnnouncerProvider } from "./Announcer";

const REF = "EXP-2612-ABCDEF";
const base = {
  reference: REF,
  receivedAt: "2026-12-16T09:00:00Z",
  status: "NEW",
  version: 3,
  allowedNextStatuses: ["IN_PROGRESS", "SPAM"],
  enquiryType: "EVENT",
  fullName: "Asha <b>Rao</b>",
  email: "asha@example.com",
  phone: "+91 98200 00000",
  organisation: "Sample Co.",
  serviceSlug: "corporate-events",
  eventDate: "2027-02-14",
  eventLocation: "Mumbai",
  message: "Line one\nLine two <script>alert(1)</script>",
  consentAt: "2026-12-16T09:00:00Z",
  privacyPolicyVersion: "draft-2026-12",
  acknowledgedAt: "2026-12-16T09:01:00Z",
  history: [],
  notes: [],
};
const staff: CurrentUser = { id: 2, email: "s@example.com", displayName: "Test staff", role: "STAFF", mustChangePassword: false };
const admin: CurrentUser = { ...staff, id: 1, displayName: "Test admin", role: "ADMIN" };

function show(replies: Parameters<typeof fakeApi>[0], user = staff) {
  const api = fakeApi({
    [`GET /admin/enquiries/${REF}`]: [ok([base])],
    "GET /admin/assignees": [ok([{ id: 2, name: "Test staff" }, { id: 5, name: "Other staff" }])],
    ...replies,
  });
  render(
    <SessionContext.Provider value={user}>
      <AnnouncerProvider>
        <EnquiryDetail reference={REF} api={api} />
      </AnnouncerProvider>
    </SessionContext.Provider>,
  );
  return api;
}

describe("Enquiry detail (4.5)", () => {
  beforeEach(() => resetNav(`/enquiries/${REF}`));

  // TC-4.5-01
  it("shows every stored field once, hides empty ones and escapes values", async () => {
    show({});
    expect(await screen.findByRole("heading", { name: REF, level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Asha <b>Rao</b>")).toBeInTheDocument();
    expect(screen.getByText(/Line two <script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();
    expect(screen.getByRole("link", { name: "asha@example.com" })).toHaveAttribute("href", "mailto:asha@example.com");
    expect(screen.getByRole("link", { name: "+91 98200 00000" })).toHaveAttribute("href", "tel:+919820000000");
    for (const text of ["Corporate Events", "Event enquiry", "14 Feb 2027", "Mumbai", "draft-2026-12"]) {
      expect(screen.getAllByText(text)).toHaveLength(1);
    }
    expect(screen.queryByText("Budget")).toBeNull();
    expect(screen.queryByText("Proposal deadline")).toBeNull();
    expect(screen.getByText("Acknowledgement to visitor").nextElementSibling).toHaveTextContent("Sent 16 Dec 2026, 14:31");
    expect(screen.getByText("Team notification").nextElementSibling).toHaveTextContent("Not sent");
  });

  // TC-5.6-05: the case study the enquiry came from, linked on the website
  it("shows Came from with the project title, or the slug when the project is gone", async () => {
    vi.stubEnv("NEXT_PUBLIC_WEBSITE_URL", "http://web.test");
    show({ [`GET /admin/enquiries/${REF}`]: [ok([{ ...base, contextProject: { slug: "sample-summit", title: "Sample Summit" } }])] });
    const link = await screen.findByRole("link", { name: /Sample Summit/ });
    expect(link).toHaveAttribute("href", "http://web.test/our-work/sample-summit");
    expect(screen.getByText("Came from")).toBeInTheDocument();
    cleanup();
    show({ [`GET /admin/enquiries/${REF}`]: [ok([{ ...base, contextProject: { slug: "old-project" } }])] });
    expect(await screen.findByText("old-project (no longer on the website)")).toBeInTheDocument();
    cleanup();
    show({});
    await screen.findByRole("heading", { name: REF, level: 1 });
    expect(screen.queryByText("Came from")).toBeNull();
    vi.unstubAllEnvs();
  });

  // TC-4.5-02
  it("offers only the allowed next statuses and saves with the version seen", async () => {
    const api = show({
      [`PATCH /admin/enquiries/${REF}/status`]: [
        ok([{ ...base, status: "IN_PROGRESS", version: 4, allowedNextStatuses: ["CONTACTED", "SPAM"],
          history: [{ at: "2026-12-17T03:00:00Z", actor: "Test staff", kind: "STATUS", from: "NEW", to: "IN_PROGRESS" }] }]),
      ],
    });
    const select = await screen.findByLabelText("New status");
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["Choose", "In progress", "Spam"]);
    await userEvent.selectOptions(select, "IN_PROGRESS");
    await userEvent.click(screen.getByRole("button", { name: "Change status" }));
    expect(api.send).toHaveBeenCalledWith("PATCH", `/admin/enquiries/${REF}/status`, { status: "IN_PROGRESS", version: 3 });
    expect(await screen.findByText("Status changed to In progress.")).toBeInTheDocument();
    const history = screen.getByRole("list", { name: "History" });
    expect(within(history).getByText(/New → In progress/)).toBeInTheDocument();
    expect(within(history).getByText(/Test staff/)).toBeInTheDocument();
  });

  it("asks for an optional reason when closing", async () => {
    resetNav(`/enquiries/${REF}`);
    const api = fakeApi({
      [`GET /admin/enquiries/${REF}`]: [ok([{ ...base, status: "CONTACTED", allowedNextStatuses: ["CLOSED", "SPAM"] }])],
      "GET /admin/assignees": [ok([])],
      [`PATCH /admin/enquiries/${REF}/status`]: [ok([{ ...base, status: "CLOSED", allowedNextStatuses: ["IN_PROGRESS", "SPAM"] }])],
    });
    render(<SessionContext.Provider value={staff}><EnquiryDetail reference={REF} api={api} /></SessionContext.Provider>);
    await userEvent.selectOptions(await screen.findByLabelText("New status"), "CLOSED");
    await userEvent.type(screen.getByLabelText(/Reason/), "Chose another agency");
    await userEvent.click(screen.getByRole("button", { name: "Change status" }));
    expect(api.send).toHaveBeenCalledWith("PATCH", `/admin/enquiries/${REF}/status`, {
      status: "CLOSED", version: 3, reason: "Chose another agency",
    });
  });

  // TC-4.5-03
  it("explains a conflict and reloads instead of overwriting", async () => {
    const api = show({
      [`PATCH /admin/enquiries/${REF}/status`]: [
        fail(409, "Someone else changed this enquiry. Reload it and try again.", { code: "RES_412" }),
      ],
    });
    await userEvent.selectOptions(await screen.findByLabelText("New status"), "SPAM");
    await userEvent.click(screen.getByRole("button", { name: "Change status" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Someone else changed this enquiry.");
    await userEvent.click(within(alert).getByRole("button", { name: "Reload enquiry" }));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(3)); // detail twice + assignees
  });

  // TC-4.5-04
  it("assigns and adds notes with author and time", async () => {
    const api = show({
      [`PUT /admin/enquiries/${REF}/assignee`]: [ok([{ ...base, version: 4, assignee: { id: 5, name: "Other staff" } }])],
      [`POST /admin/enquiries/${REF}/notes`]: [
        ok([{ ...base, version: 4, notes: [{ id: 1, at: "2026-12-17T04:00:00Z", author: "Test staff", body: "Called back." }] }]),
      ],
    });
    await userEvent.selectOptions(await screen.findByLabelText("Assigned to"), "5");
    await userEvent.click(screen.getByRole("button", { name: "Save assignment" }));
    expect(api.send).toHaveBeenCalledWith("PUT", `/admin/enquiries/${REF}/assignee`, { userId: 5, version: 3 });
    expect(await screen.findByText("Assigned to Other staff.")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("New note"), "Called back.");
    await userEvent.click(screen.getByRole("button", { name: "Add note" }));
    const notes = await screen.findByRole("list", { name: "Notes" });
    expect(within(notes).getByText("Called back.")).toBeInTheDocument();
    expect(within(notes).getByText(/Test staff · 17 Dec 2026, 09:30/)).toBeInTheDocument();
    expect(screen.getByLabelText("New note")).toHaveValue("");
  });

  // TC-4.5-05
  it("resends the acknowledgement after confirmation and reports the outcome", async () => {
    const api = show({
      [`POST /admin/enquiries/${REF}/resend-acknowledgement`]: [
        ok([{ sent: false }], { message: "Email is in development mode: the acknowledgement was written to the log, not sent." }),
      ],
    });
    await userEvent.click(await screen.findByRole("button", { name: "Resend acknowledgement" }));
    const dialog = screen.getByRole("dialog", { name: "Send the acknowledgement again?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Send again" }));
    expect(api.send).toHaveBeenCalledWith("POST", `/admin/enquiries/${REF}/resend-acknowledgement`);
    expect(await screen.findByText(/development mode/)).toBeInTheDocument();
  });

  // TC-4.5-06
  it("never offers delete to STAFF", async () => {
    show({});
    await screen.findByRole("heading", { name: REF, level: 1 });
    expect(screen.queryByRole("button", { name: "Delete enquiry" })).toBeNull();
  });

  it("lets ADMIN delete after typing the reference, then returns to the list", async () => {
    const api = show({ [`DELETE /admin/enquiries/${REF}?confirm=${REF}`]: [ok([])] }, admin);
    await userEvent.click(await screen.findByRole("button", { name: "Delete enquiry" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this enquiry?" });
    const confirm = within(dialog).getByRole("button", { name: "Delete permanently" });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Type the reference/), REF.toLowerCase());
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(api.send).toHaveBeenCalledWith("DELETE", `/admin/enquiries/${REF}?confirm=${REF}`);
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith(`/enquiries?deleted=${REF}`));
  });

  // TC-4.5-08
  it("returns focus to the button that opened a dialog", async () => {
    show({}, admin);
    const opener = await screen.findByRole("button", { name: "Delete enquiry" });
    await userEvent.click(opener);
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(opener).toHaveFocus();
  });

  it("shows not found for an unknown reference", async () => {
    resetNav(`/enquiries/${REF}`);
    const api = fakeApi({
      [`GET /admin/enquiries/${REF}`]: [fail(404, "This item could not be found. It may have been deleted.")],
      "GET /admin/assignees": [ok([])],
    });
    render(<SessionContext.Provider value={staff}><EnquiryDetail reference={REF} api={api} /></SessionContext.Provider>);
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be found");
    expect(screen.getByRole("link", { name: "Back to enquiries" })).toHaveAttribute("href", "/enquiries");
  });
});
