import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { customerFields, websiteFields } from "@/components/admin/fields";
import { ActionButton } from "@/components/app/action-button";
import { FormDialog, SchemaForm } from "@/components/app/form";
import { Empty, Facts, PageHeader, Panel, Status, Timeline } from "@/components/app/ui";
import { slugify } from "@/lib/host";
import { fmtDate, fmtMoney } from "@/lib/list";
import { industryLabel } from "@/lib/site/collections";
import { addCustomerNote, setCustomerStatus, updateCustomer } from "@/server/actions/customers";
import { createWebsite } from "@/server/actions/websites";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Customer" };
const UUID = /^[0-9a-f-]{36}$/;
export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: c } = UUID.test(id) ? await supabase.from("customers").select("*").eq("id", id).maybeSingle() : { data: null };
  if (!c) notFound();
  const [websites, subscriptions, payments, logs, templates] = await Promise.all([
    supabase.from("websites").select("id, name, slug, status").eq("customer_id", id).order("created_at"),
    supabase.from("subscriptions").select("id, status, price, discount, currency, billing_cycle, renewal_date, subscription_plans(name)").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("payments").select("id, number, amount, currency, status, payment_date").eq("customer_id", id).order("created_at", { ascending: false }).limit(8),
    supabase.from("activity_logs").select("id, summary, message, actor_label, created_at").eq("customer_id", id).order("created_at", { ascending: false }).limit(15),
    supabase.from("templates").select("id, name").eq("status", "active").order("position"),
  ]);
  const active = c.status === "active";
  return (
    <>
      <PageHeader title={c.business_name} back={{ href: "/admin/customers", label: "Customers" }} description={<Status value={c.status} />}>
        <FormDialog trigger="Edit details" variant="outline" title="Edit customer" schema="customer" fields={customerFields} values={c} action={updateCustomer.bind(null, id)} />
        <ActionButton variant={active ? "destructive" : "default"} action={setCustomerStatus.bind(null, id, active ? "suspended" : "active")} confirm={active ? { title: `Suspend ${c.business_name}?`, description: "Their websites go offline. Nothing is deleted, and you can restore the account at any time.", label: "Suspend account" } : undefined}>{active ? "Suspend account" : "Restore account"}</ActionButton>
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="grid gap-6 lg:col-span-2">
          <Panel title="Websites" actions={active && <FormDialog trigger="Create website" size="sm" title="Create website" description="Starts from a template. Sample content must be replaced before it can go live." schema="website" fields={websiteFields([{ value: c.id, label: c.business_name }], check(templates).map((t) => ({ value: t.id, label: t.name })))} values={{ customer: c.id, name: c.business_name, slug: slugify(c.business_name) }} submitLabel="Create website" action={createWebsite} />}>
            {check(websites).length ? <ul className="-my-2 divide-y">{check(websites).map((w) => <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><Link href={`/admin/websites/${w.id}`} className="font-medium hover:underline">{w.name}</Link><Status value={w.status} /></li>)}</ul> : <Empty title="No website yet" />}
          </Panel>
          <Panel title="Subscriptions">{check(subscriptions).length ? <ul className="-my-2 divide-y">{check(subscriptions).map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><div><Link href={`/admin/subscriptions/${s.id}`} className="font-medium hover:underline">{s.subscription_plans?.name}</Link><p className="text-muted-foreground">{fmtMoney(s.price - s.discount, s.currency)} {s.billing_cycle}{s.renewal_date && `, renews ${fmtDate(s.renewal_date)}`}</p></div><Status value={s.status} /></li>)}</ul> : <p className="text-sm text-muted-foreground">Add a subscription from the website page.</p>}</Panel>
          <Panel title="Recent payments">{check(payments).length ? <ul className="-my-2 divide-y">{check(payments).map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><Link href={`/admin/payments/${p.id}`} className="font-medium hover:underline">#{p.number}, {fmtMoney(p.amount, p.currency)}</Link><span className="text-muted-foreground">{fmtDate(p.payment_date)}</span><Status value={p.status} /></li>)}</ul> : <p className="text-sm text-muted-foreground">No payments yet.</p>}</Panel>
        </div>
        <div className="grid gap-6">
          <Panel title="Details"><Facts items={[["Contact person", c.full_name], ["Email", <a key="e" href={`mailto:${c.email}`} className="underline underline-offset-4">{c.email}</a>], ["Phone", c.phone], ["WhatsApp", c.whatsapp], ["Industry", industryLabel(c.industry)], ["Address", [c.address, c.country].filter(Boolean).join(", ")], ["Customer since", fmtDate(c.created_at)]]} /></Panel>
          <Panel title="Notes and history" description="Notes are only visible to OceanX."><SchemaForm schema="note" fields={[{ name: "message", label: "Add a note", type: "textarea" }]} submitLabel="Add note" action={addCustomerNote.bind(null, id)} key={logs.data?.[0]?.id} className="mb-6" /><Timeline logs={check(logs)} /></Panel>
        </div>
      </div>
    </>
  );
}
