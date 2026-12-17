import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // TC-4.3-09: no indexing, no caching of staff pages, no framing (hashed static files keep Next.js's caching).
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders(apiBaseUrl, process.env.NODE_ENV === "production") }];
  },
};

export default nextConfig;
