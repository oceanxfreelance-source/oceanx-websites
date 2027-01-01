import type { Metadata } from "next";
import { safeUrl } from "./collections";
import type { SiteBundle, SitePage } from "./types";

const value = (bundle: SiteBundle, collection: string, field: string) => {
  const v = bundle.content.find((c) => c.is_singleton && c.collection === collection)?.data[field];
  return typeof v === "string" ? v : "";
};

export function siteMetadata(bundle: SiteBundle, page: SitePage, origin?: string): Metadata {
  const name = value(bundle, "business", "name") || bundle.site.name;
  const tagline = value(bundle, "business", "tagline");
  const title = page.seo.title || (page.slug === "" ? bundle.site.seo.title || [name, tagline].filter(Boolean).join(" | ") : `${page.title} | ${name}`);
  const description = page.seo.description || bundle.site.seo.description || value(bundle, "business", "description");
  const image = safeUrl(value(bundle, "hero", "image"));
  const logo = safeUrl(value(bundle, "business", "logo"));
  return {
    title: { absolute: title }, description,
    alternates: origin ? { canonical: `${origin}/${page.slug}`.replace(/\/$/, "") || origin } : undefined,
    openGraph: { title, description, siteName: name, type: "website", images: image ? [image] : undefined },
    icons: logo ? { icon: logo } : undefined,
    robots: bundle.site.is_demo ? { index: false, follow: false } : undefined,
  };
}

export function businessJsonLd(bundle: SiteBundle, origin: string) {
  const data = {
    "@context": "https://schema.org", "@type": "LocalBusiness", url: origin,
    name: value(bundle, "business", "name") || bundle.site.name, description: value(bundle, "business", "description") || undefined,
    telephone: value(bundle, "contact", "phone") || undefined, email: value(bundle, "contact", "email") || undefined,
    address: value(bundle, "contact", "address") || undefined, image: safeUrl(value(bundle, "hero", "image")) || undefined,
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
