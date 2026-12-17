"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, CircleCheck, ExternalLink, ImagePlus, Trash2 } from "lucide-react";
import { Button, Checkbox, ErrorSummary, Select, TextArea, TextField } from "@/components/ui";
import { type AdminApi, adminApi } from "@/lib/admin-api";
import {
  ACTION_DONE,
  ACTION_LABELS,
  type AssetRef,
  CATEGORY_OPTIONS,
  type ContentAction,
  LIMITS,
  mediaSrc,
  moveItem,
  PERMISSION_METHODS,
  type Project,
  type ProjectSummary,
  websiteUrl,
} from "@/lib/content";
import { formatIst, serviceOptions } from "@/lib/labels";
import { useApiData } from "@/lib/use-api-data";
import { AdminAlert } from "./AdminAlert";
import { useAnnounce } from "./Announcer";
import { ConfirmDialog } from "./ConfirmDialog";
import { ContentStatusBadge } from "./ContentStatusBadge";
import { MediaPicker } from "./MediaPicker";
import { useCurrentUser } from "./session";
import { ErrorState, LoadingState } from "./States";

type Draft = {
  title: string;
  slug: string;
  category: string;
  shortDescription: string;
  overview: string;
  challenge: string;
  approach: string;
  execution: string;
  outcome: string;
  clientName: string;
  location: string;
  eventDate: string;
  seoTitle: string;
  seoDescription: string;
  featured: boolean;
  cover: AssetRef | null;
  services: string[];
  images: { asset: AssetRef; caption: string }[];
  related: number[];
  permission: { givenBy: string; date: string; method: string; note: string; documentRef: string };
};

const EMPTY: Draft = {
  title: "", slug: "", category: "", shortDescription: "", overview: "", challenge: "", approach: "", execution: "",
  outcome: "", clientName: "", location: "", eventDate: "", seoTitle: "", seoDescription: "", featured: false,
  cover: null, services: [], images: [], related: [],
  permission: { givenBy: "", date: "", method: "", note: "", documentRef: "" },
};

const MAX_RELATED = 3;
const UNSAVED = "You have unsaved changes. Leave without saving?";

function toDraft(p: Project): Draft {
  const s = (v: string | null | undefined) => v ?? "";
  return {
    title: p.title, slug: p.slug, category: p.category, shortDescription: s(p.shortDescription), overview: s(p.overview),
    challenge: s(p.challenge), approach: s(p.approach), execution: s(p.execution), outcome: s(p.outcome),
    clientName: s(p.clientName), location: s(p.location), eventDate: s(p.eventDate), seoTitle: s(p.seoTitle),
    seoDescription: s(p.seoDescription), featured: p.featured, cover: p.cover ?? null, services: p.services ?? [],
    images: (p.images ?? []).map((i) => ({ asset: i.asset, caption: s(i.caption) })),
    related: (p.relatedProjects ?? []).map((r) => r.id),
    permission: {
      givenBy: s(p.permission?.givenBy), date: s(p.permission?.date), method: s(p.permission?.method),
      note: s(p.permission?.note), documentRef: s(p.permission?.documentRef),
    },
  };
}

function toBody(d: Draft, version?: number) {
  return {
    title: d.title.trim(), slug: d.slug.trim(), category: d.category, shortDescription: d.shortDescription.trim(),
    overview: d.overview, challenge: d.challenge, approach: d.approach, execution: d.execution, outcome: d.outcome,
    clientName: d.clientName, location: d.location, eventDate: d.eventDate, seoTitle: d.seoTitle,
    seoDescription: d.seoDescription, featured: d.featured, coverAssetId: d.cover?.id ?? null, services: d.services,
    images: d.images.map((i) => ({ assetId: i.asset.id, caption: i.caption })), relatedProjectIds: d.related,
    permission: { ...d.permission },
    ...(version === undefined ? {} : { version }),
  };
}

/** A web address from a title: lower case, letters and numbers, single hyphens. */
export function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, LIMITS.slug)
    .replace(/-+$/, "");
}

const counter = (value: string, max: number) => `${value.length} of ${max.toLocaleString("en-IN")} characters`;

/**
 * Project editor (5.3): every case-study field with counters, cover and image pickers, related services and projects,
 * the permission record, the checklist of what stops publishing, the workflow steps the backend allows this user,
 * preview, conflicts and a warning before leaving with unsaved changes.
 */
export function ProjectEditor({ id, api = adminApi() }: { id: number | null; api?: AdminApi }) {
  const me = useCurrentUser();
  const router = useRouter();
  const search = useSearchParams();
  const announce = useAnnounce();
  const loaded = useApiData(() => (id ? api.get<Project>(`/admin/projects/${id}`) : Promise.resolve({ ok: true as const, status: 200, data: [], headers: new Headers() })), `project-${id ?? "new"}`);
  const all = useApiData(() => api.get<ProjectSummary>("/admin/projects?size=100"), "project-choices");

  const [project, setProject] = useState<Project | null>(null);
  const [form, setForm] = useState<Draft | null>(id ? null : EMPTY);
  const [baseline, setBaseline] = useState<string>(JSON.stringify(EMPTY));
  const [slugEdited, setSlugEdited] = useState(Boolean(id));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<{ message: string; reload?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState<"cover" | "images" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const pickerReturn = useRef<HTMLElement | null>(null);

  // Take the loaded project into the form once (and again after a reload).
  if (id && loaded.state.kind === "ready" && loaded.state.data[0] && project === null) {
    const p = loaded.state.data[0];
    setProject(p);
    setForm(toDraft(p));
    setBaseline(JSON.stringify(toDraft(p)));
  }

  const dirty = form !== null && JSON.stringify(form) !== baseline;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (search.get("saved") === "1") announce("Draft created.");
  }, [search, announce]);

  if (id && loaded.state.kind === "loading") return <LoadingState label="Loading project…" />;
  if (id && loaded.state.kind === "error") return <ErrorState message={loaded.state.message} onRetry={loaded.reload} />;
  if (!form) return <LoadingState label="Loading project…" />;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));
  const setPermission = (key: keyof Draft["permission"], value: string) =>
    setForm((f) => (f ? { ...f, permission: { ...f.permission, [key]: value } } : f));

  const others = (all.state.kind === "ready" ? all.state.data : []).filter((p) => p.id !== id);
  const slugLocked = project?.slugLocked ?? false;

  function reloadProject() {
    setProject(null);
    setForm(null);
    setProblem(null);
    setErrors({});
    loaded.reload();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    setBusy(true);
    setProblem(null);
    setErrors({});
    const result = id
      ? await api.send<Project>("PUT", `/admin/projects/${id}`, toBody(form, project?.version))
      : await api.send<Project>("POST", "/admin/projects", toBody(form));
    setBusy(false);
    if (result.ok && result.data[0]) {
      const saved = result.data[0];
      setBaseline(JSON.stringify(form));
      if (!id) {
        router.replace(`/projects/${saved.id}?saved=1`);
        return;
      }
      setProject(saved);
      setForm(toDraft(saved));
      setBaseline(JSON.stringify(toDraft(saved)));
      announce(saved.live ? "Changes saved. The website keeps the published version until these are published." : "Changes saved.");
      return;
    }
    if (result.ok) return;
    if (result.error.status === 409) {
      setProblem({ message: result.error.message, reload: true });
    } else if (Object.keys(result.error.fieldErrors).length > 0) {
      setErrors(result.error.fieldErrors);
      requestAnimationFrame(() => summaryRef.current?.focus());
    } else {
      setProblem({ message: result.error.message });
    }
  }

  async function act(action: ContentAction) {
    if (!project) return;
    setBusy(true);
    setProblem(null);
    const result = await api.send<Project>("POST", `/admin/projects/${project.id}/actions`, { action, version: project.version });
    setBusy(false);
    if (result.ok && result.data[0]) {
      setProject(result.data[0]);
      setForm(toDraft(result.data[0]));
      setBaseline(JSON.stringify(toDraft(result.data[0])));
      announce(ACTION_DONE[action]);
    } else if (!result.ok) {
      const details = Object.values(result.error.fieldErrors);
      setProblem({
        message: details.length > 1 ? `${result.error.message} ${details.slice(1).join(" ")}` : result.error.message,
        reload: result.error.status === 409,
      });
    }
  }

  async function preview() {
    if (!project) return;
    setProblem(null);
    const result = await api.send<{ path: string }>("POST", `/admin/projects/${project.id}/preview-link`);
    if (result.ok && result.data[0]) {
      const url = `${websiteUrl()}${result.data[0].path}`;
      setPreviewPath(url);
      window.open(url, "_blank", "noopener,noreferrer");
    } else if (!result.ok) {
      setProblem({ message: result.error.message });
    }
  }

  async function remove() {
    if (!project) return;
    setBusy(true);
    const result = await api.send("DELETE", `/admin/projects/${project.id}`);
    setBusy(false);
    setDeleting(false);
    if (result.ok) {
      setBaseline(JSON.stringify(form));
      router.replace("/projects");
    } else {
      setProblem({ message: result.error.message });
    }
  }

  const fieldErrorList = Object.entries(errors).map(([field, message]) => ({ id: `project-${field}`, message }));

  const text = (key: keyof Draft, label: string, max: number, options: { required?: boolean; area?: boolean; rows?: number; hint?: string } = {}) => {
    const value = form[key] as string;
    const common = {
      id: `project-${key}`,
      label,
      required: options.required,
      value,
      maxLength: max,
      error: errors[key],
      hint: options.hint ? `${options.hint} ${counter(value, max)}` : counter(value, max),
    };
    return options.area ? (
      <TextArea {...common} rows={options.rows ?? 5} onChange={(e) => set(key, e.target.value as never)} />
    ) : (
      <TextField
        {...common}
        onChange={(e) => {
          const value = e.target.value;
          // A new project's address follows its title until someone edits the address.
          if (key === "title" && !slugEdited) setForm((f) => (f ? { ...f, title: value, slug: slugify(value) } : f));
          else set(key, value as never);
        }}
      />
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link
          href="/projects"
          onClick={(e) => {
            if (dirty && !window.confirm(UNSAVED)) e.preventDefault();
          }}
          className="self-start text-small font-semibold text-midnight underline underline-offset-4"
        >
          Back to projects
        </Link>
        <h1 className="font-heading text-h3 font-bold text-midnight">{id ? project?.title : "New project"}</h1>
        {project && (
          <div className="flex flex-wrap items-center gap-3 text-small">
            <ContentStatusBadge status={project.status} />
            {project.live ? (
              <span>
                {project.hasUnpublishedChanges ? "A published version is live; these changes are not published yet." : "Live on the website."}
                {project.liveSince && ` Published ${formatIst(project.liveSince)}.`}
              </span>
            ) : (
              <span>Not on the website.</span>
            )}
            {project.placeholder && <span className="font-semibold">Placeholder content (development only)</span>}
          </div>
        )}
      </div>

      {problem && (
        <AdminAlert>
          <p>{problem.message}</p>
          {problem.reload && (
            <Button variant="secondary" className="mt-3" onClick={reloadProject}>
              Reload project
            </Button>
          )}
        </AdminAlert>
      )}
      <ErrorSummary ref={summaryRef} errors={fieldErrorList} />

      {project && (
        <div className="flex flex-col gap-4 rounded-card border border-slate/30 bg-white p-5">
          <section aria-label="Before publishing" className="flex flex-col gap-2">
            <h2 className="font-heading text-h4 font-bold text-midnight">Before publishing</h2>
            {project.publishProblems.length === 0 ? (
              <p className="flex items-center gap-2"><CircleCheck aria-hidden="true" size={18} /> Everything needed for publishing is in place.</p>
            ) : (
              <ul className="list-disc space-y-1 pl-5">
                {project.publishProblems.map((p) => <li key={p.field + p.message}>{p.message}</li>)}
              </ul>
            )}
          </section>
          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Workflow" className="flex flex-wrap gap-3">
              {project.allowedActions.map((action) => (
                <Button
                  key={action}
                  variant={action === "PUBLISH" || action === "APPROVE" || action === "SUBMIT" ? "primary" : "secondary"}
                  disabled={busy || dirty}
                  onClick={() => act(action)}
                >
                  {ACTION_LABELS[action]}
                </Button>
              ))}
            </div>
            <Button variant="text" onClick={preview} disabled={busy}>
              Preview on the website <ExternalLink aria-hidden="true" size={16} className="ml-1 inline" />
              <span className="sr-only"> (opens in a new tab)</span>
            </Button>
          </div>
          {dirty && <p className="text-small text-slate-on-light">Save your changes before moving the project to the next step.</p>}
          {previewPath && (
            <p className="text-small">
              Preview link (valid 30 minutes):{" "}
              <a href={previewPath} target="_blank" rel="noopener noreferrer" className="font-semibold break-all underline">{previewPath}</a>
            </p>
          )}
        </div>
      )}

      <form onSubmit={save} noValidate className="flex flex-col gap-10">
        <Section title="Basics">
          {text("title", "Title", LIMITS.title, { required: true })}
          <TextField
            id="project-slug"
            label="Web address"
            required
            value={form.slug}
            readOnly={slugLocked}
            maxLength={LIMITS.slug}
            error={errors.slug}
            hint={slugLocked
              ? `Fixed after publication: /our-work/${form.slug}`
              : `Lower-case letters, numbers and hyphens. The page will be /our-work/${form.slug || "…"}`}
            onChange={(e) => {
              setSlugEdited(true);
              set("slug", e.target.value);
            }}
          />
          <Select
            id="project-category"
            label="Category"
            required
            placeholder="Choose a category"
            options={CATEGORY_OPTIONS}
            value={form.category}
            error={errors.category}
            onChange={(e) => set("category", e.target.value)}
          />
          {text("shortDescription", "Short description", LIMITS.shortDescription, { required: true, area: true, rows: 3, hint: "Shown on the project card." })}
          <Checkbox label="Feature this project (homepage and the top of Our Work)" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} />
        </Section>

        <Section title="Case study">
          <p className="text-small text-slate-on-light">Plain text. A blank line starts a new paragraph; lines starting with “- ” become a list.</p>
          {text("overview", "Overview", LIMITS.overview, { area: true })}
          {text("challenge", "Challenge", LIMITS.section, { area: true })}
          {text("approach", "Approach", LIMITS.section, { area: true })}
          {text("execution", "Execution", LIMITS.section, { area: true })}
          {text("outcome", "Outcome", LIMITS.section, { area: true, hint: "Only results the client has approved." })}
          <div className="grid gap-6 md:grid-cols-3">
            {text("clientName", "Client name (optional)", LIMITS.clientName)}
            {text("location", "Location (optional)", LIMITS.location)}
            <TextField id="project-eventDate" type="date" label="Event date (optional)" value={form.eventDate} error={errors.eventDate}
              onChange={(e) => set("eventDate", e.target.value)} />
          </div>
        </Section>

        <Section title="Images">
          <div className="flex flex-col gap-3">
            <h3 className="font-heading text-h4 font-bold text-midnight">Cover image</h3>
            {form.cover ? (
              // eslint-disable-next-line @next/next/no-img-element -- backend file behind the staff session
              <img src={mediaSrc(form.cover.url)} alt={form.cover.altText ?? ""} width={form.cover.width} height={form.cover.height} className="aspect-[16/9] w-full max-w-md rounded-card bg-ivory object-cover" />
            ) : (
              <p className="text-slate-on-light">No cover image yet.</p>
            )}
            {errors.coverAssetId && <p className="text-small font-semibold text-error">{errors.coverAssetId}</p>}
            <div>
              <Button
                id="project-coverAssetId"
                variant="secondary"
                onClick={(e) => {
                  pickerReturn.current = e.currentTarget;
                  setPicker("cover");
                }}
              >
                <ImagePlus aria-hidden="true" size={18} className="mr-2 inline" />
                Choose cover image
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="font-heading text-h4 font-bold text-midnight">Case-study images</h3>
            {errors.images && <p className="text-small font-semibold text-error">{errors.images}</p>}
            {form.images.length === 0 && <p className="text-slate-on-light">No images yet.</p>}
            {form.images.length > 0 && (
              <ol className="flex flex-col gap-4">
                {form.images.map((image, i) => (
                  <li key={image.asset.id} className="flex flex-col gap-3 rounded-card border border-slate/30 p-3 sm:flex-row sm:items-end">
                    {/* eslint-disable-next-line @next/next/no-img-element -- backend file behind the staff session */}
                    <img src={mediaSrc(image.asset.url)} alt={image.asset.altText ?? ""} width={160} height={90} className="h-24 w-36 shrink-0 rounded-control bg-ivory object-cover" />
                    <TextField
                      className="flex-1"
                      label={`Caption for image ${i + 1}`}
                      value={image.caption}
                      maxLength={LIMITS.assetText}
                      onChange={(e) => set("images", form.images.map((im, j) => (j === i ? { ...im, caption: e.target.value } : im)))}
                    />
                    <div className="flex gap-2">
                      <IconButton label={`Move image ${i + 1} up`} disabled={i === 0} onClick={() => set("images", moveItem(form.images, i, i - 1))}>
                        <ArrowUp aria-hidden="true" size={18} />
                      </IconButton>
                      <IconButton label={`Move image ${i + 1} down`} disabled={i === form.images.length - 1} onClick={() => set("images", moveItem(form.images, i, i + 1))}>
                        <ArrowDown aria-hidden="true" size={18} />
                      </IconButton>
                      <IconButton label={`Remove image ${i + 1}`} onClick={() => set("images", form.images.filter((_, j) => j !== i))}>
                        <Trash2 aria-hidden="true" size={18} />
                      </IconButton>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <div>
              <Button
                id="project-images"
                variant="secondary"
                onClick={(e) => {
                  pickerReturn.current = e.currentTarget;
                  setPicker("images");
                }}
              >
                <ImagePlus aria-hidden="true" size={18} className="mr-2 inline" />
                Add case-study images
              </Button>
            </div>
          </div>
        </Section>

        <Section title="Related content">
          <fieldset id="project-services" tabIndex={-1} className="flex flex-col gap-2">
            <legend className="mb-2 font-semibold text-midnight">Related services</legend>
            {errors.services && <p className="text-small font-semibold text-error">{errors.services}</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              {serviceOptions.map((o) => (
                <Checkbox key={o.value} label={o.label} checked={form.services.includes(o.value)}
                  onChange={(e) => set("services", e.target.checked ? [...form.services, o.value] : form.services.filter((s) => s !== o.value))} />
              ))}
            </div>
          </fieldset>
          <fieldset id="project-relatedProjectIds" tabIndex={-1} className="flex flex-col gap-2">
            <legend className="mb-2 font-semibold text-midnight">Related projects (up to {MAX_RELATED})</legend>
            <p className="text-small text-slate-on-light">Only published projects appear on the website.</p>
            {errors.relatedProjectIds && <p className="text-small font-semibold text-error">{errors.relatedProjectIds}</p>}
            {others.length === 0 && <p className="text-slate-on-light">No other projects yet.</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              {others.map((o) => {
                const checked = form.related.includes(o.id);
                return (
                  <Checkbox key={o.id} label={o.title} checked={checked} disabled={!checked && form.related.length >= MAX_RELATED}
                    onChange={(e) => set("related", e.target.checked ? [...form.related, o.id] : form.related.filter((r) => r !== o.id))} />
                );
              })}
            </div>
          </fieldset>
        </Section>

        <Section title="Client permission">
          <p className="text-small text-slate-on-light">Required before publishing: who gave permission to show this work, when and how.</p>
          <div className="grid gap-6 md:grid-cols-3">
            <TextField id="project-permission" label="Permission given by" hint="Name and organisation" value={form.permission.givenBy}
              maxLength={LIMITS.givenBy} error={errors.permission} onChange={(e) => setPermission("givenBy", e.target.value)} />
            <TextField type="date" label="Date of permission" value={form.permission.date} onChange={(e) => setPermission("date", e.target.value)} />
            <Select label="How it was given" placeholder="Choose" options={PERMISSION_METHODS} value={form.permission.method}
              onChange={(e) => setPermission("method", e.target.value)} />
          </div>
          <TextArea label="Note (optional)" rows={2} value={form.permission.note} maxLength={LIMITS.note}
            hint={counter(form.permission.note, LIMITS.note)} onChange={(e) => setPermission("note", e.target.value)} />
          <TextField label="Where the written permission is kept (optional)" value={form.permission.documentRef}
            maxLength={LIMITS.documentRef} onChange={(e) => setPermission("documentRef", e.target.value)} />
        </Section>

        <Section title="Search engines (optional)">
          {text("seoTitle", "Page title for search results", LIMITS.seoTitle, { hint: "Leave empty to use the project title." })}
          {text("seoDescription", "Description for search results", LIMITS.seoDescription, { area: true, rows: 2, hint: "Leave empty to use the short description." })}
        </Section>

        <div className="flex flex-wrap items-center gap-4 border-t border-slate/30 pt-6">
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : id ? "Save changes" : "Save draft"}</Button>
          {dirty && <span className="text-small text-slate-on-light">Unsaved changes</span>}
          {project && me.role === "ADMIN" && !project.live && (
            <Button variant="text" onClick={() => setDeleting(true)} disabled={busy}>Delete project</Button>
          )}
        </div>
      </form>

      {picker === "cover" && (
        <MediaPicker
          api={api}
          title="Choose the cover image"
          confirmLabel="Use this image"
          returnFocusTo={pickerReturn}
          onClose={() => setPicker(null)}
          onChoose={([a]) => {
            set("cover", { id: a.id, url: a.url, width: a.width, height: a.height, altText: a.altText, stock: a.stock });
            setPicker(null);
          }}
        />
      )}
      {picker === "images" && (
        <MediaPicker
          api={api}
          multiple
          title="Add case-study images"
          confirmLabel="Add selected images"
          returnFocusTo={pickerReturn}
          onClose={() => setPicker(null)}
          onChoose={(chosen) => {
            const fresh = chosen.filter((a) => !form.images.some((i) => i.asset.id === a.id));
            set("images", [...form.images, ...fresh.map((a) => ({ asset: { id: a.id, url: a.url, width: a.width, height: a.height, altText: a.altText, stock: a.stock }, caption: "" }))]);
            setPicker(null);
            announce(`${fresh.length} ${fresh.length === 1 ? "image" : "images"} added.`);
          }}
        />
      )}
      <ConfirmDialog open={deleting} title="Delete this project?" confirmLabel="Delete project" danger busy={busy}
        onConfirm={remove} onCancel={() => setDeleting(false)}>
        <p>{project?.title} will be deleted for good. Its images stay in the media library.</p>
      </ConfirmDialog>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6">
      <h2 className="border-b border-slate/30 pb-2 font-heading text-h4 font-bold text-midnight">{title}</h2>
      {children}
    </section>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control border border-slate/50 bg-white text-midnight hover:border-midnight disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-gold"
    >
      {children}
    </button>
  );
}
