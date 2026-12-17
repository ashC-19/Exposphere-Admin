import type { InputHTMLAttributes } from "react";
import { controlClasses, FieldError, FieldHint, FieldLabel, type FieldProps, useFieldIds } from "./field-parts";
import { cx } from "./cx";

type TextFieldProps = FieldProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
    type?: "text" | "email" | "tel" | "url" | "search" | "password" | "date";
  };

export function TextField({ label, hint, error, id, required, type = "text", className, ...inputProps }: TextFieldProps) {
  const { controlId, hintId, errorId, describedBy } = useFieldIds(id, hint, error);
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <FieldLabel htmlFor={controlId} label={label} required={required} />
      <FieldHint id={hintId} hint={hint} />
      <input
        id={controlId}
        type={type}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(controlClasses, "h-12")}
        {...inputProps}
      />
      <FieldError id={errorId} error={error} />
    </div>
  );
}
