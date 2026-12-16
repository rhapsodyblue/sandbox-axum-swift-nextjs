import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Content Security Policy (as in sandbox-nextjs).
 *
 * Next.js injects inline scripts (RSC payload, bootstrapping), so `script-src`
 * needs 'unsafe-inline'; nonces would force every page to render dynamically
 * and disable the static shells of Cache Components. The development server
 * also needs 'unsafe-eval' (React debugging) and WebSockets (HMR). The browser
 * never talks to the API directly, so `connect-src` stays 'self'.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
];

// No `cacheComponents`: every page depends on the request (the session cookies, and the root layout's
// `<html lang>` and theme class), so there is no static shell to keep, and Cache Components would
// require each of those reads to sit inside <Suspense>.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
