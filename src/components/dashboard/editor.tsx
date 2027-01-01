import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { CollectionEditor, type Row } from "@/components/admin/content-editor";
import { Empty } from "@/components/app/ui";
import type { Db } from "@/lib/db/server";
import { COLLECTION_MAP, COLLECTIONS, type ContentData } from "@/lib/site/collections";
import type { SectionSettings } from "@/lib/site/types";
import { cn } from "@/lib/utils";
import { check } from "@/server/result";

const BUSINESS = ["business", "contact", "hours", "social", "team"];
const PAGE = ["hero", "gallery", "testimonials", "faq", "stats", "process"];
const groupOf = (key: string) => (PAGE.includes(key) ? "Look and feel" : BUSINESS.includes(key) ? "Your business" : "What you offer");

/** The owner's editor: a list of parts, and one part at a time beside it. On phones each has its own screen. */
export async function OwnerEditor({ site, db, base, part }: { site: { id: string; editable_fields: string[] }; db: Db; base: string; part?: string }) {
  const [content, sections, media] = await Promise.all([
    db.from("website_content").select("*").eq("website_id", site.id).order("position").order("created_at"), db.from("website_sections").select("settings").eq("website_id", site.id), db.from("website_media").select("id, url, filename").eq("website_id", site.id).order("created_at", { ascending: false }).limit(200),
  ]);
  const all = check(content);
  const used = new Set([...check(sections).map((s) => (s.settings as SectionSettings).collection), ...all.map((r) => r.collection), ...BUSINESS.slice(0, 4), "hero", "gallery"]);
  const shown = COLLECTIONS.filter((c) => used.has(c.key) && site.editable_fields.includes(c.key));
  if (!shown.length) return <Empty title="Editing is switched off">Contact OceanX to change your website.</Empty>;
  const chosen = shown.find((c) => c.key === part);
  const current = chosen ?? shown.find((c) => c.key === "hero") ?? shown[0];
  const rows = all.filter((r) => r.collection === current.key).toSorted((a, b) => (a.draft_position ?? a.position) - (b.draft_position ?? b.position)).map((r): Row => ({ id: r.id, data: (r.draft ?? r.data) as ContentData, isDraft: r.draft !== null, isNew: r.data === null, removing: r.draft_deleted, isSample: r.is_sample }));
  const note = (key: string) => {
    const mine = all.filter((r) => r.collection === key);
    if (mine.some((r) => r.draft !== null || r.draft_position !== null || r.draft_deleted)) return "Edited";
    return mine.some((r) => r.is_sample) ? "Example" : "";
  };
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
      <nav aria-label="Parts of your website" className={cn("grid gap-6 lg:sticky lg:top-10", chosen && "max-lg:hidden")}>{["Look and feel", "What you offer", "Your business"].map((group) => {
        const parts = shown.filter((c) => groupOf(c.key) === group);
        return parts.length > 0 && <div key={group}><h2 className="mb-1.5 px-3 text-sm text-muted-foreground">{group}</h2><ul className="max-lg:overflow-hidden max-lg:rounded-2xl max-lg:border max-lg:bg-card max-lg:divide-y lg:grid lg:gap-0.5">{parts.map((c) => {
          const active = c.key === current.key, tag = note(c.key);
          return <li key={c.key}><Link href={`${base}?tab=edit&part=${c.key}`} aria-current={active && chosen ? "true" : undefined} className={cn("flex items-center gap-2 px-4 py-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:rounded-lg lg:px-3 lg:py-2", active ? "lg:bg-card lg:text-foreground lg:shadow-[0_0_0_1px_var(--border)]" : "lg:text-muted-foreground lg:hover:bg-[#e9eef4] lg:hover:text-foreground")}><span className="min-w-0 flex-1 truncate">{c.label}</span>{tag && <span className={cn("shrink-0 text-xs font-normal", tag === "Edited" ? "text-[#1a4478]" : "text-muted-foreground")}>{tag}</span>}<ChevronRight className="size-4 text-muted-foreground lg:hidden" aria-hidden /></Link></li>;
        })}</ul></div>;
      })}</nav>
      <div className={cn("min-w-0", !chosen && "max-lg:hidden")}>
        <Link href={`${base}?tab=edit`} className="mb-4 inline-flex items-center gap-1 text-sm font-medium lg:hidden"><ChevronLeft className="size-4" aria-hidden />All parts</Link>
        <CollectionEditor key={current.key} website={site.id} collection={COLLECTION_MAP.get(current.key)!} rows={rows} media={check(media)} editable isDemo={false} owner />
      </div>
    </div>
  );
}
