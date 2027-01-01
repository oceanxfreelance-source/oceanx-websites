import type { Metadata } from "next";
import { MonthlyBars, RankedBars } from "@/components/admin/charts";
import { PageHeader, Panel } from "@/components/app/ui";
import { today } from "@/lib/list";
import { humanize } from "@/lib/schemas";
import { industryLabel } from "@/lib/site/collections";
import { requireAdmin } from "@/server/auth";
import { getMetrics } from "@/server/metrics";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Analytics" };
export default async function Analytics() {
  const { supabase } = await requireAdmin();
  const since = new Date(Date.parse(today()) - 29 * 864e5).toISOString().slice(0, 10);
  const [m, stats] = await Promise.all([getMetrics(), supabase.from("website_stats").select("count, websites!inner(name, is_demo)").eq("event", "visit").eq("websites.is_demo", false).gte("day", since).limit(1000)]);
  const visits = new Map<string, number>();
  for (const s of check(stats)) visits.set(s.websites.name, (visits.get(s.websites.name) ?? 0) + s.count);
  const series = (key: "revenue" | "customers" | "new_subscriptions" | "cancelled_subscriptions") => m.monthly.map((x) => ({ month: x.month, value: Number(x[key]) }));
  return (
    <>
      <PageHeader title="Analytics" description="Calculated from your own records. Revenue counts verified payments only." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Revenue by month"><MonthlyBars label="Revenue by month" unit={m.currency} data={series("revenue")} /></Panel>
        <Panel title="Total customers"><MonthlyBars label="Total customers at the end of each month" data={series("customers")} /></Panel>
        <Panel title="New subscriptions"><MonthlyBars label="New subscriptions by month" data={series("new_subscriptions")} /></Panel>
        <Panel title="Cancelled subscriptions"><MonthlyBars label="Cancelled subscriptions by month" data={series("cancelled_subscriptions")} /></Panel>
        <Panel title="Revenue by plan" description="All time"><RankedBars unit={m.currency} data={m.revenue_by_plan} empty="No verified payments yet." /></Panel>
        <Panel title="Active subscriptions by plan"><RankedBars data={m.subscriptions_by_plan} empty="No active subscriptions yet." /></Panel>
        <Panel title="Subscriptions by status"><RankedBars data={m.subscriptions_by_status.map((x) => ({ ...x, label: humanize(x.label) }))} empty="No subscriptions yet." /></Panel>
        <Panel title="Most used templates"><RankedBars data={m.templates_popular} empty="No customer websites yet." /></Panel>
        <Panel title="Websites by industry"><RankedBars data={m.websites_by_industry.map((x) => ({ ...x, label: industryLabel(x.label) }))} empty="No customer websites yet." /></Panel>
        <Panel title="Page visits, last 30 days" description="Published customer websites"><RankedBars data={[...visits].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 10)} empty="No visits recorded yet." /></Panel>
      </div>
    </>
  );
}
