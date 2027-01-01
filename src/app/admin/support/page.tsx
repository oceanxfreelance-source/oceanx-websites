import type { Metadata } from "next";
import Link from "next/link";
import { filterOf, statusOptions } from "@/components/admin/fields";
import { DataTable, Empty, PageHeader, Status } from "@/components/app/ui";
import { fmtDate, readList, search, type SearchParams } from "@/lib/list";
import { humanize } from "@/lib/schemas";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Support" };
export default async function Support({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const list = await readList(searchParams, { sorts: ["updated_at", "created_at", "priority"], filters: { status: statusOptions.ticket, priority: statusOptions.priority } });
  let query = supabase.from("support_tickets").select("*, customers(business_name)", { count: "exact" }).order(list.sort, { ascending: list.dir === "asc" }).range(list.from, list.to);
  if (list.q) query = query.or(search(list.q, ["subject"]));
  if (list.filters.status) query = query.eq("status", list.filters.status as "open");
  if (list.filters.priority) query = query.eq("priority", list.filters.priority as "low");
  const result = await query;
  return (
    <>
      <PageHeader title="Support" />
      <DataTable rows={check(result)} count={result.count ?? 0} list={list} path="/admin/support" search="Search subject" filters={[filterOf("Status", statusOptions.ticket), filterOf("Priority", statusOptions.priority, "priority")]} empty={<Empty title="No support tickets yet">Customers will open these from their own dashboard.</Empty>}
        columns={[
          { key: "subject", label: "Subject", cell: (t) => <><Link href={`/admin/support/${t.id}`} className="font-medium hover:underline">{t.subject}</Link><p className="text-muted-foreground">#{t.number}, {humanize(t.category)}</p></> }, { key: "customer", label: "Customer", cell: (t) => t.customers?.business_name },
          { key: "status", label: "Status", cell: (t) => <Status value={t.status} /> }, { key: "priority", label: "Priority", sort: "priority", cell: (t) => <Status value={t.priority} /> }, { key: "updated", label: "Updated", sort: "updated_at", cell: (t) => fmtDate(t.updated_at) },
        ]} />
    </>
  );
}
