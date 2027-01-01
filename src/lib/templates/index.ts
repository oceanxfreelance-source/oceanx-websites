import type { z } from "zod";
import type { SiteBundle, templateConfigSchema, TemplateConfig, TemplateContent } from "../site/types";
import { diveExcursion } from "./dive-excursion";

export type TemplateDefinition = {
  slug: string;
  name: string;
  industry: string;
  description: string;
  preview: string;
  demo: { slug: string; name: string };
  config: z.input<typeof templateConfigSchema>;
  content: TemplateContent;
};

/** Templates shipped with the platform. `npm run catalogue` turns them into a database migration. */
export const TEMPLATES: TemplateDefinition[] = [diveExcursion];

/** Renders a shipped demo straight from code, so demos work before a database is connected. */
export function bundledDemo(slug: string): SiteBundle | null {
  const t = TEMPLATES.find((x) => x.demo.slug === slug);
  if (!t) return null;
  const config = t.config as TemplateConfig;
  return {
    site: { id: "00000000-0000-4000-8000-000000000000", name: t.demo.name, slug, is_demo: true, template_id: "", theme: config.theme, seo: {}, config: { header: config.header, footer: config.footer }, primary_domain: null, updated_at: "" },
    pages: config.pages.map((p, i) => ({ id: `p${i}`, slug: p.slug, title: p.title, show_in_nav: p.nav ?? true, seo: {}, sections: p.sections.map(({ type, ...settings }, j) => ({ id: `s${i}-${j}`, type, settings })) })),
    content: [
      ...Object.entries(t.content.singletons).map(([collection, data]) => ({ id: collection, collection, is_singleton: true, data })),
      ...Object.entries(t.content.collections).flatMap(([collection, list]) => list.map((data, i) => ({ id: `${collection}-${i}`, collection, is_singleton: false, data }))),
    ],
  };
}
