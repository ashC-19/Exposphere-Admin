"use client";

import { type RefObject, useState } from "react";
import { type AdminApi } from "@/lib/admin-api";
import { type MediaAsset, mediaSrc } from "@/lib/content";
import { useApiData } from "@/lib/use-api-data";
import { ConfirmDialog } from "./ConfirmDialog";
import { ErrorState, LoadingState } from "./States";

/**
 * Chooses images from the media library (5.3): one (radio buttons) or several (checkboxes). New images are uploaded
 * on the Media screen. Rendered only while open, so the library is read fresh each time.
 */
export function MediaPicker({
  api,
  title,
  multiple = false,
  confirmLabel,
  onChoose,
  onClose,
  returnFocusTo,
}: {
  api: AdminApi;
  title: string;
  multiple?: boolean;
  confirmLabel: string;
  onChoose: (assets: MediaAsset[]) => void;
  onClose: () => void;
  returnFocusTo?: RefObject<HTMLElement | null>;
}) {
  const [page, setPage] = useState(0);
  const { state, reload } = useApiData(() => api.get<MediaAsset>(`/admin/media?page=${page}&size=24`), `picker-${page}`);
  const [chosen, setChosen] = useState<MediaAsset[]>([]);
  const pages = state.kind === "ready" ? Number(state.headers.get("X-Total-Pages") ?? "1") || 1 : 1;

  const toggle = (asset: MediaAsset, on: boolean) =>
    setChosen((c) => (multiple ? (on ? [...c, asset] : c.filter((a) => a.id !== asset.id)) : [asset]));

  return (
    <ConfirmDialog
      open
      wide
      title={title}
      confirmLabel={confirmLabel}
      confirmDisabled={chosen.length === 0}
      onConfirm={() => onChoose(chosen)}
      onCancel={onClose}
      returnFocusTo={returnFocusTo}
    >
      <p className="text-small text-slate-on-light">To add new images, upload them on the Media screen first.</p>
      {state.kind === "loading" && <LoadingState label="Loading media…" />}
      {state.kind === "error" && <ErrorState message={state.message} onRetry={reload} />}
      {state.kind === "ready" && state.data.length === 0 && <p>The library is empty. Upload images on the Media screen.</p>}
      {state.kind === "ready" && state.data.length > 0 && (
        <fieldset>
          <legend className="sr-only">{title}</legend>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {state.data.map((a) => {
              const checked = chosen.some((c) => c.id === a.id);
              return (
                <li key={a.id}>
                  <label className={`flex h-full cursor-pointer flex-col gap-2 rounded-card border-2 p-2 text-small ${checked ? "border-gold bg-ivory" : "border-slate/30"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- backend file behind the staff session */}
                    <img src={mediaSrc(a.url)} alt="" width={a.width} height={a.height} loading="lazy" className="aspect-[4/3] w-full rounded-control bg-ivory object-cover" />
                    <span className="flex items-start gap-2">
                      <input
                        type={multiple ? "checkbox" : "radio"}
                        name="media-picker"
                        checked={checked}
                        onChange={(e) => toggle(a, e.target.checked)}
                        className="mt-1 size-5 accent-midnight"
                      />
                      <span className="break-all">
                        {a.originalName ?? `Image ${a.id}`}
                        <span className={`block ${a.altText ? "text-slate-on-light" : "font-semibold text-error"}`}>
                          {a.altText ?? "Alt text missing"}
                        </span>
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}
      {pages > 1 && (
        <div className="flex items-center gap-3 text-small">
          <button type="button" className="min-h-11 underline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous page</button>
          <span>Page {page + 1} of {pages}</span>
          <button type="button" className="min-h-11 underline" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>Next page</button>
        </div>
      )}
    </ConfirmDialog>
  );
}
