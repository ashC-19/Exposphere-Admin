import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type SectionTone = "white" | "ivory" | "midnight" | "deep-navy";

const toneClass: Record<SectionTone, string> = {
  white: "bg-white",
  ivory: "bg-ivory",
  midnight: "bg-midnight text-white",
  "deep-navy": "bg-deep-navy text-white",
};

type SectionProps = HTMLAttributes<HTMLElement> & {
  tone?: SectionTone;
  children: ReactNode;
};

/** Page section with the approved vertical spacing. Dark tones switch text, muted text and focus rings. */
export function Section({ tone = "white", className, children, ...rest }: SectionProps) {
  const dark = tone === "midnight" || tone === "deep-navy";
  return (
    <section
      data-surface={dark ? "dark" : undefined}
      className={cx("py-section", toneClass[tone], className)}
      {...rest}
    >
      {children}
    </section>
  );
}
