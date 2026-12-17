import { AlertCircle } from "lucide-react";
import type { ReactNode } from "react";

/** A problem message for staff: text and icon, announced (role="alert"). */
export function AdminAlert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-card border border-error bg-white p-4 text-error">
      <AlertCircle aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
