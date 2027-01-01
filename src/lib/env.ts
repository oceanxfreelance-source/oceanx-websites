/** Public configuration. Safe to import anywhere. */
/** Where uploaded photos and videos are served from. */
export const STORAGE_URL = (process.env.NEXT_PUBLIC_STORAGE_URL ?? "").replace(/\/+$/, "");
/** Only meaningful on the server; the browser never talks to the database. */
export const isDatabaseConfigured = Boolean(process.env.NEON_DATA_API_URL && process.env.NEON_JWT_PRIVATE_KEY);

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/+$/, "");

/** Apex host that customer and demo addresses live under, e.g. oceanxwebsites.com */
export const ROOT_DOMAIN = new URL(SITE_URL).hostname.replace(/^www\./, "");

/** True once `*.ROOT_DOMAIN` points at the deployment. Until then demos are served under /demos/<slug>. */
export const WILDCARD_ENABLED = process.env.NEXT_PUBLIC_WILDCARD_SUBDOMAINS === "true";

/** Platform address of a website, e.g. https://demo-diving.oceanxwebsites.com */
export function platformSiteUrl(slug: string) {
  const url = new URL(SITE_URL);
  url.hostname = `${slug}.${ROOT_DOMAIN}`;
  return url.origin;
}

/** Public address of a website: its own domain, then its OceanX subdomain, then a path that works without any domain. */
export function websiteUrl(site: { slug: string; is_demo: boolean }, hostname?: string | null) {
  if (hostname) return `https://${hostname}`;
  if (WILDCARD_ENABLED) return platformSiteUrl(site.slug);
  return `${SITE_URL}/${site.is_demo ? "demos" : "w"}/${site.slug}`;
}
/** Where the owner of a website signs in to edit it. */
export const ownerUrl = (slug: string) => `${SITE_URL}/dashboard/${slug}`;

export function demoUrl(slug: string) {
  return WILDCARD_ENABLED ? platformSiteUrl(slug) : `/demos/${slug}`;
}
