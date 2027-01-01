import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cycleOptions, paymentFields } from "@/components/admin/fields";
import { ActionButton } from "@/components/app/action-button";
import { FormDialog } from "@/components/app/form";
import { Facts, PageHeader, Panel, Status, Timeline } from "@/components/app/ui";
import { fmtDate, fmtMoney, today } from "@/lib/list";
import { changeSubscription, recordPayment, updateSubscription } from "@/server/actions/billing";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Subscription" };
export default async function Subscription({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: s } = /^[0-9a-f-]{36}$/.test(id) ? await supabase.from("subscriptions").select("*, customers(id, business_name), websites(id, name), subscription_plans(name)").eq("id", id).maybeSingle() : { data: null };
  if (!s) notFound();
  const [plans, payments, logs, due] = await Promise.all([
    supabase.from("subscription_plans").select("id, name").order("position"), supabase.from("payments").select("id, number, amount, currency, status, payment_date, covers_to").eq("subscription_id", id).order("created_at", { ascending: false }),
    supabase.from("activity_logs").select("id, summary, message, actor_label, created_at").eq("entity_type", "subscription").eq("entity_id", id).order("created_at", { ascending: false }).limit(20), supabase.rpc("amount_due", { p_subscription: id }),
  ]);
  const ended = ["cancelled", "expired"].includes(s.status);
  const running = ["active", "past_due"].includes(s.status);
  const change = (action: Parameters<typeof changeSubscription>[1]) => changeSubscription.bind(null, id, action);
  return (
    <>
      <PageHeader title={`${s.customers?.business_name}, ${s.subscription_plans?.name}`} back={{ href: "/admin/subscriptions", label: "Subscriptions" }} description={<Status value={s.status} />}>
        {!ended && <FormDialog trigger="Edit" variant="outline" title="Edit subscription" description="A new price applies from the next payment." schema="subscriptionEdit" fields={[{ name: "plan", label: "Plan", type: "select", options: check(plans).map((p) => ({ value: p.id, label: p.name })) }, { name: "cycle", label: "Billing", type: "select", options: cycleOptions }, { name: "price", label: `Price per period (${s.currency})`, type: "number" }, { name: "discount", label: "Discount per period", type: "number" }, { name: "setup_fee", label: "Setup fee", type: "number" }, { name: "grace", label: "Grace period in days", type: "number", hint: "Leave empty for the default" }]} values={{ plan: s.plan_id, cycle: s.billing_cycle, price: s.price, discount: s.discount, setup_fee: s.setup_fee, grace: s.grace_period_days }} action={updateSubscription.bind(null, id)} />}
        {!ended ? <FormDialog trigger="Record payment" title="Record payment" description="Saved as pending. You verify it in the next step." schema="payment" fields={paymentFields} values={{ amount: check(due), date: today(), method: "bank_transfer" }} submitLabel="Record payment" action={recordPayment.bind(null, id)} /> : <ActionButton action={change("reactivate")}>Reactivate</ActionButton>}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="grid gap-6 lg:col-span-2">
          <Panel title="Details"><Facts items={[["Customer", <Link key="c" href={`/admin/customers/${s.customers?.id}`} className="underline underline-offset-4">{s.customers?.business_name}</Link>], ["Website", <Link key="w" href={`/admin/websites/${s.websites?.id}`} className="underline underline-offset-4">{s.websites?.name}</Link>], ["Price", `${fmtMoney(s.price - s.discount, s.currency)} ${s.billing_cycle}${s.discount ? ` (${fmtMoney(s.discount, s.currency)} discount)` : ""}`], ["Setup fee", `${fmtMoney(s.setup_fee, s.currency)}${s.setup_fee && s.setup_fee_paid ? ", paid" : ""}`], ["Next payment due", fmtMoney(check(due), s.currency)], [s.cancel_at_period_end ? "Ends on" : "Renews on", fmtDate(s.renewal_date) || "After the first payment"], ["Started", fmtDate(s.start_date) || "Not yet"], ["Grace period", s.grace_period_days === null ? "Default" : `${s.grace_period_days} days`]]} /></Panel>
          <Panel title="Payments">{check(payments).length ? <ul className="-my-2 divide-y text-sm">{check(payments).map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><Link href={`/admin/payments/${p.id}`} className="font-medium hover:underline">#{p.number}, {fmtMoney(p.amount, p.currency)}</Link><p className="text-muted-foreground">{fmtDate(p.payment_date)}{p.covers_to && `, paid until ${fmtDate(p.covers_to)}`}</p></div><Status value={p.status} /></li>)}</ul> : <p className="text-sm text-muted-foreground">No payments yet.</p>}</Panel>
        </div>
        <div className="grid gap-6">
          {!ended && <Panel title="Pause or end"><div className="flex flex-wrap gap-2">
            {running && <ActionButton size="sm" variant="outline" action={change("suspend")} confirm={{ title: "Suspend this subscription?", description: "The website goes offline. All content is kept.", label: "Suspend" }}>Suspend</ActionButton>}
            {s.status === "suspended" && <ActionButton size="sm" variant="outline" action={change("restore")}>Restore</ActionButton>}
            {running && (s.cancel_at_period_end ? <ActionButton size="sm" variant="outline" action={change("keep")}>Keep subscription</ActionButton> : <ActionButton size="sm" variant="outline" action={change("cancel_at_period_end")} confirm={{ title: "End when the paid period is over?", description: `The website stays online until ${fmtDate(s.renewal_date)}.`, label: "End at renewal" }}>End at renewal</ActionButton>)}
            <ActionButton size="sm" variant="destructive" action={change("cancel_now")} confirm={{ title: "Cancel this subscription now?", description: "The website goes offline straight away. All content is kept, and you can reactivate later.", label: "Cancel now" }}>Cancel now</ActionButton></div></Panel>}
          <Panel title="History"><Timeline logs={check(logs)} /></Panel>
        </div>
      </div>
    </>
  );
}
