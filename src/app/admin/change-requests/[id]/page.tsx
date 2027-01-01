import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Attachment } from "@/components/admin/attachment";
import { statusOptions } from "@/components/admin/fields";
import { SchemaForm } from "@/components/app/form";
import { Facts, PageHeader, Panel, Status, Timeline } from "@/components/app/ui";
import { fmtDateTime } from "@/lib/list";
import { humanize, toOptions } from "@/lib/schemas";
import { updateChangeRequest } from "@/server/actions/operations";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Change request" };
export default async function ChangeRequest({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: r } = /^[0-9a-f-]{36}$/.test(id) ? await supabase.from("change_requests").select("*, customers(id, business_name), websites(id, name)").eq("id", id).maybeSingle() : { data: null };
  if (!r) notFound();
  const logs = check(await supabase.from("activity_logs").select("id, summary, message, actor_label, created_at").eq("entity_type", "change_request").eq("entity_id", id).order("created_at", { ascending: false }));
  return (
    <>
      <PageHeader title={r.title} back={{ href: "/admin/change-requests", label: "Change requests" }} description={<Status value={r.status} />} />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="grid gap-6 lg:col-span-2"><Panel title="Request"><p className="whitespace-pre-line">{r.description}</p><Attachment db={supabase} path={r.attachment_path} /></Panel><Panel title="History"><Timeline logs={logs} /></Panel></div>
        <div className="grid gap-6"><Panel title="Details"><Facts items={[["Number", `#${r.number}`], ["Type", humanize(r.category)], ["Customer", <Link key="c" href={`/admin/customers/${r.customers?.id}`} className="underline underline-offset-4">{r.customers?.business_name}</Link>], ["Website", <Link key="w" href={`/admin/websites/${r.websites?.id}?tab=content`} className="underline underline-offset-4">{r.websites?.name}</Link>], ["Sent", fmtDateTime(r.created_at)], ["Completed", fmtDateTime(r.completed_at) || "Not yet"]]} /></Panel>
          <Panel title="Update the customer"><SchemaForm key={r.updated_at} schema="requestUpdate" fields={[{ name: "status", label: "Status", type: "select", options: toOptions(statusOptions.request), wide: true }, { name: "message", label: "Message", type: "textarea", hint: "The customer can read this" }]} values={{ status: r.status }} submitLabel="Update request" action={updateChangeRequest.bind(null, id)} /></Panel></div>
      </div>
    </>
  );
}
