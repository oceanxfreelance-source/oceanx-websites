import "server-only";
import type { ContentData } from "@/lib/site/collections";
import { templateConfigSchema, type ContentRow, type SectionSettings, type SiteBundle, type TemplateConfig, type TemplateContent, type Theme } from "@/lib/site/types";
import type { createClient } from "@/lib/supabase/server";
import { refreshSite } from "./sites";
import { check, UserError } from "./result";

type Db = Awaited<ReturnType<typeof createClient>>;
type Seo = Record<string, string>;

/** Clears the public cache for every address a website answers on. */
export async function refreshWebsite(db: Db, id: string) {
  const site = check(await db.from("websites").select("slug, domains(hostname)").eq("id", id).single());
  refreshSite({ slug: site.slug });
  site.domains.forEach((d) => refreshSite({ hostname: d.hostname }));
}

async function loadRows(db: Db, id: string) {
  const [site, pages, sections, content] = await Promise.all([
    db.from("websites").select("*, template_versions(config)").eq("id", id).maybeSingle(),
    db.from("website_pages").select("*").eq("website_id", id).order("position"),
    db.from("website_sections").select("*").eq("website_id", id).order("position"),
    db.from("website_content").select("*").eq("website_id", id).order("position").order("created_at"),
  ]);
  if (!site.data) return null;
  return { site: site.data, config: site.data.template_versions!.config as unknown as TemplateConfig, pages: check(pages), sections: check(sections), content: check(content) };
}

/** The website as it will look once the pending content changes are published. */
export async function loadPreview(db: Db, id: string): Promise<SiteBundle | null> {
  const rows = await loadRows(db, id);
  if (!rows) return null;
  const { site, config } = rows;
  return {
    site: { id: site.id, name: site.name, slug: site.slug, is_demo: site.is_demo, template_id: site.template_id, theme: site.theme as unknown as Theme, seo: site.seo as Seo, config: { header: config.header, footer: config.footer }, primary_domain: null, updated_at: site.updated_at },
    pages: rows.pages.filter((p) => p.is_enabled).map((p) => ({ id: p.id, slug: p.slug, title: p.title, show_in_nav: p.show_in_nav, seo: p.seo as Seo, sections: rows.sections.filter((s) => s.page_id === p.id && s.is_enabled).map((s) => ({ id: s.id, type: s.type, settings: s.settings as SectionSettings })) })),
    content: rows.content.filter((c) => !c.draft_deleted).toSorted((a, b) => (a.draft_position ?? a.position) - (b.draft_position ?? b.position)).map((c): ContentRow => ({ id: c.id, collection: c.collection, is_singleton: c.is_singleton, data: (c.draft ?? c.data) as ContentData })),
  };
}

/** Turns a demo website into the config and sample content of a template version. */
export async function snapshotTemplate(db: Db, id: string) {
  const rows = await loadRows(db, id);
  if (!rows?.site.is_demo) throw new UserError("Only a demo website can be saved as a template version.");
  const { header, footer, ...theme } = rows.site.theme as unknown as Theme;
  const parsed = templateConfigSchema.safeParse({
    theme, header: header ?? rows.config.header, footer: footer ?? rows.config.footer, editable: rows.site.editable_fields,
    pages: rows.pages.filter((p) => p.is_enabled).map((p) => ({ slug: p.slug, title: p.title, nav: p.show_in_nav, sections: rows.sections.filter((s) => s.page_id === p.id && s.is_enabled).map((s) => ({ ...(s.settings as object), type: s.type })) })),
  });
  if (!parsed.success) throw new UserError(`The demo design is not valid: ${parsed.error.issues[0].message}`);
  const content: TemplateContent = { singletons: {}, collections: {} };
  for (const c of rows.content) {
    if (!c.data) continue;
    if (c.is_singleton) content.singletons[c.collection] = c.data as ContentData;
    else (content.collections[c.collection] ??= []).push(c.data as ContentData);
  }
  return { config: parsed.data, content };
}
