import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type HeadingSize = "hero" | "page" | "section" | "h3" | "h4";

const sizeClass: Record<HeadingSize, string> = {
  hero: "text-hero",
  page: "text-page",
  section: "text-section",
  h3: "text-h3",
  h4: "text-h4",
};

const defaultSize: Record<1 | 2 | 3 | 4, HeadingSize> = { 1: "page", 2: "section", 3: "h3", 4: "h4" };

type HeadingProps = HTMLAttributes<HTMLHeadingElement> & {
  /** The HTML heading level (document outline). */
  level: 1 | 2 | 3 | 4;
  /** The visual size; defaults to the size that matches the level. */
  size?: HeadingSize;
  children: ReactNode;
};

export function Heading({ level, size, className, children, ...rest }: HeadingProps) {
  const Tag = `h${level}` as const;
  return (
    <Tag className={cx("font-heading font-bold", sizeClass[size ?? defaultSize[level]], className)} {...rest}>
      {children}
    </Tag>
  );
}
