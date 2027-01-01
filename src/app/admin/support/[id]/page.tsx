import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Attachment } from "@/components/admin/attachment";
import { statusOptions } from "@/components/admin/fields";
import { SchemaForm } from "@/components/app/form";
import { Facts, PageHeader, Panel, Status } from "@/components/app/ui";
import { fmtDateTime } from "@/lib/list";
import { humanize, toOptions } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { replyTicket, updateTicket } from "@/server/actions/operations";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Support ticket" };
export default async function Ticket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: t } = /^[0-9a-f-]{36}$/.test(id) ? await supabase.from("support_tickets").select("*, customers(id, business_name)").eq("id", id).maybeSingle() : { data: null };
  if (!t) notFound();
  const messages = check(await supabase.from("support_messages").select("*, profiles(full_name, email)").eq("ticket_id", id).order("created_at"));
  return (
    <>
      <PageHeader title={t.subject} back={{ href: "/admin/support", label: "Support" }} description={<Status value={t.status} />} />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="grid gap-4 lg:col-span-2">{messages.map((m) => <article key={m.id} className={cn("max-w-[46rem] rounded-xl p-5", m.from_staff ? "ml-6 bg-accent sm:ml-16" : "mr-6 border sm:mr-16")}><p className="text-sm text-muted-foreground">{m.from_staff ? m.profiles?.full_name || "OceanX" : t.customers?.business_name}, {fmtDateTime(m.created_at)}</p><p className="mt-2 whitespace-pre-line">{m.body}</p><Attachment db={supabase} path={m.attachment_path} /></article>)}
          {t.status === "closed" ? <p className="text-sm text-muted-foreground">This ticket is closed. Reopen it to reply.</p> : <Panel title="Reply"><SchemaForm key={messages.length} schema="ticketReply" fields={[{ name: "body", label: "Message", type: "textarea" }]} submitLabel="Send reply" action={replyTicket.bind(null, id)} /></Panel>}</div>
        <div className="grid gap-6"><Panel title="Details"><Facts items={[["Number", `#${t.number}`], ["Type", humanize(t.category)], ["Customer", <Link key="c" href={`/admin/customers/${t.customers?.id}`} className="underline underline-offset-4">{t.customers?.business_name}</Link>], ["Opened", fmtDateTime(t.created_at)]]} /></Panel><Panel title="Manage"><SchemaForm key={t.updated_at} schema="ticketUpdate" fields={[{ name: "status", label: "Status", type: "select", options: toOptions(statusOptions.ticket) }, { name: "priority", label: "Priority", type: "select", options: toOptions(statusOptions.priority) }]} values={t} submitLabel="Update ticket" action={updateTicket.bind(null, id)} /></Panel></div>
      </div>
    </>
  );
}
