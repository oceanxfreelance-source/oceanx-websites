"use server";

import { z } from "zod";
import { cleanSection } from "@/components/admin/design-fields";
import { ROOT_DOMAIN } from "@/lib/env";
import { parseDomainInput, RESERVED_SLUGS } from "@/lib/host";
import { schemas } from "@/lib/schemas";
import { COLLECTION_MAP, contentSchema, safeUrl } from "@/lib/site/collections";
import { sectionSettingsSchema, themeSchema } from "@/lib/site/types";
import type { Json } from "@/lib/db/types";
import { asAdmin, asMember, check, UserError } from "../result";
import { finishUpload, removeFile, startUpload } from "../storage";
import { refreshSite } from "../sites";
import { checkDomain, detachDomain, isDomainApiConfigured } from "../vercel";
import { refreshWebsite, snapshotTemplate } from "../website-data";

const uuid = z.uuid();
const freeSlug = (slug: string) => { if (RESERVED_SLUGS.has(slug)) throw new UserError("That web address is reserved. Choose a different one."); return slug; };
type Run = Parameters<typeof asAdmin>[0];
type Db = Parameters<Run>[0]["db"];

/** Runs a change on one website, then clears that website's public cache. */
const onWebsite = (id: string, message: string, fn: (db: Db, id: string) => Promise<void>) => asAdmin(async ({ db }) => {
  await fn(db, uuid.parse(id));
  await refreshWebsite(db, id);
  return { ok: true, message };
});
const log = async (db: Db, website: string, action: string, summary: string) => {
  const { customer_id } = check(await db.from("websites").select("customer_id").eq("id", website).single());
  check(await db.rpc("admin_log", { p_entity_type: "website", p_entity: website, p_action: action, p_summary: summary, p_website: website, p_customer: customer_id ?? undefined }));
};

export async function createWebsite(input: unknown) {
  return asAdmin(async ({ db }) => {
    const v = schemas.website.parse(input);
    const id = check(await db.rpc("create_website", { p_template: v.template, p_name: v.name, p_slug: freeSlug(v.slug), p_customer: v.customer }));
    return { ok: true, message: "Website created", redirectTo: `/admin/websites/${id}` };
  });
}

export async function updateWebsite(id: string, input: unknown) {
  return asAdmin(async ({ db }) => {
    const v = schemas.websiteDetails.parse(input);
    const before = check(await db.from("websites").select("slug, seo").eq("id", uuid.parse(id)).single());
    check(await db.from("websites").update({ name: v.name, slug: freeSlug(v.slug), allow_platform_address: v.allow_platform_address, seo: { ...(before.seo as object), title: v.title, description: v.description } }).eq("id", id));
    await log(db, id, "website.updated", "Website details updated");
    refreshSite({ slug: before.slug });
    await refreshWebsite(db, id);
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
  return asMember(async ({ db }) => {
    const collection = collectionOf(key);
    const draft = contentSchema(collection).parse(input) as Json;
    uuid.parse(website);
    if (item) {
      check(await db.from("website_content").update({ draft, draft_deleted: false }).eq("id", uuid.parse(item)).eq("website_id", website).eq("collection", key).select("id").single());
    } else {
      const last = check(await db.from("website_content").select("position, draft_position").eq("website_id", website).eq("collection", key));
      const position = Math.max(0, ...last.map((r) => r.draft_position ?? r.position)) + 1;
      check(await db.from("website_content").insert({ website_id: website, collection: key, is_singleton: Boolean(collection.singleton), position, draft }));
    }
    return { ok: true, message: "Draft saved" };
  });
}

export async function removeContent(website: string, item: string) {
  return asMember(async ({ db }) => {
    const row = check(await db.from("website_content").select("id, data").eq("id", uuid.parse(item)).eq("website_id", uuid.parse(website)).single());
    if (row.data) check(await db.from("website_content").update({ draft_deleted: true }).eq("id", item).select("id").single());
    else check(await db.from("website_content").delete().eq("id", item).select("id").single());
    return { ok: true, message: row.data ? "Will be removed when you publish" : "Draft removed" };
  });
}
export async function undoRemoveContent(website: string, item: string) {
  return asMember(async ({ db }) => {
    check(await db.from("website_content").update({ draft_deleted: false }).eq("id", uuid.parse(item)).eq("website_id", uuid.parse(website)).select("id").single());
    return { ok: true, message: "Kept" };
  });
}

export async function moveContent(website: string, item: string, by: 1 | -1) {
  return asMember(async ({ db }) => {
    const row = check(await db.from("website_content").select("collection").eq("id", uuid.parse(item)).eq("website_id", uuid.parse(website)).single());
    const list = check(await db.from("website_content").select("id, position, draft_position").eq("website_id", website).eq("collection", row.collection).order("position").order("created_at"))
      .toSorted((a, b) => (a.draft_position ?? a.position) - (b.draft_position ?? b.position));
    const from = list.findIndex((r) => r.id === item);
    const to = from + (by === 1 ? 1 : -1);
    if (!list[to]) return;
    [list[from], list[to]] = [list[to], list[from]];
    await Promise.all(list.map(async (r, i) => (r.draft_position ?? r.position) !== i + 1 && check(await db.from("website_content").update({ draft_position: i + 1 }).eq("id", r.id).select("id").single())));
  });
}

/** Accepts sample items as real content, for when a sample happens to be right for this business. */
export async function confirmSamples(website: string, key: string) {
  return asAdmin(async ({ db }) => {
    check(await db.from("website_content").update({ is_sample: false }).eq("website_id", uuid.parse(website)).eq("collection", collectionOf(key).key));
    await log(db, website, "content.samples_confirmed", `Sample content confirmed: ${collectionOf(key).label}`);
    return { ok: true, message: "Confirmed as real content" };
  });
}

export async function toggleCustomerEditing(website: string, key: string) {
  return asAdmin(async ({ db }) => {
    const { editable_fields: now } = check(await db.from("websites").select("editable_fields").eq("id", uuid.parse(website)).single());
    const on = !now.includes(collectionOf(key).key);
    check(await db.from("websites").update({ editable_fields: on ? [...now, key] : now.filter((k) => k !== key) }).eq("id", website));
    return { ok: true, message: on ? "The customer may edit this" : "Only OceanX can edit this" };
  });
}

export async function publishContent(id: string) {
  return asMember(async ({ db }) => {
    const n = check(await db.rpc("publish_website_content", { p_website: uuid.parse(id) }));
    await refreshWebsite(db, id);
    return { ok: true, message: `${n} ${n === 1 ? "change" : "changes"} published` };
  });
}
export async function discardContent(id: string) {
  return asMember(async ({ db }) => {
    check(await db.rpc("discard_website_drafts", { p_website: uuid.parse(id) }));
    return { ok: true, message: "Unpublished changes discarded" };
  });
}

// Photos ------------------------------------------------------------------------------

const bucketName = z.enum(["customer-logos", "website-images", "website-galleries", "website-videos"]);
const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm" } as const;
const announced = z.object({ bucket: bucketName, type: z.enum(Object.keys(EXTENSIONS) as (keyof typeof EXTENSIONS)[]), size: z.number().int().positive() });
const uploaded = z.object({ bucket: bucketName, path: z.string().max(300), filename: z.string().trim().min(1).max(200) });

/** Hands out an address for one file. The browser then uploads straight to storage. */
export async function prepareUpload(website: string, input: unknown): Promise<{ ok: true; path: string; url: string; headers: Record<string, string> } | { ok: false; error: string }> {
  let ticket: { path: string; url: string; headers: Record<string, string> } | null = null;
  const result = await asMember(async ({ db }) => {
    const v = announced.parse(input);
    const path = `${uuid.parse(website)}/${crypto.randomUUID()}.${EXTENSIONS[v.type]}`;
    ticket = { path, ...(await startUpload(db, { ...v, path })) };
  });
  return result.ok && ticket ? { ok: true, ...(ticket as { path: string; url: string; headers: Record<string, string> }) } : { ok: false, error: result.ok ? "The upload could not start." : result.error };
}

/** Lists the file in the website's library after checking what really arrived. */
export async function registerMedia(website: string, input: unknown) {
  return asMember(async ({ db, profile }) => {
    const v = uploaded.parse(input);
    if (!v.path.startsWith(`${uuid.parse(website)}/`) || check(await db.rpc("can_access_object", { p_bucket: v.bucket, p_name: v.path })) !== true) throw new UserError("That file does not belong to this website.");
    const file = await finishUpload(v.bucket, v.path);
    if (!file) throw new UserError("The upload did not finish. Please try again.");
    check(await db.from("website_media").insert({ website_id: website, bucket: v.bucket, path: v.path, url: file.url, filename: v.filename, mime_type: file.mime_type, size_bytes: file.size_bytes, uploaded_by: profile.id }));
    return { ok: true, link: file.url };
  });
}

export async function deleteMedia(website: string, id: string) {
  return asMember(async ({ db }) => {
    const m = check(await db.from("website_media").select("*").eq("id", uuid.parse(id)).eq("website_id", uuid.parse(website)).single());
    const [content, sections] = await Promise.all([db.from("website_content").select("data, draft").eq("website_id", website), db.from("website_sections").select("settings").eq("website_id", website)]);
    if (JSON.stringify([check(content), check(sections)]).includes(m.url)) throw new UserError("This file is still used on the website. Replace it there first.");
    // Deleting the row first lets the database refuse before the file itself is gone.
    check(await db.from("website_media").delete().eq("id", id).select("id").single());
    await removeFile(m.bucket, m.path);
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
  return asAdmin(async ({ db }) => {
    const v = schemas.domain.parse(input);
    const typed = parseDomainInput(v.hostname, ROOT_DOMAIN);
    if (!typed) throw new UserError("Enter a domain the customer owns, such as example.com.");
    const names = v.include_www && !typed.startsWith("www.") ? [typed, `www.${typed}`] : [typed];
    const hasPrimary = check(await db.from("domains").select("id").eq("website_id", uuid.parse(website)).eq("is_primary", true)).length > 0;
    const rows = check(await db.from("domains").insert(names.map((hostname, i) => ({ website_id: website, hostname, is_primary: !hasPrimary && i === 0 }))).select("*"));
    await log(db, website, "domain.added", `Domain ${names.join(" and ")} added`);
    if (!isDomainApiConfigured()) return { ok: true, message: "Domain saved. It cannot be verified until hosting access is connected." };
    for (const row of rows) await runDomainCheck(db, row);
    await refreshWebsite(db, website);
    return { ok: true, message: "Domain added. Ask the customer to set the DNS records shown." };
  });
}

export async function verifyDomain(id: string) {
  return asAdmin(async ({ db }) => {
    if (!isDomainApiConfigured()) throw new UserError("Domains cannot be verified until the Vercel access token is connected. See Settings.");
    const row = check(await db.from("domains").select("*").eq("id", uuid.parse(id)).single());
    const result = await runDomainCheck(db, row);
    await refreshWebsite(db, row.website_id);
    return { ok: true, message: result.active ? (result.ssl ? "Domain is connected and secure" : "Domain is connected. The security certificate is still being issued.") : result.error! };
  });
}
export async function makePrimaryDomain(id: string) {
  return asAdmin(async ({ db }) => {
    const row = check(await db.from("domains").select("website_id").eq("id", uuid.parse(id)).single());
    check(await db.rpc("set_primary_domain", { p_domain: id }));
    await refreshWebsite(db, row.website_id);
    return { ok: true, message: "Main domain changed" };
  });
}
export async function removeDomain(id: string) {
  return asAdmin(async ({ db }) => {
    const row = check(await db.from("domains").select("*").eq("id", uuid.parse(id)).single());
    if (row.provider_attached) {
      if (!isDomainApiConfigured()) throw new UserError("Connect the Vercel access token first, so the domain can also be released there.");
      await detachDomain(row.hostname);
    }
    await refreshWebsite(db, row.website_id);
    check(await db.from("domains").delete().eq("id", id));
    await log(db, row.website_id, "domain.removed", `Domain ${row.hostname} removed`);
    return { ok: true, message: "Domain removed" };
  });
}

// Templates ----------------------------------------------------------------------------

export async function createTemplate(input: unknown) {
  return asAdmin(async ({ db }) => {
    const v = schemas.newTemplate.parse(input);
    const id = check(await db.rpc("duplicate_template", { p_template: v.source, p_name: v.name, p_slug: v.slug }));
    check(await db.from("templates").update({ industry: v.industry, description: v.description }).eq("id", id));
    return { ok: true, message: "Template created as a draft", redirectTo: `/admin/templates/${id}` };
  });
}
export async function updateTemplate(id: string, input: unknown) {
  return asAdmin(async ({ db }) => {
    check(await db.from("templates").update(schemas.template.parse(input)).eq("id", uuid.parse(id)).select("id").single());
    return { ok: true, message: "Template saved" };
  });
}
export async function setTemplateStatus(id: string, status: "draft" | "active" | "archived") {
  return asAdmin(async ({ db }) => {
    const row = check(await db.from("templates").update({ status: z.enum(["draft", "active", "archived"]).parse(status) }).eq("id", uuid.parse(id)).select("name").single());
    check(await db.rpc("admin_log", { p_entity_type: "template", p_entity: id, p_action: `template.${status}`, p_summary: `Template ${row.name} is ${status}` }));
    return { ok: true, message: "Template status changed" };
  });
}
export async function createDemo(template: string) {
  return asAdmin(async ({ db }) => {
    const t = check(await db.from("templates").select("name, slug").eq("id", uuid.parse(template)).single());
    const id = check(await db.rpc("create_website", { p_template: template, p_name: `${t.name} (sample)`, p_slug: `demo-${t.slug}`.slice(0, 60) }));
    return { ok: true, message: "Demo created", redirectTo: `/admin/websites/${id}` };
  });
}
export async function saveTemplateVersion(demo: string, input: unknown) {
  return asAdmin(async ({ db }) => {
    const { changelog } = schemas.templateVersion.parse(input);
    const { template_id } = check(await db.from("websites").select("template_id").eq("id", uuid.parse(demo)).single());
    const snap = await snapshotTemplate(db, demo);
    check(await db.rpc("save_template_version", { p_template: template_id, p_config: snap.config as unknown as Json, p_content: snap.content as unknown as Json, p_changelog: changelog }));
    return { ok: true, message: "New version saved. Existing customer websites are not affected." };
  });
}
