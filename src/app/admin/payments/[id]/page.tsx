/* eslint-disable @next/next/no-img-element -- the slip is a short-lived private link that must not be cached */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormDialog } from "@/components/app/form";
import { Facts, PageHeader, Panel, Status } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { fmtDate, fmtDateTime, fmtMoney } from "@/lib/list";
import { humanize } from "@/lib/schemas";
import { rejectPayment, verifyPayment } from "@/server/actions/billing";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Payment" };
export default async function Payment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: p } = /^[0-9a-f-]{36}$/.test(id) ? await supabase.from("payments").select("*, customers(id, business_name), subscriptions(id, status, billing_cycle, renewal_date, subscription_plans(name)), verifier:profiles!payments_verified_by_fkey(full_name, email)").eq("id", id).maybeSingle() : { data: null };
  if (!p) notFound();
  const [due, receipt] = await Promise.all([supabase.rpc("amount_due", { p_subscription: p.subscription_id }), p.receipt_path ? supabase.storage.from("payment-receipts").createSignedUrl(p.receipt_path, 300) : null]);
  const amountDue = check(due);
  const pending = p.status === "pending";
  const short = p.amount < amountDue;
  return (
    <>
      <PageHeader title={`Payment #${p.number}`} back={{ href: "/admin/payments", label: "Payments" }} description={<Status value={p.status} />}>
        {pending && <><FormDialog trigger="Reject" variant="outline" title="Reject payment" description="The customer sees this reason." schema="reason" fields={[{ name: "reason", label: "Reason", type: "textarea" }]} submitLabel="Reject payment" action={rejectPayment.bind(null, id)} />
          <FormDialog trigger="Verify payment" title="Verify payment" description={`Only confirm once ${fmtMoney(p.amount, p.currency)} has reached your account. This starts or extends the subscription.`} schema="verifyPayment" fields={[{ name: "periods", label: p.subscriptions?.billing_cycle === "annual" ? "Years paid" : "Months paid", type: "number", step: "1" }, ...(short ? [{ name: "allow_short", label: "Accept a lower amount", type: "checkbox" as const, hint: `${fmtMoney(amountDue, p.currency)} is due for one period.` }] : [])]} values={{ periods: 1 }} submitLabel="Money received, verify" action={verifyPayment.bind(null, id)} /></>}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Details"><Facts items={[["Amount", fmtMoney(p.amount, p.currency)], ...(pending ? [["Due for one period", fmtMoney(amountDue, p.currency)] as [string, string]] : []), ["Customer", <Link key="c" href={`/admin/customers/${p.customers?.id}`} className="underline underline-offset-4">{p.customers?.business_name}</Link>], ["Subscription", <Link key="s" href={`/admin/subscriptions/${p.subscription_id}`} className="underline underline-offset-4">{p.subscriptions?.subscription_plans?.name}</Link>], ["Method", humanize(p.method)], ["Reference", p.reference], ["Payment date", fmtDate(p.payment_date)], ["Received", fmtDateTime(p.created_at)], ...(!pending ? [[p.status === "verified" ? "Verified" : "Rejected", `${fmtDateTime(p.verified_at)}${p.verifier ? ` by ${p.verifier.full_name || p.verifier.email}` : ""}`] as [string, string]] : []), ...(p.covers_to ? [["Covers", `${fmtDate(p.covers_from)} to ${fmtDate(p.covers_to)}`] as [string, string]] : []), ...(p.rejection_reason ? [["Reason", p.rejection_reason] as [string, string]] : [])]} /></Panel>
        <Panel title="Payment slip" description="Private. Links expire after five minutes.">{receipt?.data ? <div className="grid gap-4">{!p.receipt_path!.endsWith(".pdf") && <a href={receipt.data.signedUrl} target="_blank" rel="noreferrer"><img src={receipt.data.signedUrl} alt="Payment slip" className="max-h-[32rem] rounded-lg border" /></a>}<Button asChild variant="outline" className="w-fit"><a href={receipt.data.signedUrl} target="_blank" rel="noreferrer">Open slip</a></Button></div> : <p className="text-sm text-muted-foreground">{p.receipt_path ? "The slip could not be loaded." : "No slip. This payment was recorded by OceanX."}</p>}</Panel>
      </div>
    </>
  );
}
