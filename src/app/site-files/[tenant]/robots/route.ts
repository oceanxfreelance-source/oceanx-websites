import { decodeTenant } from "@/lib/host";
import { loadSite } from "@/server/sites";

export async function GET(request: Request, { params }: { params: Promise<{ tenant: string }> }) {
  const key = decodeTenant(decodeURIComponent((await params).tenant));
  const result = key ? await loadSite(key) : null;
  const open = result?.state === "ok" && !result.bundle.site.is_demo;
  const body = open ? `User-agent: *\nAllow: /\nSitemap: https://${request.headers.get("host")}/sitemap.xml\n` : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "content-type": "text/plain" } });
}
