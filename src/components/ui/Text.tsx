import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

const sizeClass = {
  lg: "text-body-lg",
  base: "text-body",
  sm: "text-small",
  label: "text-label uppercase font-semibold",
} as const;

type TextProps = HTMLAttributes<HTMLElement> & {
  as?: "p" | "span" | "div";
  size?: keyof typeof sizeClass;
  /** muted: secondary text in the accessible slate shade for the surface (light or data-surface="dark"). */
  tone?: "default" | "muted";
  /** Limits line length to about 65 characters. */
  measure?: boolean;
  children: ReactNode;
};

export function Text({ as: Tag = "p", size = "base", tone = "default", measure = false, className, children, ...rest }: TextProps) {
  return (
    <Tag
      className={cx(
        sizeClass[size],
        tone === "muted" && "text-slate-on-light in-data-[surface=dark]:text-slate-on-dark",
        measure && "max-w-[65ch]",
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}
