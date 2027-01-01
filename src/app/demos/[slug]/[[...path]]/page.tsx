import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoBar } from "@/components/site/DemoBar";
import { findPage, SiteRenderer } from "@/components/site/SiteRenderer";
import { isSupabaseConfigured } from "@/lib/env";
import { siteMetadata } from "@/lib/site/metadata";
import { bundledDemo } from "@/lib/templates";
import { loadSite } from "@/server/sites";

type Props = { params: Promise<{ slug: string; path?: string[] }> };

async function load({ params }: Props) {
  const { slug, path } = await params;
  let bundle = isSupabaseConfigured ? null : bundledDemo(slug);
  if (isSupabaseConfigured) {
    const result = await loadSite({ slug });
    // Customer websites are never served from this route, even when they are published.
    if (result.state === "ok" && result.bundle.site.is_demo) bundle = result.bundle;
  }
  const page = bundle && findPage(bundle, path);
  if (!bundle || !page) notFound();
  return { bundle, page, slug };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { bundle, page } = await load(props);
  return siteMetadata(bundle, page);
}

export default async function DemoPage(props: Props) {
  const { bundle, page, slug } = await load(props);
  const contactUrl = `/contact?website=${slug}`;
  return <><DemoBar contactUrl={contactUrl} /><SiteRenderer bundle={bundle} page={page} basePath={`/demos/${slug}`} mode="demo" contactUrl={contactUrl} /></>;
}
