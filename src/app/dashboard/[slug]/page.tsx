import Link from "next/link";
import { redirect } from "next/navigation";
import { PreviewFrame } from "@/components/admin/preview-frame";
import { Content, Photos } from "@/components/admin/website-panels";
import { ActionButton } from "@/components/app/action-button";
import { billingFor, PaymentNotice, Payments } from "@/components/dashboard/payments";
import { Empty, Facts, PageHeader, Panel, Status, Tabs } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { websiteUrl } from "@/lib/env";
import { fmtDateTime, type SearchParams } from "@/lib/list";
import { humanize } from "@/lib/schemas";
import { signOut } from "@/server/actions/auth";
import { discardContent, publishContent } from "@/server/actions/websites";
import { getViewer, requireCustomer } from "@/server/auth";
import { check } from "@/server/result";

const TABS: [string, string][] = [["edit", "Edit website"], ["photos", "Photos and videos"], ["preview", "Preview"], ["messages", "Messages"], ["payments", "Payments"]];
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
  const tab = TABS.find(([k]) => k === query.tab)?.[0] ?? "edit";
  const billing = await billingFor(db, site.id);
  const { count } = await db.from("website_content").select("id", { count: "exact", head: true }).eq("website_id", site.id).in("collection", site.editable_fields).or("draft.not.is.null,draft_position.not.is.null,draft_deleted.is.true");
  const domain = site.domains.find((d) => d.is_primary && d.status === "active") ?? site.domains.find((d) => d.status === "active");
  const live = site.status === "published";
  return (
    <div className="min-h-svh">
      <header className="border-b bg-primary text-primary-foreground"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-8"><p className="font-bold">{site.name}</p><div className="flex items-center gap-4 text-sm">{websites.length > 1 && <nav aria-label="Your websites" className="flex flex-wrap gap-4">{websites.filter((w) => w.id !== site.id).map((w) => <Link key={w.id} href={`/dashboard/${w.slug}`} className="underline underline-offset-4">{w.name}</Link>)}</nav>}<Link href="/reset-password" className="underline-offset-4 hover:underline">Change password</Link><form action={signOut}><button className="cursor-pointer underline-offset-4 hover:underline">Sign out</button></form></div></div></header>
      <main className="mx-auto max-w-6xl px-4 py-8 pb-28 sm:px-8">
        <PageHeader title="Your website" description={live ? "Change anything below, then publish it." : <span className="flex flex-wrap items-center gap-3"><Status value={live ? "published" : site.status === "suspended" ? "suspended" : "pending"} label={site.status === "suspended" ? "Offline" : "Not online yet"} />{site.status === "suspended" ? "Contact OceanX to bring it back online." : "You can already edit it. OceanX puts it online when it is ready."}</span>}>{live && <Button asChild variant="outline"><a href={websiteUrl(site, domain?.hostname)} target="_blank">Visit website</a></Button>}</PageHeader>
        <Tabs base={`/dashboard/${site.slug}`} current={tab} tabs={TABS} />
        {billing && tab !== "payments" && <PaymentNotice billing={billing} href={`/dashboard/${site.slug}?tab=payments`} />}
        {tab === "payments" ? <Payments db={db} billing={billing} /> : tab === "edit" ? (site.editable_fields.length ? <Content site={site} db={db} owner /> : <Empty title="Editing is switched off">Contact OceanX to change your website.</Empty>) : tab === "photos" ? <Photos site={site} db={db} /> : tab === "preview" ? <Preview id={site.id} version={site.updated_at} db={db} /> : <Messages id={site.id} db={db} />}
      </main>
      {Boolean(count) && <div role="status" className="fixed inset-x-0 bottom-0 z-40 border-t bg-background shadow-[0_-6px_20px_rgb(10_37_71/.1)]"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm sm:px-8"><p><strong>{count} {count === 1 ? "change" : "changes"} not published.</strong> <span className="max-sm:hidden">Visitors still see the previous version.</span></p><div className="flex gap-2"><ActionButton variant="ghost" action={discardContent.bind(null, site.id)} confirm={{ title: "Discard all unpublished changes?", description: "This cannot be undone. What is already published stays as it is.", label: "Discard changes" }}>Discard</ActionButton><ActionButton action={publishContent.bind(null, site.id)}>Publish changes</ActionButton></div></div></div>}
    </div>
  );
}

async function Preview({ id, version, db }: { id: string; version: string; db: Viewer["db"] }) {
  const pages = check(await db.from("website_pages").select("slug, title").eq("website_id", id).eq("is_enabled", true).order("position"));
  return <><p className="mb-4 text-sm text-muted-foreground">Includes your changes that are not published yet.</p><PreviewFrame website={id} pages={pages} version={version} /></>;
}

async function Messages({ id, db }: { id: string; db: Viewer["db"] }) {
  const list = check(await db.from("enquiries").select("id, name, email, phone, message, details, created_at").eq("website_id", id).order("created_at", { ascending: false }).limit(100));
  if (!list.length) return <Empty title="No messages yet">Messages sent through your website appear here.</Empty>;
  return <ul className="grid gap-4">{list.map((m) => {
    const details = Object.entries((m.details ?? {}) as Record<string, unknown>).filter(([, v]) => v).map(([k, v]): [string, string] => [humanize(k), String(v)]);
    return <li key={m.id}><Panel title={m.name} description={fmtDateTime(m.created_at)} actions={<>{m.phone && <Button asChild size="sm" variant="outline"><a href={`tel:${m.phone.replace(/[^\d+]/g, "")}`}>Call {m.phone}</a></Button>}{m.email && <Button asChild size="sm" variant="outline"><a href={`mailto:${m.email}`}>Email</a></Button>}</>}>{m.message && <p className="mb-4 whitespace-pre-line text-sm">{m.message}</p>}{details.length > 0 && <Facts items={details} />}</Panel></li>;
  })}</ul>;
}
