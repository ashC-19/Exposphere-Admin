import type { InputHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { FieldError, useFieldIds } from "./field-parts";

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type"> & {
  /** May contain a link (e.g. to the Privacy Policy). */
  label: ReactNode;
  error?: string;
  id?: string;
};

/** Single checkbox with a 24 px box, its label beside it and the error below (text + icon). */
export function Checkbox({ label, error, id, required, className, ...inputProps }: CheckboxProps) {
  const { controlId, errorId, describedBy } = useFieldIds(id, undefined, error);
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <div className="flex items-start gap-3">
        <input
          id={controlId}
          type="checkbox"
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="mt-0.5 size-6 shrink-0 cursor-pointer rounded-sm accent-midnight aria-invalid:outline-2 aria-invalid:outline-error"
          {...inputProps}
        />
        <label htmlFor={controlId} className="text-body">
          {label}
          {required && (
            <span aria-hidden="true" className="ml-1 text-error">
              *
            </span>
          )}
        </label>
      </div>
      <FieldError id={errorId} error={error} />
    </div>
  );
}
