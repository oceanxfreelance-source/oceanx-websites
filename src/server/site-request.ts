import "server-only";
import { ROOT_DOMAIN } from "@/lib/env";
import { classifyHost } from "@/lib/host";
import { loadSite } from "./sites";

/** The website a request was made on, or null when the browser's origin does not match the host. */
export async function websiteFromRequest(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return null;
  const target = classifyHost(host, ROOT_DOMAIN);
  if (target.kind === "invalid") return null;
  // Websites without their own address live under /w/<slug>, so their pages say which one they are.
  const slug = target.kind === "subdomain" ? target.slug : target.kind === "platform" ? new URL(request.url).searchParams.get("site") : null;
  if (target.kind === "platform" && !slug) return null;
  const result = await loadSite(target.kind === "custom" ? { hostname: target.hostname } : { slug: slug! });
  return result.state === "ok" && !result.bundle.site.is_demo ? result.bundle.site : null;
}
