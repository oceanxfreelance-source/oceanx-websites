import type { Metadata } from "next";
import Link from "next/link";
import { filterOf, statusOptions, websiteFields } from "@/components/admin/fields";
import { FormDialog } from "@/components/app/form";
import { DataTable, Empty, PageHeader, Status } from "@/components/app/ui";
import { fmtDate, readList, search, type SearchParams } from "@/lib/list";
import { createWebsite } from "@/server/actions/websites";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Websites" };
export default async function Websites({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const list = await readList(searchParams, { sorts: ["created_at", "name"], filters: { status: statusOptions.website, type: ["customer", "demo"] } });
  let query = supabase.from("websites").select("id, name, slug, status, is_demo, created_at, customers(id, business_name), templates(name), domains(hostname, is_primary, status)", { count: "exact" }).order(list.sort, { ascending: list.dir === "asc" }).range(list.from, list.to);
  if (list.q) query = query.or(search(list.q, ["name", "slug"]));
  if (list.filters.status) query = query.eq("status", list.filters.status as "draft");
  if (list.filters.type) query = query.eq("is_demo", list.filters.type === "demo");
  const [result, customers, templates] = await Promise.all([query, supabase.from("customers").select("id, business_name").eq("status", "active").order("business_name").limit(1000), supabase.from("templates").select("id, name").eq("status", "active").order("position")]);
  const options = check(customers).map((c) => ({ value: c.id, label: c.business_name }));
  return (
    <>
      <PageHeader title="Websites">{options.length > 0 && <FormDialog trigger="Create website" title="Create website" description="Starts from a template. Sample content must be replaced before it can go live." schema="website" fields={websiteFields(options, check(templates).map((t) => ({ value: t.id, label: t.name })))} submitLabel="Create website" action={createWebsite} />}</PageHeader>
      <DataTable rows={check(result)} count={result.count ?? 0} list={list} path="/admin/websites" search="Search name or address" filters={[filterOf("Status", statusOptions.website), filterOf("Type", ["customer", "demo"], "type")]} empty={<Empty title="No websites yet">Add a customer first, then create their website.</Empty>}
        columns={[
          { key: "name", label: "Website", sort: "name", cell: (w) => <><Link href={`/admin/websites/${w.id}`} className="font-medium hover:underline">{w.name}</Link><p className="text-muted-foreground">{w.domains.find((d) => d.is_primary)?.hostname ?? w.slug}</p></> },
          { key: "customer", label: "Customer", cell: (w) => w.customers ? <Link href={`/admin/customers/${w.customers.id}`} className="hover:underline">{w.customers.business_name}</Link> : <span className="text-muted-foreground">OceanX demo</span> },
          { key: "template", label: "Template", cell: (w) => w.templates?.name }, { key: "status", label: "Status", cell: (w) => <Status value={w.status} /> }, { key: "created", label: "Created", sort: "created_at", cell: (w) => fmtDate(w.created_at) },
        ]} />
    </>
  );
}
