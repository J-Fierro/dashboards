// Ad thumbnails live on Meta's CDN (fbcdn.net). Loading them straight in the
// browser would send every viewer's IP address to Meta. Instead the ad table
// links to /<client>/thumb, and the server fetches the image and passes it on,
// so the browser only ever talks to this dashboard.
//
// The CDN URL travels inside the link, signed with an HMAC. Without a valid
// signature the route refuses, so it can't be used to fetch arbitrary URLs.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const ALLOWED_HOSTS = ["fbcdn.net", "facebook.com"];

function key() {
  return `thumb|${process.env.SESSION_SECRET ?? ""}|${process.env.META_ACCESS_TOKEN ?? ""}`;
}

function sign(slug: string, url: string) {
  return createHmac("sha256", key()).update(`${slug}\n${url}`).digest("base64url");
}

export function isAllowedThumbHost(url: URL) {
  return url.protocol === "https:" && ALLOWED_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
}

/** Same-origin link for an ad thumbnail on Meta's CDN. */
export function thumbPath(slug: string, cdnUrl: string) {
  return `/${slug}/thumb?u=${Buffer.from(cdnUrl).toString("base64url")}&s=${sign(slug, cdnUrl)}`;
}

/** The CDN URL behind a thumb link, or null if the signature or the host is wrong. */
export function verifyThumb(slug: string, u: string | null, s: string | null): URL | null {
  if (!u || !s) return null;
  const raw = Buffer.from(u, "base64url").toString("utf8");
  const expected = Buffer.from(sign(slug, raw));
  const given = Buffer.from(s);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const url = new URL(raw);
    return isAllowedThumbHost(url) ? url : null;
  } catch {
    return null;
  }
}
