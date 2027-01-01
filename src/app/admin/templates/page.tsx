import type { Metadata } from "next";
import Link from "next/link";
import { Thumb } from "@/components/admin/content-editor";
import { industryOptions } from "@/components/admin/fields";
import { FormDialog } from "@/components/app/form";
import { Empty, PageHeader, Status } from "@/components/app/ui";
import { industryLabel } from "@/lib/site/collections";
import { createTemplate } from "@/server/actions/websites";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Templates" };
export default async function Templates() {
  const { supabase } = await requireAdmin();
  const templates = check(await supabase.from("templates").select("*, websites(is_demo), template_versions!templates_current_version_fk(version)").order("status").order("position").order("name"));
  return (
    <>
      <PageHeader title="Templates" description="Customer websites copy a template when they are created, so later changes here never alter them.">{templates.length > 0 && <FormDialog trigger="New template" title="New template" description="Starts as a copy of an existing one. Create a demo from it, change the design, then save a new version." schema="newTemplate" fields={[{ name: "source", label: "Copy from", type: "select", options: templates.map((t) => ({ value: t.id, label: t.name })) }, { name: "industry", label: "Industry", type: "select", options: industryOptions }, { name: "name", label: "Name" }, { name: "slug", label: "Short name", slugFrom: "name" }, { name: "description", label: "Description", type: "textarea" }]} submitLabel="Create template" action={createTemplate} />}</PageHeader>
      {templates.length === 0 ? <Empty title="No templates yet">Templates are added with the database migrations.</Empty> : <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{templates.map((t) => { const used = t.websites.filter((w) => !w.is_demo).length; return <li key={t.id}><Link href={`/admin/templates/${t.id}`} className="group block"><Thumb src={t.preview_image_url ?? ""} className="aspect-[16/10] w-full rounded-xl" /><span className="mt-3 flex items-start justify-between gap-3"><strong className="group-hover:underline">{t.name}</strong><Status value={t.status} /></span><span className="text-sm text-muted-foreground">{industryLabel(t.industry)}, version {t.template_versions?.version}, {used} customer {used === 1 ? "website" : "websites"}</span></Link></li>; })}</ul>}
    </>
  );
}
