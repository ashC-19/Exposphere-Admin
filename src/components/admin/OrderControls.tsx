"use client";

import { type FormEvent, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

/**
 * Reordering without dragging (WCAG 2.2 2.5.7, TC-5.3-06): Move up, Move down and "move to position", all buttons and
 * a number field. The parent saves the order and announces the new position.
 */
export function OrderControls({
  label,
  index,
  count,
  disabled = false,
  onMove,
}: {
  label: string;
  index: number;
  count: number;
  disabled?: boolean;
  onMove: (to: number, focus: string) => void;
}) {
  const [position, setPosition] = useState(String(index + 1));
  const [seenIndex, setSeenIndex] = useState(index);
  if (seenIndex !== index) {
    setSeenIndex(index);
    setPosition(String(index + 1));
  }
  const upName = `Move ${label} up`;
  const downName = `Move ${label} down`;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const to = Math.min(Math.max(Number(position) || 1, 1), count) - 1;
    onMove(to, `Move ${label} to this position`);
  };
  const button =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-control border border-slate/50 bg-white text-midnight " +
    "hover:border-midnight disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" aria-label={upName} data-focus-name={upName} className={button} disabled={disabled || index === 0} onClick={() => onMove(index - 1, upName)}>
        <ArrowUp aria-hidden="true" size={18} />
      </button>
      <button type="button" aria-label={downName} data-focus-name={downName} className={button} disabled={disabled || index === count - 1} onClick={() => onMove(index + 1, downName)}>
        <ArrowDown aria-hidden="true" size={18} />
      </button>
      <form onSubmit={submit} className="flex items-center gap-1">
        <label className="sr-only" htmlFor={`pos-${label}`}>Position of {label}</label>
        <input
          id={`pos-${label}`}
          type="number"
          min={1}
          max={count}
          value={position}
          onChange={(e) => setPosition(e.target.value)}
          disabled={disabled}
          className="min-h-11 w-16 rounded-control border border-slate px-2 text-midnight"
        />
        <button type="submit" aria-label={`Move ${label} to this position`} data-focus-name={`Move ${label} to this position`} disabled={disabled} className={`${button} px-3 text-small font-semibold`}>
          Move
        </button>
      </form>
    </div>
  );
}

/** After a reorder re-renders the rows, puts focus back on the control that was used. */
export function refocus(name: string) {
  requestAnimationFrame(() => {
    const target = Array.from(document.querySelectorAll<HTMLElement>("[data-focus-name]")).find((el) => el.dataset.focusName === name);
    if (target && !(target as HTMLButtonElement).disabled) target.focus();
  });
}
