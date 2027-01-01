import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { DemoBar } from "@/components/site/DemoBar";
import { findPage, SiteRenderer } from "@/components/site/SiteRenderer";
import { platformSiteUrl, SITE_URL } from "@/lib/env";
import { decodeTenant } from "@/lib/host";
import { businessJsonLd, siteMetadata } from "@/lib/site/metadata";
import { loadSite } from "@/server/sites";

/** Reached only through the proxy, which maps a validated hostname to the tenant key. */
type Props = { params: Promise<{ tenant: string; path?: string[] }> };

async function load({ params }: Props) {
  const { tenant, path } = await params;
  const key = decodeTenant(decodeURIComponent(tenant));
  if (!key) notFound();
  const result = await loadSite(key);
  if (result.state !== "ok") return { state: result.state } as const;
  const { bundle } = result;
  const primary = bundle.site.primary_domain;
  if (primary && !("hostname" in key && key.hostname === primary)) permanentRedirect(`https://${primary}/${(path ?? []).map(encodeURIComponent).join("/")}`);
  const page = findPage(bundle, path);
  if (!page) notFound();
  return { state: "ok", bundle, page, origin: "hostname" in key ? `https://${key.hostname}` : platformSiteUrl(key.slug) } as const;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const site = await load(props);
  return site.state === "ok" ? siteMetadata(site.bundle, site.page, site.origin) : { title: { absolute: "Website unavailable" }, robots: { index: false } };
}

export default async function TenantPage(props: Props) {
  const site = await load(props);
  if (site.state !== "ok") {
    return (
      <main className="grid min-h-svh place-items-center px-6 text-center">
        <div><h1 className="text-3xl font-semibold">This website is not available right now</h1><p className="mt-3 text-muted-foreground">{site.state === "not_found" ? "No website is connected to this address yet." : "Please check back soon."}</p></div>
      </main>
    );
  }
  const { bundle, page, origin } = site;
  const contactUrl = `${SITE_URL}/contact?website=${bundle.site.slug}`;
  return (
    <>
      {bundle.site.is_demo ? <DemoBar contactUrl={contactUrl} /> : <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: businessJsonLd(bundle, origin) }} />}
      <SiteRenderer bundle={bundle} page={page} mode={bundle.site.is_demo ? "demo" : "live"} contactUrl={contactUrl} />
    </>
  );
}
