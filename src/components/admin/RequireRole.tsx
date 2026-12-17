"use client";

import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import { type AdminRole, useCurrentUser } from "./session";

/**
 * Page-level role check (TC-4.3-06). The navigation already hides what a role cannot use; this covers a typed URL.
 * The backend refuses the data anyway (403).
 */
export function RequireRole({ role, children }: { role: AdminRole; children: ReactNode }) {
  const user = useCurrentUser();
  if (user.role !== role) {
    return (
      <div className="flex max-w-xl flex-col items-start gap-4">
        <ShieldAlert aria-hidden="true" size={32} strokeWidth={1.5} className="text-slate-on-light" />
        <h1 className="font-heading text-h3 font-bold text-midnight">Not allowed</h1>
        <p className="text-slate-on-light">
          You do not have permission to view this page. Ask an administrator if you need access.
        </p>
        <Button href="/enquiries" variant="secondary">
          Back to enquiries
        </Button>
      </div>
    );
  }
  return <>{children}</>;
}
