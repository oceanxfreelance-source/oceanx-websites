import type { Metadata } from "next";
import Link from "next/link";
import { customerFields, filterOf, industryOptions } from "@/components/admin/fields";
import { FormDialog } from "@/components/app/form";
import { DataTable, Empty, PageHeader, Status } from "@/components/app/ui";
import { fmtDate, readList, search, type SearchParams } from "@/lib/list";
import { industryLabel, INDUSTRIES } from "@/lib/site/collections";
import { createCustomer } from "@/server/actions/customers";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Customers" };
export default async function Customers({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const list = await readList(searchParams, { sorts: ["created_at", "business_name"], filters: { status: ["active", "suspended"], industry: Object.keys(INDUSTRIES) } });
  let query = supabase.from("customers").select("*, websites(count)", { count: "exact" }).order(list.sort, { ascending: list.dir === "asc" }).range(list.from, list.to);
  if (list.q) query = query.or(search(list.q, ["business_name", "full_name", "email", "phone"]));
  if (list.filters.status) query = query.eq("status", list.filters.status as "active");
  if (list.filters.industry) query = query.eq("industry", list.filters.industry);
  const result = await query;
  const add = <FormDialog trigger="Add customer" title="Add customer" schema="customer" fields={customerFields} values={{ country: "Maldives" }} submitLabel="Add customer" action={createCustomer.bind(null, null)} />;
  return (
    <>
      <PageHeader title="Customers">{add}</PageHeader>
      <DataTable rows={check(result)} count={result.count ?? 0} list={list} path="/admin/customers" search="Search name, email or phone" filters={[filterOf("Status", ["active", "suspended"]), { name: "industry", label: "Industry", options: industryOptions }]}
        empty={<Empty title="No customers yet">Add your first customer, then create their website.</Empty>}
        columns={[
          { key: "name", label: "Business", sort: "business_name", cell: (c) => <><Link href={`/admin/customers/${c.id}`} className="font-medium hover:underline">{c.business_name}</Link><p className="text-muted-foreground">{c.full_name}</p></> },
          { key: "contact", label: "Contact", cell: (c) => <>{c.email}<p className="text-muted-foreground">{c.phone}</p></> },
          { key: "industry", label: "Industry", cell: (c) => industryLabel(c.industry) }, { key: "sites", label: "Websites", cell: (c) => c.websites[0]?.count ?? 0 },
          { key: "status", label: "Status", cell: (c) => <Status value={c.status} /> }, { key: "added", label: "Added", sort: "created_at", cell: (c) => fmtDate(c.created_at) },
        ]} />
    </>
  );
}
