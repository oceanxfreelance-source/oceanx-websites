import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { demoUrl } from "@/lib/env";
import { TEMPLATES } from "@/lib/templates";

export default function Home() {
  return (
    <div className="min-h-svh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5"><span className="text-lg font-bold">OceanX Websites</span><Button asChild variant="outline"><Link href="/contact">Contact</Link></Button></header>
      <main className="mx-auto max-w-6xl px-6 pb-24">
        <h1 className="max-w-3xl pt-12 text-4xl font-bold tracking-tight text-balance sm:pt-20 sm:text-6xl">Your Business Deserves a Professional Website.</h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">Get a professionally designed, hosted and managed website for your business. No complicated technology. We take care of everything.</p>
        <Button asChild size="lg" className="mt-8"><Link href="/contact">Get Your Website</Link></Button>
        <h2 className="mt-20 text-2xl font-bold">Website designs</h2>
        <ul className="mt-8 grid gap-12">{TEMPLATES.map((t) => (
          <li key={t.slug} className="grid items-center gap-8 lg:grid-cols-[3fr_2fr]">
            <div className="relative aspect-video overflow-hidden rounded-xl bg-muted"><Image src={t.preview} alt={`${t.name} website`} fill sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" /></div>
            <div><h3 className="text-2xl font-semibold">{t.name}</h3><p className="mt-3 text-muted-foreground">{t.description}</p><div className="mt-6 flex flex-wrap gap-3"><Button asChild><a href={demoUrl(t.demo.slug)}>View Live Demo</a></Button><Button asChild variant="outline"><Link href={`/contact?website=${t.demo.slug}`}>Request This Website</Link></Button></div></div>
          </li>))}</ul>
      </main>
    </div>
  );
}
