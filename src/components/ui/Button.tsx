import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "dark" | "text";

type CommonProps = {
  /** primary: gold · secondary: navy outline · dark: navy filled (light surfaces only) · text: link style */
  variant?: ButtonVariant;
  /** Surface the button sits on; adapts the secondary and text variants. */
  tone?: "light" | "dark";
  /** Adds a decorative trailing arrow. */
  arrow?: boolean;
  className?: string;
  children: ReactNode;
};

type ButtonElementProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };

type LinkElementProps = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children" | "href"> & {
    href: string;
    disabled?: boolean;
  };

export type ButtonProps = ButtonElementProps | LinkElementProps;

const base =
  "group inline-flex min-h-12 items-center justify-center gap-2 rounded-control font-body font-semibold " +
  "text-body transition-[color,background-color,border-color,text-decoration-color,filter] duration-200 ease-brand"; // focus ring not animated: it must appear instantly

const boxed = "px-6 py-2"; // with min-h-12: every boxed variant is 48px, borders included

function variantClasses(variant: ButtonVariant, tone: "light" | "dark"): string {
  switch (variant) {
    case "primary":
      return cx(boxed, "bg-gold text-midnight hover:brightness-95");
    case "secondary":
      return tone === "dark"
        ? cx(boxed, "border-2 border-white text-white hover:bg-white hover:text-midnight")
        : cx(boxed, "border-2 border-midnight text-midnight hover:bg-midnight hover:text-white");
    case "dark":
      return cx(boxed, "bg-midnight text-white hover:bg-deep-navy");
    case "text":
      return cx(
        "px-1 underline underline-offset-4 decoration-1 hover:decoration-2",
        tone === "dark" ? "text-gold" : "text-gold-dark",
      );
  }
}

const disabledClasses = "cursor-not-allowed opacity-50";

export function Button(props: ButtonProps) {
  const { variant = "primary", tone = "light", arrow = false, className, children } = props;
  const classes = cx(base, variantClasses(variant, tone), className);
  const content = (
    <>
      {children}
      {arrow && (
        <ArrowRight
          aria-hidden="true"
          size={18}
          strokeWidth={1.75}
          className="transition-transform duration-200 ease-brand group-hover:translate-x-0.5"
        />
      )}
    </>
  );

  if (props.href !== undefined) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { variant: _v, tone: _t, arrow: _a, className: _c, children: _ch, href, disabled, ...anchorProps } = props;
    if (disabled) {
      // A disabled link has no destination: render plain text, announced as disabled.
      return (
        <span aria-disabled="true" data-variant={variant} className={cx(classes, disabledClasses)}>
          {content}
        </span>
      );
    }
    return (
      <Link href={href} data-variant={variant} className={classes} {...anchorProps}>
        {content}
      </Link>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { variant: _v, tone: _t, arrow: _a, className: _c, children: _ch, href: _h, type = "button", ...buttonProps } = props;
  return (
    <button
      type={type}
      data-variant={variant}
      className={cx(classes, buttonProps.disabled && disabledClasses)}
      {...buttonProps}
    >
      {content}
    </button>
  );
}
