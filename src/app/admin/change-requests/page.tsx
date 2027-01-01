import type { Metadata } from "next";
import Link from "next/link";
import { filterOf, statusOptions } from "@/components/admin/fields";
import { DataTable, Empty, PageHeader, Status } from "@/components/app/ui";
import { fmtDate, readList, search, type SearchParams } from "@/lib/list";
import { humanize } from "@/lib/schemas";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Change requests" };
export default async function ChangeRequests({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const list = await readList(searchParams, { sorts: ["created_at", "updated_at"], filters: { status: statusOptions.request } });
  let query = supabase.from("change_requests").select("*, customers(business_name), websites(name)", { count: "exact" }).order(list.sort, { ascending: list.dir === "asc" }).range(list.from, list.to);
  if (list.q) query = query.or(search(list.q, ["title", "description"]));
  if (list.filters.status) query = query.eq("status", list.filters.status as "submitted");
  const result = await query;
  return (
    <>
      <PageHeader title="Change requests" />
      <DataTable rows={check(result)} count={result.count ?? 0} list={list} path="/admin/change-requests" search="Search requests" filters={[filterOf("Status", statusOptions.request)]} empty={<Empty title="No change requests yet">Customers will send these from their own dashboard.</Empty>}
        columns={[
          { key: "title", label: "Request", cell: (r) => <><Link href={`/admin/change-requests/${r.id}`} className="font-medium hover:underline">{r.title}</Link><p className="text-muted-foreground">#{r.number}, {humanize(r.category)}</p></> }, { key: "customer", label: "Customer", cell: (r) => <>{r.customers?.business_name}<p className="text-muted-foreground">{r.websites?.name}</p></> },
          { key: "status", label: "Status", cell: (r) => <Status value={r.status} /> }, { key: "created", label: "Sent", sort: "created_at", cell: (r) => fmtDate(r.created_at) }, { key: "updated", label: "Updated", sort: "updated_at", cell: (r) => fmtDate(r.updated_at) },
        ]} />
    </>
  );
}
