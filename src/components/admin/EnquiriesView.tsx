"use client";

import { type AdminApi, adminApi } from "@/lib/admin-api";
import { useApiData } from "@/lib/use-api-data";
import { EmptyState, ErrorState, LoadingState } from "./States";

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

/** Enquiry list. 4.3: loading, empty and error states; the full table with search and filters is 4.4. */
export function EnquiriesView({ api = adminApi() }: { api?: AdminApi }) {
  const { state, reload } = useApiData(() => api.get<EnquirySummary>("/admin/enquiries"), "enquiries");
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-heading text-h3 font-bold text-midnight">Enquiries</h1>
      {state.kind === "loading" && <LoadingState label="Loading enquiries…" />}
      {state.kind === "error" && <ErrorState message={state.message} onRetry={reload} />}
      {state.kind === "ready" && state.data.length === 0 && (
        <EmptyState title="No enquiries yet">Enquiries sent from the website appear here.</EmptyState>
      )}
      {state.kind === "ready" && state.data.length > 0 && (
        <ul className="divide-y divide-slate/30 rounded-card border border-slate/30 bg-white">
          {state.data.map((e) => (
            <li key={e.reference} className="px-4 py-3">
              <span className="font-semibold">{e.reference}</span> {e.fullName} · {e.status}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
