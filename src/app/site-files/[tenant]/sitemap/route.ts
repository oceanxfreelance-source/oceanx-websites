import { decodeTenant } from "@/lib/host";
import { loadSite } from "@/server/sites";

export async function GET(request: Request, { params }: { params: Promise<{ tenant: string }> }) {
  const key = decodeTenant(decodeURIComponent((await params).tenant));
  const result = key ? await loadSite(key) : null;
  if (result?.state !== "ok" || result.bundle.site.is_demo) return new Response("Not found", { status: 404 });
  const origin = `https://${request.headers.get("host")}`;
  const urls = result.bundle.pages.map((p) => `<url><loc>${origin}/${p.slug}</loc></url>`).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, { headers: { "content-type": "application/xml" } });
}
