import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { customerFields, statusOptions } from "@/components/admin/fields";
import { ActionButton } from "@/components/app/action-button";
import { FormDialog, SchemaForm } from "@/components/app/form";
import { Facts, PageHeader, Panel, Status } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/list";
import { humanize, toOptions } from "@/lib/schemas";
import { industryLabel } from "@/lib/site/collections";
import { createCustomer, deleteEnquiry, updateEnquiry } from "@/server/actions/customers";
import { requireAdmin } from "@/server/auth";

export const metadata: Metadata = { title: "Enquiry" };
export default async function Enquiry({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: e } = /^[0-9a-f-]{36}$/.test(id) ? await supabase.from("enquiries").select("*, templates(name), websites(name)").eq("id", id).maybeSingle() : { data: null };
  if (!e) notFound();
  const wa = (e.phone ?? "").replace(/\D/g, "");
  const details = Object.entries((e.details ?? {}) as Record<string, unknown>).filter(([, v]) => v).map(([k, v]): [string, string] => [humanize(k), String(v)]);
  return (
    <>
      <PageHeader title={e.name} back={{ href: "/admin/enquiries", label: "Enquiries" }} description={<Status value={e.status} />}>
        {wa.length >= 9 && <Button asChild variant="outline"><a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">WhatsApp</a></Button>}{e.email && <Button asChild variant="outline"><a href={`mailto:${e.email}`}>Email</a></Button>}
        {!e.website_id && e.status !== "converted" && <FormDialog trigger="Make customer" title="Make this person a customer" schema="customer" fields={customerFields} values={{ business_name: e.business_name, full_name: e.name, email: e.email, phone: e.phone, whatsapp: e.phone, industry: e.industry ?? "other", country: "Maldives" }} submitLabel="Create customer" action={createCustomer.bind(null, e.id)} />}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Panel title="Message" className="lg:col-span-2"><p className="whitespace-pre-line">{e.message || "No message."}</p></Panel>
        <div className="grid gap-6"><Panel title="Details"><Facts items={[["Phone", e.phone], ["Email", e.email], ...(e.website_id ? [["Sent through", e.websites?.name] as [string, string]] : [["Business", e.business_name], ["Industry", e.industry && industryLabel(e.industry)], ["Interested in", e.templates?.name]] as [string, string][]), ...details, ["Received", fmtDateTime(e.created_at)]]} /></Panel>
          <Panel title="Follow up"><SchemaForm key={e.status} schema="enquiryStatus" fields={[{ name: "status", label: "Status", type: "select", options: toOptions(statusOptions.enquiry), wide: true }]} values={e} submitLabel="Update" action={updateEnquiry.bind(null, e.id)} /><ActionButton variant="ghost" size="sm" className="mt-4" action={deleteEnquiry.bind(null, e.id)} confirm={{ title: "Delete this enquiry?", description: "Use this for spam. It cannot be undone.", label: "Delete enquiry" }}>Delete enquiry</ActionButton></Panel></div>
      </div>
    </>
  );
}
