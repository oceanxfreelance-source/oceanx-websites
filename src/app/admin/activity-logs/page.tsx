import type { Metadata } from "next";
import Link from "next/link";
import { filterOf } from "@/components/admin/fields";
import { DataTable, Empty, PageHeader } from "@/components/app/ui";
import { fmtDateTime, readList, search, type SearchParams } from "@/lib/list";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Activity log" };
const TYPES = ["customer", "website", "domain", "template", "subscription", "payment", "plan", "enquiry", "change_request", "support_ticket", "profile", "settings", "billing"];
export default async function ActivityLogs({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const list = await readList(searchParams, { sorts: ["created_at"], filters: { type: TYPES } });
  let query = supabase.from("activity_logs").select("*, customers(id, business_name)", { count: "exact" }).order("created_at", { ascending: list.dir === "asc" }).range(list.from, list.to);
  if (list.q) query = query.or(search(list.q, ["summary", "actor_label"]));
  if (list.filters.type) query = query.eq("entity_type", list.filters.type);
  const result = await query;
  return (
    <>
      <PageHeader title="Activity log" description="A permanent record. Entries cannot be edited or deleted." />
      <DataTable rows={check(result)} count={result.count ?? 0} list={list} path="/admin/activity-logs" search="Search activity or person" filters={[filterOf("Type", TYPES, "type")]} empty={<Empty title="Nothing recorded yet" />}
        columns={[{ key: "when", label: "When", sort: "created_at", cell: (l) => fmtDateTime(l.created_at) }, { key: "what", label: "What happened", cell: (l) => <span className="block max-w-lg whitespace-normal">{l.summary}</span> }, { key: "who", label: "By", cell: (l) => l.actor_label }, { key: "customer", label: "Customer", cell: (l) => l.customers && <Link href={`/admin/customers/${l.customers.id}`} className="hover:underline">{l.customers.business_name}</Link> }]} />
    </>
  );
}
