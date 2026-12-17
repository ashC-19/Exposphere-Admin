import type { TextareaHTMLAttributes } from "react";
import { controlClasses, FieldError, FieldHint, FieldLabel, type FieldProps, useFieldIds } from "./field-parts";
import { cx } from "./cx";

type TextAreaProps = FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">;

export function TextArea({ label, hint, error, id, required, rows = 5, className, ...textareaProps }: TextAreaProps) {
  const { controlId, hintId, errorId, describedBy } = useFieldIds(id, hint, error);
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <FieldLabel htmlFor={controlId} label={label} required={required} />
      <FieldHint id={hintId} hint={hint} />
      <textarea
        id={controlId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(controlClasses, "min-h-32 resize-y py-3")}
        {...textareaProps}
      />
      <FieldError id={errorId} error={error} />
    </div>
  );
}
