import { type ContentStatus, contentStatusLabel } from "@/lib/content";

const STYLES: Record<ContentStatus, string> = {
  DRAFT: "border-slate/60 bg-white text-midnight",
  IN_REVIEW: "border-gold bg-ivory text-midnight",
  APPROVED: "border-midnight bg-white text-midnight",
  PUBLISHED: "border-midnight bg-midnight text-white",
  ARCHIVED: "border-slate/40 bg-slate/10 text-slate-on-light",
};

/** Workflow status as text on an AA chip (never colour alone). */
export function ContentStatusBadge({ status }: { status: ContentStatus }) {
  return (
    <span className={`inline-block rounded-pill border px-2.5 py-0.5 text-small font-semibold whitespace-nowrap ${STYLES[status]}`}>
      {contentStatusLabel(status)}
    </span>
  );
}
