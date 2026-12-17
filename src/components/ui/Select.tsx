import { ChevronDown } from "lucide-react";
import type { SelectHTMLAttributes } from "react";
import { controlClasses, FieldError, FieldHint, FieldLabel, type FieldProps, useFieldIds } from "./field-parts";
import { cx } from "./cx";

type SelectProps = FieldProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
    options: { value: string; label: string }[];
    /** Empty first option, e.g. "Select a service". */
    placeholder?: string;
  };

export function Select({ label, hint, error, id, required, options, placeholder, className, ...selectProps }: SelectProps) {
  const { controlId, hintId, errorId, describedBy } = useFieldIds(id, hint, error);
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <FieldLabel htmlFor={controlId} label={label} required={required} />
      <FieldHint id={hintId} hint={hint} />
      <div className="relative">
        <select
          id={controlId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(controlClasses, "h-12 appearance-none pr-11")}
          {...selectProps}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" size={20} strokeWidth={1.75} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-midnight" />
      </div>
      <FieldError id={errorId} error={error} />
    </div>
  );
}
