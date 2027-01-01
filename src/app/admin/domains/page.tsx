import type { Metadata } from "next";
import Link from "next/link";
import { DomainNotice } from "@/components/admin/domain-list";
import { filterOf, statusOptions } from "@/components/admin/fields";
import { ActionButton } from "@/components/app/action-button";
import { DataTable, Empty, PageHeader, Status } from "@/components/app/ui";
import { fmtDateTime, readList, search, type SearchParams } from "@/lib/list";
import { verifyDomain } from "@/server/actions/websites";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";
import { isDomainApiConfigured } from "@/server/vercel";

export const metadata: Metadata = { title: "Domains" };
export default async function Domains({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const list = await readList(searchParams, { sorts: ["created_at", "hostname", "last_checked_at"], filters: { status: statusOptions.domain } });
  let query = supabase.from("domains").select("*, websites(id, name)", { count: "exact" }).order(list.sort, { ascending: list.dir === "asc" }).range(list.from, list.to);
  if (list.q) query = query.or(search(list.q, ["hostname"]));
  if (list.filters.status) query = query.eq("status", list.filters.status as "active");
  const result = await query;
  const configured = isDomainApiConfigured();
  return (
    <>
      <PageHeader title="Domains" description="Add a domain from the website it belongs to." />
      {!configured && <DomainNotice />}
      <DataTable rows={check(result)} count={result.count ?? 0} list={list} path="/admin/domains" search="Search domain" filters={[filterOf("Status", statusOptions.domain)]} empty={<Empty title="No domains yet">Open a website and choose Domain to connect one.</Empty>}
        columns={[
          { key: "host", label: "Domain", sort: "hostname", cell: (d) => <Link href={`/admin/websites/${d.websites?.id}?tab=domain`} className="font-medium hover:underline">{d.hostname}</Link> }, { key: "site", label: "Website", cell: (d) => d.websites?.name },
          { key: "status", label: "Status", cell: (d) => <Status value={d.status} /> }, { key: "ssl", label: "Certificate", cell: (d) => <Status value={d.ssl_status} /> }, { key: "checked", label: "Last checked", sort: "last_checked_at", cell: (d) => fmtDateTime(d.last_checked_at) || "Never" },
          { key: "action", label: "", cell: (d) => <ActionButton size="sm" variant="outline" disabled={!configured} action={verifyDomain.bind(null, d.id)}>Check now</ActionButton> },
        ]} />
    </>
  );
}
