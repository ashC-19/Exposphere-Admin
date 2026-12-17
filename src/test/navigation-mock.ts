import { vi } from "vitest";

/** Shared next/navigation mock state for component tests. Import before the component under test. */
export const nav = {
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  pathname: "/enquiries",
  search: new URLSearchParams(),
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push, refresh: nav.refresh, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => nav.pathname,
  useSearchParams: () => nav.search,
}));

export function resetNav(pathname = "/enquiries", search = "") {
  nav.replace.mockReset();
  nav.push.mockReset();
  nav.refresh.mockReset();
  nav.pathname = pathname;
  nav.search = new URLSearchParams(search);
}
