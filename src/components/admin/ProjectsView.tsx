"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Select } from "@/components/ui";
import { type AdminApi, adminApi } from "@/lib/admin-api";
import { CATEGORY_OPTIONS, CONTENT_STATUS_OPTIONS, mediaSrc, moveItem, type ProjectSummary } from "@/lib/content";
import { serviceName } from "@/lib/labels";
import { useApiData } from "@/lib/use-api-data";
import { AdminAlert } from "./AdminAlert";
import { useAnnounce } from "./Announcer";
import { ContentStatusBadge } from "./ContentStatusBadge";
import { OrderControls, refocus } from "./OrderControls";
import { useCurrentUser } from "./session";
import { EmptyState, ErrorState, LoadingState } from "./States";

/** Projects (5.3): all projects in manual order, filters on the page, reordering for ADMIN. */
export function ProjectsView({ api = adminApi() }: { api?: AdminApi }) {
  const me = useCurrentUser();
  const announce = useAnnounce();
  const { state, reload } = useApiData(() => api.get<ProjectSummary>("/admin/projects?size=100"), "projects");
  const [order, setOrder] = useState<number[] | null>(null);
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const all = state.kind === "ready" ? state.data : [];
  const ordered = order ? order.map((id) => all.find((p) => p.id === id)!).filter(Boolean) : all;
  const filtered = ordered.filter((p) => (!status || p.status === status) && (!category || p.category === category));
  const canOrder = me.role === "ADMIN" && !status && !category && ordered.length > 1;

  async function move(from: number, to: number, focusName: string) {
    const before = ordered.map((p) => p.id);
    const after = moveItem(before, from, to);
    if (after.join() === before.join()) return;
    setOrder(after);
    setProblem(null);
    setSaving(true);
    const result = await api.send("PUT", "/admin/projects/order", { ids: after });
    setSaving(false);
    if (result.ok) {
      announce(`${ordered[from].title} moved to position ${to + 1} of ${after.length}.`);
      refocus(focusName);
    } else {
      setOrder(before);
      setProblem(`The order was not saved: ${result.error.message}`);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-h3 font-bold text-midnight">Projects</h1>
        <Link
          href="/projects/new"
          className="inline-flex min-h-12 items-center gap-2 rounded-control bg-gold px-5 font-semibold text-midnight hover:bg-gold/90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-midnight"
        >
          <Plus aria-hidden="true" size={18} /> New project
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
        <Select label="Status" placeholder="All statuses" options={CONTENT_STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} />
        <Select label="Category" placeholder="All categories" options={CATEGORY_OPTIONS} value={category} onChange={(e) => setCategory(e.target.value)} />
      </div>
      {me.role === "ADMIN" && (status || category) && <p className="text-small text-slate-on-light">Clear the filters to change the order.</p>}
      <p className="text-small text-slate-on-light">The website lists published projects in this order.</p>

      {problem && <AdminAlert>{problem}</AdminAlert>}
      {state.kind === "loading" && <LoadingState label="Loading projects…" />}
      {state.kind === "error" && <ErrorState message={state.message} onRetry={reload} />}
      {state.kind === "ready" && all.length === 0 && <EmptyState title="No projects yet">Start with “New project”.</EmptyState>}
      {state.kind === "ready" && all.length > 0 && filtered.length === 0 && <EmptyState title="No projects match these filters" />}
      {filtered.length > 0 && (
        <div className="relative overflow-x-auto rounded-card border border-slate/30">
          <table className="w-full min-w-[48rem] border-collapse bg-white text-left text-small">
            <caption className="sr-only">Projects, in website order</caption>
            <thead className="bg-ivory text-midnight">
              <tr>
                {["#", "Project", "Category", "Status", ...(canOrder ? ["Order"] : [])].map((h) => (
                  <th key={h} scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate/20">
              {filtered.map((p) => {
                const index = ordered.indexOf(p);
                return (
                  <tr key={p.id} className="align-middle">
                    <td className="px-3 py-3 text-slate-on-light">{index + 1}</td>
                    <th scope="row" className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        {p.cover ? (
                          // eslint-disable-next-line @next/next/no-img-element -- backend file behind the staff session
                          <img src={mediaSrc(p.cover.url)} alt="" width={64} height={48} className="h-12 w-16 shrink-0 rounded-control bg-ivory object-cover" />
                        ) : (
                          <span aria-hidden="true" className="h-12 w-16 shrink-0 rounded-control bg-ivory" />
                        )}
                        <span className="flex flex-col">
                          <Link href={`/projects/${p.id}`} className="font-semibold text-midnight underline underline-offset-4">
                            {p.title}
                          </Link>
                          {p.featured && <span className="text-slate-on-light">Featured</span>}
                          {p.placeholder && <span className="text-slate-on-light">Placeholder</span>}
                        </span>
                      </div>
                    </th>
                    <td className="px-3 py-3">{serviceName(p.category)}</td>
                    <td className="px-3 py-3">
                      <ContentStatusBadge status={p.status} />
                      {p.hasUnpublishedChanges && (
                        <span className="mt-1 block text-slate-on-light">Live version on the website; changes not yet published</span>
                      )}
                    </td>
                    {canOrder && (
                      <td className="px-3 py-3">
                        <OrderControls label={p.title} index={index} count={ordered.length} disabled={saving}
                          onMove={(to, focusName) => move(index, to, focusName)} />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
