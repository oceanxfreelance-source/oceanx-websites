"use client";
import { Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { selectClass } from "@/components/app/form";

export function PreviewFrame({ website, pages, version }: { website: string; pages: { slug: string; title: string }[]; version: string }) {
  const [phone, setPhone] = useState(false);
  const [page, setPage] = useState("");
  const src = `/preview/${website}${page ? `/${page}` : ""}`;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2"><select aria-label="Page" className={`${selectClass} !w-auto`} value={page} onChange={(e) => setPage(e.target.value)}>{pages.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}</select><Button variant={phone ? "ghost" : "secondary"} size="icon" aria-label="Desktop size" aria-pressed={!phone} onClick={() => setPhone(false)}><Monitor /></Button><Button variant={phone ? "secondary" : "ghost"} size="icon" aria-label="Phone size" aria-pressed={phone} onClick={() => setPhone(true)}><Smartphone /></Button><Button asChild variant="link"><a href={src} target="_blank">Open in a new tab</a></Button></div>
      <iframe key={version} src={src} title="Website preview" className="mx-auto h-[75vh] rounded-xl border bg-white" style={{ width: phone ? 390 : "100%", maxWidth: "100%" }} />
    </div>
  );
}
