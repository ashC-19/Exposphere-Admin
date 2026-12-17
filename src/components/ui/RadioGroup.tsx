import { cx } from "./cx";

type RadioGroupProps = {
  legend: string;
  name: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  required?: boolean;
  className?: string;
};

/** Native radios in a fieldset/legend; each option is a 48px-tall tappable card. */
export function RadioGroup({ legend, name, value, options, onChange, required, className }: RadioGroupProps) {
  return (
    <fieldset role="radiogroup" aria-required={required || undefined} className={cx("min-w-0", className)}>
      <legend className="mb-2 text-small font-semibold">
        {legend}
        {required && (
          <span aria-hidden="true" className="ml-1 text-error in-data-[surface=dark]:text-error-on-dark">
            *
          </span>
        )}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-control border border-slate bg-white px-4 py-2 text-body has-checked:border-2 has-checked:border-midnight"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="size-5 shrink-0 accent-midnight"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
