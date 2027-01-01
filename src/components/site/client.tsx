"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { FORMS, type FormKind } from "@/lib/site/forms";

export function MobileMenu({ links, children }: { links: { href: string; label: string }[]; children?: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="grid size-11 place-items-center lg:hidden" aria-label="Open menu" onClick={() => ref.current?.showModal()}><Menu /></button>
      <dialog ref={ref} aria-label="Menu" data-tone="default" className="m-0 h-dvh max-h-none w-screen max-w-none p-6 backdrop:bg-black/40">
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
export function Tracker({ website }: { website: string }) {
  useEffect(() => {
    const send = (event: string) => navigator.sendBeacon("/api/site/track", JSON.stringify({ website, event }));
    const key = "visit-counted";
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
  }, [website]);
  return null;
}

export function EnquiryForm({ website, kind, live, contactUrl }: { website: string; kind: FormKind; live: boolean; contactUrl: string }) {
  const form = FORMS[kind];
  const id = useId();
  const [state, setState] = useState<{ status: "idle" | "sending" | "sent" | "sample" | "error"; message?: string }>({ status: "idle" });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!live) return setState({ status: "sample" });
    const element = e.currentTarget;
    const values = Object.fromEntries(new FormData(element)) as Record<string, string>;
    const { name, email, phone, message, company_url, ...details } = values;
    setState({ status: "sending" });
    try {
      const response = await fetch("/api/site/enquiry", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ website, kind, name, email, phone, message, company_url, details }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      element.reset();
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
      {field("name", "Name", <input id={`${id}-name`} name="name" required maxLength={120} autoComplete="name" />, true)}
      {field("email", "Email", <input id={`${id}-email`} name="email" type="email" autoComplete="email" />)}
      {field("phone", "Phone or WhatsApp", <input id={`${id}-phone`} name="phone" type="tel" autoComplete="tel" />)}
      {form.fields.map((f) => field(f.name, f.label, f.type === "select"
        ? <select id={`${id}-${f.name}`} name={f.name} defaultValue=""><option value="">Choose</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>
        : <input id={`${id}-${f.name}`} name={f.name} type={f.type} min={f.type === "number" ? 1 : undefined} maxLength={200} />))}
      {field("message", "Message", <textarea id={`${id}-message`} name="message" rows={4} maxLength={3000} />, true)}
      <input name="company_url" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
      {state.status === "error" && <p role="alert" className="sm:col-span-2">{state.message}</p>}
      <div className="sm:col-span-2"><button className="btn w-full sm:w-auto" disabled={state.status === "sending"}>{state.status === "sending" ? "Sending" : form.submit}</button></div>
    </form>
  );
}
