import { getApiBaseUrl } from "./config";
import { serviceOptions } from "./labels";

/** Shared types and helpers for the content screens (5.3). Field limits mirror the backend (5.2). */

export type ContentStatus = "DRAFT" | "IN_REVIEW" | "APPROVED" | "PUBLISHED" | "ARCHIVED";
export type ContentAction = "SUBMIT" | "RETURN" | "APPROVE" | "PUBLISH" | "UNPUBLISH" | "ARCHIVE" | "RESTORE";

export type AssetRef = { id: number; url: string; width: number; height: number; altText?: string | null; stock: boolean };

export type MediaAsset = {
  id: number;
  fileKey: string;
  url: string;
  contentType: string;
  bytes: number;
  width: number;
  height: number;
  altText?: string | null;
  caption?: string | null;
  credit?: string | null;
  stock: boolean;
  placeholder: boolean;
  originalName?: string | null;
  uploadedBy?: string | null;
  createdOn: string;
  version: number;
};

export type Permission = { givenBy?: string | null; date?: string | null; method?: string | null; note?: string | null; documentRef?: string | null };
export type Problem = { field: string; message: string };
export type RelatedRef = { id: number; title: string; slug: string; status: ContentStatus };

export type ProjectSummary = {
  id: number;
  title: string;
  slug: string;
  category: string;
  status: ContentStatus;
  live: boolean;
  hasUnpublishedChanges: boolean;
  featured: boolean;
  position: number;
  cover?: AssetRef | null;
  placeholder: boolean;
  modifiedOn?: string | null;
};

export type Project = ProjectSummary & {
  shortDescription: string;
  overview?: string | null;
  challenge?: string | null;
  approach?: string | null;
  execution?: string | null;
  outcome?: string | null;
  clientName?: string | null;
  location?: string | null;
  eventDate?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  services: string[];
  images: { asset: AssetRef; caption?: string | null }[];
  relatedProjects: RelatedRef[];
  permission: Permission;
  liveSince?: string | null;
  slugLocked: boolean;
  allowedActions: ContentAction[];
  publishProblems: Problem[];
  version: number;
  modifiedBy?: string | null;
};

export type GalleryItem = {
  id: number;
  asset?: AssetRef | null;
  caption?: string | null;
  category?: string | null;
  project?: RelatedRef | null;
  featured: boolean;
  position: number;
  permission: Permission;
  status: ContentStatus;
  live: boolean;
  allowedActions: ContentAction[];
  publishProblems: Problem[];
  placeholder: boolean;
  version: number;
};

export const LIMITS = {
  title: 150,
  slug: 120,
  shortDescription: 300,
  overview: 1500,
  section: 3000,
  clientName: 150,
  location: 150,
  seoTitle: 70,
  seoDescription: 160,
  givenBy: 150,
  note: 500,
  documentRef: 200,
  assetText: 300,
} as const;

const STATUS_LABELS: Record<ContentStatus, string> = {
  DRAFT: "Draft",
  IN_REVIEW: "In review",
  APPROVED: "Approved",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

export const contentStatusLabel = (status: ContentStatus) => STATUS_LABELS[status] ?? status;
export const CONTENT_STATUS_OPTIONS = (Object.keys(STATUS_LABELS) as ContentStatus[]).map((value) => ({
  value,
  label: STATUS_LABELS[value],
}));

export const ACTION_LABELS: Record<ContentAction, string> = {
  SUBMIT: "Submit for review",
  RETURN: "Return to draft",
  APPROVE: "Approve",
  PUBLISH: "Publish",
  UNPUBLISH: "Unpublish",
  ARCHIVE: "Archive",
  RESTORE: "Restore as draft",
};

export const ACTION_DONE: Record<ContentAction, string> = {
  SUBMIT: "Submitted for review.",
  RETURN: "Returned to draft.",
  APPROVE: "Approved.",
  PUBLISH: "Published. The website shows it within 5 minutes.",
  UNPUBLISH: "Unpublished. The website stops showing it within 5 minutes.",
  ARCHIVE: "Archived.",
  RESTORE: "Restored as a draft.",
};

export const CATEGORY_OPTIONS = serviceOptions;

export const PERMISSION_METHODS = [
  { value: "EMAIL", label: "By email" },
  { value: "WRITTEN", label: "In writing" },
  { value: "VERBAL", label: "Verbally" },
];

/** Returns a copy with the item at `from` moved to `to`; out-of-range moves change nothing. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length || from === to) return items.slice();
  const copy = items.slice();
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

/** The public website's address, for preview links (http or https only). */
export function websiteUrl(raw: string | undefined = process.env.NEXT_PUBLIC_WEBSITE_URL): string {
  const fallback = "http://localhost:3000";
  try {
    const url = new URL(raw?.trim() ?? "");
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : fallback;
  } catch {
    return fallback;
  }
}

/** Full address of a backend media file (`/media/…`) for an <img>; the session cookie lets staff see unpublished ones. */
export function mediaSrc(url: string): string {
  try {
    return `${getApiBaseUrl()}${url}`;
  } catch {
    return url;
  }
}

export function fileSize(bytes: number): string {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}
