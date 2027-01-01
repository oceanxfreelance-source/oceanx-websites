import { ArrowDown, ArrowUp, CheckCircle2, CircleDashed, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CollectionEditor, PhotoUploader, Thumb, type Row } from "@/components/admin/content-editor";
import { pageFields, sectionFields, sectionLabel, themeFields } from "@/components/admin/design-fields";
import { DomainList } from "@/components/admin/domain-list";
import { subscriptionFields } from "@/components/admin/fields";
import { PreviewFrame } from "@/components/admin/preview-frame";
import { ActionButton } from "@/components/app/action-button";
import { FormDialog, SchemaForm } from "@/components/app/form";
import { Empty, Facts, PageHeader, Panel, Status, Tabs, Timeline } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { demoUrl, platformSiteUrl, ROOT_DOMAIN, WILDCARD_ENABLED } from "@/lib/env";
import { fmtDate, fmtMoney, type SearchParams } from "@/lib/list";
import { toOptions } from "@/lib/schemas";
import { COLLECTION_MAP, COLLECTIONS, type ContentData } from "@/lib/site/collections";
import type { SectionSettings, TemplateConfig } from "@/lib/site/types";
import { createSubscription } from "@/server/actions/billing";
import * as act from "@/server/actions/websites";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";
import { isDomainApiConfigured } from "@/server/vercel";

export const metadata: Metadata = { title: "Website" };
const TABS: [string, string][] = [["overview", "Overview"], ["content", "Content"], ["pages", "Pages"], ["design", "Design"], ["photos", "Photos"], ["domain", "Domain"], ["preview", "Preview"]];
type Db = Awaited<ReturnType<typeof requireAdmin>>["supabase"];

async function load(db: Db, id: string) {
  const { data } = await db.from("websites").select("*, customers(id, business_name, status), templates(id, name), template_versions(version, config), domains(*)").eq("id", id).maybeSingle();
  return data;
}
type Site = NonNullable<Awaited<ReturnType<typeof load>>>;

export default async function Website({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { supabase } = await requireAdmin();
  const site = /^[0-9a-f-]{36}$/.test(id) ? await load(supabase, id) : null;
  if (!site) notFound();
  const tab = TABS.find(([k]) => k === query.tab)?.[0] ?? "overview";
  const { count } = await supabase.from("website_content").select("id", { count: "exact", head: true }).eq("website_id", id).or("draft.not.is.null,draft_position.not.is.null,draft_deleted.is.true");
  const main = site.domains.find((d) => d.is_primary && d.status === "active") ?? site.domains.find((d) => d.status === "active");
  const url = site.status !== "published" ? null : main ? `https://${main.hostname}` : site.is_demo ? demoUrl(site.slug) : WILDCARD_ENABLED || ROOT_DOMAIN === "localhost" ? platformSiteUrl(site.slug) : null;
  const Body = { overview: Overview, content: Content, pages: Pages, design: Design, photos: Photos, domain: Domain, preview: Preview }[tab]!;
  return (
    <>
      <PageHeader title={site.name} back={{ href: "/admin/websites", label: "Websites" }} description={<span className="flex flex-wrap items-center gap-3"><Status value={site.status} />{site.customers ? <Link href={`/admin/customers/${site.customers.id}`} className="underline underline-offset-4">{site.customers.business_name}</Link> : "OceanX demo"}</span>}>
        {url && <Button asChild variant="outline"><a href={url} target="_blank">Visit website</a></Button>}
        {site.status === "suspended" || site.status === "archived" ? <ActionButton action={act.restoreWebsite.bind(null, id)}>Restore</ActionButton> : site.status !== "published" && <ActionButton action={act.publishWebsite.bind(null, id)}>Publish website</ActionButton>}
      </PageHeader>
      {Boolean(count) && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-accent px-5 py-3.5 text-sm"><p><strong>{count} unpublished content {count === 1 ? "change" : "changes"}.</strong> Visitors still see the previous version.</p><div className="flex gap-2"><ActionButton size="sm" variant="ghost" action={act.discardContent.bind(null, id)} confirm={{ title: "Discard all unpublished changes?", description: "This cannot be undone. Published content stays as it is.", label: "Discard changes" }}>Discard</ActionButton><ActionButton size="sm" action={act.publishContent.bind(null, id)}>Publish changes</ActionButton></div></div>}
      <Tabs base={`/admin/websites/${id}`} current={tab} tabs={TABS} />
      <Body site={site} db={supabase} />
    </>
  );
}
type Props = { site: Site; db: Db };

async function Overview({ site, db }: Props) {
  const id = site.id;
  const seo = site.seo as Record<string, string>;
  const [checklist, subs, plans, logs, templates, stats] = await Promise.all([
    db.rpc("publish_checklist", { p_website: id }), db.from("subscriptions").select("*, subscription_plans(name)").eq("website_id", id).order("created_at", { ascending: false }),
    db.from("subscription_plans").select("id, name, monthly_price, currency").eq("is_active", true).order("position"), db.from("activity_logs").select("id, summary, message, actor_label, created_at").eq("website_id", id).order("created_at", { ascending: false }).limit(8),
    db.from("templates").select("id, name").eq("status", "active").order("position"), db.from("website_stats").select("event, count").eq("website_id", id),
  ]);
  const items = check(checklist) as { key: string; label: string; ok: boolean; hint: string }[];
  const live = check(subs).some((s) => !["cancelled", "expired"].includes(s.status));
  const total = (event: string) => check(stats).filter((s) => s.event === event).reduce((n, s) => n + s.count, 0);
  const editable = !["published", "suspended", "archived"].includes(site.status);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <div className="grid gap-6 lg:col-span-2">
        <Panel title={site.status === "published" ? "Launch checks" : "Before this can go live"}><ul className="grid gap-3.5 text-sm">{items.map((i) => <li key={i.key} className="flex gap-3">{i.ok ? <CheckCircle2 className="size-5 shrink-0 text-[#1c7a41]" aria-label="Done" /> : <CircleDashed className="size-5 shrink-0 text-muted-foreground" aria-label="Still needed" />}<div><p className="font-medium">{i.label}</p>{!i.ok && <p className="text-muted-foreground">{i.hint}</p>}</div></li>)}</ul></Panel>
        {!site.is_demo && <Panel title="Subscription" actions={!live && <FormDialog trigger="Add subscription" size="sm" title="Add subscription" description="It starts once the first payment is verified." schema="subscription" fields={subscriptionFields([{ value: id, label: site.name }], check(plans).map((p) => ({ value: p.id, label: `${p.name}, ${fmtMoney(p.monthly_price, p.currency)} a month` })))} values={{ website: id, cycle: "monthly", discount: 0 }} submitLabel="Add subscription" action={createSubscription} />}>{check(subs).length ? <ul className="-my-2 divide-y text-sm">{check(subs).map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><Link href={`/admin/subscriptions/${s.id}`} className="font-medium hover:underline">{s.subscription_plans?.name}</Link><p className="text-muted-foreground">{fmtMoney(s.price - s.discount, s.currency)} {s.billing_cycle}{s.renewal_date && `, renews ${fmtDate(s.renewal_date)}`}</p></div><Status value={s.status} /></li>)}</ul> : <p className="text-sm text-muted-foreground">No subscription yet.</p>}</Panel>}
        <Panel title="Website details"><SchemaForm schema="websiteDetails" fields={[{ name: "name", label: "Website name" }, { name: "slug", label: "OceanX address", hint: `${site.slug}.${ROOT_DOMAIN}` }, { name: "title", label: "Search result title", wide: true }, { name: "description", label: "Search result description", type: "textarea" }, ...(site.is_demo ? [] : [{ name: "allow_platform_address", label: "Allow launch on the OceanX address", type: "checkbox" as const, hint: "Use this when the customer has no domain of their own yet." }])]} values={{ name: site.name, slug: site.slug, title: seo.title, description: seo.description, allow_platform_address: site.allow_platform_address }} action={act.updateWebsite.bind(null, id)} /></Panel>
      </div>
      <div className="grid gap-6">
        <Panel title="Template"><Facts items={[["Design", <Link key="t" href={`/admin/templates/${site.template_id}`} className="underline underline-offset-4">{site.templates?.name}</Link>], ["Version", String(site.template_versions?.version)], ["Created", fmtDate(site.created_at)], ["Published", fmtDate(site.published_at) || "Not yet"]]} /><div className="mt-5"><FormDialog trigger="Change template" variant="outline" size="sm" title="Change template" description="Replaces the pages, sections and design with the template's current version. Existing content is kept. A live customer website goes back to review until you publish it again." schema="applyTemplate" fields={[{ name: "template", label: "Template", type: "select", options: check(templates).map((t) => ({ value: t.id, label: t.name })), wide: true }]} values={{ template: site.template_id }} submitLabel="Apply template" action={act.applyTemplate.bind(null, id)} /></div></Panel>
        {!site.is_demo && <Panel title="Visitors" description="Counted since launch"><Facts items={[["Page visits", String(total("visit"))], ["WhatsApp taps", String(total("whatsapp_click"))], ["Phone taps", String(total("phone_click"))], ["Email taps", String(total("email_click"))]]} /></Panel>}
        <Panel title="Status">{editable && <SchemaForm key={site.status} schema="websiteStatus" fields={[{ name: "status", label: "Progress", type: "select", options: toOptions(["draft", "setup_in_progress", "awaiting_customer", "awaiting_payment", "ready_for_review"]), wide: true }]} values={{ status: site.status }} submitLabel="Update" action={act.setWebsiteStatus.bind(null, id)} className="mb-5" />}<div className="flex flex-wrap gap-2">{site.status !== "suspended" && site.status !== "archived" && <ActionButton size="sm" variant="outline" action={act.suspendWebsite.bind(null, id)} confirm={{ title: "Take this website offline?", description: "Visitors will see a short notice. All content is kept.", label: "Take offline" }}>Take offline</ActionButton>}{site.status !== "archived" ? <ActionButton size="sm" variant="ghost" action={act.archiveWebsite.bind(null, id)} confirm={{ title: "Archive this website?", description: "It goes offline and leaves your active list. Nothing is deleted, and it can be restored.", label: "Archive website" }}>Archive</ActionButton> : <p className="text-sm text-muted-foreground">Archived. Restore it to continue working on it.</p>}</div></Panel>
        <Panel title="History"><Timeline logs={check(logs)} /></Panel>
      </div>
    </div>
  );
}

async function Content({ site, db }: Props) {
  const [content, sections, media] = await Promise.all([
    db.from("website_content").select("*").eq("website_id", site.id).order("position").order("created_at"), db.from("website_sections").select("settings").eq("website_id", site.id), db.from("website_media").select("id, url, filename").eq("website_id", site.id).order("created_at", { ascending: false }).limit(200),
  ]);
  const rows = check(content);
  // Only content this design can show, plus anything already stored.
  const used = new Set([...check(sections).map((s) => (s.settings as SectionSettings).collection), ...rows.map((r) => r.collection), "business", "hero", "contact", "hours", "social", "gallery"]);
  const shown = COLLECTIONS.filter((c) => used.has(c.key));
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[13rem_1fr]">
      <nav aria-label="Content types" className="flex gap-1 overflow-x-auto lg:sticky lg:top-20 lg:grid">{shown.map((c) => <a key={c.key} href={`#${c.key}`} className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm hover:bg-accent">{c.label}</a>)}</nav>
      <div className="grid min-w-0 grid-cols-1 gap-6">{shown.map((c) => <div key={c.key} id={c.key} className="min-w-0 scroll-mt-20"><CollectionEditor website={site.id} collection={COLLECTION_MAP.get(c.key)!} media={check(media)} editable={site.editable_fields.includes(c.key)} isDemo={site.is_demo} rows={rows.filter((r) => r.collection === c.key).toSorted((a, b) => (a.draft_position ?? a.position) - (b.draft_position ?? b.position)).map((r): Row => ({ id: r.id, data: (r.draft ?? r.data) as ContentData, isDraft: r.draft !== null, isNew: r.data === null, removing: r.draft_deleted, isSample: r.is_sample }))} /></div>)}</div>
    </div>
  );
}

async function Pages({ site, db }: Props) {
  const [pagesResult, sectionsResult] = await Promise.all([db.from("website_pages").select("*").eq("website_id", site.id).order("position"), db.from("website_sections").select("*").eq("website_id", site.id).order("position")]);
  const pages = check(pagesResult);
  const sections = check(sectionsResult);
  const fields = sectionFields(pages);
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{site.status === "published" ? "This website is live, so page changes appear to visitors as soon as you save." : "Changes are saved straight away."}</p><FormDialog trigger="Add page" size="sm" title="Add page" schema="page" fields={pageFields(false)} values={{ show_in_nav: true, is_enabled: true }} submitLabel="Add page" action={act.savePage.bind(null, site.id, null)} /></div>
      {pages.map((p, i) => {
        const list = sections.filter((s) => s.page_id === p.id);
        const seo = p.seo as Record<string, string>;
        return (
          <Panel key={p.id} title={p.title} description={`${p.slug ? `/${p.slug}` : "Home page"}${p.is_enabled ? "" : ", hidden"}${p.show_in_nav ? "" : ", not in the menu"}`} actions={<>
            <ActionButton variant="ghost" size="icon-sm" aria-label={`Move ${p.title} up`} disabled={i === 0} action={act.movePage.bind(null, site.id, p.id, -1)}><ArrowUp /></ActionButton><ActionButton variant="ghost" size="icon-sm" aria-label={`Move ${p.title} down`} disabled={i === pages.length - 1} action={act.movePage.bind(null, site.id, p.id, 1)}><ArrowDown /></ActionButton>
            <FormDialog trigger="Page settings" variant="ghost" size="sm" title={`${p.title} settings`} schema="page" fields={pageFields(p.slug === "")} values={{ ...p, seo_title: seo.title, seo_description: seo.description }} action={act.savePage.bind(null, site.id, p.id)} />
            {p.slug !== "" && <ActionButton variant="ghost" size="icon-sm" aria-label={`Delete ${p.title}`} action={act.deletePage.bind(null, site.id, p.id)} confirm={{ title: `Delete the ${p.title} page?`, description: "The page and its sections are removed for good. Content such as photos and packages is kept.", label: "Delete page" }}><Trash2 /></ActionButton>}
            <FormDialog trigger="Add section" variant="outline" size="sm" title="Add section" schema="section" fields={fields} values={{ type: "items", tone: "default" }} submitLabel="Add section" action={act.saveSection.bind(null, site.id, p.id, null)} /></>}>
            {list.length === 0 ? <p className="text-sm text-muted-foreground">This page has no sections yet.</p> : <ol className="-my-1 divide-y text-sm">{list.map((s, j) => {
              const v = s.settings as SectionSettings;
              const name = sectionLabel(s.type);
              return <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"><div className="min-w-0 flex-1 basis-44"><p className={s.is_enabled ? "font-medium" : "font-medium text-muted-foreground"}>{v.heading || (v.collection && COLLECTION_MAP.get(v.collection)?.label) || name}{!s.is_enabled && " (hidden)"}</p>{(v.heading || v.collection) && <p className="text-muted-foreground">{name}{v.collection && `: ${COLLECTION_MAP.get(v.collection)?.label}`}</p>}</div><div className="flex items-center"><ActionButton variant="ghost" size="icon-sm" aria-label={`Move ${name} up`} disabled={j === 0} action={act.moveSection.bind(null, site.id, p.id, s.id, -1)}><ArrowUp /></ActionButton><ActionButton variant="ghost" size="icon-sm" aria-label={`Move ${name} down`} disabled={j === list.length - 1} action={act.moveSection.bind(null, site.id, p.id, s.id, 1)}><ArrowDown /></ActionButton><ActionButton variant="ghost" size="sm" action={act.toggleSection.bind(null, site.id, s.id, !s.is_enabled)}>{s.is_enabled ? "Hide" : "Show"}</ActionButton><FormDialog trigger="Edit" variant="ghost" size="sm" title={`Edit ${name.toLowerCase()}`} schema="section" fields={fields} values={{ tone: "default", ...v, type: s.type }} action={act.saveSection.bind(null, site.id, p.id, s.id)} /><ActionButton variant="ghost" size="icon-sm" aria-label={`Delete ${name}`} action={act.deleteSection.bind(null, site.id, s.id)} confirm={{ title: "Delete this section?", description: "The section is removed from the page. Its content is kept.", label: "Delete section" }}><Trash2 /></ActionButton></div></li>;
            })}</ol>}
          </Panel>
        );
      })}
    </div>
  );
}

async function Design({ site }: Props) {
  const config = site.template_versions!.config as unknown as TemplateConfig;
  return <Panel title="Colours, fonts and shape" description={site.status === "published" ? "Saving updates the live website straight away. Keep text easy to read against its background." : "Keep text easy to read against its background."}><SchemaForm schema="theme" fields={themeFields} values={{ header: config.header, footer: config.footer, ...(site.theme as object) }} submitLabel="Save design" action={act.saveTheme.bind(null, site.id)} className="lg:grid-cols-3" /></Panel>;
}

async function Photos({ site, db }: Props) {
  const media = check(await db.from("website_media").select("*").eq("website_id", site.id).order("created_at", { ascending: false }).limit(200));
  return <Panel title="Uploaded photos" description="JPG, PNG or WebP, up to 8 MB each. Choose them when you edit content." actions={<PhotoUploader website={site.id} />}>{media.length ? <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{media.map((m) => <li key={m.id} className="text-sm"><Thumb src={m.url} className="aspect-square w-full" /><div className="mt-1.5 flex items-center justify-between gap-2"><span className="truncate">{m.filename}</span><ActionButton variant="ghost" size="icon-sm" aria-label={`Delete ${m.filename}`} action={act.deleteMedia.bind(null, site.id, m.id)} confirm={{ title: "Delete this photo?", description: "The file is removed for good.", label: "Delete photo" }}><Trash2 /></ActionButton></div></li>)}</ul> : <Empty title="No photos uploaded yet" />}</Panel>;
}

async function Domain({ site }: Props) {
  return <Panel title="Domain" description="Connect an address the customer already owns." actions={<FormDialog trigger="Add domain" size="sm" title="Add domain" schema="domain" fields={[{ name: "hostname", label: "Domain", wide: true, hint: "For example: example.com" }, { name: "include_www", label: "Also connect the www address", type: "checkbox" }]} values={{ include_www: true }} submitLabel="Add domain" action={act.addDomain.bind(null, site.id)} />}><DomainList domains={site.domains} configured={isDomainApiConfigured()} /></Panel>;
}

async function Preview({ site, db }: Props) {
  const pages = check(await db.from("website_pages").select("slug, title").eq("website_id", site.id).eq("is_enabled", true).order("position"));
  return <><p className="mb-4 text-sm text-muted-foreground">Includes changes that are not published yet. Forms are switched off here.</p><PreviewFrame website={site.id} pages={pages} version={site.updated_at} /></>;
}
