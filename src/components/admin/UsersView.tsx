"use client";

import { type AdminApi, adminApi } from "@/lib/admin-api";
import { useApiData } from "@/lib/use-api-data";
import { EmptyState, ErrorState, LoadingState } from "./States";

export type AdminUserRow = {
  id: number;
  email: string;
  displayName: string;
  role: "ADMIN" | "STAFF";
  enabled: boolean;
  mustChangePassword: boolean;
  lastSignInAt?: string | null;
  lockedUntil?: string | null;
  version: number;
};

/** Users screen (ADMIN). 4.3: the list with its states; adding and changing accounts arrives in 4.5. */
export function UsersView({ api = adminApi() }: { api?: AdminApi }) {
  const { state, reload } = useApiData(() => api.get<AdminUserRow>("/admin/users"), "users");

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-heading text-h3 font-bold text-midnight">Users</h1>
      {state.kind === "loading" && <LoadingState label="Loading accounts…" />}
      {state.kind === "error" && <ErrorState message={state.message} onRetry={reload} />}
      {state.kind === "ready" && state.data.length === 0 && <EmptyState title="No accounts yet" />}
      {state.kind === "ready" && state.data.length > 0 && (
        <ul className="divide-y divide-slate/30 rounded-card border border-slate/30 bg-white">
          {state.data.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <span>
                <span className="font-semibold text-midnight">{user.displayName}</span>{" "}
                <span className="text-slate-on-light">{user.email}</span>
              </span>
              <span className="text-small text-slate-on-light">
                {user.role === "ADMIN" ? "Admin" : "Staff"}
                {user.enabled ? "" : " · Disabled"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
