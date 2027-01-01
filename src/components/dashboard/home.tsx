import { ArrowRight, CheckCircle2, ExternalLink, SquarePen } from "lucide-react";
import Link from "next/link";
import { Panel, Status } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import type { Db } from "@/lib/db/server";
import { fmtDate, fmtDateTime, fmtMoney, today } from "@/lib/list";
import { COLLECTIONS } from "@/lib/site/collections";
import { check } from "@/server/result";
import { Miniature } from "./miniature";
import type { billingFor } from "./payments";

type Props = { db: Db; base: string; site: { id: string; status: string; editable_fields: string[]; updated_at: string }; url: string | null; billing: Awaited<ReturnType<typeof billingFor>> };

export async function Home({ db, base, site, url, billing }: Props) {
  const from = new Date(`${today()}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 29);
  const since = from.toISOString().slice(0, 10);
  const [stats, messages, recent, samples] = await Promise.all([
    db.from("website_stats").select("event, count").eq("website_id", site.id).gte("day", since),
    db.from("enquiries").select("id, name, message, created_at").eq("website_id", site.id).order("created_at", { ascending: false }).limit(4),
    db.from("enquiries").select("id", { count: "exact", head: true }).eq("website_id", site.id).gte("created_at", `${since}T00:00:00+05:00`),
    db.from("website_content").select("collection").eq("website_id", site.id).eq("is_sample", true).is("draft", null).eq("draft_deleted", false).in("collection", site.editable_fields),
  ]);
  const total = (match: (event: string) => boolean) => check(stats).filter((s) => match(s.event)).reduce((n, s) => n + s.count, 0);
  const figures: [string, number][] = [["Visits", total((e) => e === "visit")], ["Messages", recent.count ?? 0], ["Calls, WhatsApp and email taps", total((e) => e !== "visit")]];
  const example = new Set(check(samples).map((s) => s.collection));
  const todo = COLLECTIONS.filter((c) => example.has(c.key));
  const live = site.status === "published";
  const list = check(messages);
  return (
    <div className="grid gap-6">
      <section className="grid overflow-hidden rounded-2xl border bg-card lg:grid-cols-[1.35fr_1fr]">
        <Miniature src={`/preview/${site.id}`} />
        <div className="flex flex-col items-start justify-center gap-4 p-6 sm:p-8">
          <Status value={live ? "published" : site.status === "suspended" ? "suspended" : "pending"} label={live ? "Online" : site.status === "suspended" ? "Offline" : "Not online yet"} />
          <div><h2 className="text-xl font-semibold tracking-tight text-balance">{live ? "Your website is online" : site.status === "suspended" ? "Your website is offline" : "Your website is being prepared"}</h2><p className="mt-1.5 text-sm text-muted-foreground">{live && url ? <span className="break-all">{url.replace(/^https?:\/\//, "")}</span> : site.status === "suspended" ? "Everything you added is safe. Contact OceanX to bring it back." : "You can already edit it. OceanX puts it online when it is ready."}</p></div>
          <div className="flex flex-wrap gap-2"><Button asChild><Link href={`${base}?tab=edit`}><SquarePen aria-hidden />Edit website</Link></Button>{live && url ? <Button asChild variant="outline"><a href={url} target="_blank"><ExternalLink aria-hidden />Visit</a></Button> : <Button asChild variant="outline"><Link href={`${base}?tab=preview`}>Preview</Link></Button>}</div>
        </div>
      </section>

      <section aria-label="Last 30 days" className="rounded-2xl border bg-card p-6"><h2 className="text-sm text-muted-foreground">Last 30 days</h2><dl className="mt-4 grid gap-5 sm:grid-cols-3 sm:divide-x">{figures.map(([label, value], i) => <div key={label} className={`flex items-baseline justify-between gap-4 sm:block ${i ? "sm:pl-6" : ""}`}><dt className="text-sm sm:mb-1">{label}</dt><dd className="text-2xl font-semibold tracking-tight sm:text-3xl">{value.toLocaleString("en")}</dd></div>)}</dl></section>

      <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="grid gap-6">
          <Panel title="Latest messages" className="rounded-2xl" actions={list.length > 0 && <Link href={`${base}?tab=messages`} className="text-sm font-medium underline-offset-4 hover:underline">See all</Link>}>{list.length ? <ul className="-my-3 divide-y">{list.map((m) => <li key={m.id} className="py-3 text-sm"><div className="flex items-baseline justify-between gap-4"><p className="truncate font-medium">{m.name}</p><p className="shrink-0 text-xs text-muted-foreground">{fmtDateTime(m.created_at)}</p></div>{m.message && <p className="mt-0.5 line-clamp-2 text-muted-foreground">{m.message}</p>}</li>)}</ul> : <p className="text-sm text-muted-foreground">When a visitor writes to you through the website, the message appears here.</p>}</Panel>
          {billing && <Panel title="Plan" className="rounded-2xl" actions={<Link href={`${base}?tab=payments`} className="text-sm font-medium underline-offset-4 hover:underline">Payments</Link>}><p className="text-sm"><span className="font-medium">{billing.sub.subscription_plans?.name}</span>, {fmtMoney(Number(billing.sub.price) - Number(billing.sub.discount), billing.sub.currency)} a {billing.sub.billing_cycle === "annual" ? "year" : "month"}</p><p className="mt-1 text-sm text-muted-foreground">{billing.waiting ? "Your latest slip is being checked" : billing.owes ? "Payment needed" : billing.sub.renewal_date ? `Next payment ${fmtDate(billing.sub.renewal_date)}` : ""}</p></Panel>}
        </div>
        <Panel title="Make it yours" className="rounded-2xl" description={todo.length ? "These parts still show example text or photos." : undefined}>{todo.length ? <ul className="-mx-2 -mb-2">{todo.map((c) => <li key={c.key}><Link href={`${base}?tab=edit&part=${c.key}`} className="group flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted">{c.label}<ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden /></Link></li>)}</ul> : <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-4.5 text-[#1f8a4c]" aria-hidden />Everything on your website is your own.</p>}</Panel>
      </div>
    </div>
  );
}
