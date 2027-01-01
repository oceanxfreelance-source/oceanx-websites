import type { FormField } from "@/components/app/form";
import { humanize, toOptions } from "@/lib/schemas";
import { COLLECTIONS } from "@/lib/site/collections";
import { ABOUTS, ENQUIRIES, FONTS, FOOTERS, FORM_KINDS, GALLERIES, HEADERS, HEROES, LAYOUTS, PAGE_HEADS, SECTION_TYPES, TONES } from "@/lib/site/types";

const auto = { value: "", label: "Design default" };
const SECTION_LABELS: Record<string, string> = { page_header: "Page heading", items: "List of items", cta: "Call to action", hours: "Opening hours" };
export const sectionLabel = (type: string) => SECTION_LABELS[type] ?? humanize(type);
const color = (name: string, label: string): FormField => ({ name, label, type: "color" });

export const themeFields: FormField[] = [
  color("primary", "Main colour"), color("onPrimary", "Text on main colour"), color("accent", "Accent"), color("bg", "Background"), color("surface", "Tinted background"), color("text", "Text"), color("muted", "Secondary text"), color("dark", "Dark sections"), color("onDark", "Text on dark"),
  { name: "display", label: "Heading font", type: "select", options: toOptions(FONTS) }, { name: "body", label: "Body font", type: "select", options: toOptions(FONTS) },
  { name: "weight", label: "Heading weight (300 to 900)", type: "number", step: "50" }, { name: "scale", label: "Heading size (1 is normal)", type: "number", step: "0.05" }, { name: "tracking", label: "Heading letter spacing", type: "number", step: "0.01" }, { name: "radius", label: "Corner roundness (0 to 40)", type: "number", step: "1" },
  { name: "button", label: "Button shape", type: "select", options: toOptions(["pill", "square", "soft", "underline"]) }, { name: "header", label: "Header", type: "select", options: toOptions(HEADERS) }, { name: "footer", label: "Footer", type: "select", options: toOptions(FOOTERS) },
  { name: "caps", label: "Headings in capitals", type: "checkbox" },
];
export const pageFields = (home: boolean): FormField[] => [
  { name: "title", label: "Page name" }, ...(home ? [] : [{ name: "slug", label: "Web address", slugFrom: "title" } as FormField]),
  { name: "seo_title", label: "Search result title", wide: true }, { name: "seo_description", label: "Search result description", type: "textarea" },
  { name: "show_in_nav", label: "Show in the menu", type: "checkbox" }, { name: "is_enabled", label: "Visible to visitors", type: "checkbox" },
];
const only = (...types: string[]) => ({ field: "type", in: types });
export const sectionFields = (pages: { slug: string; title: string }[]): FormField[] => [
  { name: "type", label: "Section", type: "select", options: SECTION_TYPES.map((t) => ({ value: t, label: sectionLabel(t) })) }, { name: "tone", label: "Background", type: "select", options: toOptions(TONES) },
  { name: "collection", label: "Shows", type: "select", options: [{ value: "", label: "Choose" }, ...COLLECTIONS.filter((c) => !c.singleton).map((c) => ({ value: c.key, label: c.label }))], when: only("items") },
  { name: "layout", label: "Layout", type: "select", options: [auto, ...toOptions(LAYOUTS)], when: only("items") },
  { name: "layout", label: "Layout", type: "select", options: [auto, ...toOptions(GALLERIES)], when: only("gallery") },
  { name: "variant", label: "Style", type: "select", options: [auto, ...toOptions(HEROES)], when: only("hero") },
  { name: "variant", label: "Style", type: "select", options: [auto, ...toOptions(ABOUTS)], when: only("about") },
  { name: "variant", label: "Style", type: "select", options: [auto, ...toOptions(ENQUIRIES)], when: only("enquiry") },
  { name: "variant", label: "Style", type: "select", options: [auto, ...toOptions(PAGE_HEADS)], when: only("page_header") },
  { name: "form", label: "Form", type: "select", options: [auto, ...toOptions(FORM_KINDS)], when: only("enquiry") },
  { name: "limit", label: "Show at most", type: "number", step: "1", hint: "Leave empty to show all", when: only("items", "gallery") },
  { name: "heading", label: "Heading", wide: true, when: only("page_header", "about", "items", "gallery", "enquiry", "hours", "map", "cta") }, { name: "intro", label: "Intro text", type: "textarea", when: only("page_header", "about", "items", "gallery", "enquiry", "hours", "map", "cta") },
  { name: "image", label: "Background photo link", type: "url", wide: true, when: only("page_header", "cta") },
  { name: "link", label: "Link to page", type: "select", options: [{ value: "", label: "No link" }, ...pages.filter((p) => p.slug).map((p) => ({ value: p.slug, label: p.title }))], when: only("items", "gallery", "about", "cta") }, { name: "linkLabel", label: "Link text", when: only("items", "gallery", "about", "cta") },
];

/** Keeps only the settings that mean something for this type of section, so nothing stale is stored. */
export function cleanSection(values: Record<string, unknown> & { type: string }) {
  const fields = sectionFields([]).filter((f) => !f.when || f.when.in.includes(values.type));
  return Object.fromEntries(fields.flatMap((f) => {
    const v = values[f.name];
    const choice = f.name === "layout" || f.name === "variant";
    return f.name === "type" || v === "" || v === null || (choice && !f.options?.some((o) => o.value === v)) ? [] : [[f.name, v]];
  }));
}
