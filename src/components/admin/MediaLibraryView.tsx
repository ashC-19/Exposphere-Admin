"use client";

import { type DragEvent, useRef, useState } from "react";
import { ImageOff, Upload } from "lucide-react";
import { Button, Checkbox, TextArea, TextField } from "@/components/ui";
import { type AdminApi, adminApi } from "@/lib/admin-api";
import { fileSize, LIMITS, type MediaAsset, mediaSrc } from "@/lib/content";
import { useApiData } from "@/lib/use-api-data";
import { AdminAlert } from "./AdminAlert";
import { useAnnounce } from "./Announcer";
import { ConfirmDialog } from "./ConfirmDialog";
import { EmptyState, ErrorState, LoadingState } from "./States";

const PAGE_SIZE = 24;

type UploadRow = { key: string; name: string; percent: number; message?: string; done: boolean; failed: boolean };

/**
 * Media library (5.3): upload by file picker or drop (several at once, a progress bar per file, the backend's message
 * for a refused file), a grid that flags missing alt text, editing details and deleting unused images.
 */
export function MediaLibraryView({ api = adminApi() }: { api?: AdminApi }) {
  const announce = useAnnounce();
  const [page, setPage] = useState(0);
  const { state, reload } = useApiData(() => api.get<MediaAsset>(`/admin/media?page=${page}&size=${PAGE_SIZE}`), `media-${page}`);
  const [added, setAdded] = useState<MediaAsset[]>([]);
  const [changed, setChanged] = useState<Record<number, MediaAsset>>({});
  const [removed, setRemoved] = useState<number[]>([]);
  const [uploads, setUploads] = useState<UploadRow[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const [deleting, setDeleting] = useState<MediaAsset | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const loaded = state.kind === "ready" ? state.data : [];
  const items = [...(page === 0 ? added : []), ...loaded.filter((a) => !added.some((n) => n.id === a.id))]
    .filter((a) => !removed.includes(a.id))
    .map((a) => changed[a.id] ?? a);
  const pages = state.kind === "ready" ? Number(state.headers.get("X-Total-Pages") ?? "1") || 1 : 1;

  async function uploadAll(files: File[]) {
    if (files.length === 0) return;
    const rows = files.map((f, i) => ({ key: `${Date.now()}-${i}-${f.name}`, name: f.name, percent: 0, done: false, failed: false }));
    setUploads((u) => [...rows, ...u]);
    const update = (key: string, change: Partial<UploadRow>) =>
      setUploads((u) => u.map((r) => (r.key === key ? { ...r, ...change } : r)));
    let good = 0;
    for (let i = 0; i < files.length; i++) {
      const row = rows[i];
      const result = await api.upload<MediaAsset>("/admin/media", files[i], (percent) => update(row.key, { percent }));
      if (result.ok && result.data[0]) {
        good++;
        setAdded((a) => [result.data[0], ...a]);
        update(row.key, { percent: 100, done: true, message: "uploaded" });
      } else if (!result.ok) {
        update(row.key, { done: true, failed: true, message: result.error.fieldErrors.file ?? result.error.message });
      }
    }
    announce(`${good} of ${files.length} ${files.length === 1 ? "image" : "images"} uploaded.`);
    if (inputRef.current) inputRef.current.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    uploadAll(Array.from(event.dataTransfer.files));
  }

  async function saveDetails(form: HTMLFormElement | null) {
    if (!editing || !form) return;
    const data = new FormData(form);
    setBusy(true);
    setProblem(null);
    const result = await api.send<MediaAsset>("PATCH", `/admin/media/${editing.id}`, {
      altText: String(data.get("altText") ?? "").trim(),
      caption: String(data.get("caption") ?? "").trim(),
      credit: String(data.get("credit") ?? "").trim(),
      stock: data.get("stock") === "on",
      version: editing.version,
    });
    setBusy(false);
    if (result.ok && result.data[0]) {
      setChanged((c) => ({ ...c, [editing.id]: result.data[0] }));
      setEditing(null);
      announce("Details saved.");
    } else if (!result.ok) {
      setEditing(null);
      setProblem(result.error.status === 409 ? `${result.error.message} Reload the page to see the latest details.` : result.error.message);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setProblem(null);
    const target = deleting;
    const result = await api.send("DELETE", `/admin/media/${target.id}`);
    setBusy(false);
    setDeleting(null);
    if (result.ok) {
      setRemoved((r) => [...r, target.id]);
      announce("Image deleted.");
    } else {
      setProblem(result.error.message);
    }
  }

  const formRef = useRef<HTMLFormElement>(null);
  const label = (a: MediaAsset) => a.originalName ?? `Image ${a.id}`;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-h3 font-bold text-midnight">Media</h1>
        <p className="text-slate-on-light">
          JPEG, PNG or WebP, up to 20 MB and at least 1,200 pixels on the longer side. Camera and location data are removed
          on upload. Every image needs alt text before it can be published.
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`flex flex-col items-start gap-3 rounded-card border-2 border-dashed p-6 ${dragOver ? "border-gold bg-ivory" : "border-slate/40 bg-white"}`}
      >
        <p className="flex items-center gap-2 font-semibold text-midnight">
          <Upload aria-hidden="true" size={20} /> Drop images here, or choose them:
        </p>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-small font-semibold text-midnight">Choose images to upload</span>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => uploadAll(Array.from(e.target.files ?? []))}
            className="min-h-11 w-full min-w-0 text-small file:mr-3 file:min-h-11 file:rounded-control file:border file:border-midnight file:bg-white file:px-4 file:font-semibold file:text-midnight"
          />
        </label>
      </div>

      {uploads.length > 0 && (
        <ul aria-label="Uploads" className="flex flex-col gap-3">
          {uploads.map((u) => (
            <li key={u.key} className="flex flex-col gap-1">
              <div
                role="progressbar"
                aria-label={`Upload of ${u.name}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={u.percent}
                className="h-2 w-full overflow-hidden rounded-pill bg-slate/20"
              >
                <div className={`h-full ${u.failed ? "bg-error" : "bg-gold"}`} style={{ width: `${u.failed ? 100 : u.percent}%` }} />
              </div>
              <p className={`text-small ${u.failed ? "text-error" : "text-midnight"}`}>
                {u.done ? `${u.name}: ${u.message}` : `${u.name}: uploading… ${u.percent}%`}
              </p>
            </li>
          ))}
        </ul>
      )}

      {problem && <AdminAlert>{problem}</AdminAlert>}

      {state.kind === "loading" && <LoadingState label="Loading media…" />}
      {state.kind === "error" && <ErrorState message={state.message} onRetry={reload} />}
      {state.kind === "ready" && items.length === 0 && (
        <EmptyState title="No images yet">Upload the first images above.</EmptyState>
      )}
      {items.length > 0 && (
        <ul aria-label="Images" className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((a) => (
            <li key={a.id} className="flex flex-col overflow-hidden rounded-card border border-slate/30 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element -- backend file behind the staff session */}
              <img src={mediaSrc(a.url)} alt={a.altText ?? ""} width={a.width} height={a.height} loading="lazy" className="aspect-[4/3] w-full bg-ivory object-cover" />
              <div className="flex flex-1 flex-col gap-2 p-4 text-small">
                <p className="font-semibold break-all text-midnight">{label(a)}</p>
                <p className="text-slate-on-light">
                  {a.width} × {a.height} · {fileSize(a.bytes)}
                  {a.stock && " · Stock"}
                  {a.placeholder && " · Placeholder"}
                </p>
                {a.altText ? (
                  <p>Alt text: {a.altText}</p>
                ) : (
                  <p className="flex items-center gap-1.5 font-semibold text-error">
                    <ImageOff aria-hidden="true" size={16} /> Alt text missing
                  </p>
                )}
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <Button
                    variant="secondary"
                    aria-label={`Edit details of ${label(a)}`}
                    onClick={(e) => {
                      returnFocus.current = e.currentTarget;
                      setEditing(a);
                    }}
                  >
                    Edit details
                  </Button>
                  <Button
                    variant="text"
                    aria-label={`Delete ${label(a)}`}
                    onClick={(e) => {
                      returnFocus.current = e.currentTarget;
                      setDeleting(a);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Media pages" className="flex items-center gap-4">
          <Button variant="secondary" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous page</Button>
          <span>Page {page + 1} of {pages}</span>
          <Button variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>Next page</Button>
        </nav>
      )}

      <ConfirmDialog
        open={editing !== null}
        title="Image details"
        confirmLabel="Save details"
        busy={busy}
        onConfirm={() => saveDetails(formRef.current)}
        onCancel={() => setEditing(null)}
        returnFocusTo={returnFocus}
      >
        {editing && (
          <form
            ref={formRef}
            key={editing.id}
            onSubmit={(e) => {
              e.preventDefault();
              saveDetails(e.currentTarget);
            }}
            className="flex flex-col gap-4"
          >
            <TextArea
              name="altText"
              label="Alt text"
              hint="What the image shows, for people who cannot see it. Required before publishing."
              defaultValue={editing.altText ?? ""}
              maxLength={LIMITS.assetText}
              rows={3}
            />
            <TextField name="caption" label="Caption (optional)" defaultValue={editing.caption ?? ""} maxLength={LIMITS.assetText} />
            <TextField name="credit" label="Credit (optional)" hint="Photographer or source" defaultValue={editing.credit ?? ""} maxLength={LIMITS.assetText} />
            <Checkbox name="stock" label="This is a stock photo (not ExpoSphere work)" defaultChecked={editing.stock} />
          </form>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this image?"
        confirmLabel="Delete image"
        danger
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
        returnFocusTo={returnFocus}
      >
        {deleting && <p>{label(deleting)} will be removed from the library. Images used by a project or the gallery cannot be deleted.</p>}
      </ConfirmDialog>
    </div>
  );
}
