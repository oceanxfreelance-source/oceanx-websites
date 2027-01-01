import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { findPage, SiteRenderer } from "@/components/site/SiteRenderer";
import { SITE_URL, WILDCARD_ENABLED, websiteUrl } from "@/lib/env";
import { businessJsonLd, siteMetadata } from "@/lib/site/metadata";
import { loadSite } from "@/server/sites";

/** Customer websites that do not have a domain of their own yet. Moves on to the real address once there is one. */
type Props = { params: Promise<{ slug: string; path?: string[] }> };

async function load({ params }: Props) {
  const { slug, path } = await params;
  const result = await loadSite({ slug });
  if (result.state === "not_found" || (result.state === "ok" && result.bundle.site.is_demo)) notFound();
  if (result.state !== "ok") return null;
  const { bundle } = result;
  const address = websiteUrl(bundle.site, bundle.site.primary_domain);
  if (bundle.site.primary_domain || WILDCARD_ENABLED) redirect(`${address}/${(path ?? []).map(encodeURIComponent).join("/")}`);
  const page = findPage(bundle, path);
  if (!page) notFound();
  return { bundle, page, address };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const site = await load(props);
  return site ? siteMetadata(site.bundle, site.page, site.address) : { title: { absolute: "Website unavailable" }, robots: { index: false } };
}

export default async function WebsitePage(props: Props) {
  const site = await load(props);
  if (!site) return <main className="grid min-h-svh place-items-center px-6 text-center"><div><h1 className="text-3xl font-semibold">This website is not available right now</h1><p className="mt-3 text-muted-foreground">Please check back soon.</p></div></main>;
  const { bundle, page, address } = site;
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: businessJsonLd(bundle, address) }} /><SiteRenderer bundle={bundle} page={page} basePath={`/w/${bundle.site.slug}`} mode="live" contactUrl={`${SITE_URL}/contact?website=${bundle.site.slug}`} /></>;
}
