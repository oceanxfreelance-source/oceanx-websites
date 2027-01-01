import "server-only";
import { isApexDomain } from "@/lib/host";
import { UserError } from "./result";

/** Vercel domain API. Used only on the server; the token never reaches the browser. */
const env = () => ({ token: process.env.VERCEL_API_TOKEN, project: process.env.VERCEL_API_PROJECT_ID, team: process.env.VERCEL_API_TEAM_ID });
export const isDomainApiConfigured = () => Boolean(env().token && env().project);

export type DnsRecord = { type: string; name: string; value: string };
type Verification = { type: string; domain: string; value: string };
type ProjectDomain = { name: string; verified: boolean; verification?: Verification[] };
type DomainConfig = { misconfigured: boolean; recommendedIPv4?: { rank: number; value: string[] }[]; recommendedCNAME?: { rank: number; value: string }[] };

async function call<T>(path: string, method = "GET", body?: unknown, allow: number[] = []): Promise<T | null> {
  const { token, team } = env();
  const url = new URL(`https://api.vercel.com${path}`);
  if (team) url.searchParams.set("teamId", team);
  const res = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (allow.includes(res.status)) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("[vercel]", method, path, res.status, json?.error?.code);
    throw new UserError(json?.error?.message ? `The hosting provider said: ${json.error.message}` : "The hosting provider did not accept the request. Try again shortly.");
  }
  return json as T;
}

const project = () => `/projects/${encodeURIComponent(env().project!)}/domains`;

export type DomainCheck = { attached: boolean; active: boolean; ssl: boolean; records: DnsRecord[]; error: string | null };

/** Attaches the domain when needed, asks for verification and reports what DNS still has to say. */
export async function checkDomain(hostname: string): Promise<DomainCheck> {
  const name = encodeURIComponent(hostname);
  const domain = (await call<ProjectDomain>(`/v9${project()}/${name}`, "GET", undefined, [404])) ?? (await call<ProjectDomain>(`/v10${project()}`, "POST", { name: hostname }));
  // A 400/409 here only means the TXT record is not visible yet.
  const verified = domain!.verified || Boolean((await call<ProjectDomain>(`/v9${project()}/${name}/verify`, "POST", undefined, [400, 409]))?.verified);
  const config = (await call<DomainConfig>(`/v6/domains/${name}/config`))!;
  const best = <T,>(list?: { rank: number; value: T }[]) => list?.toSorted((a, b) => a.rank - b.rank)[0]?.value;
  const records: DnsRecord[] = [
    ...(verified ? [] : (domain!.verification ?? []).map((v) => ({ type: v.type, name: v.domain, value: v.value }))),
    isApexDomain(hostname)
      ? { type: "A", name: hostname, value: best(config.recommendedIPv4)?.[0] ?? "76.76.21.21" }
      : { type: "CNAME", name: hostname, value: best(config.recommendedCNAME) ?? "cname.vercel-dns.com" },
  ];
  const active = verified && !config.misconfigured;
  const ssl = active && (await fetch(`https://${hostname}/robots.txt`, { method: "HEAD", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8_000) }).then(() => true, () => false));
  return { attached: true, active, ssl, records, error: active ? null : verified ? "DNS does not point to the website yet." : "Ownership of the domain is not confirmed yet." };
}

export async function detachDomain(hostname: string) {
  await call(`/v9${project()}/${encodeURIComponent(hostname)}`, "DELETE", undefined, [404]);
}
