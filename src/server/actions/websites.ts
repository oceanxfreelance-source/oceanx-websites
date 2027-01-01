"use server";

import { z } from "zod";
import { cleanSection } from "@/components/admin/design-fields";
import { ROOT_DOMAIN } from "@/lib/env";
import { parseDomainInput, RESERVED_SLUGS } from "@/lib/host";
import { schemas } from "@/lib/schemas";
import { COLLECTION_MAP, contentSchema, safeUrl } from "@/lib/site/collections";
import { sectionSettingsSchema, themeSchema } from "@/lib/site/types";
import type { Json } from "@/lib/supabase/types";
import { asAdmin, asMember, check, UserError } from "../result";
import { refreshSite } from "../sites";
import { checkDomain, detachDomain, isDomainApiConfigured } from "../vercel";
import { refreshWebsite, snapshotTemplate } from "../website-data";

const uuid = z.uuid();
const freeSlug = (slug: string) => { if (RESERVED_SLUGS.has(slug)) throw new UserError("That web address is reserved. Choose a different one."); return slug; };
type Run = Parameters<typeof asAdmin>[0];
type Db = Parameters<Run>[0]["supabase"];

/** Runs a change on one website, then clears that website's public cache. */
const onWebsite = (id: string, message: string, fn: (db: Db, id: string) => Promise<void>) => asAdmin(async ({ supabase }) => {
  await fn(supabase, uuid.parse(id));
  await refreshWebsite(supabase, id);
  return { ok: true, message };
});
const log = async (db: Db, website: string, action: string, summary: string) => {
  const { customer_id } = check(await db.from("websites").select("customer_id").eq("id", website).single());
  check(await db.rpc("admin_log", { p_entity_type: "website", p_entity: website, p_action: action, p_summary: summary, p_website: website, p_customer: customer_id ?? undefined }));
};

export async function createWebsite(input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.website.parse(input);
    const id = check(await supabase.rpc("create_website", { p_template: v.template, p_name: v.name, p_slug: freeSlug(v.slug), p_customer: v.customer }));
    return { ok: true, message: "Website created", redirectTo: `/admin/websites/${id}` };
  });
}

export async function updateWebsite(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.websiteDetails.parse(input);
    const before = check(await supabase.from("websites").select("slug, seo").eq("id", uuid.parse(id)).single());
    check(await supabase.from("websites").update({ name: v.name, slug: freeSlug(v.slug), allow_platform_address: v.allow_platform_address, seo: { ...(before.seo as object), title: v.title, description: v.description } }).eq("id", id));
    await log(supabase, id, "website.updated", "Website details updated");
    refreshSite({ slug: before.slug });
    await refreshWebsite(supabase, id);
    return { ok: true, message: "Details saved" };
  });
}

export async function setWebsiteStatus(id: string, input: unknown) {
  return onWebsite(id, "Status updated", async (db) => void check(await db.rpc("set_website_status", { p_website: id, p_status: schemas.websiteStatus.parse(input).status })));
}
export async function archiveWebsite(id: string) {
  return onWebsite(id, "Website archived", async (db) => void check(await db.rpc("set_website_status", { p_website: id, p_status: "archived" })));
}
export async function publishWebsite(id: string) {
  return onWebsite(id, "Website published", async (db) => void check(await db.rpc("publish_website", { p_website: id })));
}
export async function suspendWebsite(id: string) {
  return onWebsite(id, "Website suspended", async (db) => void check(await db.rpc("suspend_website", { p_website: id })));
}
export async function restoreWebsite(id: string) {
  return onWebsite(id, "Website restored", async (db) => void check(await db.rpc("restore_website", { p_website: id })));
}
export async function applyTemplate(id: string, input: unknown) {
  return onWebsite(id, "Template applied", async (db) => void check(await db.rpc("apply_template", { p_website: id, p_template: schemas.applyTemplate.parse(input).template })));
}

// Content: every edit is a draft until it is published. Open to the owner too: row level security limits them
// to their own website and to the content types an administrator has opened for editing --------------------------------

const collectionOf = (key: string) => { const c = COLLECTION_MAP.get(key); if (!c) throw new UserError("Unknown content type."); return c; };

export async function saveContent(website: string, key: string, item: string | null, input: unknown) {
  return asMember(async ({ supabase }) => {
    const collection = collectionOf(key);
    const draft = contentSchema(collection).parse(input) as Json;
    uuid.parse(website);
    if (item) {
      check(await supabase.from("website_content").update({ draft, draft_deleted: false }).eq("id", uuid.parse(item)).eq("website_id", website).eq("collection", key).select("id").single());
    } else {
      const last = check(await supabase.from("website_content").select("position, draft_position").eq("website_id", website).eq("collection", key));
      const position = Math.max(0, ...last.map((r) => r.draft_position ?? r.position)) + 1;
      check(await supabase.from("website_content").insert({ website_id: website, collection: key, is_singleton: Boolean(collection.singleton), position, draft }));
    }
    return { ok: true, message: "Draft saved" };
  });
}

export async function removeContent(website: string, item: string) {
  return asMember(async ({ supabase }) => {
    const row = check(await supabase.from("website_content").select("id, data").eq("id", uuid.parse(item)).eq("website_id", uuid.parse(website)).single());
    if (row.data) check(await supabase.from("website_content").update({ draft_deleted: true }).eq("id", item).select("id").single());
    else check(await supabase.from("website_content").delete().eq("id", item).select("id").single());
    return { ok: true, message: row.data ? "Will be removed when you publish" : "Draft removed" };
  });
}
export async function undoRemoveContent(website: string, item: string) {
  return asMember(async ({ supabase }) => {
    check(await supabase.from("website_content").update({ draft_deleted: false }).eq("id", uuid.parse(item)).eq("website_id", uuid.parse(website)).select("id").single());
    return { ok: true, message: "Kept" };
  });
}

export async function moveContent(website: string, item: string, by: 1 | -1) {
  return asMember(async ({ supabase }) => {
    const row = check(await supabase.from("website_content").select("collection").eq("id", uuid.parse(item)).eq("website_id", uuid.parse(website)).single());
    const list = check(await supabase.from("website_content").select("id, position, draft_position").eq("website_id", website).eq("collection", row.collection).order("position").order("created_at"))
      .toSorted((a, b) => (a.draft_position ?? a.position) - (b.draft_position ?? b.position));
    const from = list.findIndex((r) => r.id === item);
    const to = from + (by === 1 ? 1 : -1);
    if (!list[to]) return;
    [list[from], list[to]] = [list[to], list[from]];
    await Promise.all(list.map(async (r, i) => (r.draft_position ?? r.position) !== i + 1 && check(await supabase.from("website_content").update({ draft_position: i + 1 }).eq("id", r.id).select("id").single())));
  });
}

/** Accepts sample items as real content, for when a sample happens to be right for this business. */
export async function confirmSamples(website: string, key: string) {
  return asAdmin(async ({ supabase }) => {
    check(await supabase.from("website_content").update({ is_sample: false }).eq("website_id", uuid.parse(website)).eq("collection", collectionOf(key).key));
    await log(supabase, website, "content.samples_confirmed", `Sample content confirmed: ${collectionOf(key).label}`);
    return { ok: true, message: "Confirmed as real content" };
  });
}

export async function toggleCustomerEditing(website: string, key: string) {
  return asAdmin(async ({ supabase }) => {
    const { editable_fields: now } = check(await supabase.from("websites").select("editable_fields").eq("id", uuid.parse(website)).single());
    const on = !now.includes(collectionOf(key).key);
    check(await supabase.from("websites").update({ editable_fields: on ? [...now, key] : now.filter((k) => k !== key) }).eq("id", website));
    return { ok: true, message: on ? "The customer may edit this" : "Only OceanX can edit this" };
  });
}

export async function publishContent(id: string) {
  return asMember(async ({ supabase }) => {
    const n = check(await supabase.rpc("publish_website_content", { p_website: uuid.parse(id) }));
    await refreshWebsite(supabase, id);
    return { ok: true, message: `${n} ${n === 1 ? "change" : "changes"} published` };
  });
}
export async function discardContent(id: string) {
  return asMember(async ({ supabase }) => {
    check(await supabase.rpc("discard_website_drafts", { p_website: uuid.parse(id) }));
    return { ok: true, message: "Unpublished changes discarded" };
  });
}

// Photos ------------------------------------------------------------------------------

const upload = z.object({ bucket: z.enum(["customer-logos", "website-images", "website-galleries", "website-videos"]), path: z.string().max(300), filename: z.string().max(200) });
/** The browser uploads straight to storage; this records the file after checking what really arrived. */
export async function registerMedia(website: string, input: unknown) {
  return asMember(async ({ supabase, profile }) => {
    const v = upload.parse(input);
    if (!v.path.startsWith(`${uuid.parse(website)}/`)) throw new UserError("That file does not belong to this website.");
    const { data: info, error } = await supabase.storage.from(v.bucket).info(v.path);
    if (error || !info) throw new UserError("The upload did not finish. Please try again.");
    const url = supabase.storage.from(v.bucket).getPublicUrl(v.path).data.publicUrl;
    check(await supabase.from("website_media").insert({ website_id: website, bucket: v.bucket, path: v.path, url, filename: v.filename, mime_type: info.contentType ?? "image/jpeg", size_bytes: info.size ?? 1, uploaded_by: profile.id }));
    return { ok: true, link: url };
  });
}

export async function deleteMedia(website: string, id: string) {
  return asMember(async ({ supabase }) => {
    const m = check(await supabase.from("website_media").select("*").eq("id", uuid.parse(id)).eq("website_id", uuid.parse(website)).single());
    const [content, sections] = await Promise.all([supabase.from("website_content").select("data, draft").eq("website_id", website), supabase.from("website_sections").select("settings").eq("website_id", website)]);
    if (JSON.stringify([check(content), check(sections)]).includes(m.url)) throw new UserError("This file is still used on the website. Replace it there first.");
    const { error } = await supabase.storage.from(m.bucket).remove([m.path]);
    if (error) throw new UserError("The file could not be deleted. Please try again.");
    check(await supabase.from("website_media").delete().eq("id", id).select("id").single());
    return { ok: true, message: "File deleted" };
  });
}

// Design: theme, pages and sections --------------------------------------------------

export async function saveTheme(id: string, input: unknown) {
  return onWebsite(id, "Design saved", async (db) => {
    const theme = themeSchema.parse(schemas.theme.parse(input));
    check(await db.from("websites").update({ theme }).eq("id", id).select("id").single());
    await log(db, id, "website.theme_updated", "Design updated");
  });
}

export async function savePage(website: string, page: string | null, input: unknown) {
  return onWebsite(website, page ? "Page saved" : "Page added", async (db) => {
    const v = schemas.page.parse(input);
    const row = { title: v.title, show_in_nav: v.show_in_nav, is_enabled: v.is_enabled, seo: { title: v.seo_title, description: v.seo_description } };
    const existing = page ? check(await db.from("website_pages").select("slug").eq("id", uuid.parse(page)).eq("website_id", website).single()) : null;
    const isHome = existing?.slug === "";
    if (v.slug === "admin") throw new UserError("That web address is reserved for the sign-in link. Choose a different one.");
    if (!isHome && !v.slug) throw new UserError("Give this page a web address, such as about-us.");
    if (isHome && !v.is_enabled) throw new UserError("The home page cannot be hidden.");
    if (page) check(await db.from("website_pages").update({ ...row, slug: isHome ? "" : v.slug }).eq("id", page));
    else {
      const all = check(await db.from("website_pages").select("position").eq("website_id", website));
      if (all.length >= 20) throw new UserError("A website can have up to 20 pages.");
      const created = check(await db.from("website_pages").insert({ ...row, slug: v.slug, website_id: website, position: Math.max(0, ...all.map((p) => p.position)) + 1 }).select("id").single());
      check(await db.from("website_sections").insert({ website_id: website, page_id: created.id, type: "page_header", position: 1, settings: { heading: v.title } }));
    }
  });
}
export async function deletePage(website: string, page: string) {
  return onWebsite(website, "Page deleted", async (db) => {
    const row = check(await db.from("website_pages").select("slug, title").eq("id", uuid.parse(page)).eq("website_id", website).single());
    if (row.slug === "") throw new UserError("The home page cannot be deleted.");
    check(await db.from("website_pages").delete().eq("id", page));
    await log(db, website, "website.page_deleted", `Page "${row.title}" deleted`);
  });
}

async function move(db: Db, table: "website_pages" | "website_sections", rows: { id: string; position: number }[], id: string, by: 1 | -1) {
  const from = rows.findIndex((r) => r.id === id);
  const to = from + (by === 1 ? 1 : -1);
  if (from < 0 || !rows[to]) return;
  [rows[from], rows[to]] = [rows[to], rows[from]];
  await Promise.all(rows.map(async (r, i) => r.position !== i + 1 && check(await db.from(table).update({ position: i + 1 }).eq("id", r.id).select("id").single())));
}
export async function movePage(website: string, page: string, by: 1 | -1) {
  return onWebsite(website, "Order saved", async (db) => move(db, "website_pages", check(await db.from("website_pages").select("id, position").eq("website_id", website).order("position")), page, by));
}
export async function moveSection(website: string, page: string, section: string, by: 1 | -1) {
  return onWebsite(website, "Order saved", async (db) => move(db, "website_sections", check(await db.from("website_sections").select("id, position").eq("website_id", website).eq("page_id", uuid.parse(page)).order("position")), section, by));
}

export async function saveSection(website: string, page: string, section: string | null, input: unknown) {
  return onWebsite(website, section ? "Section saved" : "Section added", async (db) => {
    const v = schemas.section.parse(input);
    const { type } = v;
    if (type === "items" && !v.collection) throw new UserError("Choose which content this section shows.");
    const settings = sectionSettingsSchema.parse(cleanSection(v));
    if (settings.image && !safeUrl(settings.image)) throw new UserError("Enter a full image link starting with https://");
    if (section) return void check(await db.from("website_sections").update({ type, settings }).eq("id", uuid.parse(section)).eq("website_id", website).select("id").single());
    const all = check(await db.from("website_sections").select("position").eq("website_id", website).eq("page_id", uuid.parse(page)));
    if (all.length >= 30) throw new UserError("A page can have up to 30 sections.");
    check(await db.from("website_sections").insert({ website_id: website, page_id: page, type, settings, position: Math.max(0, ...all.map((s) => s.position)) + 1 }));
  });
}
export async function toggleSection(website: string, section: string, enabled: boolean) {
  return onWebsite(website, enabled ? "Section shown" : "Section hidden", async (db) => void check(await db.from("website_sections").update({ is_enabled: Boolean(enabled) }).eq("id", uuid.parse(section)).eq("website_id", website).select("id").single()));
}
export async function deleteSection(website: string, section: string) {
  return onWebsite(website, "Section deleted", async (db) => void check(await db.from("website_sections").delete().eq("id", uuid.parse(section)).eq("website_id", website).select("id").single()));
}

// Domains -----------------------------------------------------------------------------

async function runDomainCheck(db: Db, domain: { id: string; hostname: string; website_id: string; status: string; verified_at: string | null }) {
  const result = await checkDomain(domain.hostname);
  check(await db.from("domains").update({
    provider_attached: result.attached, status: result.active ? "active" : domain.verified_at ? "error" : "pending", ssl_status: result.ssl ? "active" : "pending",
    dns_records: result.records, last_error: result.error, last_checked_at: new Date().toISOString(), verified_at: result.active ? domain.verified_at ?? new Date().toISOString() : domain.verified_at,
  }).eq("id", domain.id));
  if (result.active && domain.status !== "active") await log(db, domain.website_id, "domain.verified", `${domain.hostname} verified`);
  return result;
}

export async function addDomain(website: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.domain.parse(input);
    const typed = parseDomainInput(v.hostname, ROOT_DOMAIN);
    if (!typed) throw new UserError("Enter a domain the customer owns, such as example.com.");
    const names = v.include_www && !typed.startsWith("www.") ? [typed, `www.${typed}`] : [typed];
    const hasPrimary = check(await supabase.from("domains").select("id").eq("website_id", uuid.parse(website)).eq("is_primary", true)).length > 0;
    const rows = check(await supabase.from("domains").insert(names.map((hostname, i) => ({ website_id: website, hostname, is_primary: !hasPrimary && i === 0 }))).select("*"));
    await log(supabase, website, "domain.added", `Domain ${names.join(" and ")} added`);
    if (!isDomainApiConfigured()) return { ok: true, message: "Domain saved. It cannot be verified until hosting access is connected." };
    for (const row of rows) await runDomainCheck(supabase, row);
    await refreshWebsite(supabase, website);
    return { ok: true, message: "Domain added. Ask the customer to set the DNS records shown." };
  });
}

export async function verifyDomain(id: string) {
  return asAdmin(async ({ supabase }) => {
    if (!isDomainApiConfigured()) throw new UserError("Domains cannot be verified until the Vercel access token is connected. See Settings.");
    const row = check(await supabase.from("domains").select("*").eq("id", uuid.parse(id)).single());
    const result = await runDomainCheck(supabase, row);
    await refreshWebsite(supabase, row.website_id);
    return { ok: true, message: result.active ? (result.ssl ? "Domain is connected and secure" : "Domain is connected. The security certificate is still being issued.") : result.error! };
  });
}
export async function makePrimaryDomain(id: string) {
  return asAdmin(async ({ supabase }) => {
    const row = check(await supabase.from("domains").select("website_id").eq("id", uuid.parse(id)).single());
    check(await supabase.rpc("set_primary_domain", { p_domain: id }));
    await refreshWebsite(supabase, row.website_id);
    return { ok: true, message: "Main domain changed" };
  });
}
export async function removeDomain(id: string) {
  return asAdmin(async ({ supabase }) => {
    const row = check(await supabase.from("domains").select("*").eq("id", uuid.parse(id)).single());
    if (row.provider_attached) {
      if (!isDomainApiConfigured()) throw new UserError("Connect the Vercel access token first, so the domain can also be released there.");
      await detachDomain(row.hostname);
    }
    await refreshWebsite(supabase, row.website_id);
    check(await supabase.from("domains").delete().eq("id", id));
    await log(supabase, row.website_id, "domain.removed", `Domain ${row.hostname} removed`);
    return { ok: true, message: "Domain removed" };
  });
}

// Templates ----------------------------------------------------------------------------

export async function createTemplate(input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.newTemplate.parse(input);
    const id = check(await supabase.rpc("duplicate_template", { p_template: v.source, p_name: v.name, p_slug: v.slug }));
    check(await supabase.from("templates").update({ industry: v.industry, description: v.description }).eq("id", id));
    return { ok: true, message: "Template created as a draft", redirectTo: `/admin/templates/${id}` };
  });
}
export async function updateTemplate(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    check(await supabase.from("templates").update(schemas.template.parse(input)).eq("id", uuid.parse(id)).select("id").single());
    return { ok: true, message: "Template saved" };
  });
}
export async function setTemplateStatus(id: string, status: "draft" | "active" | "archived") {
  return asAdmin(async ({ supabase }) => {
    const row = check(await supabase.from("templates").update({ status: z.enum(["draft", "active", "archived"]).parse(status) }).eq("id", uuid.parse(id)).select("name").single());
    check(await supabase.rpc("admin_log", { p_entity_type: "template", p_entity: id, p_action: `template.${status}`, p_summary: `Template ${row.name} is ${status}` }));
    return { ok: true, message: "Template status changed" };
  });
}
export async function createDemo(template: string) {
  return asAdmin(async ({ supabase }) => {
    const t = check(await supabase.from("templates").select("name, slug").eq("id", uuid.parse(template)).single());
    const id = check(await supabase.rpc("create_website", { p_template: template, p_name: `${t.name} (sample)`, p_slug: `demo-${t.slug}`.slice(0, 60) }));
    return { ok: true, message: "Demo created", redirectTo: `/admin/websites/${id}` };
  });
}
export async function saveTemplateVersion(demo: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const { changelog } = schemas.templateVersion.parse(input);
    const { template_id } = check(await supabase.from("websites").select("template_id").eq("id", uuid.parse(demo)).single());
    const snap = await snapshotTemplate(supabase, demo);
    check(await supabase.rpc("save_template_version", { p_template: template_id, p_config: snap.config as unknown as Json, p_content: snap.content as unknown as Json, p_changelog: changelog }));
    return { ok: true, message: "New version saved. Existing customer websites are not affected." };
  });
}
