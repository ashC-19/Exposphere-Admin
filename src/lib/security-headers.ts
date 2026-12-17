/**
 * Response headers for every admin page (TC-4.3-09): never indexed or cached (staff data), never framed, no
 * referrer, no device access. In production a content security policy allows scripts and styles from the app
 * only and network calls to the app and the API. In development it is left out: Next.js fast refresh needs eval.
 */
export function securityHeaders(apiBaseUrl: string, production: boolean): { key: string; value: string }[] {
  const headers = [
    { key: "X-Robots-Tag", value: "noindex, nofollow" },
    { key: "Cache-Control", value: "no-store" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "no-referrer" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ];
  if (production) {
    const api = new URL(apiBaseUrl).origin;
    headers.push({
      key: "Content-Security-Policy",
      value: [
        "default-src 'self'",
        // Next.js inlines its bootstrap scripts; 'unsafe-inline' stays until nonces are added (Phase 6 review).
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline'",
        `img-src 'self' data: blob: ${api}`,
        "font-src 'self'",
        `connect-src 'self' ${api}`,
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ].join("; "),
    });
  }
  return headers;
}
