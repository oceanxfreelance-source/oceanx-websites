import { z } from "zod";
import { COLLECTION_KEYS, type ContentData } from "./collections";

/** Design vocabulary that templates are composed from. Values are validated before they are saved. */
export const FONTS = ["fraunces", "marcellus", "cormorant", "instrument-serif", "newsreader", "young-serif", "bricolage", "syne", "unbounded", "archivo", "archivo-expanded", "barlow-condensed", "epilogue", "outfit", "sora", "figtree", "dm-sans", "karla", "manrope", "libre-franklin", "work-sans"] as const;
export const HEADERS = ["overlay", "solid", "centered", "contact-bar", "minimal", "pill", "float"] as const;
export const FOOTERS = ["columns", "statement", "compact", "seabed"] as const;
export const HEROES = ["full", "centered", "split", "editorial", "framed", "panorama", "collage", "panel", "poster", "waterline"] as const;
export const ABOUTS = ["split", "statement", "columns", "overlap", "immersed"] as const;
export const PAGE_HEADS = ["plain", "wave"] as const;
export const LAYOUTS = ["cards", "overlay", "rows", "ledger", "table", "numbered", "timeline", "bento", "scroller", "people", "faq", "stats", "pricing", "quotes", "schedule", "index", "panels", "depth-chart", "lines", "plans"] as const;
export const GALLERIES = ["grid", "masonry", "strip", "mosaic", "drift"] as const;
export const ENQUIRIES = ["split", "card", "band", "planner"] as const;
export const FORM_KINDS = ["general", "reservation", "table", "dive", "dive_trip", "surf", "booking", "quote", "viewing", "appointment", "rental", "consultation", "trial", "shoot"] as const;
export const TONES = ["default", "surface", "dark", "primary", "water"] as const;
export const SECTION_TYPES = ["hero", "page_header", "about", "items", "gallery", "enquiry", "hours", "map", "cta"] as const;

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour such as #0b2545");

export const themeSchema = z.object({
  bg: color, surface: color, text: color, muted: color, primary: color, onPrimary: color, accent: color, dark: color, onDark: color,
  display: z.enum(FONTS), body: z.enum(FONTS),
  radius: z.number().int().min(0).max(40),
  weight: z.number().int().min(300).max(900),
  caps: z.boolean().default(false),
  tracking: z.number().min(-0.06).max(0.2).default(-0.02),
  scale: z.number().min(0.7).max(1.5).default(1),
  button: z.enum(["pill", "square", "soft", "underline"]),
  // Set when a website overrides the header or footer of its template.
  header: z.enum(HEADERS).optional(),
  footer: z.enum(FOOTERS).optional(),
});
export type Theme = z.infer<typeof themeSchema>;

const short = z.string().trim().max(200).default("");
export const sectionSettingsSchema = z.object({
  variant: z.string().max(40).optional(),
  layout: z.enum([...LAYOUTS, ...GALLERIES]).optional(),
  collection: z.enum(COLLECTION_KEYS as [string, ...string[]]).optional(),
  tone: z.enum(TONES).default("default"),
  heading: short, intro: z.string().trim().max(500).default(""), image: z.string().max(1000).optional(),
  limit: z.number().int().min(0).max(60).optional(),
  form: z.enum(FORM_KINDS).optional(),
  link: z.string().regex(/^[a-z0-9-]*$/).max(60).optional(), linkLabel: z.string().max(60).optional(),
});
export type SectionSettings = z.input<typeof sectionSettingsSchema>;

export const templateConfigSchema = z.object({
  theme: themeSchema,
  header: z.enum(HEADERS),
  footer: z.enum(FOOTERS),
  editable: z.array(z.enum(COLLECTION_KEYS as [string, ...string[]])),
  pages: z.array(z.object({
    slug: z.string().regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, "Use lowercase letters, numbers and dashes"),
    title: z.string().min(1).max(60),
    nav: z.boolean().optional(),
    sections: z.array(sectionSettingsSchema.extend({ type: z.enum(SECTION_TYPES) })).max(30),
  })).min(1).max(20).refine((pages) => pages.filter((p) => p.slug === "").length === 1, "Exactly one page must be the home page (empty address).")
    .refine((pages) => new Set(pages.map((p) => p.slug)).size === pages.length, "Each page needs a different address."),
});
export type TemplateConfig = z.infer<typeof templateConfigSchema>;

export type TemplateContent = { singletons: Record<string, ContentData>; collections: Record<string, ContentData[]> };

export type ContentRow = { id: string; collection: string; is_singleton: boolean; data: ContentData };
export type SiteSection = { id: string; type: string; settings: SectionSettings };
export type SitePage = { id: string; slug: string; title: string; show_in_nav: boolean; seo: Record<string, string>; sections: SiteSection[] };

export type SiteBundle = {
  site: {
    id: string; name: string; slug: string; is_demo: boolean; template_id: string;
    theme: Theme; seo: Record<string, string>;
    config: { header: (typeof HEADERS)[number]; footer: (typeof FOOTERS)[number] };
    primary_domain: string | null; updated_at: string;
  };
  pages: SitePage[];
  content: ContentRow[];
};
