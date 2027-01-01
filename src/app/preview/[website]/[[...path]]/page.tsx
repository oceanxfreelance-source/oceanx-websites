import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { findPage, SiteRenderer } from "@/components/site/SiteRenderer";
import { getViewer } from "@/server/auth";
import { loadPreview } from "@/server/website-data";

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };
/** Shows unpublished changes. For administrators and the owner: the database only returns websites this person may see. Enquiries cannot be sent from here. */
export default async function Preview({ params }: { params: Promise<{ website: string; path?: string[] }> }) {
  const { website, path } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (!viewer.profile.is_active) notFound();
  const bundle = /^[0-9a-f-]{36}$/.test(website) ? await loadPreview(viewer.supabase, website) : null;
  const page = bundle && findPage(bundle, path);
  if (!bundle || !page) notFound();
  return <SiteRenderer bundle={bundle} page={page} basePath={`/preview/${website}`} mode="preview" contactUrl="/contact" />;
}
