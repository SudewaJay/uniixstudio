import { createRequire } from 'node:module';
import { withPayload } from '@payloadcms/next/withPayload';
import { seoRedirects } from './redirects.mjs';
import { blogMergeRedirects } from './lib/blog-decisions.mjs';

const require = createRequire(import.meta.url);

/** @type {import('next').NextConfig} */
const securityHeaders = [
  // NOTE: includeSubDomains applies HTTPS-only to every *.uniixstudio.com host.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

/**
 * Client pitch sites shared at design.uniixstudio.com/<slug>. Each pitch is
 * its own Vercel project built with NEXT_PUBLIC_BASE_PATH=/<slug> (and
 * trailing slashes, to match this site); we proxy to it by host.
 */
const DESIGN_HOST = [{ type: "host", value: "design.uniixstudio.com" }];
const PITCHES = {
  tudawebrothers: "https://tudawe-pitch.vercel.app",
  streetburgersl: "https://streetburger-pitch.vercel.app",
  pressplaylk: "https://pressplay-pitch.vercel.app",
  avenrahotels: "https://avenra-pitch.vercel.app",
  samaiapp: "https://samai-pitch.vercel.app",
  insideleadership: "https://insideleadership-pitch.vercel.app",
};
const pitchSlugs = Object.keys(PITCHES).join("|");

const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pitches are private share links — keep them out of search.
      {
        source: "/:path*",
        has: DESIGN_HOST,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // Self-hosted fonts are content-stable; cache them for a year.
        source: "/fonts/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  webpack(config, { isServer, dev }) {
    // Next always bundles a polyfill module (Array.prototype.at/flat/flatMap,
    // Object.fromEntries/hasOwn, String trimStart/trimEnd) into the client.
    // Every browser in our browserslist ships these natively, so it is dead
    // weight that Lighthouse flags as "Legacy JavaScript".
    if (!isServer && !dev) {
      config.resolve.alias = {
        ...config.resolve.alias,
        [require.resolve("next/dist/build/polyfills/polyfill-module")]: false,
      };
    }
    return config;
  },
  // Per SEO Masterplan: every URL ends with a trailing slash for consistency
  trailingSlash: true,
  images: {
    // AVIF first, WebP fallback. Next only negotiates formats the browser
    // advertises, so older clients still get WebP/JPEG.
    formats: ["image/avif", "image/webp"],
    // Every quality value used by an <Image>. Required on Cloudflare: the
    // OpenNext image handler rejects any quality not listed here (400).
    qualities: [55, 60, 62, 64, 66, 70, 72, 74, 75, 78, 80, 82, 85],
    // Scoped to the CDNs actually in use — Cloudinary (next-cloudinary),
    // Vercel Blob (Payload uploads), Pexels (blog covers) and Vimeo thumbnails.
    // Avoid the "**" wildcard: it lets any origin proxy through the image
    // optimizer, which is a bandwidth/abuse vector.
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "images.pexels.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "image.thum.io" },
      { protocol: "https", hostname: "vumbnail.com" },
      // Vimeo's own thumbnail CDN. vumbnail.com caps at 640px, which is too
      // soft for a full-bleed hero poster; i.vimeocdn serves the same frame at
      // any width via the `-d_<w>` suffix (1920 ≈ 91KB).
      { protocol: "https", hostname: "i.vimeocdn.com" },
    ],
  },
  async redirects() {
    // 308 (permanent) redirects from the old WordPress site's URLs to their
    // closest equivalent on the new site. These paths are still indexed and
    // were returning 404s, bleeding link equity. Add more here as Search
    // Console → Pages → "Not found (404)" surfaces additional legacy URLs.
    const permanent = true;
    return [
      // Canonical host is www (see lib/content.ts). Vercel did this at the
      // domain level; on Cloudflare both hosts reach the Worker, so redirect here.
      {
        source: "/:path*",
        has: [{ type: "host", value: "uniixstudio.com" }],
        destination: "https://www.uniixstudio.com/:path*",
        permanent: true,
      },
      // design.uniixstudio.com only serves pitches; anything else goes home.
      {
        source: `/:path((?!(?:${pitchSlugs})(?:/|$)).*)`,
        has: DESIGN_HOST,
        destination: "https://uniixstudio.com/",
        permanent: false,
      },
      { source: "/services-2", destination: "/services", permanent },
      { source: "/abstract-gradients-a-kaleidoscope-of-colors", destination: "/blog", permanent },
      // Legacy WordPress URLs + consolidated location sub-pages (see redirects.mjs).
      ...seoRedirects,
      // Blog posts merged into a stronger post (lib/blog-decisions.mjs).
      ...blogMergeRedirects,
    ];
  },
  async rewrites() {
    return {
      beforeFiles: Object.entries(PITCHES).map(([slug, origin]) => ({
        source: `/${slug}/:path*`,
        has: DESIGN_HOST,
        destination: `${origin}/${slug}/:path*`,
      })),
    };
  },
};

export default withPayload(nextConfig);
