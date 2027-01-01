import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MonthlyBars } from "@/components/admin/charts";
import { PageHeader, Panel, Timeline } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { fmtDate, fmtMoney, today } from "@/lib/list";
import { requireAdmin } from "@/server/auth";
import { getMetrics } from "@/server/metrics";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const { supabase } = await requireAdmin();
  const soon = new Date(Date.parse(today()) + 14 * 864e5).toISOString().slice(0, 10);
  const [m, logs, renewals] = await Promise.all([
    getMetrics(),
    supabase.from("activity_logs").select("id, summary, message, actor_label, created_at").order("created_at", { ascending: false }).limit(6),
    supabase.from("subscriptions").select("id, renewal_date, customers(business_name)").in("status", ["active", "past_due"]).lte("renewal_date", soon).order("renewal_date").limit(6),
  ]);
  const todo: [number, string, string, string][] = [
    [m.payments_pending, "payment to verify", "payments to verify", "/admin/payments?status=pending"], [m.overdue, "overdue subscription", "overdue subscriptions", "/admin/subscriptions?status=past_due"],
    [m.enquiries_new, "new enquiry", "new enquiries", "/admin/enquiries?status=new"], [m.requests_open, "open change request", "open change requests", "/admin/change-requests"],
    [m.tickets_open, "open support ticket", "open support tickets", "/admin/support"], [m.websites_unpublished, "website in progress", "websites in progress", "/admin/websites"],
  ];
  const waiting = todo.filter(([n]) => n > 0);
  const numbers: [string, string, string][] = [
    ["Customers", String(m.customers), `${m.customers_active} active`], ["Live websites", String(m.websites_published), `${m.websites_suspended} suspended`], ["Still to collect", fmtMoney(m.outstanding, m.currency), "Unpaid and overdue"],
  ];
  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl bg-primary p-6 text-primary-foreground lg:col-span-2"><p className="text-[#c3d3e6]">Monthly recurring revenue</p><p className="mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{fmtMoney(m.mrr, m.currency)}</p><dl className="mt-8 grid gap-6 border-t border-white/20 pt-5 sm:grid-cols-3">{numbers.map(([label, value, note]) => <div key={label}><dt className="text-sm text-[#c3d3e6]">{label}</dt><dd className="mt-0.5 text-xl font-bold">{value}</dd><dd className="text-sm text-[#c3d3e6]">{note}</dd></div>)}</dl></section>
        <Panel title="Needs your attention">{waiting.length ? <ul className="-my-2 divide-y">{waiting.map(([n, one, many, href]) => <li key={href}><Link href={href} className="group flex items-center gap-3 py-3 text-sm"><strong className="w-7 text-lg tabular-nums">{n}</strong><span className="group-hover:underline">{n === 1 ? one : many}</span><ArrowRight className="ml-auto size-4 text-muted-foreground" aria-hidden /></Link></li>)}</ul> : <p className="text-sm text-muted-foreground">You are all caught up.</p>}</Panel>
        <Panel title="Verified payments by month" className="lg:col-span-2"><MonthlyBars label="Verified payments by month" unit={m.currency} data={m.monthly.map((x) => ({ month: x.month, value: Number(x.revenue) }))} /></Panel>
        <Panel title="Renewing within 14 days">{renewals.data?.length ? <ul className="-my-2 divide-y text-sm">{renewals.data.map((r) => <li key={r.id} className="flex justify-between gap-3 py-2.5"><Link href={`/admin/subscriptions/${r.id}`} className="font-medium hover:underline">{r.customers?.business_name}</Link><span className="text-muted-foreground">{fmtDate(r.renewal_date)}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">No renewals are due.</p>}</Panel>
        <Panel title="Recent activity" className="lg:col-span-3" actions={<Button asChild variant="ghost" size="sm"><Link href="/admin/activity-logs">View all</Link></Button>}><Timeline logs={logs.data ?? []} /></Panel>
      </div>
    </>
  );
}
