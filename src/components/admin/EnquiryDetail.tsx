"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button, Select, TextArea, TextField } from "@/components/ui";
import { type AdminApi, type AdminApiResult, adminApi } from "@/lib/admin-api";
import { websiteUrl } from "@/lib/content";
import { enquiryTypeLabel, formatIst, serviceName, statusLabel } from "@/lib/labels";
import { useApiData } from "@/lib/use-api-data";
import { useAnnounce } from "./Announcer";
import { ConfirmDialog } from "./ConfirmDialog";
import { useCurrentUser } from "./session";
import { ErrorState, LoadingState } from "./States";
import { StatusBadge } from "./StatusBadge";

export type EnquiryDetailData = {
  reference: string;
  receivedAt: string;
  status: string;
  version: number;
  allowedNextStatuses: string[];
  closedReason?: string;
  assignee?: { id: number; name: string };
  enquiryType: string;
  fullName: string;
  email: string;
  phone?: string;
  organisation?: string;
  serviceSlug?: string;
  eventDate?: string;
  eventLocation?: string;
  audienceSize?: string;
  budget?: string;
  proposalDeadline?: string;
  projectReference?: string;
  partnershipType?: string;
  /** The case study the enquiry started from (5.6); no title once the project is deleted. */
  contextProject?: { slug: string; title?: string };
  message: string;
  consentAt?: string;
  privacyPolicyVersion?: string;
  notifiedAt?: string;
  acknowledgedAt?: string;
  history: { at: string; actor?: string; kind: string; from?: string; to?: string; note?: string }[];
  notes: { id: number; at: string; author?: string; body: string }[];
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A calendar date as given ("2027-02-14" → "14 Feb 2027"), no time-zone shift. */
function formatDate(value: string): string {
  const [y, m, d] = value.split("-");
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
}

/** Enquiry detail and actions (4.5). Every change sends the version seen; a conflict asks to reload (TC-4.5-03). */
export function EnquiryDetail({ reference, api = adminApi() }: { reference: string; api?: AdminApi }) {
  const user = useCurrentUser();
  const router = useRouter();
  const announce = useAnnounce();
  const { state, reload } = useApiData(() => api.get<EnquiryDetailData>(`/admin/enquiries/${encodeURIComponent(reference)}`), reference);
  const assignees = useApiData(() => api.get<{ id: number; name: string }>("/admin/assignees"), "assignees");
  const [updated, setUpdated] = useState<{ basis: EnquiryDetailData; data: EnquiryDetailData } | null>(null);
  const [problem, setProblem] = useState<{ message: string; conflict: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  if (state.kind === "loading") return <LoadingState label="Loading enquiry…" />;
  if (state.kind === "error")
    return (
      <div className="flex flex-col gap-4">
        <ErrorState message={state.message} onRetry={reload} />
        <Link href="/enquiries" className="font-semibold text-midnight underline underline-offset-4">
          Back to enquiries
        </Link>
      </div>
    );
  const loaded = state.data[0];
  // A saved change replaces what was loaded until the next reload.
  const e = updated && updated.basis === loaded ? updated.data : loaded;

  async function act(name: string, call: () => Promise<AdminApiResult<EnquiryDetailData>>, success: (d: EnquiryDetailData, m?: string) => string) {
    setBusy(name);
    setProblem(null);
    const result = await call();
    setBusy(null);
    if (result.ok) {
      const data = result.data[0] ?? e;
      if (result.data[0]) setUpdated({ basis: loaded, data });
      announce(success(data, result.message));
      return true;
    }
    setProblem({ message: result.error.message, conflict: result.error.code === "RES_412" || result.error.status === 409 });
    return false;
  }

  function freshReload() {
    setUpdated(null);
    setProblem(null);
    reload();
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Link href="/enquiries" className="text-small font-semibold text-midnight underline underline-offset-4">
          Back to enquiries
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-h3 font-bold text-midnight">{e.reference}</h1>
          <StatusBadge status={e.status} />
        </div>
        <p className="text-slate-on-light">Received {formatIst(e.receivedAt)}</p>
      </div>

      {problem && (
        <div role="alert" className="flex flex-wrap items-start gap-3 rounded-card border border-error bg-white p-4 text-error">
          <AlertCircle aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
          <p className="flex-1">{problem.message}</p>
          {problem.conflict && (
            <Button variant="secondary" onClick={freshReload}>
              Reload enquiry
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-8">
          <Group title="Contact">
            <Field label="Name">{e.fullName}</Field>
            <Field label="Email">
              <a href={`mailto:${e.email}`} className="text-midnight underline underline-offset-4">
                {e.email}
              </a>
            </Field>
            {e.phone && (
              <Field label="Phone">
                <a href={`tel:${e.phone.replace(/[^\d+]/g, "")}`} className="text-midnight underline underline-offset-4">
                  {e.phone}
                </a>
              </Field>
            )}
            {e.organisation && <Field label="Organisation">{e.organisation}</Field>}
          </Group>

          <Group title="Enquiry">
            <Field label="Type">{enquiryTypeLabel(e.enquiryType)}</Field>
            {e.serviceSlug && <Field label="Service">{serviceName(e.serviceSlug)}</Field>}
            {e.projectReference && <Field label="Project reference">{e.projectReference}</Field>}
            {e.contextProject && (
              <Field label="Came from">
                {e.contextProject.title ? (
                  <a
                    href={`${websiteUrl()}/our-work/${e.contextProject.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-midnight underline underline-offset-4"
                  >
                    {e.contextProject.title}
                    <span className="sr-only"> (case study, opens in a new tab)</span>
                  </a>
                ) : (
                  `${e.contextProject.slug} (no longer on the website)`
                )}
              </Field>
            )}
            {e.partnershipType && <Field label="Partnership type">{e.partnershipType}</Field>}
            <Field label="Message" wide>
              <p className="whitespace-pre-wrap break-words">{e.message}</p>
            </Field>
          </Group>

          {(e.eventDate || e.eventLocation || e.audienceSize || e.budget || e.proposalDeadline) && (
            <Group title="Event details">
              {e.eventDate && <Field label="Event date">{formatDate(e.eventDate)}</Field>}
              {e.eventLocation && <Field label="Location">{e.eventLocation}</Field>}
              {e.audienceSize && <Field label="Audience size">{e.audienceSize}</Field>}
              {e.budget && <Field label="Budget">{e.budget}</Field>}
              {e.proposalDeadline && <Field label="Proposal deadline">{formatDate(e.proposalDeadline)}</Field>}
            </Group>
          )}

          <Group title="Consent and emails">
            <Field label="Consent">{e.consentAt ? `Given ${formatIst(e.consentAt)}` : "Not recorded"}</Field>
            {e.privacyPolicyVersion && <Field label="Privacy Policy version">{e.privacyPolicyVersion}</Field>}
            <Field label="Team notification">{e.notifiedAt ? `Sent ${formatIst(e.notifiedAt)}` : "Not sent"}</Field>
            <Field label="Acknowledgement to visitor">
              {e.acknowledgedAt ? `Sent ${formatIst(e.acknowledgedAt)}` : "Not sent"}
            </Field>
          </Group>

          <Notes e={e} busy={busy === "note"} onAdd={(body) =>
            act("note", () => api.send<EnquiryDetailData>("POST", `/admin/enquiries/${e.reference}/notes`, { body }), () => "Note added.")
          } />

          <section aria-labelledby="history-heading" className="flex flex-col gap-3">
            <h2 id="history-heading" className="font-heading text-h4 font-bold text-midnight">History</h2>
            {e.history.length === 0 ? (
              <p className="text-slate-on-light">No changes yet.</p>
            ) : (
              <ol aria-label="History" className="flex flex-col gap-3 border-l-2 border-gold pl-4">
                {e.history.map((h, i) => (
                  <li key={i}>
                    <p className="font-semibold text-midnight">
                      {h.kind === "STATUS"
                        ? `${statusLabel(h.from ?? "")} → ${statusLabel(h.to ?? "")}`
                        : `Assigned: ${h.from ?? "Unassigned"} → ${h.to ?? "Unassigned"}`}
                    </p>
                    {h.note && <p className="break-words">{h.note}</p>}
                    <p className="text-small text-slate-on-light">
                      {h.actor ?? "Former user"} · {formatIst(h.at)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside aria-label="Actions" className="flex flex-col gap-6">
          <StatusForm e={e} busy={busy === "status"} onSave={(status, reason) =>
            act("status", () => api.send<EnquiryDetailData>("PATCH", `/admin/enquiries/${e.reference}/status`,
              reason ? { status, version: e.version, reason } : { status, version: e.version }),
              (d) => `Status changed to ${statusLabel(d.status)}.`)
          } />
          <AssignForm
            e={e}
            people={assignees.state.kind === "ready" ? assignees.state.data : []}
            busy={busy === "assign"}
            onSave={(userId) =>
              act("assign", () => api.send<EnquiryDetailData>("PUT", `/admin/enquiries/${e.reference}/assignee`, { userId, version: e.version }),
                (d) => (d.assignee ? `Assigned to ${d.assignee.name}.` : "Now unassigned."))
            }
          />
          <Resend
            busy={busy === "resend"}
            onSend={() =>
              act("resend", () => api.send<EnquiryDetailData>("POST", `/admin/enquiries/${e.reference}/resend-acknowledgement`),
                (_d, m) => m ?? "Done.")
            }
            afterSend={freshReload}
          />
          {user?.role === "ADMIN" && (
            <DeleteEnquiry
              reference={e.reference}
              busy={busy === "delete"}
              onDelete={async () => {
                const done = await act("delete", () => api.send<EnquiryDetailData>("DELETE",
                  `/admin/enquiries/${e.reference}?confirm=${encodeURIComponent(e.reference)}`), () => `Enquiry ${e.reference} deleted.`);
                if (done) router.push(`/enquiries?deleted=${e.reference}`);
                return done;
              }}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-h4 font-bold text-midnight">{title}</h2>
      <dl className="grid gap-x-6 gap-y-3 rounded-card border border-slate/30 bg-white p-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-small text-slate-on-light">{label}</dt>
      <dd className="break-words text-midnight">{children}</dd>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-card border border-slate/30 bg-ivory p-4">
      <h2 className="font-heading text-h4 font-bold text-midnight">{title}</h2>
      {children}
    </section>
  );
}

function StatusForm({ e, busy, onSave }: { e: EnquiryDetailData; busy: boolean; onSave: (status: string, reason?: string) => Promise<boolean> }) {
  const [next, setNext] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!next) return setError("Choose the new status.");
    setError(undefined);
    if (await onSave(next, next === "CLOSED" ? reason.trim() || undefined : undefined)) {
      setNext("");
      setReason("");
    }
  }
  return (
    <Panel title="Status">
      {e.closedReason && e.status === "CLOSED" && <p className="text-small">Reason: {e.closedReason}</p>}
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <Select
          label="New status"
          placeholder="Choose"
          options={e.allowedNextStatuses.map((s) => ({ value: s, label: statusLabel(s) }))}
          value={next}
          onChange={(ev) => setNext(ev.target.value)}
          error={error}
        />
        {next === "CLOSED" && (
          <TextArea label="Reason (optional)" maxLength={300} rows={3} value={reason} onChange={(ev) => setReason(ev.target.value)} />
        )}
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Change status"}</Button>
      </form>
    </Panel>
  );
}

function AssignForm({ e, people, busy, onSave }: {
  e: EnquiryDetailData; people: { id: number; name: string }[]; busy: boolean; onSave: (userId: number | null) => Promise<boolean>;
}) {
  const current = e.assignee ? String(e.assignee.id) : "";
  const [choice, setChoice] = useState<string | null>(null);
  const value = choice ?? current;
  const options = people.some((p) => String(p.id) === current) || !e.assignee
    ? people : [...people, e.assignee];
  return (
    <Panel title="Assignment">
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (await onSave(value ? Number(value) : null)) setChoice(null);
        }}
        className="flex flex-col gap-3"
      >
        <Select
          label="Assigned to"
          placeholder="Unassigned"
          options={options.map((p) => ({ value: String(p.id), label: p.name }))}
          value={value}
          onChange={(ev) => setChoice(ev.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={busy || value === current}>
          {busy ? "Saving…" : "Save assignment"}
        </Button>
      </form>
    </Panel>
  );
}

function Notes({ e, busy, onAdd }: { e: EnquiryDetailData; busy: boolean; onAdd: (body: string) => Promise<boolean> }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string>();
  return (
    <section aria-labelledby="notes-heading" className="flex flex-col gap-3">
      <h2 id="notes-heading" className="font-heading text-h4 font-bold text-midnight">Internal notes</h2>
      <p className="text-small text-slate-on-light">Only staff see notes. They are never sent to the visitor.</p>
      {e.notes.length > 0 && (
        <ul aria-label="Notes" className="flex flex-col gap-3">
          {e.notes.map((n) => (
            <li key={n.id} className="rounded-card border border-slate/30 bg-white p-4">
              <p className="whitespace-pre-wrap break-words">{n.body}</p>
              <p className="mt-2 text-small text-slate-on-light">
                {n.author ?? "Former user"} · {formatIst(n.at)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <form
        noValidate
        onSubmit={async (event) => {
          event.preventDefault();
          if (!body.trim()) return setError("Write the note first.");
          setError(undefined);
          if (await onAdd(body.trim())) setBody("");
        }}
        className="flex flex-col gap-3"
      >
        <TextArea label="New note" rows={3} maxLength={2000} value={body} onChange={(ev) => setBody(ev.target.value)} error={error} />
        <div>
          <Button type="submit" variant="secondary" disabled={busy}>{busy ? "Saving…" : "Add note"}</Button>
        </div>
      </form>
    </section>
  );
}

function Resend({ busy, onSend, afterSend }: { busy: boolean; onSend: () => Promise<boolean>; afterSend: () => void }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <Panel title="Acknowledgement email">
      <p className="text-small">Sends the visitor the confirmation email again (it does not include their message).</p>
      <button
        ref={opener}
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-12 rounded-control border border-midnight px-4 font-semibold text-midnight"
      >
        Resend acknowledgement
      </button>
      <ConfirmDialog
        open={open}
        title="Send the acknowledgement again?"
        confirmLabel="Send again"
        busy={busy}
        returnFocusTo={opener}
        onCancel={() => setOpen(false)}
        onConfirm={async () => {
          const done = await onSend();
          setOpen(false);
          if (done) afterSend();
        }}
      >
        <p>The visitor will receive another copy of the confirmation email.</p>
      </ConfirmDialog>
    </Panel>
  );
}

function DeleteEnquiry({ reference, busy, onDelete }: { reference: string; busy: boolean; onDelete: () => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const opener = useRef<HTMLButtonElement>(null);
  const matches = typed.trim().toUpperCase() === reference;
  return (
    <Panel title="Delete">
      <p className="text-small">Deletes the enquiry, its history and notes for good. This cannot be undone.</p>
      <button
        ref={opener}
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-12 rounded-control border border-error bg-white px-4 font-semibold text-error"
      >
        Delete enquiry
      </button>
      <ConfirmDialog
        open={open}
        title="Delete this enquiry?"
        confirmLabel="Delete permanently"
        danger
        confirmDisabled={!matches}
        busy={busy}
        returnFocusTo={opener}
        onCancel={() => {
          setOpen(false);
          setTyped("");
        }}
        onConfirm={async () => {
          if (!(await onDelete())) setOpen(false);
        }}
      >
        <p>This removes {reference} with its history and notes. It cannot be undone.</p>
        <TextField label={`Type the reference (${reference}) to confirm`} value={typed} onChange={(ev) => setTyped(ev.target.value)} autoComplete="off" />
      </ConfirmDialog>
    </Panel>
  );
}
