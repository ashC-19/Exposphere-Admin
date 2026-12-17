"use client";

import { type FormEvent, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button, Select, TextField } from "@/components/ui";
import { type AdminApi, adminApi } from "@/lib/admin-api";
import { formatIst } from "@/lib/labels";
import { useApiData } from "@/lib/use-api-data";
import { useAnnounce } from "./Announcer";
import { useCurrentUser } from "./session";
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

const ROLE_OPTIONS = [
  { value: "STAFF", label: "Staff" },
  { value: "ADMIN", label: "Admin" },
];

/**
 * Users screen (ADMIN, 4.5): the accounts, adding one (temporary password shown once), disabling or enabling,
 * changing the role and issuing a new temporary password. The backend enforces the self and last-ADMIN rules;
 * its messages are shown as they come.
 */
export function UsersView({ api = adminApi() }: { api?: AdminApi }) {
  const me = useCurrentUser();
  const announce = useAnnounce();
  const { state, reload } = useApiData(() => api.get<AdminUserRow>("/admin/users"), "users");
  const [changes, setChanges] = useState<Record<number, AdminUserRow>>({});
  const [added, setAdded] = useState<AdminUserRow[]>([]);
  const [secret, setSecret] = useState<{ email: string; password: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const rows = state.kind === "ready"
    ? [...state.data, ...added.filter((a) => !state.data.some((r) => r.id === a.id))].map((r) => changes[r.id] ?? r)
    : [];

  async function update(row: AdminUserRow, change: Partial<Pick<AdminUserRow, "role" | "enabled">>, done: string) {
    setProblem(null);
    const result = await api.send<AdminUserRow>("PATCH", `/admin/users/${row.id}`, { ...change, version: row.version });
    if (result.ok && result.data[0]) {
      setChanges((c) => ({ ...c, [row.id]: result.data[0] }));
      announce(done);
    } else if (!result.ok) {
      setProblem(result.error.message);
    }
  }

  async function resetPassword(row: AdminUserRow) {
    setProblem(null);
    const result = await api.send<{ temporaryPassword: string }>("POST", `/admin/users/${row.id}/reset-password`);
    if (result.ok && result.data[0]) {
      setSecret({ email: row.email, password: result.data[0].temporaryPassword });
      announce(`New temporary password issued for ${row.displayName}.`);
    } else if (!result.ok) {
      setProblem(result.error.message);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-heading text-h3 font-bold text-midnight">Users</h1>

      {secret && (
        <section aria-label="Temporary password" className="flex flex-col gap-2 rounded-card border-2 border-gold bg-ivory p-4">
          <h2 className="font-heading text-h4 font-bold text-midnight">Temporary password for {secret.email}</h2>
          <p>
            <code className="rounded-control bg-white px-2 py-1 font-mono text-body-lg select-all">{secret.password}</code>
          </p>
          <p className="text-small">
            It is shown only once. Give it to the person directly (not by email); they must choose their own password when
            they first sign in.
          </p>
          <div>
            <Button variant="secondary" onClick={() => setSecret(null)}>I have passed it on</Button>
          </div>
        </section>
      )}

      {problem && (
        <div role="alert" className="flex items-start gap-3 rounded-card border border-error bg-white p-4 text-error">
          <AlertCircle aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
          <p>{problem}</p>
        </div>
      )}

      {state.kind === "loading" && <LoadingState label="Loading accounts…" />}
      {state.kind === "error" && <ErrorState message={state.message} onRetry={reload} />}
      {state.kind === "ready" && rows.length === 0 && <EmptyState title="No accounts yet" />}
      {state.kind === "ready" && rows.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-slate/30">
          <table className="w-full min-w-[44rem] border-collapse bg-white text-left text-small">
            <caption className="sr-only">Admin accounts</caption>
            <thead className="bg-ivory text-midnight">
              <tr>
                {["Name", "Email", "Role", "Account", "Last sign-in", "Actions"].map((h) => (
                  <th key={h} scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate/20">
              {rows.map((row) => {
                const self = row.id === me?.id;
                return (
                  <tr key={row.id} className="align-middle">
                    <th scope="row" className="px-3 py-3 font-semibold text-midnight">
                      {row.displayName} {self && <span className="ml-1 rounded-pill bg-ivory px-2 py-0.5 text-small">You</span>}
                    </th>
                    <td className="px-3 py-3 break-all">{row.email}</td>
                    <td className="px-3 py-3">
                      {self ? (
                        row.role === "ADMIN" ? "Admin" : "Staff"
                      ) : (
                        <label className="flex items-center gap-2">
                          <span className="sr-only">Role for {row.displayName}</span>
                          <select
                            value={row.role}
                            onChange={(ev) => update(row, { role: ev.target.value as AdminUserRow["role"] },
                              `${row.displayName} is now ${ev.target.value === "ADMIN" ? "an Admin" : "Staff"}.`)}
                            className="min-h-11 rounded-control border border-slate px-2 text-midnight"
                          >
                            {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                        </label>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {row.enabled ? "Active" : "Disabled"}
                      {row.mustChangePassword && <span className="block text-slate-on-light">Temporary password</span>}
                      {row.lockedUntil && new Date(row.lockedUntil) > new Date() && (
                        <span className="block text-error">Locked until {formatIst(row.lockedUntil)}</span>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{row.lastSignInAt ? formatIst(row.lastSignInAt) : "Never"}</td>
                    <td className="px-3 py-3">
                      {!self && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            aria-label={`${row.enabled ? "Disable" : "Enable"} ${row.displayName}`}
                            onClick={() => update(row, { enabled: !row.enabled },
                              `${row.displayName} is ${row.enabled ? "disabled" : "enabled"}.`)}
                            className="min-h-11 rounded-control border border-midnight px-3 font-semibold text-midnight"
                          >
                            {row.enabled ? "Disable" : "Enable"}
                          </button>
                          <button
                            type="button"
                            aria-label={`Reset password for ${row.displayName}`}
                            onClick={() => resetPassword(row)}
                            className="min-h-11 rounded-control border border-midnight px-3 font-semibold text-midnight"
                          >
                            Reset password
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AddUser
        api={api}
        onAdded={(user, password) => {
          setAdded((a) => [...a, user]);
          setSecret({ email: user.email, password });
          announce(`Account added for ${user.displayName}.`);
        }}
      />
    </div>
  );
}

function AddUser({ api, onAdded }: { api: AdminApi; onAdded: (user: AdminUserRow, password: string) => void }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const displayName = String(data.get("displayName") ?? "").trim();
    const role = String(data.get("role") ?? "STAFF");
    const found: Record<string, string> = {};
    if (!email) found.email = "Enter the email address.";
    if (!displayName) found.displayName = "Enter the name.";
    setErrors(found);
    setProblem(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    const result = await api.send<{ user: AdminUserRow; temporaryPassword: string }>("POST", "/admin/users", { email, displayName, role });
    setBusy(false);
    if (result.ok && result.data[0]) {
      onAdded(result.data[0].user, result.data[0].temporaryPassword);
      setFormKey((k) => k + 1);
    } else if (!result.ok) {
      setErrors(result.error.fieldErrors);
      setProblem(result.error.message);
    }
  }

  return (
    <section aria-labelledby="add-user" className="flex flex-col gap-3 rounded-card border border-slate/30 bg-ivory p-4">
      <h2 id="add-user" className="font-heading text-h4 font-bold text-midnight">Add a user</h2>
      <p className="text-small">The new account gets a temporary password, shown once, which must be changed at the first sign-in.</p>
      {problem && (
        <div role="alert" className="flex items-start gap-2 text-error">
          <AlertCircle aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
          <p>{problem}</p>
        </div>
      )}
      <form key={formKey} noValidate onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
        <TextField label="Email" name="email" type="email" autoComplete="off" error={errors.email} />
        <TextField label="Name" name="displayName" autoComplete="off" error={errors.displayName} />
        <Select label="Role" name="role" options={ROLE_OPTIONS} defaultValue="STAFF" />
        <div className="sm:col-span-3">
          <Button type="submit" disabled={busy}>{busy ? "Adding…" : "Add user"}</Button>
        </div>
      </form>
    </section>
  );
}
