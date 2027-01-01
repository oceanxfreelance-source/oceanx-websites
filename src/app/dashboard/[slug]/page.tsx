import { redirect } from "next/navigation";
import { PreviewFrame } from "@/components/admin/preview-frame";
import { Photos } from "@/components/admin/website-panels";
import { ActionButton } from "@/components/app/action-button";
import { OwnerEditor } from "@/components/dashboard/editor";
import { Home } from "@/components/dashboard/home";
import { billingFor, PaymentNotice, Payments } from "@/components/dashboard/payments";
import { OwnerShell, type OwnerTab } from "@/components/dashboard/shell";
import { Empty, Facts, PageHeader, Panel } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { websiteUrl } from "@/lib/env";
import { fmtDateTime, type SearchParams } from "@/lib/list";
import { humanize } from "@/lib/schemas";
import { type ContentData, safeUrl } from "@/lib/site/collections";
import { discardContent, publishContent } from "@/server/actions/websites";
import { getViewer, requireCustomer } from "@/server/auth";
import { check } from "@/server/result";

const TABS: [OwnerTab, string][] = [["home", "Home"], ["edit", "Edit website"], ["photos", "Photos and videos"], ["preview", "Preview"], ["messages", "Messages"], ["payments", "Payments"]];
const ABOUT: Record<OwnerTab, string> = { home: "How your website is doing.", edit: "Choose a part, change it, then publish.", photos: "Everything you have uploaded. Choose from these when you edit your website.", preview: "Your website with the changes you have not published yet.", messages: "Sent to you through your website.", payments: "Your plan, how to pay, and past payments." };
type Viewer = Awaited<ReturnType<typeof requireCustomer>>;

/** The owner's admin page for one website. */
export default async function OwnerWebsite({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SearchParams }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const viewer = await getViewer();
  if (viewer?.profile.role === "super_admin" && viewer.profile.is_active) {
    const { data } = await viewer.db.from("websites").select("id").eq("slug", slug).maybeSingle();
    redirect(data ? `/admin/websites/${data.id}?tab=content` : "/admin/websites");
  }
  const { db, websites } = await requireCustomer();
  const site = websites.find((w) => w.slug === slug);
  // Notifications point to /dashboard/payments without naming a website.
  if (!site) redirect(slug === "payments" && websites[0] ? `/dashboard/${websites[0].slug}?tab=payments` : "/dashboard");
  const tab = TABS.find(([k]) => k === query.tab)?.[0] ?? "home";
  const billing = await billingFor(db, site.id);
  const { count } = await db.from("website_content").select("id", { count: "exact", head: true }).eq("website_id", site.id).in("collection", site.editable_fields).or("draft.not.is.null,draft_position.not.is.null,draft_deleted.is.true");
  const domain = site.domains.find((d) => d.is_primary && d.status === "active") ?? site.domains.find((d) => d.status === "active");
  const live = site.status === "published";
  const url = live ? websiteUrl(site, domain?.hostname) : null;
  const base = `/dashboard/${site.slug}`;
  const { data: business } = await db.from("website_content").select("data").eq("website_id", site.id).eq("collection", "business").limit(1).maybeSingle();
  const logo = safeUrl(String((business?.data as ContentData | null)?.logo ?? ""));
  return (
    <OwnerShell slug={site.slug} name={site.name} logo={logo} email={viewer?.profile.email ?? ""} current={tab} tabs={TABS} marks={{ ...(count ? { edit: String(count) } : {}), ...(billing?.owes ? { payments: "Due" } : {}) }} state={{ live, label: live ? "Online" : site.status === "suspended" ? "Offline" : "Not online yet" }} url={url} others={websites.filter((w) => w.id !== site.id).map((w) => ({ slug: w.slug, name: w.name }))}>
      <PageHeader title={TABS.find(([k]) => k === tab)![1]} description={ABOUT[tab]} />
      {billing && tab !== "payments" && <PaymentNotice billing={billing} href={`${base}?tab=payments`} />}
      {tab === "home" ? <Home db={db} base={base} site={site} url={url} billing={billing} /> : tab === "payments" ? <Payments db={db} billing={billing} /> : tab === "edit" ? <OwnerEditor site={site} db={db} base={base} part={typeof query.part === "string" ? query.part : undefined} /> : tab === "photos" ? <Photos site={site} db={db} /> : tab === "preview" ? <Preview id={site.id} version={site.updated_at} db={db} /> : <Messages id={site.id} db={db} />}
      {Boolean(count) && <div role="status" className="fixed inset-x-0 bottom-0 z-40 border-t lg:left-64 bg-background shadow-[0_-6px_20px_rgb(10_37_71/.1)]"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm sm:px-8"><p><strong>{count} {count === 1 ? "change" : "changes"} not published.</strong> <span className="max-sm:hidden">Visitors still see the previous version.</span></p><div className="flex gap-2"><ActionButton variant="ghost" action={discardContent.bind(null, site.id)} confirm={{ title: "Discard all unpublished changes?", description: "This cannot be undone. What is already published stays as it is.", label: "Discard changes" }}>Discard</ActionButton><ActionButton action={publishContent.bind(null, site.id)}>Publish changes</ActionButton></div></div></div>}
    </OwnerShell>
  );
}

async function Preview({ id, version, db }: { id: string; version: string; db: Viewer["db"] }) {
  const pages = check(await db.from("website_pages").select("slug, title").eq("website_id", id).eq("is_enabled", true).order("position"));
  return <PreviewFrame website={id} pages={pages} version={version} />;
}

async function Messages({ id, db }: { id: string; db: Viewer["db"] }) {
  const list = check(await db.from("enquiries").select("id, name, email, phone, message, details, created_at").eq("website_id", id).order("created_at", { ascending: false }).limit(100));
  if (!list.length) return <Empty title="No messages yet">Messages sent through your website appear here.</Empty>;
  return <ul className="grid gap-4">{list.map((m) => {
    const details = Object.entries((m.details ?? {}) as Record<string, unknown>).filter(([, v]) => v).map(([k, v]): [string, string] => [humanize(k), String(v)]);
    return <li key={m.id}><Panel title={m.name} description={fmtDateTime(m.created_at)} actions={<>{m.phone && <Button asChild size="sm" variant="outline"><a href={`tel:${m.phone.replace(/[^\d+]/g, "")}`}>Call {m.phone}</a></Button>}{m.email && <Button asChild size="sm" variant="outline"><a href={`mailto:${m.email}`}>Email</a></Button>}</>}>{m.message && <p className="mb-4 whitespace-pre-line text-sm">{m.message}</p>}{details.length > 0 && <Facts items={details} />}</Panel></li>;
  })}</ul>;
}
