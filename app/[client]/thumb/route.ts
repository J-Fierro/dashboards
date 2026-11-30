// Passes an ad thumbnail from Meta's CDN through to the browser (see lib/thumbs.ts).
// Sits under /<client>/ so the middleware's login check applies to it.
import { getClient } from "@/config/clients";
import { isAllowedThumbHost, verifyThumb } from "@/lib/thumbs";

export const dynamic = "force-dynamic";

const MAX_BYTES = 2 * 1024 * 1024;
// Raster formats only: an SVG served from this origin could run script.
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

const fail = (status: number) => new Response(null, { status });

export async function GET(req: Request, { params }: { params: Promise<{ client: string }> }) {
  const { client: slug } = await params;
  if (!getClient(slug)) return fail(404);

  const q = new URL(req.url).searchParams;
  const src = verifyThumb(slug, q.get("u"), q.get("s"));
  if (!src) return fail(403);

  let res: Response;
  try {
    res = await fetch(src, { cache: "no-store", headers: { Accept: "image/*" } });
  } catch {
    return fail(502);
  }
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const finalUrl = res.url ? new URL(res.url) : src;
  if (!res.ok || !IMAGE_TYPES.has(type) || !isAllowedThumbHost(finalUrl)) return fail(502);

  const body = await res.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return fail(502);

  return new Response(body, {
    headers: {
      "Content-Type": type,
      // Kept only in the viewer's own browser, never in a shared cache.
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
