import type { NextConfig } from "next";

// The browser may load images, fonts and data only from this dashboard itself:
// no Meta CDN, no Google Fonts, no embedded frames. Ad thumbnails go through
// /<client>/thumb (lib/thumbs.ts), and Inter is bundled via @fontsource.
const CSP = [
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Never send the dashboard URL to other sites.
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex" },
          { key: "Content-Security-Policy", value: CSP },
        ],
      },
    ];
  },
};

export default nextConfig;
