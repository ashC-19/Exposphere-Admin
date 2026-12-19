/**
 * Demo deployment (D-DEMO-2): when the admin and the backend are hosted on different domains, the browser would treat
 * the backend's session cookie as a third-party cookie and the admin's route protection (proxy.ts) would never see it.
 * With API_PROXY_TARGET (server-only) set, the admin forwards /api/v1 and /media to the backend, and
 * NEXT_PUBLIC_API_BASE_URL is set to the admin's own address: the cookie then belongs to the admin's site.
 * Not set: no forwarding (local development and E2E talk to the backend directly).
 */
export type Rewrite = { source: string; destination: string };

export function apiProxyRewrites(raw: string | undefined = process.env.API_PROXY_TARGET): Rewrite[] {
  const value = raw?.trim() ?? "";
  if (!value) return [];
  let url: URL | undefined;
  try {
    url = new URL(value);
  } catch {
    url = undefined;
  }
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:") || url.pathname.replace(/\/+$/, "") !== "") {
    throw new Error(
      "API_PROXY_TARGET is invalid. Set it to the backend address only, e.g. https://exposphere-api.onrender.com",
    );
  }
  const target = url.origin;
  return [
    { source: "/api/v1/:path*", destination: `${target}/api/v1/:path*` },
    { source: "/media/:path*", destination: `${target}/media/:path*` },
  ];
}
