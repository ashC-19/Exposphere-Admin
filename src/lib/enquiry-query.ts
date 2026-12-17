/** Enquiry list filters (4.4). Kept in the page URL so a view can be bookmarked or shared with colleagues. */
export type EnquiryFilters = {
  q?: string;
  status?: string;
  type?: string;
  service?: string;
  assignee?: string;
  from?: string;
  to?: string;
  since?: string;
  sort?: "newest" | "oldest";
  /** 1-based in the page URL; the API counts from 0. */
  page: number;
};

export const PAGE_SIZE = 25;

const FILTER_KEYS = ["q", "status", "type", "service", "assignee", "from", "to", "since"] as const;

export function fromSearchParams(params: URLSearchParams): EnquiryFilters {
  const filters: EnquiryFilters = { page: 1 };
  for (const key of FILTER_KEYS) {
    const value = params.get(key)?.trim();
    if (value) filters[key] = value;
  }
  if (params.get("sort") === "oldest") filters.sort = "oldest";
  const page = Number(params.get("page"));
  if (Number.isInteger(page) && page > 1) filters.page = page;
  return filters;
}

function query(filters: EnquiryFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  if (filters.sort === "oldest") params.set("sort", "oldest");
  return params;
}

export function toApiPath(filters: EnquiryFilters, size = PAGE_SIZE): string {
  const params = query(filters);
  params.set("page", String(Math.max(0, filters.page - 1)));
  params.set("size", String(size));
  return `/admin/enquiries?${params.toString()}`;
}

export function toPagePath(filters: EnquiryFilters): string {
  const params = query(filters);
  if (filters.page > 1) params.set("page", String(filters.page));
  const text = params.toString();
  return text ? `/enquiries?${text}` : "/enquiries";
}

export function hasFilters(filters: EnquiryFilters): boolean {
  return FILTER_KEYS.some((key) => Boolean(filters[key]));
}
