/** Hostname handling for tenant resolution. Pure functions: no I/O, covered by unit tests. */

const HOST_PATTERN = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;
const DOMAIN_PATTERN = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const RESERVED_SLUGS = new Set(["www", "admin", "api", "app", "dashboard", "mail", "email", "smtp", "ftp", "ns1", "ns2", "cdn", "static", "assets", "blog", "help", "support", "status", "login", "auth", "billing", "oceanx"]);

export type HostTarget =
  | { kind: "platform" }
  | { kind: "subdomain"; slug: string }
  | { kind: "custom"; hostname: string }
  | { kind: "invalid" };

export function normalizeHost(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const host = raw.trim().toLowerCase().replace(/:\d{1,5}$/, "").replace(/\.$/, "");
  return HOST_PATTERN.test(host) ? host : null;
}

export function classifyHost(raw: string | null | undefined, rootDomain: string): HostTarget {
  const host = normalizeHost(raw);
  if (!host) return { kind: "invalid" };
  if (host === rootDomain || host === `www.${rootDomain}`) return { kind: "platform" };
  // Vercel only routes deployment aliases that belong to this project.
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".vercel.app")) return { kind: "platform" };
  const suffix = `.${rootDomain}`;
  if (host.endsWith(suffix)) {
    const slug = host.slice(0, -suffix.length);
    return SLUG_PATTERN.test(slug) && !RESERVED_SLUGS.has(slug) ? { kind: "subdomain", slug } : { kind: "invalid" };
  }
  return DOMAIN_PATTERN.test(host) ? { kind: "custom", hostname: host } : { kind: "invalid" };
}

/** Turns what a person types ("https://www.Example.com/") into a hostname, or null. */
export function parseDomainInput(input: string, rootDomain: string): string | null {
  const host = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#].*$/, "").replace(/\.$/, "");
  if (!DOMAIN_PATTERN.test(host)) return null;
  if (host === rootDomain || host.endsWith(`.${rootDomain}`) || host.endsWith(".vercel.app") || host.endsWith(".localhost")) return null;
  return host;
}

/** Registrable-domain heuristic that understands common second-level suffixes such as com.mv and co.uk. */
export function isApexDomain(host: string): boolean {
  const labels = host.split(".");
  const secondLevel = ["com", "co", "org", "net", "edu", "gov", "biz", "info", "int", "mil", "name", "pro", "museum", "aero", "coop", "ac"];
  const hasSecondLevel = labels.length >= 3 && labels[labels.length - 1].length === 2 && secondLevel.includes(labels[labels.length - 2]);
  return labels.length === (hasSecondLevel ? 3 : 2);
}

/** Opaque key used in internal rewrites: s_<slug> or d_<hostname>. */
export function encodeTenant(target: Extract<HostTarget, { kind: "subdomain" | "custom" }>): string {
  return target.kind === "subdomain" ? `s_${target.slug}` : `d_${target.hostname}`;
}

export function decodeTenant(key: string): { slug: string } | { hostname: string } | null {
  if (key.startsWith("s_") && SLUG_PATTERN.test(key.slice(2))) return { slug: key.slice(2) };
  if (key.startsWith("d_") && DOMAIN_PATTERN.test(key.slice(2))) return { hostname: key.slice(2) };
  return null;
}

export function slugify(value: string): string {
  return value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
}
