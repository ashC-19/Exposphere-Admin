"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button, Select, TextField } from "@/components/ui";
import { type AdminApi, adminApi } from "@/lib/admin-api";
import { type EnquiryFilters, fromSearchParams, hasFilters, toApiPath, toPagePath } from "@/lib/enquiry-query";
import { enquiryTypeLabel, enquiryTypeOptions, formatIst, serviceName, serviceOptions, statusOptions } from "@/lib/labels";
import { useApiData } from "@/lib/use-api-data";
import { EmptyState, ErrorState, LoadingState } from "./States";
import { StatusBadge } from "./StatusBadge";

export type EnquirySummary = {
  reference: string;
  receivedAt: string;
  fullName: string;
  organisation?: string;
  enquiryType: string;
  serviceSlug?: string;
  status: string;
  assignee?: { id: number; name: string };
};

const LAST_VISIT = "exposphere-admin:lastVisit";
const BASELINE = "exposphere-admin:visitBaseline";

/**
 * Enquiry list (4.4): search, filters, sort and paging kept in the URL; a table from 768 px, cards below; a count of
 * enquiries received since this browser's last visit.
 */
export function EnquiriesView({ api = adminApi() }: { api?: AdminApi }) {
  const router = useRouter();
  const params = useSearchParams();
  const filters = fromSearchParams(params);
  const deleted = /^EXP-\d{4}-[A-Z0-9]{6}$/.test(params.get("deleted") ?? "") ? params.get("deleted") : null;
  const apiPath = toApiPath(filters);
  const { state, reload } = useApiData(() => api.get<EnquirySummary>(apiPath), apiPath);
  const assignees = useApiData(() => api.get<{ id: number; name: string }>("/admin/assignees"), "assignees");
  const newCount = useNewSinceLastVisit(api);

  const total = state.kind === "ready" ? Number(state.headers.get("X-Total-Elements") ?? state.data.length) : 0;
  const pages = state.kind === "ready" ? Math.max(1, Number(state.headers.get("X-Total-Pages") ?? 1)) : 1;
  const filtered = hasFilters(filters);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next: EnquiryFilters = { page: 1 };
    for (const key of ["q", "status", "type", "service", "assignee", "from", "to"] as const) {
      const value = String(data.get(key) ?? "").trim();
      if (value) next[key] = value;
    }
    if (data.get("sort") === "oldest") next.sort = "oldest";
    router.push(toPagePath(next));
  }

  const clear = () => router.push("/enquiries");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-heading text-h3 font-bold text-midnight">Enquiries</h1>
        {newCount !== null && newCount > 0 && (
          <p className="rounded-pill bg-midnight px-3 py-1 text-small font-semibold text-white">
            {newCount} new since your last visit
          </p>
        )}
      </div>

      {deleted && (
        <p className="rounded-card border border-slate/30 bg-white p-4 text-midnight">
          Enquiry {deleted} was deleted.
        </p>
      )}

      <form
        key={params.toString()}
        onSubmit={apply}
        role="search"
        aria-label="Filter enquiries"
        className="grid gap-4 rounded-card border border-slate/30 bg-ivory p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <TextField
          label="Search"
          name="q"
          type="search"
          hint="Reference, name, email or organisation"
          defaultValue={filters.q ?? ""}
          className="sm:col-span-2"
        />
        <Select label="Status" name="status" placeholder="Any status" options={statusOptions} defaultValue={filters.status ?? ""} />
        <Select label="Type" name="type" placeholder="Any type" options={enquiryTypeOptions} defaultValue={filters.type ?? ""} />
        <Select label="Service" name="service" placeholder="Any service" options={serviceOptions} defaultValue={filters.service ?? ""} />
        <Select
          label="Assigned to"
          name="assignee"
          placeholder="Anyone"
          options={[
            { value: "none", label: "Unassigned" },
            ...(assignees.state.kind === "ready"
              ? assignees.state.data.map((a) => ({ value: String(a.id), label: a.name }))
              : filters.assignee && filters.assignee !== "none"
                ? [{ value: filters.assignee, label: "Selected user" }]
                : []),
          ]}
          defaultValue={filters.assignee ?? ""}
        />
        <TextField label="Received from" name="from" type="date" defaultValue={filters.from ?? ""} />
        <TextField label="Received to" name="to" type="date" defaultValue={filters.to ?? ""} />
        <Select
          label="Sort"
          name="sort"
          options={[
            { value: "newest", label: "Newest first" },
            { value: "oldest", label: "Oldest first" },
          ]}
          defaultValue={filters.sort ?? "newest"}
        />
        <div className="flex flex-wrap items-end gap-3 sm:col-span-2 lg:col-span-3">
          <Button type="submit">Apply filters</Button>
          <Button variant="secondary" onClick={clear}>
            Clear all
          </Button>
        </div>
      </form>

      {state.kind === "loading" && <LoadingState label="Loading enquiries…" />}
      {state.kind === "error" && <ErrorState message={state.message} onRetry={reload} />}
      {state.kind === "ready" && (
        <p role="status" className="text-slate-on-light">
          {total === 1 ? "1 enquiry" : `${total} enquiries`}
        </p>
      )}
      {state.kind === "ready" && state.data.length === 0 &&
        (filtered ? (
          <EmptyState title="No enquiries match">
            Try other filters, or{" "}
            <button type="button" onClick={clear} className="font-semibold text-midnight underline underline-offset-4">
              Clear all
            </button>
            .
          </EmptyState>
        ) : (
          <EmptyState title="No enquiries yet">Enquiries sent from the website appear here.</EmptyState>
        ))}
      {state.kind === "ready" && state.data.length > 0 && (
        <>
          <EnquiryTable items={state.data} />
          <EnquiryCards items={state.data} />
          {pages > 1 && <Pager filters={filters} pages={pages} />}
        </>
      )}
    </div>
  );
}

function EnquiryTable({ items }: { items: EnquirySummary[] }) {
  return (
    <div className="hidden overflow-x-auto rounded-card border border-slate/30 md:block">
      <table className="w-full border-collapse bg-white text-left text-small">
        <caption className="sr-only">Enquiries, newest first unless sorted otherwise</caption>
        <thead className="bg-ivory text-midnight">
          <tr>
            {["Reference", "Received", "Name", "Organisation", "Type", "Service", "Status", "Assigned to"].map((h) => (
              <th key={h} scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate/20">
          {items.map((e) => (
            <tr key={e.reference} className="align-top hover:bg-ivory/60">
              <th scope="row" className="px-3 py-3 font-semibold whitespace-nowrap">
                <Link href={`/enquiries/${e.reference}`} className="text-midnight underline underline-offset-4">
                  {e.reference}
                </Link>
              </th>
              <td className="px-3 py-3 whitespace-nowrap">{formatIst(e.receivedAt)}</td>
              <td className="px-3 py-3">{e.fullName}</td>
              <td className="px-3 py-3">{e.organisation || "—"}</td>
              <td className="px-3 py-3">{enquiryTypeLabel(e.enquiryType)}</td>
              <td className="px-3 py-3">{serviceName(e.serviceSlug)}</td>
              <td className="px-3 py-3">
                <StatusBadge status={e.status} />
              </td>
              <td className="px-3 py-3">{e.assignee?.name ?? "Unassigned"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EnquiryCards({ items }: { items: EnquirySummary[] }) {
  return (
    <ul aria-label="Enquiries" className="flex flex-col gap-3 md:hidden">
      {items.map((e) => (
        <li key={e.reference} className="rounded-card border border-slate/30 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <Link href={`/enquiries/${e.reference}`} className="font-semibold text-midnight underline underline-offset-4">
              {e.reference}
            </Link>
            <StatusBadge status={e.status} />
          </div>
          <p className="mt-2 font-semibold text-midnight">{e.fullName}</p>
          {e.organisation && <p className="text-small text-slate-on-light">{e.organisation}</p>}
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-small">
            <dt className="text-slate-on-light">Received</dt>
            <dd>{formatIst(e.receivedAt)}</dd>
            <dt className="text-slate-on-light">Type</dt>
            <dd>{enquiryTypeLabel(e.enquiryType)}</dd>
            <dt className="text-slate-on-light">Service</dt>
            <dd>{serviceName(e.serviceSlug)}</dd>
            <dt className="text-slate-on-light">Assigned to</dt>
            <dd>{e.assignee?.name ?? "Unassigned"}</dd>
          </dl>
        </li>
      ))}
    </ul>
  );
}

function Pager({ filters, pages }: { filters: EnquiryFilters; pages: number }) {
  const page = Math.min(filters.page, pages);
  const link = "inline-flex min-h-11 items-center rounded-control border border-slate/40 px-4 font-semibold text-midnight";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center gap-3">
      {page > 1 && (
        <Link href={toPagePath({ ...filters, page: page - 1 })} className={link} aria-label="Previous page">
          Previous
        </Link>
      )}
      <span className="text-slate-on-light">
        Page {page} of {pages}
      </span>
      {page < pages && (
        <Link href={toPagePath({ ...filters, page: page + 1 })} className={link} aria-label="Next page">
          Next
        </Link>
      )}
    </nav>
  );
}

/**
 * How many enquiries arrived since this browser's previous visit to the list. The baseline is kept for the whole
 * browser session (so the number does not drop to 0 when moving between pages) and the visit time is updated.
 */
function useNewSinceLastVisit(api: AdminApi): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let baseline = sessionStorage.getItem(BASELINE);
    if (baseline === null) {
      baseline = localStorage.getItem(LAST_VISIT) ?? "";
      sessionStorage.setItem(BASELINE, baseline);
    }
    localStorage.setItem(LAST_VISIT, new Date().toISOString());
    if (!baseline) return;
    let active = true;
    api.get(toApiPath({ since: baseline, page: 1 }, 1)).then((result) => {
      if (active && result.ok) setCount(Number(result.headers.get("X-Total-Elements") ?? 0));
    });
    return () => {
      active = false;
    };
  }, [api]);
  return count;
}
