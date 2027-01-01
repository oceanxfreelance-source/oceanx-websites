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
  if (target.kind !== "subdomain" && target.kind !== "custom") return null;
  const result = await loadSite(target.kind === "subdomain" ? { slug: target.slug } : { hostname: target.hostname });
  return result.state === "ok" && !result.bundle.site.is_demo ? result.bundle.site : null;
}
