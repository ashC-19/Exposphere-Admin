import type { LucideIcon } from "lucide-react";

const sizes = { sm: 16, md: 20, lg: 24 } as const;

type IconProps = {
  icon: LucideIcon;
  size?: keyof typeof sizes;
  /** Give a label only when the icon carries meaning on its own; otherwise it is hidden from screen readers. */
  label?: string;
  className?: string;
};

/** Consistent Lucide outline icon (approved icon system). */
export function Icon({ icon: LucideComponent, size = "md", label, className }: IconProps) {
  return (
    <LucideComponent
      size={sizes[size]}
      strokeWidth={1.75}
      className={className}
      focusable="false"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    />
  );
}
