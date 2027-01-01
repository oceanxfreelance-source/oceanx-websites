import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Thumb } from "@/components/admin/content-editor";
import { industryOptions } from "@/components/admin/fields";
import { ActionButton } from "@/components/app/action-button";
import { FormDialog, SchemaForm } from "@/components/app/form";
import { PageHeader, Panel, Status } from "@/components/app/ui";
import { fmtDateTime } from "@/lib/list";
import { createDemo, saveTemplateVersion, setTemplateStatus, updateTemplate } from "@/server/actions/websites";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";

export const metadata: Metadata = { title: "Template" };
export default async function Template({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: t } = /^[0-9a-f-]{36}$/.test(id) ? await supabase.from("templates").select("*").eq("id", id).maybeSingle() : { data: null };
  if (!t) notFound();
  const [versions, demos] = await Promise.all([supabase.from("template_versions").select("id, version, changelog, created_at").eq("template_id", id).order("version", { ascending: false }), supabase.from("websites").select("id, name, status").eq("template_id", id).eq("is_demo", true).order("created_at")]);
  return (
    <>
      <PageHeader title={t.name} back={{ href: "/admin/templates", label: "Templates" }} description={<Status value={t.status} />}>
        {t.status !== "active" && <ActionButton action={setTemplateStatus.bind(null, id, "active")}>Make available</ActionButton>}
        {t.status !== "archived" && <ActionButton variant="outline" action={setTemplateStatus.bind(null, id, "archived")} confirm={{ title: `Archive ${t.name}?`, description: "It can no longer be used for new websites. Existing websites keep working.", label: "Archive template" }}>Archive</ActionButton>}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="grid gap-6 lg:col-span-2">
          <Panel title="Demo websites" description="To change this template, edit its demo and then save it as a new version." actions={<ActionButton size="sm" variant="outline" action={createDemo.bind(null, id)}>Create demo</ActionButton>}>{check(demos).length ? <ul className="-my-2 divide-y text-sm">{check(demos).map((d) => <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><Link href={`/admin/websites/${d.id}`} className="font-medium hover:underline">{d.name}</Link><div className="flex items-center gap-3"><Status value={d.status} /><FormDialog trigger="Save as new version" size="sm" title="Save as new template version" description="New websites will use this version. Publish any content changes on the demo first; drafts are not included." schema="templateVersion" fields={[{ name: "changelog", label: "What changed", wide: true }]} submitLabel="Save version" action={saveTemplateVersion.bind(null, d.id)} /></div></li>)}</ul> : <p className="text-sm text-muted-foreground">No demo yet.</p>}</Panel>
          <Panel title="Details"><SchemaForm schema="template" fields={[{ name: "name", label: "Name" }, { name: "slug", label: "Short name" }, { name: "industry", label: "Industry", type: "select", options: industryOptions }, { name: "description", label: "Description", type: "textarea" }]} values={t} action={updateTemplate.bind(null, id)} /></Panel>
        </div>
        <div className="grid gap-6"><Thumb src={t.preview_image_url ?? ""} className="aspect-[16/10] w-full rounded-xl" /><Panel title="Versions"><ol className="grid gap-4 text-sm">{check(versions).map((v) => <li key={v.id}><p className="font-medium">Version {v.version}{v.id === t.current_version_id && " (in use)"}</p><p>{v.changelog}</p><p className="text-muted-foreground">{fmtDateTime(v.created_at)}</p></li>)}</ol></Panel></div>
      </div>
    </>
  );
}
