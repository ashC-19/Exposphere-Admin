"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { Button, Checkbox, Select, TextField } from "@/components/ui";
import { type AdminApi, adminApi } from "@/lib/admin-api";
import {
  ACTION_DONE,
  ACTION_LABELS,
  CATEGORY_OPTIONS,
  type ContentAction,
  type GalleryItem,
  LIMITS,
  mediaSrc,
  moveItem,
  PERMISSION_METHODS,
  type ProjectSummary,
} from "@/lib/content";
import { serviceName } from "@/lib/labels";
import { useApiData } from "@/lib/use-api-data";
import { AdminAlert } from "./AdminAlert";
import { useAnnounce } from "./Announcer";
import { ConfirmDialog } from "./ConfirmDialog";
import { ContentStatusBadge } from "./ContentStatusBadge";
import { MediaPicker } from "./MediaPicker";
import { OrderControls, refocus } from "./OrderControls";
import { useCurrentUser } from "./session";
import { EmptyState, ErrorState, LoadingState } from "./States";

const nameOf = (item: GalleryItem) => `Gallery image ${item.id}`;

/**
 * Gallery manager (5.3): images from the library, category, optional project link, featured flag, permission record,
 * workflow steps, order (ADMIN) and removal (ADMIN). A live image is unpublished before it changes.
 */
export function GalleryView({ api = adminApi() }: { api?: AdminApi }) {
  const me = useCurrentUser();
  const announce = useAnnounce();
  const { state, reload } = useApiData(() => api.get<GalleryItem>("/admin/gallery?size=100"), "gallery");
  const projects = useApiData(() => api.get<ProjectSummary>("/admin/projects?size=100"), "gallery-projects");
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [removing, setRemoving] = useState<GalleryItem | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  if (items === null && state.kind === "ready") setItems(state.data);
  const list = items ?? [];
  const replace = (next: GalleryItem) => setItems((all) => (all ?? []).map((i) => (i.id === next.id ? next : i)));
  const projectOptions = (projects.state.kind === "ready" ? projects.state.data : []).map((p) => ({ value: String(p.id), label: p.title }));

  async function add(assetIds: number[]) {
    setPicking(false);
    setProblem(null);
    const created: GalleryItem[] = [];
    const failures: string[] = [];
    for (const assetId of assetIds) {
      const result = await api.send<GalleryItem>("POST", "/admin/gallery", { assetId, featured: false });
      if (result.ok && result.data[0]) created.push(result.data[0]);
      else if (!result.ok) failures.push(result.error.message);
    }
    setItems((all) => [...(all ?? []), ...created]);
    announce(`${created.length} ${created.length === 1 ? "image" : "images"} added as drafts.`);
    if (failures.length > 0) setProblem(failures[0]);
  }

  async function act(item: GalleryItem, action: ContentAction) {
    setBusy(true);
    setProblem(null);
    const result = await api.send<GalleryItem>("POST", `/admin/gallery/${item.id}/actions`, { action, version: item.version });
    setBusy(false);
    if (result.ok && result.data[0]) {
      replace(result.data[0]);
      announce(ACTION_DONE[action]);
    } else if (!result.ok) {
      const details = Object.values(result.error.fieldErrors);
      setProblem(details.length > 1 ? details.join(" ") : result.error.message);
    }
  }

  async function saveDetails() {
    const form = formRef.current;
    if (!editing || !form) return;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    setBusy(true);
    setProblem(null);
    const result = await api.send<GalleryItem>("PUT", `/admin/gallery/${editing.id}`, {
      assetId: editing.asset?.id,
      category: value("category") || null,
      projectId: value("projectId") ? Number(value("projectId")) : null,
      featured: data.get("featured") === "on",
      permission: { givenBy: value("givenBy"), date: value("date"), method: value("method"), note: value("note"), documentRef: value("documentRef") },
      version: editing.version,
    });
    setBusy(false);
    setEditing(null);
    if (result.ok && result.data[0]) {
      replace(result.data[0]);
      announce("Details saved.");
    } else if (!result.ok) {
      setProblem(result.error.status === 409 ? `${result.error.message} Reload the page to see the latest version.` : Object.values(result.error.fieldErrors)[0] ?? result.error.message);
    }
  }

  async function remove() {
    if (!removing) return;
    const target = removing;
    setBusy(true);
    const result = await api.send("DELETE", `/admin/gallery/${target.id}`);
    setBusy(false);
    setRemoving(null);
    if (result.ok) {
      setItems((all) => (all ?? []).filter((i) => i.id !== target.id));
      announce("Image removed from the gallery. It stays in the media library.");
    } else {
      setProblem(result.error.message);
    }
  }

  async function move(from: number, to: number, focusName: string) {
    const before = list;
    const after = moveItem(list, from, to);
    setItems(after);
    setProblem(null);
    setBusy(true);
    const result = await api.send("PUT", "/admin/gallery/order", { ids: after.map((i) => i.id) });
    setBusy(false);
    if (result.ok) {
      announce(`${nameOf(list[from])} moved to position ${to + 1} of ${after.length}.`);
      refocus(focusName);
    } else {
      setItems(before);
      setProblem(`The order was not saved: ${result.error.message}`);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-heading text-h3 font-bold text-midnight">Gallery</h1>
          <p className="text-slate-on-light">The website shows published images in this order. Alt text and captions come from the media library.</p>
        </div>
        <Button
          onClick={(e) => {
            returnFocus.current = e.currentTarget;
            setPicking(true);
          }}
        >
          <ImagePlus aria-hidden="true" size={18} className="mr-2 inline" />
          Add images from the library
        </Button>
      </div>

      {problem && <AdminAlert>{problem}</AdminAlert>}
      {state.kind === "loading" && <LoadingState label="Loading the gallery…" />}
      {state.kind === "error" && <ErrorState message={state.message} onRetry={reload} />}
      {state.kind === "ready" && list.length === 0 && <EmptyState title="The gallery is empty">Add images from the media library.</EmptyState>}
      {list.length > 0 && (
        <ol aria-label="Gallery images" className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {list.map((item, index) => (
            <li key={item.id} className="flex flex-col overflow-hidden rounded-card border border-slate/30 bg-white">
              {item.asset && (
                // eslint-disable-next-line @next/next/no-img-element -- backend file behind the staff session
                <img src={mediaSrc(item.asset.url)} alt={item.asset.altText ?? ""} width={item.asset.width} height={item.asset.height} loading="lazy" className="aspect-[4/3] w-full bg-ivory object-cover" />
              )}
              <div className="flex flex-1 flex-col gap-3 p-4 text-small">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-midnight">{nameOf(item)}</p>
                  <ContentStatusBadge status={item.status} />
                </div>
                <p className="text-slate-on-light">
                  Position {index + 1}
                  {item.category && ` · ${serviceName(item.category)}`}
                  {item.project && ` · ${item.project.title}`}
                  {item.featured && " · Featured"}
                  {item.placeholder && " · Placeholder"}
                </p>
                {item.publishProblems.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-error">
                    {item.publishProblems.map((p) => <li key={p.field}>{p.message}</li>)}
                  </ul>
                )}
                {item.live && <p>Unpublish to change it.</p>}
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  {item.allowedActions.map((action) => (
                    <Button key={action} variant="secondary" disabled={busy} aria-label={`${ACTION_LABELS[action]} ${nameOf(item)}`} onClick={() => act(item, action)}>
                      {ACTION_LABELS[action]}
                    </Button>
                  ))}
                  {!item.live && item.status !== "ARCHIVED" && (
                    <Button variant="text" aria-label={`Edit ${nameOf(item)}`} onClick={(e) => {
                      returnFocus.current = e.currentTarget;
                      setEditing(item);
                    }}>
                      Edit
                    </Button>
                  )}
                  {me.role === "ADMIN" && !item.live && (
                    <Button variant="text" aria-label={`Remove ${nameOf(item)}`} onClick={(e) => {
                      returnFocus.current = e.currentTarget;
                      setRemoving(item);
                    }}>
                      Remove
                    </Button>
                  )}
                </div>
                {me.role === "ADMIN" && list.length > 1 && (
                  <OrderControls label={nameOf(item)} index={index} count={list.length} disabled={busy} onMove={(to, focusName) => move(index, to, focusName)} />
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {picking && (
        <MediaPicker
          api={api}
          multiple
          title="Add images to the gallery"
          confirmLabel="Add to the gallery"
          returnFocusTo={returnFocus}
          onClose={() => setPicking(false)}
          onChoose={(assets) => add(assets.map((a) => a.id))}
        />
      )}

      <ConfirmDialog open={editing !== null} title="Gallery image details" confirmLabel="Save details" busy={busy}
        onConfirm={saveDetails} onCancel={() => setEditing(null)} returnFocusTo={returnFocus}>
        {editing && (
          <form ref={formRef} key={editing.id} className="flex flex-col gap-4" onSubmit={(e) => {
            e.preventDefault();
            saveDetails();
          }}>
            <Select name="category" label="Category" placeholder="No category" options={CATEGORY_OPTIONS} defaultValue={editing.category ?? ""} />
            <Select name="projectId" label="Linked project (optional)" placeholder="No project" options={projectOptions} defaultValue={editing.project ? String(editing.project.id) : ""} />
            <Checkbox name="featured" label="Feature this image" defaultChecked={editing.featured} />
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-1 font-semibold">Client permission (required before publishing)</legend>
              <TextField name="givenBy" label="Permission given by" defaultValue={editing.permission.givenBy ?? ""} maxLength={LIMITS.givenBy} />
              <TextField name="date" type="date" label="Date of permission" defaultValue={editing.permission.date ?? ""} />
              <Select name="method" label="How it was given" placeholder="Choose" options={PERMISSION_METHODS} defaultValue={editing.permission.method ?? ""} />
              <TextField name="note" label="Note (optional)" defaultValue={editing.permission.note ?? ""} maxLength={LIMITS.note} />
              <TextField name="documentRef" label="Where the written permission is kept (optional)" defaultValue={editing.permission.documentRef ?? ""} maxLength={LIMITS.documentRef} />
            </fieldset>
          </form>
        )}
      </ConfirmDialog>

      <ConfirmDialog open={removing !== null} title="Remove this image from the gallery?" confirmLabel="Remove image" danger busy={busy}
        onConfirm={remove} onCancel={() => setRemoving(null)} returnFocusTo={returnFocus}>
        <p>The image stays in the media library.</p>
      </ConfirmDialog>
    </div>
  );
}
