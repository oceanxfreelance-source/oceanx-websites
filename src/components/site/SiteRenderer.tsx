import Link from "next/link";
import { FOOTERS, HEADERS, type SiteBundle, type SitePage, type Theme } from "@/lib/site/types";
import { depthRange } from "@/lib/site/depth";
import { safeUrl } from "@/lib/site/collections";
import { MobileMenu, Tracker } from "./client";
import { siteFontVariables } from "./fonts";
import { Hero } from "./heroes";
import { Logo, str, WhatsAppIcon, whatsappUrl, type Ctx } from "./parts";
import { About, ContactList, Cta, Enquiry, Gallery, Hours, Items, MapSection, PageHeader } from "./sections";
import { DepthGauge, FloatHeader, MarineSnow } from "./water";
import "./site.css";
import "./descent.css";

function themeStyle(t: Theme): React.CSSProperties {
  const radius = { pill: "999px", square: "0px", soft: "10px", underline: "0px" }[t.button] ?? "0px";
  return {
    "--base": t.bg, "--bg": t.bg, "--surface": t.surface, "--card": t.surface, "--text": t.text, "--base-text": t.text, "--muted": t.muted, "--base-muted": t.muted, "--primary": t.primary, "--on-primary": t.onPrimary,
    "--accent": t.accent, "--link": t.primary, "--dark": t.dark, "--on-dark": t.onDark, "--r": `${t.radius}px`, "--btn-r": radius,
    "--display": `var(--f-${t.display})`, "--body": `var(--f-${t.body})`, "--hw": t.weight, "--ht": `${t.tracking ?? -0.02}em`, "--hc": t.caps ? "uppercase" : "none", "--hs": t.scale ?? 1,
  } as React.CSSProperties;
}

function Header({ ctx, variant, page, overlay }: { ctx: Ctx; variant: string; page: SitePage; overlay: boolean }) {
  const links = ctx.bundle.pages.filter((p) => p.show_in_nav && p.slug !== "" && p.slug !== "contact").map((p) => ({ href: ctx.href(p.slug), label: p.title, slug: p.slug }));
  const contact = ctx.bundle.pages.find((p) => p.slug === "contact" && p.show_in_nav);
  const mobile = [{ href: ctx.href(""), label: "Home" }, ...links, ...(contact ? [{ href: ctx.href("contact"), label: contact.title }] : [])];
  const home = <Link href={ctx.href("")} prefetch={false} aria-label="Home"><Logo ctx={ctx} /></Link>;
  const nav = (list = links) => list.map((l) => <Link key={l.slug} href={l.href} prefetch={false} aria-current={l.slug === page.slug ? "page" : undefined} className="whitespace-nowrap py-2">{l.label}</Link>);
  const cta = contact && <Link href={ctx.href("contact")} prefetch={false} className="btn !hidden !min-h-11 !py-2 sm:!inline-flex">{contact.title}</Link>;
  const menu = <MobileMenu links={mobile} tone={variant === "float" ? "dark" : "default"}>{contact && <Link href={ctx.href("contact")} prefetch={false} className="btn">{contact.title}</Link>}</MobileMenu>;
  const wrapper = overlay ? "absolute inset-x-0 top-0 z-20" : "relative z-20";

  if (variant === "centered") {
    const half = Math.ceil(links.length / 2);
    return <header className={`${wrapper} ${overlay ? "" : "border-b"}`} style={{ borderColor: "var(--line)" }}><div className="wrap grid grid-cols-[1fr_auto] items-center gap-6 py-5 lg:grid-cols-[1fr_auto_1fr]"><nav aria-label="Main" className="hidden gap-8 lg:flex">{nav(links.slice(0, half))}</nav>{home}<div className="flex items-center justify-end gap-8"><nav aria-label="More" className="hidden gap-8 lg:flex">{nav(links.slice(half))}{contact && nav([{ href: ctx.href("contact"), label: contact.title, slug: "contact" }])}</nav>{menu}</div></div></header>;
  }
  if (variant === "float") return <FloatHeader><div><div className="wrap flex items-center justify-between gap-8 py-4">{home}<nav aria-label="Main" className="hidden gap-8 lg:flex">{nav()}</nav><div className="flex items-center gap-2">{cta}{menu}</div></div></div></FloatHeader>;
  if (variant === "pill") return <header className={`${overlay ? "absolute inset-x-0 top-4 z-20" : "relative z-20 pt-4"}`}><div data-tone="default" className="mx-auto flex w-[min(100%-1.5rem,74rem)] items-center justify-between gap-6 rounded-full py-2 pl-6 pr-2 shadow-lg shadow-black/10">{home}<nav aria-label="Main" className="hidden gap-7 lg:flex">{nav()}</nav><div className="flex items-center gap-2">{cta}{menu}</div></div></header>;
  const c = ctx.one("contact");
  return (
    <header className={wrapper}>
      {variant === "contact-bar" && <div data-tone="dark" className="text-sm"><div className="wrap flex flex-wrap justify-between gap-x-6 py-2"><span>{str(c, "address").split("\n")[0]}</span><span>{str(c, "phone")}</span></div></div>}
      <div className={`wrap flex items-center justify-between gap-8 ${variant === "minimal" ? "py-7" : "py-4"}`}>{home}<nav aria-label="Main" className="hidden gap-8 lg:flex">{nav()}{variant === "minimal" && contact && nav([{ href: ctx.href("contact"), label: contact.title, slug: "contact" }])}</nav><div className={`flex items-center gap-2 ${variant === "minimal" ? "lg:hidden" : ""}`}>{variant !== "minimal" && cta}{menu}</div></div>
    </header>
  );
}

function Footer({ ctx, variant }: { ctx: Ctx; variant: string }) {
  const business = ctx.one("business");
  const social = ctx.one("social");
  const name = str(business, "name") || ctx.bundle.site.name;
  const networks = Object.keys(social).map((k) => [k, safeUrl(str(social, k))]).filter(([, url]) => url);
  const links = <ul className="grid gap-1.5">{ctx.bundle.pages.filter((p) => p.show_in_nav).map((p) => <li key={p.id}><Link href={ctx.href(p.slug)} prefetch={false} className="underline-offset-4 hover:underline">{p.slug === "" ? "Home" : p.title}</Link></li>)}</ul>;
  const socials = networks.length > 0 && <ul className="flex flex-wrap gap-x-5 gap-y-2">{networks.map(([k, url]) => <li key={k}><a href={url} target="_blank" rel="noopener noreferrer" className="capitalize underline underline-offset-4">{k === "tiktok" ? "TikTok" : k === "youtube" ? "YouTube" : k}</a></li>)}</ul>;
  const legal = <p className="muted text-sm">© {new Date().getFullYear()} {name}</p>;
  if (variant === "seabed") return <footer data-tone="dark" className="seabed"><div className="wrap pb-8 pt-24"><div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr]"><div className="max-w-sm"><p className="text-lg">{str(business, "description")}</p><div className="mt-5">{socials}</div><a href="#top" className="btn ghost mt-8">Back to the surface</a></div>{links}<ContactList ctx={ctx} /></div><p aria-hidden className="display name mt-20 break-words pb-2 text-[calc(clamp(2.6rem,10.6vw,10.5rem)*var(--hs))] !leading-none">{name}</p><div className="rule mt-10 pt-6">{legal}</div></div></footer>;
  if (variant === "compact") return <footer data-tone="surface"><div className="wrap flex flex-wrap items-center justify-between gap-6 py-10"><Logo ctx={ctx} />{socials}{legal}</div></footer>;
  if (variant === "statement") return <footer data-tone="dark"><div className="wrap pb-8 pt-20"><div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr]"><div className="max-w-sm"><p className="text-lg">{str(business, "description")}</p><div className="mt-5">{socials}</div></div>{links}<ContactList ctx={ctx} /></div><p aria-hidden className="display mt-16 break-words text-[calc(clamp(3rem,10.5vw,10rem)*var(--hs))] !leading-[.95]">{name}</p><div className="rule mt-10 pt-6">{legal}</div></div></footer>;
  return <footer data-tone="dark"><div className="wrap py-16"><div className="grid gap-10 md:grid-cols-[2fr_1fr_1.4fr]"><div className="max-w-sm"><p className="display text-2xl">{name}</p><p className="muted mt-3">{str(business, "description")}</p><div className="mt-5">{socials}</div></div>{links}<ContactList ctx={ctx} /></div><div className="rule mt-12 pt-6">{legal}</div></div></footer>;
}

export function findPage(bundle: SiteBundle, path: string[] | undefined) {
  return (path?.length ?? 0) > 1 ? undefined : bundle.pages.find((p) => p.slug === (path?.[0] ?? ""));
}

export function SiteRenderer({ bundle, page, basePath = "", mode, contactUrl }: { bundle: SiteBundle; page: SitePage; basePath?: string; mode: Ctx["mode"]; contactUrl: string }) {
  const { site } = bundle;
  const headerStyle = site.theme.header ?? site.config.header;
  const footerStyle = site.theme.footer ?? site.config.footer;
  const ctx: Ctx = {
    bundle, basePath, mode, contactUrl,
    one: (collection) => bundle.content.find((c) => c.is_singleton && c.collection === collection)?.data ?? {},
    list: (collection) => bundle.content.filter((c) => !c.is_singleton && c.collection === collection),
    href: (slug) => `${basePath}/${slug}`.replace(/(.)\/$/, "$1"),
    hasPage: (slug) => bundle.pages.some((p) => p.slug === slug),
  };
  const first = page.sections[0];
  // The header sits on top of the first section when that section is a full-bleed photo.
  const onPhoto = (first?.type === "hero" && ["full", "centered", "poster", "waterline"].includes(first.settings.variant ?? "full")) || (first?.type === "page_header" && Boolean(first.settings.image));
  const underwater = page.sections.some((x) => x.settings.tone === "water");
  const float = headerStyle === "float";
  const overlay = float || (onPhoto && headerStyle !== "contact-bar");
  const deepest = Math.max(18, ...ctx.list("dive_sites").map((x) => depthRange(str(x.data, "depth"))?.[1] ?? 0));
  const wa = whatsappUrl(ctx);
  const header = <Header ctx={ctx} variant={HEADERS.includes(headerStyle) ? headerStyle : "solid"} page={page} overlay={overlay} />;

  return (
    <div id="top" className={`site ${siteFontVariables}`} style={themeStyle(site.theme)} data-button={site.theme.button}>
      <div className="relative">
        <div className={onPhoto || (float && underwater) ? "on-photo contents" : float ? "contents" : ""}>{header}</div>
        <main className={underwater ? "descent" : undefined} data-tone={underwater ? "water" : undefined}>
          {underwater && <MarineSnow />}
          {page.sections.map(({ id, type, settings }) => {
            const props = { ctx, s: settings };
            switch (type) {
              case "hero": return <Hero key={id} ctx={ctx} variant={settings.variant ?? "full"} overlay={overlay} />;
              case "page_header": return <PageHeader key={id} s={settings} overlay={overlay} title={page.title} />;
              case "about": return <About key={id} {...props} />;
              case "items": return <Items key={id} {...props} />;
              case "gallery": return <Gallery key={id} {...props} />;
              case "enquiry": return <Enquiry key={id} {...props} />;
              case "hours": return <Hours key={id} {...props} />;
              case "map": return <MapSection key={id} {...props} />;
              case "cta": return <Cta key={id} {...props} />;
              default: return null;
            }
          })}
        </main>
      </div>
      <Footer ctx={ctx} variant={FOOTERS.includes(footerStyle) ? footerStyle : "columns"} />
      {wa && <a href={wa} aria-label="Chat on WhatsApp" className="fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-full bg-[#128c4a] text-white shadow-lg shadow-black/25"><WhatsAppIcon className="size-7" /></a>}
      {underwater && page.slug === "" && <DepthGauge max={deepest} />}
      {mode === "live" && <Tracker website={site.id} slug={site.slug} />}
    </div>
  );
}
