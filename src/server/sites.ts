import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/server";
import type { SiteBundle } from "@/lib/site/types";

export type SiteResult = { state: "ok"; bundle: SiteBundle } | { state: "suspended" | "unpublished" | "not_found" };
type Key = { slug: string } | { hostname: string };

const tagOf = (key: Key) => ("slug" in key ? `site:s_${key.slug}` : `site:d_${key.hostname}`);

/** Loads a published website. Cached for five minutes and refreshed at once when its content is published. */
export const loadSite = cache(async (key: Key): Promise<SiteResult> => {
  if (!isSupabaseConfigured) return { state: "not_found" };
  const load = unstable_cache(async (): Promise<SiteResult> => {
    const { data, error } = await createPublicClient().rpc("get_public_site", "slug" in key ? { p_slug: key.slug } : { p_hostname: key.hostname });
    if (error) throw new Error(`Site lookup failed: ${error.message}`);
    const result = data as unknown as { state: SiteResult["state"] } & SiteBundle;
    return result.state === "ok" ? { state: "ok", bundle: { site: result.site, pages: result.pages, content: result.content } } : { state: result.state };
  }, ["site", tagOf(key)], { tags: [tagOf(key)], revalidate: 300 });
  return load();
});

export function refreshSite(key: Key) {
  revalidateTag(tagOf(key), { expire: 0 });
}
