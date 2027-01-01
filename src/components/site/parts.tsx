import Image from "next/image";
import { safeUrl, videoSource, type ContentData } from "@/lib/site/collections";
import type { SiteBundle } from "@/lib/site/types";
import { SUPABASE_URL } from "@/lib/env";
import { BackgroundVideo } from "./client";

export type Ctx = {
  bundle: SiteBundle;
  basePath: string;
  mode: "live" | "demo" | "preview";
  contactUrl: string;
  one: (collection: string) => ContentData;
  list: (collection: string) => { id: string; data: ContentData }[];
  href: (slug: string) => string;
  hasPage: (slug: string) => boolean;
};

export const str = (data: ContentData, key: string) => (typeof data[key] === "string" ? (data[key] as string) : "");
export const rows = (data: ContentData, key = "features") => (Array.isArray(data[key]) ? (data[key] as string[]) : []);

const canOptimize = (src: string) => src.startsWith("https://images.unsplash.com/") || (SUPABASE_URL !== "" && src.startsWith(`${SUPABASE_URL}/storage/v1/object/public/`));

/** Cover image that fills its box; a tinted block stands in while no photo has been added. */
export function Pic({ src, alt = "", className = "", sizes = "(min-width: 1024px) 50vw, 100vw", priority = false, video }: { src?: string; alt?: string; className?: string; sizes?: string; priority?: boolean; video?: string }) {
  const url = safeUrl(src);
  const clip = videoSource(video);
  return <div className={`pic ${className}`}>{url && <Image src={url} alt={alt} fill sizes={sizes} preload={priority} unoptimized={!canOptimize(url)} />}{clip?.kind === "file" && <BackgroundVideo src={clip.url} />}</div>;
}

export function Logo({ ctx, className = "" }: { ctx: Ctx; className?: string }) {
  const business = ctx.one("business");
  const logo = safeUrl(str(business, "logo"));
  const name = str(business, "name") || ctx.bundle.site.name;
  // eslint-disable-next-line @next/next/no-img-element -- logos have unknown proportions and are small
  return logo ? <img src={logo} alt={name} className={`h-11 w-auto max-w-48 object-contain ${className}`} /> : <span className={`display text-xl leading-tight sm:text-2xl ${className}`}>{name}</span>;
}

export function whatsappUrl(ctx: Ctx, text?: string) {
  // Sample websites have no real number, so the button leads to OceanX instead.
  if (ctx.mode === "demo") return ctx.contactUrl;
  const digits = str(ctx.one("contact"), "whatsapp").replace(/\D/g, "");
  if (digits.length < 7) return "";
  const name = str(ctx.one("business"), "name");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text ?? `Hello ${name}, I found you on your website.`)}`;
}

export function WhatsAppIcon({ className = "size-5" }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}><path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.2-1.36A9.93 9.93 0 1 0 12.04 2Zm0 18.1c-1.5 0-2.96-.4-4.24-1.16l-.3-.18-3.08.8.82-3-.2-.31a8.2 8.2 0 1 1 7 3.85Zm4.5-6.14c-.25-.12-1.46-.72-1.68-.8-.23-.08-.4-.12-.56.13-.17.24-.64.8-.79.97-.14.16-.29.18-.54.06-.24-.12-1.03-.38-1.97-1.21a7.4 7.4 0 0 1-1.36-1.7c-.14-.24-.02-.38.1-.5.12-.1.25-.28.37-.42.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.47c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07s.89 2.4 1 2.56c.13.17 1.76 2.67 4.25 3.75.6.25 1.06.4 1.42.52.6.19 1.14.16 1.57.1.48-.08 1.46-.6 1.67-1.18.2-.58.2-1.07.14-1.18-.06-.1-.22-.16-.47-.29Z" /></svg>;
}
