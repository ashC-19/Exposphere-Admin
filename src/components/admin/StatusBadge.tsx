import { cx } from "@/components/ui/cx";
import { statusLabel } from "@/lib/labels";

/**
 * Enquiry status as text on a tinted chip (TC-4.4-05): the word always carries the meaning; colour only helps.
 * Every pairing is at least 4.5:1 (navy or error red on light tints, white on navy).
 */
const STYLES: Record<string, string> = {
  NEW: "bg-midnight text-white",
  IN_PROGRESS: "bg-gold/25 text-midnight",
  CONTACTED: "bg-ivory text-midnight border border-slate/40",
  CLOSED: "bg-white text-slate-on-light border border-slate/40",
  SPAM: "bg-white text-error border border-error",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      data-status={status}
      className={cx("inline-flex rounded-pill px-2.5 py-0.5 text-small font-semibold whitespace-nowrap", STYLES[status])}
    >
      {statusLabel(status)}
    </span>
  );
}
