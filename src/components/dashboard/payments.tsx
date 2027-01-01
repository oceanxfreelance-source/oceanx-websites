import Link from "next/link";
import { Empty, Facts, Panel, Status } from "@/components/app/ui";
import type { Db } from "@/lib/db/server";
import { fmtDate, fmtMoney, today } from "@/lib/list";
import { privateFileUrl } from "@/server/storage";
import { check } from "@/server/result";
import { CopyValue, PaySlip } from "./pay-slip";

/** The plan that is running for this website, with what is due for one period. */
export async function billingFor(db: Db, website: string) {
  const sub = check(await db.from("subscriptions").select("*, subscription_plans(name)").eq("website_id", website).order("created_at", { ascending: false }).limit(1))[0];
  if (!sub) return null;
  const [due, payments] = await Promise.all([db.rpc("amount_due", { p_subscription: sub.id }), db.from("payments").select("id, number, amount, currency, status, payment_date, covers_to, receipt_path, rejection_reason").eq("subscription_id", sub.id).order("created_at", { ascending: false }).limit(50)]);
  const list = check(payments);
  const waiting = list.some((p) => p.status === "pending");
  return { sub, due: Number(check(due)), payments: list, waiting, owes: !waiting && ["pending", "past_due", "suspended"].includes(sub.status) };
}
type Billing = NonNullable<Awaited<ReturnType<typeof billingFor>>>;

const LABELS: Record<string, string> = { pending: "Payment needed", active: "Paid", past_due: "Payment overdue", suspended: "Offline, payment needed", cancelled: "Cancelled", expired: "Ended" };

/** Shown above every tab while money is owed. */
export function PaymentNotice({ billing, href }: { billing: Billing; href: string }) {
  if (!billing.owes) return null;
  const { sub, due } = billing;
  const amount = fmtMoney(due, sub.currency);
  return <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e9c98a] bg-[#fdf0d5] px-5 py-4 text-sm text-[#5a3600]"><p>{sub.status === "suspended" ? `Your website is offline. Pay ${amount} to bring it back. Everything you added is safe.` : sub.status === "past_due" ? `Your payment of ${amount} is overdue.` : `Pay ${amount} to start your website.`}</p><Link href={href} className="font-semibold underline underline-offset-4">See how to pay</Link></div>;
}

export async function Payments({ db, billing }: { db: Db; billing: Billing | null }) {
  if (!billing) return <Empty title="No plan yet">Your plan and payment details appear here once OceanX has added them.</Empty>;
  const { sub, due, payments, waiting } = billing;
  const ended = ["cancelled", "expired"].includes(sub.status);
  const setting = check(await db.from("platform_settings").select("value").eq("key", "payment_instructions").limit(1))[0];
  const bank = (setting?.value ?? {}) as Record<string, string>;
  const slips = new Map(await Promise.all(payments.filter((p) => p.receipt_path).map(async (p): Promise<[string, string | null]> => [p.id, await privateFileUrl(db, "payment-receipts", p.receipt_path!).catch(() => null)])));
  const period = sub.billing_cycle === "annual" ? "year" : "month";
  const setup = !sub.setup_fee_paid && Number(sub.setup_fee) > 0;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Panel title="Your plan" actions={<Status value={sub.status === "pending" ? "past_due" : sub.status} label={LABELS[sub.status]} />}>
        <p className="text-3xl font-bold tracking-tight">{fmtMoney(ended ? Number(sub.price) - Number(sub.discount) : due, sub.currency)}</p>
        <p className="mb-5 mt-1 text-sm text-muted-foreground">{ended ? `per ${period}` : setup ? `First payment: one ${period} plus ${fmtMoney(Number(sub.setup_fee), sub.currency)} set-up` : `for one ${period}`}</p>
        <Facts items={[["Plan", sub.subscription_plans?.name], ...(sub.renewal_date ? [[sub.status === "active" ? "Next payment" : "Was due", fmtDate(sub.renewal_date)] as [string, string]] : [])]} />
      </Panel>
      {!ended && <Panel title="Pay by bank transfer" description={bank.account_number ? "Transfer the amount, then send the slip below." : undefined}>
        {bank.account_number ? <dl className="grid gap-4 text-sm">
          {bank.bank_name && <div><dt className="text-muted-foreground">Bank</dt><dd className="font-medium">{bank.bank_name}</dd></div>}
          {bank.account_name && <div><dt className="text-muted-foreground">Account name</dt><dd className="font-medium">{bank.account_name}</dd></div>}
          <div className="flex flex-wrap items-end justify-between gap-3"><div><dt className="text-muted-foreground">Account number</dt><dd className="break-all text-xl font-semibold tabular-nums">{bank.account_number}</dd></div><CopyValue value={bank.account_number} label="account number" /></div>
          {bank.notes && <p className="whitespace-pre-line border-t pt-4">{bank.notes}</p>}
        </dl> : <p className="text-sm text-muted-foreground">Ask OceanX for the bank details before you transfer.</p>}
      </Panel>}
      {!ended && <Panel title={waiting ? "We are checking your slip" : "Send your slip"} className="lg:col-span-2" description={waiting ? "You do not need to do anything. This page changes as soon as OceanX has confirmed the money." : undefined}>{waiting ? <Status value="pending" label="Waiting for OceanX" /> : <PaySlip subscription={sub.id} amount={due} currency={sub.currency} today={today()} />}</Panel>}
      <Panel title="Payment history" className="lg:col-span-2">{payments.length ? <ul className="-my-4 divide-y">{payments.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4 text-sm">
          <div><p className="font-medium">{fmtMoney(Number(p.amount), p.currency)}</p><p className="text-muted-foreground">{fmtDate(p.payment_date)}{p.covers_to ? `, paid until ${fmtDate(p.covers_to)}` : ""}</p>{p.status === "rejected" && p.rejection_reason && <p className="mt-1">Not accepted: {p.rejection_reason}</p>}</div>
          <div className="flex items-center gap-4">{slips.get(p.id) && <a href={slips.get(p.id)!} target="_blank" rel="noreferrer" className="underline underline-offset-4">View slip</a>}<Status value={p.status} label={p.status === "pending" ? "Being checked" : p.status === "verified" ? "Confirmed" : "Not accepted"} /></div>
        </li>))}</ul> : <p className="text-sm text-muted-foreground">No payments yet.</p>}</Panel>
    </div>
  );
}
