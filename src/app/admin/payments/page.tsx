import type { Metadata } from "next";
import Link from "next/link";
import { filterOf, statusOptions } from "@/components/admin/fields";
import { DataTable, Empty, PageHeader, Status } from "@/components/app/ui";
import { fmtDate, fmtMoney, readList, search, type SearchParams } from "@/lib/list";
import { humanize } from "@/lib/schemas";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Payments" };
const METHODS = ["bank_transfer", "cash", "card", "other"];
export default async function Payments({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const list = await readList(searchParams, { sorts: ["created_at", "payment_date", "amount"], filters: { status: statusOptions.payment, method: METHODS } });
  let query = supabase.from("payments").select("*, customers(business_name)", { count: "exact" }).order(list.sort, { ascending: list.dir === "asc" }).range(list.from, list.to);
  if (list.q) query = /^\d{1,15}$/.test(list.q) ? query.or(`number.eq.${list.q},reference.ilike.%${list.q}%`) : query.or(search(list.q, ["reference"]));
  if (list.filters.status) query = query.eq("status", list.filters.status as "pending");
  if (list.filters.method) query = query.eq("method", list.filters.method);
  const result = await query;
  return (
    <>
      <PageHeader title="Payments" description="A subscription only starts or renews after you verify the payment." />
      <DataTable rows={check(result)} count={result.count ?? 0} list={list} path="/admin/payments" search="Search number or reference" filters={[filterOf("Status", statusOptions.payment), filterOf("Method", METHODS, "method")]} empty={<Empty title="No payments yet">Record a payment from the customer&apos;s subscription.</Empty>}
        columns={[
          { key: "no", label: "Payment", cell: (p) => <><Link href={`/admin/payments/${p.id}`} className="font-medium hover:underline">#{p.number}</Link><p className="text-muted-foreground">{p.reference}</p></> }, { key: "customer", label: "Customer", cell: (p) => p.customers?.business_name },
          { key: "amount", label: "Amount", sort: "amount", cell: (p) => fmtMoney(p.amount, p.currency) }, { key: "method", label: "Method", cell: (p) => humanize(p.method) }, { key: "date", label: "Date", sort: "payment_date", cell: (p) => fmtDate(p.payment_date) }, { key: "status", label: "Status", cell: (p) => <Status value={p.status} /> },
        ]} />
    </>
  );
}
