"use client";

import { type ReactNode, type RefObject, useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui";

/**
 * Modal confirmation on the native <dialog> (TC-4.5-08): showModal() keeps focus inside and makes the page behind
 * inert; Escape cancels; focus goes back to the button that opened it.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  confirmDisabled = false,
  busy = false,
  danger = false,
  onConfirm,
  onCancel,
  returnFocusTo,
  wide = false,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  confirmDisabled?: boolean;
  busy?: boolean;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  returnFocusTo?: RefObject<HTMLElement | null>;
  /** For pickers: a larger dialog that scrolls inside. */
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) {
      dialog.close();
      returnFocusTo?.current?.focus();
    }
  }, [open, returnFocusTo]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        // showModal() keeps focus out of the page, but Tab can still leave for the browser's own controls: wrap it.
        if (event.key !== "Tab") return;
        const focusable = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select, textarea, a[href]"),
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className={`m-auto ${wide ? "max-h-[90vh] w-[min(56rem,calc(100vw-2rem))] overflow-y-auto" : "w-[min(32rem,calc(100vw-2rem))]"} rounded-feature bg-white p-6 text-midnight shadow-lg backdrop:bg-midnight/60`}
    >
      {open && (
        <div className="flex flex-col gap-4">
          <h2 id={titleId} className="font-heading text-h4 font-bold">
            {title}
          </h2>
          {children}
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              onClick={onConfirm}
              disabled={confirmDisabled || busy}
              variant={danger ? "dark" : "primary"}
            >
              {busy ? "Working…" : confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
