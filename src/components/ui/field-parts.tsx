import { CircleAlert } from "lucide-react";
import { useId } from "react";
import { cx } from "./cx";

/** Shared label, hint and error wiring for TextField and TextArea. */
export type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  id?: string;
};

export function useFieldIds(id: string | undefined, hint?: string, error?: string) {
  const generated = useId();
  const controlId = id ?? generated;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return { controlId, hintId, errorId, describedBy };
}

export const controlClasses =
  "w-full rounded-control border border-slate bg-white px-4 text-body text-midnight " +
  "placeholder:text-slate transition-[border-color] duration-200 aria-invalid:border-2 aria-invalid:border-error";

export function FieldLabel({ htmlFor, label, required }: { htmlFor: string; label: string; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="block text-small font-semibold">
      {label}
      {/* The control's native required attribute is what assistive technology announces. */}
      {required && (
        <span aria-hidden="true" className="ml-1 text-error in-data-[surface=dark]:text-error-on-dark">
          *
        </span>
      )}
    </label>
  );
}

export function FieldHint({ id, hint }: { id?: string; hint?: string }) {
  if (!hint) return null;
  return (
    <p id={id} className="text-small text-slate-on-light in-data-[surface=dark]:text-slate-on-dark">
      {hint}
    </p>
  );
}

export function FieldError({ id, error }: { id?: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} className={cx("flex items-start gap-1.5 text-small text-error in-data-[surface=dark]:text-error-on-dark")}>
      <CircleAlert aria-hidden="true" size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
      {error}
    </p>
  );
}
