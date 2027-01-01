import { Trash2 } from "lucide-react";
import { CollectionEditor, PhotoUploader, Thumb, type Row } from "@/components/admin/content-editor";
import { ActionButton } from "@/components/app/action-button";
import { Empty, Panel } from "@/components/app/ui";
import { COLLECTION_MAP, COLLECTIONS, type ContentData } from "@/lib/site/collections";
import type { SectionSettings } from "@/lib/site/types";
import type { createClient } from "@/lib/supabase/server";
import * as act from "@/server/actions/websites";
import { check } from "@/server/result";

/** Website panels shared by the administration and the owner's dashboard. `owner` hides what only OceanX may change. */
type Props = { site: { id: string; is_demo: boolean; editable_fields: string[] }; db: Awaited<ReturnType<typeof createClient>>; owner?: boolean };

export async function Content({ site, db, owner = false }: Props) {
  const [content, sections, media] = await Promise.all([
    db.from("website_content").select("*").eq("website_id", site.id).order("position").order("created_at"), db.from("website_sections").select("settings").eq("website_id", site.id), db.from("website_media").select("id, url, filename").eq("website_id", site.id).order("created_at", { ascending: false }).limit(200),
  ]);
  const rows = check(content);
  // Only content this design can show, plus anything already stored.
  const used = new Set([...check(sections).map((s) => (s.settings as SectionSettings).collection), ...rows.map((r) => r.collection), "business", "hero", "contact", "hours", "social", "gallery"]);
  const shown = COLLECTIONS.filter((c) => used.has(c.key) && (!owner || site.editable_fields.includes(c.key)));
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[13rem_1fr]">
      <nav aria-label="Content types" className="flex gap-1 overflow-x-auto lg:sticky lg:top-20 lg:grid">{shown.map((c) => <a key={c.key} href={`#${c.key}`} className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm hover:bg-accent">{c.label}</a>)}</nav>
      <div className="grid min-w-0 grid-cols-1 gap-6">{shown.map((c) => <div key={c.key} id={c.key} className="min-w-0 scroll-mt-20"><CollectionEditor website={site.id} collection={COLLECTION_MAP.get(c.key)!} media={check(media)} editable={site.editable_fields.includes(c.key)} isDemo={site.is_demo} owner={owner} rows={rows.filter((r) => r.collection === c.key).toSorted((a, b) => (a.draft_position ?? a.position) - (b.draft_position ?? b.position)).map((r): Row => ({ id: r.id, data: (r.draft ?? r.data) as ContentData, isDraft: r.draft !== null, isNew: r.data === null, removing: r.draft_deleted, isSample: r.is_sample }))} /></div>)}</div>
    </div>
  );
}

export async function Photos({ site, db }: Props) {
  const media = check(await db.from("website_media").select("*").eq("website_id", site.id).order("created_at", { ascending: false }).limit(200));
  return <Panel title="Photos and videos" description="Photos up to 8 MB, videos up to 50 MB. Choose them when you edit a part of the website." actions={<PhotoUploader website={site.id} />}>{media.length ? <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{media.map((m) => <li key={m.id} className="text-sm"><Thumb src={m.url} className="aspect-square w-full" /><div className="mt-1.5 flex items-center justify-between gap-2"><span className="truncate">{m.filename}</span><ActionButton variant="ghost" size="icon-sm" aria-label={`Delete ${m.filename}`} action={act.deleteMedia.bind(null, site.id, m.id)} confirm={{ title: "Delete this file?", description: "It is removed for good.", label: "Delete file" }}><Trash2 /></ActionButton></div></li>)}</ul> : <Empty title="Nothing uploaded yet" />}</Panel>;
}

