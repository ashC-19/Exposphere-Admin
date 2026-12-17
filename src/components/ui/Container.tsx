import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

type ContainerProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "main" | "header" | "footer" | "article" | "nav";
  children: ReactNode;
};

/** Centres content at the 1280px content width with the responsive site padding. */
export function Container({ as: Tag = "div", className, children, ...rest }: ContainerProps) {
  return (
    <Tag className={cx("mx-auto w-full max-w-content px-site", className)} {...rest}>
      {children}
    </Tag>
  );
}
