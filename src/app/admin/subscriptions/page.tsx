import type { Metadata } from "next";
import Link from "next/link";
import { filterOf, statusOptions, subscriptionFields } from "@/components/admin/fields";
import { FormDialog } from "@/components/app/form";
import { DataTable, Empty, PageHeader, Status } from "@/components/app/ui";
import { fmtDate, fmtMoney, readList, type SearchParams } from "@/lib/list";
import { createSubscription } from "@/server/actions/billing";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Subscriptions" };
export default async function Subscriptions({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const list = await readList(searchParams, { sorts: ["created_at", "renewal_date", "price"], filters: { status: statusOptions.subscription, plan: "uuid" } });
  let query = supabase.from("subscriptions").select("*, customers(id, business_name), websites(name), subscription_plans(name)", { count: "exact" }).order(list.sort, { ascending: list.dir === "asc", nullsFirst: false }).range(list.from, list.to);
  if (list.filters.status) query = query.eq("status", list.filters.status as "active");
  if (list.filters.plan) query = query.eq("plan_id", list.filters.plan);
  const [result, plans, sites] = await Promise.all([query, supabase.from("subscription_plans").select("id, name, monthly_price, currency, is_active").order("position"), supabase.from("websites").select("id, name, subscriptions(status)").eq("is_demo", false).neq("status", "archived").order("name").limit(1000)]);
  const free = check(sites).filter((w) => !w.subscriptions.some((s) => !["cancelled", "expired"].includes(s.status)));
  return (
    <>
      <PageHeader title="Subscriptions">{free.length > 0 && <FormDialog trigger="Add subscription" title="Add subscription" description="It starts once the first payment is verified." schema="subscription" fields={subscriptionFields(free.map((w) => ({ value: w.id, label: w.name })), check(plans).filter((p) => p.is_active).map((p) => ({ value: p.id, label: `${p.name}, ${fmtMoney(p.monthly_price, p.currency)} a month` })))} values={{ cycle: "monthly", discount: 0 }} submitLabel="Add subscription" action={createSubscription} />}</PageHeader>
      <DataTable rows={check(result)} count={result.count ?? 0} list={list} path="/admin/subscriptions" filters={[filterOf("Status", statusOptions.subscription), { name: "plan", label: "Plan", options: check(plans).map((p) => ({ value: p.id, label: p.name })) }]} empty={<Empty title="No subscriptions yet">Create a customer website first, then add its subscription.</Empty>}
        columns={[
          { key: "customer", label: "Customer", cell: (s) => <><Link href={`/admin/subscriptions/${s.id}`} className="font-medium hover:underline">{s.customers?.business_name}</Link><p className="text-muted-foreground">{s.websites?.name}</p></> }, { key: "plan", label: "Plan", cell: (s) => s.subscription_plans?.name },
          { key: "price", label: "Price", sort: "price", cell: (s) => <>{fmtMoney(s.price - s.discount, s.currency)}<p className="text-muted-foreground">{s.billing_cycle === "annual" ? "a year" : "a month"}</p></> },
          { key: "status", label: "Status", cell: (s) => <Status value={s.status} /> }, { key: "renewal", label: "Renews", sort: "renewal_date", cell: (s) => s.renewal_date ? <>{fmtDate(s.renewal_date)}{s.cancel_at_period_end && <p className="text-muted-foreground">Ends then</p>}</> : "After first payment" },
        ]} />
    </>
  );
}
