import type { Metadata } from "next";
import Link from "next/link";
import { filterOf, statusOptions } from "@/components/admin/fields";
import { DataTable, Empty, PageHeader, Status } from "@/components/app/ui";
import { fmtDateTime, readList, search, type SearchParams } from "@/lib/list";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Enquiries" };
export default async function Enquiries({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const list = await readList(searchParams, { sorts: ["created_at", "name"], filters: { status: statusOptions.enquiry, source: ["oceanx", "customer_websites"] } });
  let query = supabase.from("enquiries").select("*, templates(name), websites(name)", { count: "exact" }).order(list.sort, { ascending: list.dir === "asc" }).range(list.from, list.to);
  query = list.filters.source === "customer_websites" ? query.not("website_id", "is", null) : query.is("website_id", null);
  if (list.q) query = query.or(search(list.q, ["name", "business_name", "email", "phone", "message"]));
  if (list.filters.status) query = query.eq("status", list.filters.status as "new");
  const result = await query;
  return (
    <>
      <PageHeader title="Enquiries" description="People asking OceanX for a website. Use the source filter to see messages sent through customer websites." />
      <DataTable rows={check(result)} count={result.count ?? 0} list={list} path="/admin/enquiries" search="Search name, business or message" filters={[filterOf("Status", statusOptions.enquiry), { name: "source", label: "Source", options: [{ value: "oceanx", label: "OceanX" }, { value: "customer_websites", label: "Customer websites" }] }]} empty={<Empty title="No enquiries yet">Messages from the contact form and demo websites appear here.</Empty>}
        columns={[
          { key: "name", label: "From", sort: "name", cell: (e) => <><Link href={`/admin/enquiries/${e.id}`} className="font-medium hover:underline">{e.name}</Link><p className="text-muted-foreground">{e.business_name ?? e.websites?.name}</p></> }, { key: "contact", label: "Contact", cell: (e) => <>{e.phone}<p className="text-muted-foreground">{e.email}</p></> },
          { key: "message", label: "Message", cell: (e) => <span className="line-clamp-2 max-w-sm whitespace-normal">{e.message}</span> }, { key: "template", label: "Interested in", cell: (e) => e.templates?.name }, { key: "status", label: "Status", cell: (e) => <Status value={e.status} /> }, { key: "date", label: "Received", sort: "created_at", cell: (e) => fmtDateTime(e.created_at) },
        ]} />
    </>
  );
}
