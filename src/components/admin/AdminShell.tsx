"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { type AdminApi, adminApi } from "@/lib/admin-api";
import { cx } from "@/components/ui/cx";
import { AnnouncerProvider } from "./Announcer";
import { ErrorState, LoadingState } from "./States";
import { type CurrentUser, SessionContext } from "./session";

type Props = { children: ReactNode; api?: AdminApi };

type State = { kind: "checking" } | { kind: "error"; message: string } | { kind: "ready"; user: CurrentUser };

/**
 * Frame of every signed-in page (4.3): confirms the session with the backend before showing anything private,
 * sends ended sessions to sign-in (keeping the page to return to) and temporary passwords to the change page, and
 * shows the navigation the user's role may use.
 */
export function AdminShell({ children, api = adminApi() }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<State>({ kind: "checking" });
  const [attempt, setAttempt] = useState(0);
  const here = pathname + (search.toString() ? `?${search.toString()}` : "");

  useEffect(() => {
    api.setListeners({
      onSessionEnded: () => router.replace(`/sign-in?expired=1&next=${encodeURIComponent(here)}`),
      onPasswordChangeRequired: () => router.replace(`/change-password?next=${encodeURIComponent(here)}`),
    });
  }, [api, router, here]);

  useEffect(() => {
    let active = true;
    api.get<CurrentUser>("/auth/me").then((result) => {
      if (!active) return;
      if (result.ok && result.data[0]) {
        const user = result.data[0];
        if (user.mustChangePassword) {
          router.replace(`/change-password?next=${encodeURIComponent(here)}`);
          return;
        }
        setState({ kind: "ready", user });
      } else if (!result.ok && result.error.status !== 401) {
        setState({ kind: "error", message: result.error.message });
      }
      // 401: the API's session listener has already sent the user to sign in.
    });
    return () => {
      active = false;
    };
    // Checked once per page load and on retry; `here` changes are handled by the listener above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, attempt]);

  const retry = useCallback(() => {
    setState({ kind: "checking" });
    setAttempt((n) => n + 1);
  }, []);

  if (state.kind === "checking") {
    return (
      <div className="mx-auto w-full max-w-5xl px-6">
        <LoadingState label="Checking your session…" />
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-10">
        <ErrorState message={state.message} onRetry={retry} />
      </div>
    );
  }

  const signOut = async () => {
    await api.signOut();
    // A full page load: nothing from this session stays in memory, and the back button finds no private page.
    window.location.replace("/sign-in?signedOut=1");
  };

  const links = [
    { href: "/enquiries", label: "Enquiries" },
    { href: "/projects", label: "Projects" },
    { href: "/gallery", label: "Gallery" },
    { href: "/media", label: "Media" },
    ...(state.user.role === "ADMIN" ? [{ href: "/users", label: "Users" }] : []),
  ];

  return (
    <SessionContext.Provider value={state.user}>
      <AnnouncerProvider>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-white focus:px-4 focus:py-2 focus:text-midnight"
        >
          Skip to main content
        </a>
        <header className="border-b border-slate/30 bg-white">
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3">
            <Link href="/enquiries" className="font-heading text-h4 font-extrabold text-midnight">
              ExpoSphere <span className="font-semibold text-slate-on-light">Admin</span>
            </Link>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-small">
              <span className="text-midnight">
                <span className="font-semibold">{state.user.displayName}</span>{" "}
                <span className="text-slate-on-light">({state.user.role === "ADMIN" ? "Admin" : "Staff"})</span>
              </span>
              <Link
                href="/change-password"
                className="inline-flex min-h-6 items-center text-midnight underline underline-offset-4"
              >
                Change password
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex min-h-6 items-center font-semibold text-midnight underline underline-offset-4"
              >
                Sign out
              </button>
            </div>
          </div>
        </header>
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col md:flex-row">
          <nav aria-label="Admin" className="border-b border-slate/30 px-6 py-3 md:w-52 md:border-r md:border-b-0 md:py-8">
            <ul className="flex flex-wrap gap-x-1 gap-y-1 md:flex-col md:gap-2">
              {links.map((link) => {
                const current = pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={current ? "page" : undefined}
                      className={cx(
                        "flex min-h-11 items-center rounded-control px-3 font-semibold",
                        current ? "bg-ivory text-midnight" : "text-slate-on-light hover:text-midnight",
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-6 py-8">
            {children}
          </main>
        </div>
      </AnnouncerProvider>
    </SessionContext.Provider>
  );
}
