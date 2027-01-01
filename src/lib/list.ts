export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
export type ListState = { q: string; sort: string; dir: "asc" | "desc"; page: number; filters: Record<string, string>; from: number; to: number };
export const PAGE_SIZE = 20;

/** Reads list state from the URL. Only whitelisted sort columns and filter values get through. */
export async function readList(searchParams: SearchParams, options: { sorts: string[]; filters?: Record<string, readonly string[] | "uuid"> }): Promise<ListState> {
  const params = await searchParams;
  const get = (k: string) => (typeof params[k] === "string" ? params[k] : "");
  const sort = options.sorts.includes(get("sort")) ? get("sort") : options.sorts[0];
  const page = Math.min(10_000, Math.max(1, Number.parseInt(get("page"), 10) || 1));
  const filters = Object.fromEntries(Object.entries(options.filters ?? {}).map(([k, allowed]) => [k, (allowed === "uuid" ? /^[0-9a-f-]{36}$/.test(get(k)) : allowed.includes(get(k))) ? get(k) : ""]));
  // Characters with meaning in PostgREST filters or LIKE patterns are dropped from searches.
  const q = get("q").replace(/[,()%*"\\:]/g, " ").trim().slice(0, 80);
  return { q, sort, dir: get("dir") === "asc" ? "asc" : get("dir") === "desc" || !get("sort") ? "desc" : "asc", page, filters, from: (page - 1) * PAGE_SIZE, to: page * PAGE_SIZE - 1 };
}

export const search = (q: string, columns: string[]) => columns.map((c) => `${c}.ilike.%${q}%`).join(",");

const TZ = "Indian/Maldives";
export const fmtDate = (v: string | null | undefined) => (v ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: v.length === 10 ? "UTC" : TZ }).format(new Date(v)) : "");
export const fmtDateTime = (v: string | null | undefined) => (v ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: TZ }).format(new Date(v)) : "");
export const fmtMoney = (amount: number, currency: string) => `${currency} ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, minimumFractionDigits: amount % 1 ? 2 : 0 }).format(amount)}`;
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
