import { ArrowRight, Check, Clock, Mail, MapPin, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { COLLECTION_MAP, safeUrl, videoSource, type ContentData } from "@/lib/site/collections";
import { depthRange } from "@/lib/site/depth";
import { FORMS, type FormKind } from "@/lib/site/forms";
import type { SectionSettings } from "@/lib/site/types";
import { EnquiryForm, VideoTile } from "./client";
import { DepthExplorer } from "./explorer";
import { Lightbox, type Slide } from "./lightbox";
import { canOptimize, Pic, rows, str, WhatsAppIcon, whatsappUrl, type Ctx } from "./parts";

type Props = { ctx: Ctx; s: SectionSettings };
type Item = { id: string; data: ContentData };

function Heading({ ctx, s, className = "", center = false }: Props & { className?: string; center?: boolean }) {
  if (!s.heading && !s.intro) return null;
  return (
    <div className={`mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 lg:mb-14 ${center ? "justify-center text-center" : ""} ${className}`}>
      <div className="max-w-2xl">{s.heading && <h2>{s.heading}</h2>}{s.intro && <p className="muted mt-4 text-lg">{s.intro}</p>}</div>
      {!center && <More ctx={ctx} s={s} />}
    </div>
  );
}

function More({ ctx, s }: Props) {
  if (!s.link || !ctx.hasPage(s.link)) return null;
  return <Link href={ctx.href(s.link)} prefetch={false} className="inline-flex min-h-11 items-center gap-2 font-semibold underline decoration-1 underline-offset-8">{s.linkLabel || "View all"}<ArrowRight className="size-4" aria-hidden /></Link>;
}

function Specs({ collection, data, className = "" }: { collection: string; data: ContentData; className?: string }) {
  const def = COLLECTION_MAP.get(collection);
  const facts = (def?.specs ?? []).map((name) => [def!.fields.find((f) => f.name === name)!.label, str(data, name)]).filter(([, v]) => v);
  if (!facts.length) return null;
  return <dl className={`grid grid-cols-2 gap-x-6 gap-y-3 text-[.9375rem] ${className}`}>{facts.map(([label, value]) => <div key={label}><dt className="muted">{label}</dt><dd className="font-medium">{value}</dd></div>)}</dl>;
}

function Features({ data, className = "" }: { data: ContentData; className?: string }) {
  const list = rows(data);
  return list.length ? <ul className={`grid gap-2 ${className}`}>{list.map((f) => <li key={f} className="flex gap-2.5"><Check className="mt-1.5 size-4 shrink-0" aria-hidden /><span>{f}</span></li>)}</ul> : null;
}

const Price = ({ data }: { data: ContentData }) => (str(data, "price") ? <span className="price">{str(data, "price")}</span> : null);
const Paragraphs = ({ text }: { text: string }) => <>{text.split(/\n{2,}/).filter(Boolean).map((p) => <p key={p.slice(0, 40)} className="mt-4 whitespace-pre-line first:mt-0">{p}</p>)}</>;
const groupBy = (items: Item[], key: string) => items.reduce((map, item) => map.set(str(item.data, key) || "More", [...(map.get(str(item.data, key) || "More") ?? []), item]), new Map<string, Item[]>());

/** Opens the contact page with this trip or course already chosen. */
function Ask({ ctx, data, className = "", children }: { ctx: Ctx; data: ContentData; className?: string; children: React.ReactNode }) {
  if (!ctx.hasPage("contact")) return null;
  return <a href={`${ctx.href("contact")}?about=${encodeURIComponent(str(data, "title"))}`} className={className || "inline-flex min-h-11 items-center gap-2 font-semibold underline decoration-1 underline-offset-8"}>{children}<ArrowRight className="size-4" aria-hidden /></a>;
}

function DepthChart({ ctx, s, items }: Props & { items: Item[] }) {
  const sites = items.map(({ id, data }) => {
    const def = COLLECTION_MAP.get(s.collection ?? "");
    const facts = (def?.specs ?? []).map((name): [string, string] => [def!.fields.find((f) => f.name === name)!.label, str(data, name)]).filter(([, v]) => v);
    return { id, title: str(data, "title"), description: str(data, "description"), facts, range: depthRange(str(data, "depth")) };
  });
  const feet = items.some(({ data }) => /\b(ft|feet)\b/i.test(str(data, "depth")));
  const deepest = Math.max(10, ...sites.map((x) => x.range?.[1] ?? 0));
  return (
    <section data-tone="water" className="explorer">
      <DepthExplorer sites={sites} unit={feet ? "ft" : "m"} max={Math.ceil((deepest * 1.06) / 5) * 5} heading={<Heading ctx={ctx} s={s} />}
        photos={items.map(({ id, data }) => <Pic key={id} src={str(data, "image")} sizes="100vw" />)} action={ctx.hasPage("contact") ? { href: ctx.href("contact"), label: "Ask about this dive" } : null} />
    </section>
  );
}

function ItemsBody({ ctx, layout, collection, items }: { ctx: Ctx; layout: string; collection: string; items: Item[] }) {
  const hasGroups = items.some((i) => str(i.data, "category"));
  switch (layout) {
    case "panels":
      return <ul className="panels">{items.map(({ id, data }) => (
        <li key={id} className="on-photo r">
          <Pic src={str(data, "image")} sizes="(min-width: 1024px) 50vw, 80vw" />
          <div className="w-full min-w-0 p-6"><h3>{str(data, "title")}</h3><p className="mt-1.5 flex flex-wrap gap-x-4">{["price", "duration"].map((k) => str(data, k) && <span key={k} className="whitespace-nowrap">{str(data, k)}</span>)}</p>
            <div className="more"><div><p className="pt-3">{str(data, "description")}</p><Ask ctx={ctx} data={data}>Ask about this trip</Ask></div></div></div>
        </li>))}</ul>;
    case "lines":
      return <ol className="lines">{items.map(({ id, data }, i) => (
        <li key={id} style={{ "--i": i } as React.CSSProperties}>
          <h3>{str(data, "title")}</h3><p className="mt-2 text-lg"><Price data={data} /></p><p className="muted mt-3">{str(data, "description")}</p>
          <Specs collection={collection} data={data} className="mt-4 !grid-cols-1" /><div className="mt-2"><Ask ctx={ctx} data={data}>Ask about this</Ask></div>
        </li>))}</ol>;
    case "plans":
      return <ul className="plans">{items.map(({ id, data }) => (
        <li key={id}><h3>{str(data, "title")}</h3><p className="display mt-5 text-[calc(clamp(2.4rem,1.6rem+2vw,3.5rem)*var(--hs))]">{str(data, "price")}</p>{str(data, "duration") && <p className="mt-1 font-semibold">{str(data, "duration")}</p>}<p className="muted mt-4">{str(data, "description")}</p><Features data={data} className="mb-5 mt-6" /><div className="mt-auto"><Ask ctx={ctx} data={data}>Ask about this package</Ask></div></li>))}</ul>;
    case "overlay":
      return <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(({ id, data }, i) => (
        <li key={id} className={`on-photo zoom r relative flex aspect-[4/5] items-end ${items.length % 3 === 2 && i < 2 ? "lg:aspect-[6/5] lg:[&:nth-child(1)]:col-span-2" : ""}`}>
          <Pic src={str(data, "image")} className="!absolute inset-0" sizes="(min-width: 1024px) 33vw, 100vw" /><div className="shade" />
          <div className="relative w-full p-6"><div className="flex items-baseline justify-between gap-4"><h3>{str(data, "title")}</h3><Price data={data} /></div><p className="mt-2 line-clamp-3">{str(data, "description")}</p></div>
        </li>))}</ul>;
    case "rows":
      return <ul className="grid gap-16 lg:gap-24">{items.map(({ id, data }, i) => (
        <li key={id} className="zoom grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
          <Pic src={str(data, "image")} className={`r aspect-[4/3] ${i % 2 ? "lg:order-2" : ""}`} />
          <div><h3 className="!text-[calc(clamp(1.6rem,1.2rem+1.4vw,2.4rem)*var(--hs))]">{str(data, "title")}</h3><div className="mt-2 text-lg"><Price data={data} /></div><p className="muted mt-4">{str(data, "description")}</p><Specs collection={collection} data={data} className="rule mt-6 pt-6" /><Features data={data} className="mt-6" /><div className="mt-5"><Ask ctx={ctx} data={data}>Ask about this</Ask></div></div>
        </li>))}</ul>;
    case "ledger": {
      const groups = hasGroups ? [...groupBy(items, "category")] : [["", items] as const];
      return <div className={`grid gap-x-16 gap-y-12 ${groups.length > 1 ? "lg:grid-cols-2" : ""}`}>{groups.map(([group, list]) => (
        <div key={group}>{group && <h3 className="mb-5 !text-[calc(1.75rem*var(--hs))]">{group}</h3>}
          <ul>{list.map(({ id, data }) => <li key={id} className="rule py-4"><div className="flex items-baseline justify-between gap-6"><span className="text-lg font-semibold">{str(data, "title")}</span><Price data={data} /></div><p className="muted max-w-prose">{[str(data, "description"), str(data, "duration")].filter(Boolean).join(" · ")}</p></li>)}</ul>
        </div>))}</div>;
    }
    case "table":
      return <ul>{items.map(({ id, data }) => (
        <li key={id} className="rule grid gap-5 py-7 md:grid-cols-[9rem_1fr_1fr] lg:grid-cols-[11rem_5fr_6fr] lg:gap-10">
          <Pic src={str(data, "image")} className="r hidden aspect-[4/3] md:block" sizes="11rem" />
          <div><div className="flex flex-wrap items-baseline justify-between gap-x-5"><h3>{str(data, "title")}</h3><Price data={data} /></div><p className="muted mt-2">{str(data, "description")}</p></div>
          <Specs collection={collection} data={data} className="content-start lg:grid-cols-4" />
        </li>))}</ul>;
    case "numbered":
      return <ol className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">{items.map(({ id, data }, i) => <li key={id}><span className="display text-5xl" style={{ color: "var(--link)" }}>{i + 1}</span><h3 className="mt-4">{str(data, "title")}</h3><p className="muted mt-2">{str(data, "description")}</p></li>)}</ol>;
    case "timeline":
      return <ol className="max-w-3xl">{items.map(({ id, data }) => <li key={id} className="relative border-l pb-10 pl-8 last:pb-0" style={{ borderColor: "var(--line)" }}><span className="absolute -left-[7px] top-1.5 size-[13px] rounded-full" style={{ background: "var(--link)" }} /><h3>{str(data, "title")}</h3><p className="muted mt-2">{str(data, "description")}</p></li>)}</ol>;
    case "bento":
      return <ul className="grid auto-rows-fr gap-4 md:grid-cols-6">{items.map(({ id, data }, i) => (
        <li key={id} className={`card zoom flex flex-col ${i % 5 < 2 ? "md:col-span-3" : "md:col-span-2"}`}>
          {str(data, "image") && <Pic src={str(data, "image")} className="aspect-[16/10]" sizes="(min-width: 768px) 50vw, 100vw" />}
          <div className="p-6"><div className="flex flex-wrap items-baseline justify-between gap-x-4"><h3>{str(data, "title")}</h3><Price data={data} /></div><p className="muted mt-2">{str(data, "description")}</p><Specs collection={collection} data={data} className="mt-4" /></div>
        </li>))}</ul>;
    case "scroller":
      return <ul className="scroller" tabIndex={0} aria-label="Scrollable list">{items.map(({ id, data }) => <li key={id} className="zoom"><Pic src={str(data, "image")} className="r aspect-[3/4]" sizes="24rem" /><div className="mt-4 flex items-baseline justify-between gap-4"><h3>{str(data, "title")}</h3><Price data={data} /></div><p className="muted mt-1">{str(data, "description")}</p><Specs collection={collection} data={data} className="mt-3" /></li>)}</ul>;
    case "people":
      return <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{items.map(({ id, data }) => (
        <li key={id} className="flex gap-5">
          {str(data, "image") ? <Pic src={str(data, "image")} className="size-24 shrink-0 rounded-full" sizes="96px" /> : <span aria-hidden className="display grid size-20 shrink-0 place-items-center rounded-full text-2xl" style={{ background: "var(--btn)", color: "var(--btn-text)" }}>{str(data, "title").split(/\s+/).filter((w) => !w.endsWith(".")).map((w) => w[0]).slice(0, 2).join("")}</span>}
          <div><h3>{str(data, "title")}</h3><p className="font-medium">{str(data, "role")}</p><p className="muted mt-2">{str(data, "description")}</p></div>
        </li>))}</ul>;
    case "faq":
      return <div className="max-w-3xl">{items.map(({ id, data }) => <details key={id} className="rule py-5"><summary className="flex items-center justify-between gap-6 text-lg font-semibold">{str(data, "title")}<Plus className="plus size-5 shrink-0 transition-transform" aria-hidden /></summary><p className="muted mt-3 max-w-prose whitespace-pre-line">{str(data, "description")}</p></details>)}</div>;
    case "stats":
      return <dl className="grid grid-cols-2 gap-x-8 gap-y-10 lg:grid-cols-4">{items.map(({ id, data }) => <div key={id} className="flex flex-col-reverse justify-end"><dt className="muted mt-2">{str(data, "description")}</dt><dd className="display text-[calc(clamp(2.25rem,1.6rem+2.6vw,4rem)*var(--hs))]">{str(data, "title")}</dd></div>)}</dl>;
    case "pricing":
      return <ul className="grid gap-5 lg:grid-cols-3">{items.map(({ id, data }) => <li key={id} className="card flex flex-col p-7 sm:p-8"><h3>{str(data, "title")}</h3><p className="display mt-4 text-[calc(2rem*var(--hs))]">{str(data, "price")}</p><p className="muted mt-3">{str(data, "description")}</p><Specs collection={collection} data={data} className="mt-5" /><Features data={data} className="rule mt-6 pt-6" /></li>)}</ul>;
    case "quotes":
      return <ul className="grid gap-10 lg:grid-cols-2">{items.map(({ id, data }) => <li key={id}><blockquote className="display text-[calc(1.6rem*var(--hs))] !leading-snug">{str(data, "description")}</blockquote><p className="muted mt-4">{[str(data, "title"), str(data, "role")].filter(Boolean).join(", ")}</p></li>)}</ul>;
    case "schedule":
      return <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">{[...groupBy(items, "category")].map(([day, list]) => <div key={day}><h3 className="mb-3">{day}</h3><ul>{list.map(({ id, data }) => <li key={id} className="rule py-3"><div className="flex justify-between gap-4 font-semibold"><span>{str(data, "title")}</span><span className="price">{str(data, "time")}</span></div><span className="muted">{str(data, "coach")}</span></li>)}</ul></div>)}</div>;
    case "index":
      return <ul>{items.map(({ id, data }) => <li key={id} className="rule zoom grid items-center gap-4 py-6 md:grid-cols-[1fr_1fr_10rem] md:gap-10"><h3 className="!text-[calc(clamp(1.5rem,1.1rem+1.8vw,2.5rem)*var(--hs))]">{str(data, "title")}</h3><div><p className="muted">{str(data, "description")}</p><Price data={data} /></div>{str(data, "image") ? <Pic src={str(data, "image")} className="r aspect-[16/9] md:aspect-[4/3]" sizes="(min-width: 768px) 10rem, 100vw" /> : <span />}</li>)}</ul>;
    default:
      return <ul className={`grid gap-x-6 gap-y-12 sm:grid-cols-2 ${items.length === 4 ? "lg:grid-cols-4" : items.length === 2 ? "" : "lg:grid-cols-3"}`}>{items.map(({ id, data }) => <li key={id} className="zoom">{str(data, "image") && <Pic src={str(data, "image")} className="r mb-5 aspect-[4/3]" sizes="(min-width: 1024px) 33vw, 100vw" />}<div className="flex items-baseline justify-between gap-4"><h3>{str(data, "title")}</h3><Price data={data} /></div><p className="muted mt-2">{str(data, "description")}</p><Specs collection={collection} data={data} className="mt-4" /><Features data={data} className="mt-4" /></li>)}</ul>;
  }
}

export function Items({ ctx, s }: Props) {
  const all = s.collection ? ctx.list(s.collection) : [];
  const items = s.limit ? all.slice(0, s.limit) : all;
  if (!items.length || !s.collection) return null;
  const layout = s.layout ?? "cards";
  if (layout === "depth-chart") return <DepthChart ctx={ctx} s={s} items={items} />;
  const beside = ["faq", "timeline"].includes(layout);
  return (
    <section data-tone={s.tone ?? "default"} className="section"><div className={`wrap reveal ${beside ? "grid gap-x-16 lg:grid-cols-[2fr_3fr]" : ""}`}>
      <Heading ctx={ctx} s={s} className={beside ? "!items-start self-start" : ""} /><ItemsBody ctx={ctx} layout={layout} collection={s.collection} items={items} />
    </div></section>
  );
}

export function About({ ctx, s }: Props) {
  const business = ctx.one("business");
  const about = str(business, "about");
  const image = str(business, "about_image");
  if (!about) return null;
  const heading = s.heading || str(business, "tagline") || `About ${str(business, "name")}`;
  const tone = s.tone ?? "default";
  if (s.variant === "immersed") {
    const [first, ...rest] = about.split(/\n{2,}/);
    const words = first.split(/\s+/);
    return <section data-tone="water" className="immersed"><Pic src={image} sizes="100vw" /><div className="wrap">{s.heading && <h2 className="mb-8">{s.heading}</h2>}<p className="display lead max-w-5xl">{words.map((w, i) => <span key={i} style={{ "--i": i / words.length } as React.CSSProperties}>{w} </span>)}</p><div className="mt-8 max-w-xl text-lg"><Paragraphs text={rest.join("\n\n")} /></div><div className="mt-5"><More ctx={ctx} s={s} /></div></div></section>;
  }
  if (s.variant === "statement") return <section data-tone={tone} className="section"><div className="wrap"><p className="display max-w-5xl text-[calc(clamp(1.6rem,1.1rem+2.2vw,3rem)*var(--hs))] !leading-[1.2]">{about.split(/\n{2,}/)[0]}</p><div className="muted mt-8 max-w-2xl"><Paragraphs text={about.split(/\n{2,}/).slice(1).join("\n\n")} /></div><div className="mt-6"><More ctx={ctx} s={s} /></div></div></section>;
  if (s.variant === "columns") return <section data-tone={tone} className="section"><div className="wrap"><h2 className="max-w-3xl">{heading}</h2><div className="muted mt-10 gap-14 text-lg md:columns-2"><Paragraphs text={about} /></div>{image && <Pic src={image} className="r mt-14 aspect-[21/9]" sizes="100vw" />}<div className="mt-6"><More ctx={ctx} s={s} /></div></div></section>;
  if (s.variant === "overlap") return <section data-tone={tone} className="section"><div className="wrap lg:grid lg:grid-cols-12"><Pic src={image} className="r aspect-[4/3] lg:col-span-8 lg:col-start-5 lg:row-start-1" /><div className="card relative mx-4 -mt-14 p-7 sm:p-10 lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:mx-0 lg:mt-0 lg:self-center"><h2>{heading}</h2><div className="muted mt-5"><Paragraphs text={about} /></div><More ctx={ctx} s={s} /></div></div></section>;
  return <section data-tone={tone} className="section"><div className="wrap grid items-center gap-10 lg:grid-cols-2 lg:gap-20"><div><h2>{heading}</h2><div className="muted mt-6 text-lg"><Paragraphs text={about} /></div><div className="mt-5"><More ctx={ctx} s={s} /></div></div><Pic src={image} className="r aspect-[4/5] max-h-[78svh] w-full" /></div></section>;
}

export function Gallery({ ctx, s }: Props) {
  const all = ctx.list("gallery").filter((g) => safeUrl(str(g.data, "image")) || videoSource(g.data.video));
  const items = s.limit ? all.slice(0, s.limit) : all;
  if (!items.length) return null;
  const slides: Slide[] = [];
  const figure = (item: Item, className: string, sizes?: string) => {
    const caption = str(item.data, "title");
    const source = videoSource(item.data.video);
    const cover = safeUrl(str(item.data, "image")) || (source?.kind === "youtube" ? `https://i.ytimg.com/vi/${source.id}/hqdefault.jpg` : "");
    const pic = cover && <Pic src={cover} alt={source ? "" : caption} className="r size-full" sizes={sizes} />;
    return <figure key={item.id} className={`zoom group relative ${className}`}>{source ? <VideoTile source={source} title={caption}>{pic || undefined}</VideoTile> : <button type="button" data-slide={slides.push({ src: cover, caption, optimize: canOptimize(cover) }) - 1} aria-label={`Open photo${caption ? `: ${caption}` : ""}`} className="slide">{pic}</button>}{caption && <figcaption className="sr-only">{caption}</figcaption>}</figure>;
  };
  let body: React.ReactNode;
  if (s.layout === "drift") {
    const strip = items.map((g) => figure(g, "", "36rem"));
    return <section data-tone={s.tone ?? "default"} className="section"><div className="wrap"><Heading ctx={ctx} s={s} /></div><div className="drift"><Lightbox slides={slides}><div>{strip}</div></Lightbox></div></section>;
  }
  if (s.layout === "strip") body = <div className="scroller !auto-cols-[min(84vw,38rem)]" tabIndex={0} aria-label="Photo gallery">{items.map((g) => figure(g, "aspect-[3/2]", "38rem"))}</div>;
  else if (s.layout === "masonry") body = <div className="gap-4 sm:columns-2 lg:columns-3">{items.map((g, i) => figure(g, `mb-4 break-inside-avoid ${["aspect-[3/4]", "aspect-[4/3]", "aspect-square"][i % 3]}`, "(min-width: 1024px) 33vw, 100vw"))}</div>;
  else if (s.layout === "mosaic") body = <div className="grid auto-rows-[11rem] grid-cols-2 gap-3 lg:auto-rows-[15rem] lg:grid-cols-4">{items.map((g, i) => figure(g, i % 5 === 0 ? "col-span-2 row-span-2" : ""))}</div>;
  else body = <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{items.map((g) => figure(g, "aspect-[4/3]", "(min-width: 1024px) 33vw, 50vw"))}</div>;
  return <section data-tone={s.tone ?? "default"} className="section"><div className="wrap"><Heading ctx={ctx} s={s} /><Lightbox slides={slides}>{body}</Lightbox></div></section>;
}

export function ContactList({ ctx }: { ctx: Ctx }) {
  const c = ctx.one("contact");
  const wa = whatsappUrl(ctx);
  const row = (icon: React.ReactNode, content: React.ReactNode) => <li className="flex items-start gap-3.5 py-1.5 [&>svg]:mt-1.5 [&>svg]:size-5 [&>svg]:shrink-0">{icon}{content}</li>;
  return (
    <ul>
      {wa && row(<WhatsAppIcon />, <a href={wa} className="underline-offset-4 hover:underline">{str(c, "whatsapp")}</a>)}
      {str(c, "phone") && row(<Phone aria-hidden />, <a href={`tel:${str(c, "phone").replace(/[^\d+]/g, "")}`} className="underline-offset-4 hover:underline">{str(c, "phone")}</a>)}
      {str(c, "email") && row(<Mail aria-hidden />, <a href={`mailto:${str(c, "email")}`} className="break-all underline-offset-4 hover:underline">{str(c, "email")}</a>)}
      {str(c, "address") && row(<MapPin aria-hidden />, <span className="whitespace-pre-line">{str(c, "address")}</span>)}
    </ul>
  );
}

function HoursList({ ctx }: { ctx: Ctx }) {
  const hours = ctx.one("hours");
  const list = rows(hours);
  if (!list.length) return null;
  return <div><dl>{list.map((line) => { const [day, time] = line.split("|").map((p) => p.trim()); return <div key={line} className="rule flex flex-wrap justify-between gap-x-6 py-3"><dt>{day}</dt><dd className="font-semibold">{time}</dd></div>; })}</dl>{str(hours, "note") && <p className="muted mt-3">{str(hours, "note")}</p>}</div>;
}

export function Enquiry({ ctx, s }: Props) {
  const kind: FormKind = s.form ?? "general";
  const titles = (collection: string) => ctx.list(collection).map((i) => str(i.data, "title")).filter(Boolean);
  const choices = kind === "dive_trip" ? [{ label: "Dives", items: titles("dive_sites") }, { label: "Trips", items: titles("excursions") }, { label: "Packages", items: titles("packages") }, { label: "Courses", items: titles("certifications") }] : [];
  const form = <EnquiryForm choices={choices} website={ctx.bundle.site.id} slug={ctx.bundle.site.slug} kind={kind} live={ctx.mode === "live"} contactUrl={ctx.contactUrl} />;
  const heading = s.heading || FORMS[kind].title;
  if (s.variant === "card") return <section data-tone={s.tone ?? "surface"} className="section"><div className="wrap max-w-3xl"><div className="card p-6 sm:p-12"><h2>{heading}</h2>{s.intro && <p className="muted mt-3">{s.intro}</p>}<div className="mt-8">{form}</div></div><div className="mt-10 flex justify-center"><ContactList ctx={ctx} /></div></div></section>;
  if (s.variant === "planner") return <section data-tone={s.tone ?? "water"} className="section"><div className="wrap grid gap-12 lg:grid-cols-[2fr_3fr] lg:gap-20"><div className="lg:sticky lg:top-28 lg:self-start"><h2>{heading}</h2>{s.intro && <p className="muted mt-5 text-lg">{s.intro}</p>}<div className="mt-8"><ContactList ctx={ctx} /></div></div>{form}</div></section>;
  if (s.variant === "band") return <section data-tone={s.tone ?? "dark"} className="section"><div className="wrap"><h2 className="max-w-3xl">{heading}</h2>{s.intro && <p className="muted mt-4 max-w-xl text-lg">{s.intro}</p>}<div className="mt-10 grid gap-12 lg:grid-cols-[3fr_1fr]">{form}<ContactList ctx={ctx} /></div></div></section>;
  return <section data-tone={s.tone ?? "default"} className="section"><div className="wrap grid gap-12 lg:grid-cols-[2fr_3fr] lg:gap-20"><div><h2>{heading}</h2>{s.intro && <p className="muted mt-4 text-lg">{s.intro}</p>}<div className="mt-8"><ContactList ctx={ctx} /></div></div><div>{form}</div></div></section>;
}

export function Hours({ ctx, s }: Props) {
  if (!rows(ctx.one("hours")).length) return null;
  return <section data-tone={s.tone ?? "default"} className="section"><div className="wrap grid gap-10 lg:grid-cols-2 lg:gap-20"><div><h2 className="flex items-center gap-4"><Clock className="size-8" aria-hidden />{s.heading || "Opening hours"}</h2></div><HoursList ctx={ctx} /></div></section>;
}

export function MapSection({ ctx, s }: Props) {
  const c = ctx.one("contact");
  const query = str(c, "map") || str(c, "address");
  if (!query) return null;
  return <section data-tone={s.tone ?? "default"} className="section !pt-0"><div className="wrap"><Heading ctx={ctx} s={s} /><iframe title={`Map of ${query}`} src={`https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="r h-96 w-full border-0" /></div></section>;
}

export function Cta({ ctx, s }: Props) {
  const wa = whatsappUrl(ctx);
  const body = <div className="wrap relative flex flex-wrap items-end justify-between gap-8"><div className="max-w-2xl"><h2>{s.heading || "Talk to us"}</h2>{s.intro && <p className="muted mt-4 text-lg">{s.intro}</p>}</div><div className="flex flex-wrap gap-3">{ctx.hasPage(s.link ?? "contact") && <Link href={ctx.href(s.link ?? "contact")} prefetch={false} className="btn">{s.linkLabel || "Contact us"}</Link>}{wa && <a href={wa} className="btn ghost"><WhatsAppIcon />WhatsApp</a>}</div></div>;
  return s.image ? <section className="on-photo sink photo-cta relative py-28 lg:py-44"><Pic src={s.image} className="!absolute inset-0" sizes="100vw" /><div className="shade even" />{body}</section> : <section data-tone={s.tone ?? "primary"} className="section">{body}</section>;
}

export function PageHeader({ s, overlay, title }: { s: SectionSettings; overlay: boolean; title: string }) {
  const heading = s.heading || title;
  if (s.image && s.variant === "wave") return <section className="on-photo wave-head sink"><Pic src={s.image} className="!absolute inset-0" sizes="100vw" priority /><div className="shade" /><svg aria-hidden viewBox="0 0 1440 100" preserveAspectRatio="none"><path fill="currentColor" d="M0 62c150 34 320 40 520 8s330-52 540-24 290 44 380 20v34H0z" /></svg><div className="wrap relative"><h1 className="huge rise">{heading}</h1>{s.intro && <p className="rise mt-5 max-w-xl text-lg">{s.intro}</p>}</div></section>;
  if (s.image) return <section className="on-photo relative flex min-h-[52svh] items-end pb-12 pt-36"><Pic src={s.image} className="!absolute inset-0" sizes="100vw" priority /><div className="shade" /><div className="wrap relative"><h1>{heading}</h1>{s.intro && <p className="mt-4 max-w-2xl text-lg">{s.intro}</p>}</div></section>;
  return <section data-tone={s.tone ?? "default"} className={`pb-4 ${overlay ? "pt-36" : "pt-16 lg:pt-24"}`}><div className="wrap"><h1>{heading}</h1>{s.intro && <p className="muted mt-5 max-w-2xl text-lg">{s.intro}</p>}</div></section>;
}
