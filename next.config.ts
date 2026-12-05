import type { NextConfig } from "next";

/**
 * Content-Security-Policy.
 *
 * Notes on the choices, since a wrong CSP breaks the site in ways that are
 * invisible in development:
 *
 * - `script-src 'unsafe-inline'` is required: Next.js injects inline bootstrap
 *   scripts for the App Router, and without a nonce pipeline in middleware this
 *   is the only option that does not blank the page. Everything else is locked
 *   down instead — no third-party script origins are allowed.
 * - `style-src 'unsafe-inline'` is required too: the app uses React `style={{}}`
 *   props for avatar tones and chart heights, and the sign-out page ships an
 *   inline `<style>`.
 * - `img-src` allows data: because avatars can be inlined and the globe is SVG.
 * - `frame-ancestors 'none'` supersedes X-Frame-Options for modern browsers.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Self-hosted on the Hong Kong box: emit a minimal server bundle that runs
  // with `node server.js` and does not need node_modules.
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: csp },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Member data must never be cached by a shared proxy. Avatars are
        // excluded below because that route sets its own Cache-Control and must
        // be able to use an immutable, versioned cache.
        source: "/internal/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        // Later rules win for the same header key. The route handler still sets
        // the precise value; this only stops no-store from being inherited.
        source: "/internal/avatars/:path*",
        headers: [{ key: "Cache-Control", value: "private" }],
      },
    ];
  },
};

export default nextConfig;
