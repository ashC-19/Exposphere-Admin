import { cx } from "./cx";

type SpinnerProps = {
  /** Announced to screen readers. */
  label?: string;
  className?: string;
};

/** Thin ring: navy on light surfaces, gold on data-surface="dark". Stops for reduced-motion users. */
export function Spinner({ label = "Loading", className }: SpinnerProps) {
  return (
    <span role="status" aria-label={label} className={cx("inline-flex", className)}>
      <span
        aria-hidden="true"
        className={cx(
          "size-5 animate-spin rounded-full border-2 motion-reduce:animate-none",
          "border-midnight/20 border-t-midnight",
          "in-data-[surface=dark]:border-gold/30 in-data-[surface=dark]:border-t-gold",
        )}
      />
    </span>
  );
}
