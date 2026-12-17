"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, ErrorSummary, TextField } from "@/components/ui";
import { type AdminApi, adminApi } from "@/lib/admin-api";
import { safeNext } from "@/lib/safe-next";
import { ErrorState, LoadingState } from "./States";
import type { CurrentUser } from "./session";

const FIELDS = {
  currentPassword: "current-password",
  newPassword: "new-password",
  confirm: "confirm-password",
} as const;

/** Change password (TC-4.3-05): forced after a temporary password, available from the top bar at any time. */
export function ChangePasswordForm({ api = adminApi() }: { api?: AdminApi }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next")) ?? "/enquiries";
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.setListeners({
      onSessionEnded: () => router.replace(`/sign-in?expired=1&next=${encodeURIComponent("/change-password")}`),
    });
    api.get<CurrentUser>("/auth/me").then((result) => {
      if (result.ok && result.data[0]) setUser(result.data[0]);
      else if (!result.ok && result.error.status !== 401) setLoadError(result.error.message);
    });
  }, [api, router]);

  useEffect(() => {
    if (Object.keys(errors).length > 0) summaryRef.current?.focus();
  }, [errors]);

  if (loadError) return <ErrorState message={loadError} onRetry={() => window.location.reload()} />;
  if (!user) return <LoadingState label="Checking your session…" />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!values.currentPassword) found.currentPassword = "Enter your current password.";
    if (!values.newPassword) found.newPassword = "Enter a new password.";
    else if (values.newPassword !== values.confirm) found.confirm = "The new passwords do not match.";
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    setBusy(true);
    const result = await api.send<CurrentUser>("POST", "/auth/password", {
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    });
    setBusy(false);
    if (!result.ok) {
      const fields = result.error.fieldErrors;
      setErrors(Object.keys(fields).length > 0 ? fields : { currentPassword: result.error.message });
      return;
    }
    router.replace(next);
  }

  const set = (field: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {user.mustChangePassword && (
        <p className="rounded-control border border-slate/40 bg-ivory px-4 py-3 text-midnight">
          You signed in with a temporary password. Choose your own password to continue.
        </p>
      )}
      <ErrorSummary
        ref={summaryRef}
        errors={Object.entries(errors).map(([field, message]) => ({
          id: FIELDS[field as keyof typeof FIELDS] ?? FIELDS.currentPassword,
          message,
        }))}
      />
      <TextField
        id={FIELDS.currentPassword}
        label="Current password"
        type="password"
        autoComplete="current-password"
        required
        value={values.currentPassword}
        onChange={set("currentPassword")}
        error={errors.currentPassword}
      />
      <TextField
        id={FIELDS.newPassword}
        label="New password"
        hint="12 to 64 characters. Not a common password, and not your email name."
        type="password"
        autoComplete="new-password"
        required
        value={values.newPassword}
        onChange={set("newPassword")}
        error={errors.newPassword}
      />
      <TextField
        id={FIELDS.confirm}
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        required
        value={values.confirm}
        onChange={set("confirm")}
        error={errors.confirm}
      />
      <Button type="submit" disabled={busy}>
        {busy ? "Changing password…" : "Change password"}
      </Button>
    </form>
  );
}
