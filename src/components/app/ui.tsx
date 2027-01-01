import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Circle, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { humanize } from "@/lib/schemas";
import { PAGE_SIZE, type ListState } from "@/lib/list";
import { cn } from "@/lib/utils";
import { selectClass } from "./form";

export function PageHeader({ title, description, back, children }: { title: string; description?: React.ReactNode; back?: { href: string; label: string }; children?: React.ReactNode }) {
  return <div className="mb-7">{back && <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" aria-hidden />{back.label}</Link>}<div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-bold tracking-tight text-balance">{title}</h1>{description && <div className="mt-1 max-w-2xl text-muted-foreground">{description}</div>}</div>{children && <div className="flex flex-wrap items-center gap-2">{children}</div>}</div></div>;
}

export function Panel({ title, description, actions, children, className }: { title?: string; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={cn("rounded-xl border bg-card p-5 sm:p-6", className)}>{(title || actions) && <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div>{title && <h2 className="font-semibold">{title}</h2>}{description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}</div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</div>}{children}</section>;
}

const TONES: Record<string, string> = {
  good: "bg-[#e3f3e9] text-[#14532d]", wait: "bg-[#e3edf9] text-[#1a4478]", warn: "bg-[#fdf0d5] text-[#6f4300]", bad: "bg-[#fde8e6] text-[#8f1d14]", idle: "bg-secondary text-secondary-foreground",
};
const ICONS = { good: CheckCircle2, wait: Clock, warn: AlertTriangle, bad: XCircle, idle: Circle };
const STATUS: Record<string, keyof typeof ICONS> = {
  active: "good", published: "good", verified: "good", completed: "good", converted: "good", resolved: "good", sent: "good",
  pending: "wait", submitted: "wait", reviewing: "wait", in_progress: "wait", setup_in_progress: "wait", ready_for_review: "wait", new: "wait", open: "wait", contacted: "wait",
  past_due: "warn", awaiting_payment: "warn", awaiting_customer: "warn", waiting_for_customer: "warn", high: "warn",
  suspended: "bad", rejected: "bad", error: "bad", expired: "bad", urgent: "bad",
};
export function Status({ value, label }: { value: string; label?: string }) {
  const tone = STATUS[value] ?? "idle";
  const Icon = ICONS[tone];
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[.8125rem] font-medium whitespace-nowrap", TONES[tone])}><Icon className="size-3.5" aria-hidden />{label ?? humanize(value)}</span>;
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed px-6 py-12 text-center"><p className="font-medium">{title}</p>{children && <div className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</div>}</div>;
}

export function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">{items.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words font-medium">{value || "Not set"}</dd></div>)}</dl>;
}

export function Tabs({ base, current, tabs }: { base: string; current: string; tabs: [string, string][] }) {
  return <nav aria-label="Sections" className="mb-6 flex gap-6 overflow-x-auto border-b">{tabs.map(([key, label]) => <Link key={key} href={`${base}?tab=${key}`} scroll={false} aria-current={key === current ? "page" : undefined} className={cn("-mb-px whitespace-nowrap border-b-2 px-0.5 pb-3 text-sm font-medium", key === current ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>{label}</Link>)}</nav>;
}

export type Column<T> = { key: string; label: string; sort?: string; cell: (row: T) => React.ReactNode; className?: string };
export type Filter = { name: string; label: string; options: { value: string; label: string }[] };

/** Server-rendered list: search, filters, sorting and paging all live in the URL. */
export function DataTable<T extends { id: string }>({ rows, count, columns, list, path, search, filters = [], empty }: { rows: T[]; count: number; columns: Column<T>[]; list: ListState; path: string; search?: string; filters?: Filter[]; empty: React.ReactNode }) {
  const href = (patch: Record<string, string | number>) => {
    const params = new URLSearchParams(Object.entries({ ...list.filters, q: list.q, sort: list.sort, dir: list.dir, page: 1, ...patch }).filter(([, v]) => v !== "" && v !== 1).map(([k, v]) => [k, String(v)]));
    return `${path}?${params}`;
  };
  const filtered = list.q || Object.values(list.filters).some(Boolean);
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  return (
    <div>
      {(search || filters.length > 0) && (
        <form action={path} className="mb-4 flex flex-wrap items-end gap-3">
          {search && <div className="grid min-w-56 flex-1 gap-1 sm:max-w-sm"><label htmlFor="q" className="sr-only">Search</label><input id="q" name="q" type="search" defaultValue={list.q} placeholder={search} className={cn(selectClass, "placeholder:text-muted-foreground")} /></div>}
          {filters.map((f) => <div key={f.name}><label htmlFor={`filter-${f.name}`} className="sr-only">{f.label}</label><select id={`filter-${f.name}`} name={f.name} defaultValue={list.filters[f.name] ?? ""} className={selectClass}><option value="">{f.label}: all</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>)}
          <Button variant="outline">Apply</Button>{filtered && <Button asChild variant="ghost"><Link href={path}>Clear</Link></Button>}
        </form>
      )}
      {rows.length === 0 ? (filtered ? <Empty title="Nothing matches these filters">Try a different search or clear the filters.</Empty> : empty) : (
        <div className="overflow-hidden rounded-xl border bg-card"><Table>
          <TableHeader><TableRow>{columns.map((c) => <TableHead key={c.key} className="px-4" aria-sort={c.sort && list.sort === c.sort ? (list.dir === "asc" ? "ascending" : "descending") : undefined}>{c.sort ? <Link href={href({ sort: c.sort, dir: list.sort === c.sort && list.dir === "asc" ? "desc" : "asc" })} className="underline-offset-4 hover:underline">{c.label}{list.sort === c.sort && <span aria-hidden> {list.dir === "asc" ? "↑" : "↓"}</span>}</Link> : c.label}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{rows.map((row) => <TableRow key={row.id}>{columns.map((c) => <TableCell key={c.key} className={cn("px-4 py-3", c.className)}>{c.cell(row)}</TableCell>)}</TableRow>)}</TableBody>
        </Table></div>
      )}
      {count > 0 && <div className="mt-4 flex items-center justify-between gap-4 text-sm text-muted-foreground"><span>{count} {count === 1 ? "result" : "results"}</span>{pages > 1 && <div className="flex items-center gap-2"><Button asChild={list.page > 1} disabled={list.page <= 1} variant="outline" size="icon-sm" aria-label="Previous page">{list.page > 1 ? <Link href={href({ page: list.page - 1 })} aria-label="Previous page"><ChevronLeft /></Link> : <ChevronLeft />}</Button><span>Page {list.page} of {pages}</span><Button asChild={list.page < pages} disabled={list.page >= pages} variant="outline" size="icon-sm" aria-label="Next page">{list.page < pages ? <Link href={href({ page: list.page + 1 })} aria-label="Next page"><ChevronRight /></Link> : <ChevronRight />}</Button></div>}</div>}
    </div>
  );
}

export type LogRow = { id: string; summary: string; message: string | null; actor_label: string; created_at: string };
export function Timeline({ logs, empty = "Nothing has happened yet." }: { logs: LogRow[]; empty?: string }) {
  if (!logs.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return <ol className="grid gap-4">{logs.map((l) => <li key={l.id} className="border-l-2 pl-4 text-sm"><p className="font-medium">{l.summary}</p>{l.message && <p className="mt-1 whitespace-pre-line">{l.message}</p>}<p className="mt-0.5 text-muted-foreground">{l.actor_label}, {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Indian/Maldives" }).format(new Date(l.created_at))}</p></li>)}</ol>;
}
