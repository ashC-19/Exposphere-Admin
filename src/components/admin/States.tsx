import { CircleAlert, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { Button, Spinner } from "@/components/ui";

/** Shared data-view states (TC-4.3-07). Loading is polite; errors are alerts with text and an icon, never colour only. */
export function LoadingState({ label }: { label: string }) {
  return (
    // The spinner is the status element and carries the label; the visible text is for sighted users.
    <div className="flex items-center gap-3 py-10 text-slate-on-light">
      <Spinner label={label} />
      <span aria-hidden="true">{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4 rounded-card border-2 border-error bg-white p-5">
      <p className="flex items-start gap-2 text-midnight">
        <CircleAlert aria-hidden="true" size={22} strokeWidth={1.75} className="mt-0.5 shrink-0 text-error" />
        {message}
      </p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-card border border-slate/30 bg-ivory p-6">
      <Inbox aria-hidden="true" size={28} strokeWidth={1.5} className="text-slate-on-light" />
      <h2 className="font-heading text-h4 font-bold text-midnight">{title}</h2>
      {children && <p className="text-slate-on-light">{children}</p>}
    </div>
  );
}
