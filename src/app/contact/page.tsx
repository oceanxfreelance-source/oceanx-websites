import type { Metadata } from "next";
import Link from "next/link";
import { TEMPLATES } from "@/lib/templates";
import { ContactForm } from "./form";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ website?: string | string[] }> }) {
  const { website } = await searchParams;
  const template = TEMPLATES.find((t) => t.demo.slug === website);
  return (
    <main className="mx-auto grid max-w-5xl gap-12 px-6 py-10 lg:grid-cols-2 lg:py-20">
      <div><Link href="/" className="font-bold">OceanX Websites</Link><h1 className="mt-10 text-4xl font-bold tracking-tight text-balance">{template ? `Request the ${template.name} website` : "Get your website"}</h1><p className="mt-4 text-lg text-muted-foreground">Tell us about your business. We will reply with a price and what we need from you to start.</p></div>
      <ContactForm website={template?.demo.slug ?? ""} />
    </main>
  );
}
