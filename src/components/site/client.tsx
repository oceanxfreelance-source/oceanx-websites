"use client";

import { Menu, Pause, Play, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { VideoSource } from "@/lib/site/collections";
import { FORMS, type FormKind } from "@/lib/site/forms";

export function MobileMenu({ links, children, tone = "default" }: { links: { href: string; label: string }[]; children?: React.ReactNode; tone?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="grid size-11 place-items-center lg:hidden" aria-label="Open menu" onClick={() => ref.current?.showModal()}><Menu /></button>
      <dialog ref={ref} aria-label="Menu" data-tone={tone} className="m-0 h-dvh max-h-none w-screen max-w-none p-6 backdrop:bg-black/40">
        <div className="flex justify-end"><button type="button" className="grid size-11 place-items-center" aria-label="Close menu" onClick={() => ref.current?.close()}><X /></button></div>
        <nav className="mt-4 grid gap-1">
          {links.map((l) => <Link key={l.href} href={l.href} prefetch={false} onClick={() => ref.current?.close()} className="display py-2 text-3xl">{l.label}</Link>)}
        </nav>
        <div className="mt-8 flex flex-wrap gap-3">{children}</div>
      </dialog>
    </>
  );
}

/** Counts visits and contact clicks without cookies or personal data. */
export function Tracker({ website, slug }: { website: string; slug: string }) {
  useEffect(() => {
    const send = (event: string) => navigator.sendBeacon(`/api/site/track?site=${slug}`, JSON.stringify({ website, event }));
    const key = `visit-counted-${slug}`;
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      send("visit");
    }
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element).closest?.("a")?.getAttribute("href") ?? "";
      if (href.startsWith("https://wa.me/")) send("whatsapp_click");
      else if (href.startsWith("tel:")) send("phone_click");
      else if (href.startsWith("mailto:")) send("email_click");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [website, slug]);
  return null;
}

export function EnquiryForm({ website, slug, kind, live, contactUrl, choices = [] }: { website: string; slug: string; kind: FormKind; live: boolean; contactUrl: string; choices?: { label: string; items: string[] }[] }) {
  const form = FORMS[kind];
  const id = useId();
  const [state, setState] = useState<{ status: "idle" | "sending" | "sent" | "sample" | "error"; message?: string }>({ status: "idle" });
  const [picked, setPicked] = useState<string[]>([]);
  const known = choices.flatMap((c) => c.items);
  const knownKey = known.join("|");
  // "Ask about this" links carry the name of the trip or course.
  useEffect(() => {
    const about = new URLSearchParams(location.search).get("about");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known in the browser
    if (about && knownKey.split("|").includes(about)) setPicked([about]);
  }, [knownKey]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!live) return setState({ status: "sample" });
    const element = e.currentTarget;
    const values = Object.fromEntries(new FormData(element)) as Record<string, string>;
    if (picked.length) values.picks = picked.join(", ").slice(0, 600);
    const { name, email, phone, message, company_url, ...details } = values;
    setState({ status: "sending" });
    try {
      const response = await fetch(`/api/site/enquiry?site=${slug}`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ website, kind, name, email, phone, message, company_url, details }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      element.reset();
      setPicked([]);
      setState({ status: "sent" });
    } catch (error) {
      setState({ status: "error", message: error instanceof Error && error.message ? error.message : "Your message was not sent. Please try again." });
    }
  }

  if (state.status === "sent") return <div role="status" className="py-8"><h3>Thank you</h3><p className="muted mt-2">Your message has been sent. We will reply as soon as we can.</p><button type="button" className="btn ghost mt-6" onClick={() => setState({ status: "idle" })}>Send another</button></div>;
  if (state.status === "sample") return <div role="status" className="py-8"><h3>This is a sample website</h3><p className="muted mt-2">On your own website this message would arrive in your dashboard and inbox. Nothing was sent.</p><a className="btn mt-6" href={contactUrl}>Request this website</a></div>;

  const field = (name: string, label: string, input: React.ReactNode, wide = false) => <label key={name} htmlFor={`${id}-${name}`} className={`field ${wide ? "sm:col-span-2" : ""}`}>{label}{input}</label>;
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {form.fields.some((f) => f.type === "picks") && choices.filter((c) => c.items.length).map((c) => (
        <fieldset key={c.label} className="mb-3 sm:col-span-2"><legend className="mb-2.5 font-semibold">{c.label}</legend>
          <div className="picks">{c.items.map((item) => <label key={item}><input type="checkbox" checked={picked.includes(item)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, item] : p.filter((x) => x !== item)))} /><span>{item}</span></label>)}</div>
        </fieldset>
      ))}
      {field("name", "Name", <input id={`${id}-name`} name="name" required maxLength={120} autoComplete="name" />, true)}
      {field("email", "Email", <input id={`${id}-email`} name="email" type="email" autoComplete="email" />)}
      {field("phone", "Phone or WhatsApp", <input id={`${id}-phone`} name="phone" type="tel" autoComplete="tel" />)}
      {form.fields.filter((f) => f.type !== "picks").map((f, i, all) => field(f.name, f.label, f.type === "select"
        ? <select id={`${id}-${f.name}`} name={f.name} defaultValue=""><option value="">Choose</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>
        : <input id={`${id}-${f.name}`} name={f.name} type={f.type} min={f.type === "number" ? 1 : undefined} maxLength={200} />, all.length % 2 === 1 && i === all.length - 1))}
      {field("message", "Message", <textarea id={`${id}-message`} name="message" rows={4} maxLength={3000} />, true)}
      <input name="company_url" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
      {state.status === "error" && <p role="alert" className="sm:col-span-2">{state.message}</p>}
      <div className="sm:col-span-2"><button className="btn w-full sm:w-auto" disabled={state.status === "sending"}>{state.status === "sending" ? "Sending" : form.submit}</button></div>
    </form>
  );
}

/** Silent looping clip over the main photo. Stays on the photo for people who limit motion or data. */
export function BackgroundVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!saving && !matchMedia("(prefers-reduced-motion: reduce)").matches) ref.current?.play().catch(() => {});
  }, []);
  const toggle = () => { const v = ref.current; if (v) void (v.paused ? v.play().catch(() => {}) : v.pause()); };
  return (
    <>
      <video ref={ref} src={src} muted loop playsInline preload="none" aria-hidden tabIndex={-1} onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ${playing ? "" : "opacity-0"}`} />
      <button type="button" onClick={toggle} aria-label={playing ? "Pause background video" : "Play background video"} className="absolute bottom-24 right-6 z-10 grid size-11 place-items-center rounded-full bg-black/45 text-white">{playing ? <Pause className="size-5" /> : <Play className="size-5" />}</button>
    </>
  );
}

/** Nothing is fetched from the video host until the visitor presses play. */
export function VideoTile({ source, title, children }: { source: VideoSource; title: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (open && source.kind === "youtube") return <iframe src={`https://www.youtube-nocookie.com/embed/${source.id}?autoplay=1&rel=0`} title={title || "Video"} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="r size-full border-0 bg-black" />;
  if (open && source.kind === "file") return <video src={source.url} controls autoPlay playsInline aria-label={title || "Video"} className="r size-full bg-black object-contain" />;
  return (
    <button type="button" onClick={() => setOpen(true)} aria-label={`Play video${title ? `: ${title}` : ""}`} className="relative block size-full cursor-pointer">
      {children ?? (source.kind === "file" && <video src={`${source.url}#t=0.1`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} className="r size-full object-cover" />)}
      <span className="absolute inset-0 grid place-items-center"><span className="grid size-16 place-items-center rounded-full bg-black/60 text-white"><Play className="ml-1 size-7" fill="currentColor" /></span></span>
    </button>
  );
}
