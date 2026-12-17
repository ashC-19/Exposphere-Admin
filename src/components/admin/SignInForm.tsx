"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, ErrorSummary, TextField } from "@/components/ui";
import { type AdminApi, adminApi } from "@/lib/admin-api";
import { safeNext } from "@/lib/safe-next";
import type { CurrentUser } from "./session";

const EMAIL_ID = "sign-in-email";
const PASSWORD_ID = "sign-in-password";

/** Sign-in (TC-4.3-02): generic server message, focus on the error summary, back to the page asked for. */
export function SignInForm({ api = adminApi() }: { api?: AdminApi }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<{ id: string; message: string }[]>([]);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (summary.length > 0) summaryRef.current?.focus();
  }, [summary]);

  const notice = params.get("expired")
    ? "Your session has expired. Please sign in again."
    : params.get("signedOut")
      ? "You have signed out."
      : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!email.trim()) errors.email = "Enter your email address.";
    if (!password) errors.password = "Enter your password.";
    if (Object.keys(errors).length > 0) {
      show(errors);
      return;
    }
    setBusy(true);
    const result = await api.signIn<CurrentUser>(email.trim(), password);
    setBusy(false);
    if (!result.ok) {
      setPassword("");
      if (Object.keys(result.error.fieldErrors).length > 0) {
        show(result.error.fieldErrors);
      } else {
        setFieldErrors({});
        setSummary([{ id: EMAIL_ID, message: result.error.message }]);
      }
      return;
    }
    const user = result.data[0].user;
    if (user.mustChangePassword) {
      router.replace(`/change-password?next=${encodeURIComponent(next ?? "/enquiries")}`);
    } else {
      router.replace(next ?? "/enquiries");
    }
  }

  function show(errors: Record<string, string>) {
    setFieldErrors(errors);
    setSummary(
      Object.entries(errors).map(([field, message]) => ({
        id: field === "password" ? PASSWORD_ID : EMAIL_ID,
        message,
      })),
    );
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {notice && (
        <p role="status" className="rounded-control border border-slate/40 bg-ivory px-4 py-3 text-midnight">
          {notice}
        </p>
      )}
      <ErrorSummary ref={summaryRef} errors={summary} title="Sign-in did not work" />
      <TextField
        id={EMAIL_ID}
        label="Email"
        type="email"
        autoComplete="username"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={fieldErrors.email}
      />
      <TextField
        id={PASSWORD_ID}
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
      />
      <Button type="submit" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
