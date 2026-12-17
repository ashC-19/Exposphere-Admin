import { CircleAlert } from "lucide-react";
import { forwardRef } from "react";

type ErrorSummaryProps = { errors: { id: string; message: string }[]; title?: string };

/** Linked list of form errors. Takes focus after a failed submit (the caller focuses the ref). */
export const ErrorSummary = forwardRef<HTMLDivElement, ErrorSummaryProps>(function ErrorSummary({ errors, title = "There is a problem" }, ref) {
  if (errors.length === 0) return null;
  return (
    <div ref={ref} role="alert" tabIndex={-1} className="rounded-card border-2 border-error bg-white p-5 text-midnight">
      <p className="flex items-center gap-2 font-heading text-h4 font-bold">
        <CircleAlert aria-hidden="true" size={22} strokeWidth={1.75} className="text-error" />
        {title}
      </p>
      <ul className="mt-3 space-y-1.5">
        {errors.map((e) => (
          <li key={e.id}>
            <a
              href={`#${e.id}`}
              onClick={(ev) => {
                ev.preventDefault();
                document.getElementById(e.id)?.focus();
              }}
              className="text-small font-semibold text-error underline underline-offset-4"
            >
              {e.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
});
