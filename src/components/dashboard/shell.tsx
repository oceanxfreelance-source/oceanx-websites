"use client";

import { ChevronsUpDown, CreditCard, ExternalLink, House, Images, Inbox, LogOut, Menu, MonitorSmartphone, SquarePen } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { signOut } from "@/server/actions/auth";

const ICONS = { home: House, edit: SquarePen, photos: Images, preview: MonitorSmartphone, messages: Inbox, payments: CreditCard };
export type OwnerTab = keyof typeof ICONS;
type Props = { slug: string; name: string; logo: string | null; email: string; current: OwnerTab; tabs: [OwnerTab, string][]; marks: Partial<Record<OwnerTab, string>>; state: { live: boolean; label: string }; url: string | null; others: { slug: string; name: string }[]; children: React.ReactNode };

/** Frame of the owner's admin: their own business name leads, OceanX stays in the background. */
export function OwnerShell({ slug, name, logo, email, current, tabs, marks, state, url, others, children }: Props) {
  const [open, setOpen] = useState(false);
  const mark = <span aria-hidden className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary text-sm font-bold text-primary-foreground">{logo ? <Image src={logo} alt="" fill sizes="36px" unoptimized className="bg-white object-contain p-0.5" /> : name.slice(0, 1).toUpperCase()}</span>;
  const title = <span className="min-w-0 flex-1 text-left"><span className="block truncate font-semibold leading-tight">{name}</span><span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"><span aria-hidden className={cn("size-1.5 rounded-full", state.live ? "bg-[#1f8a4c]" : "bg-[#c27803]")} />{state.label}</span></span>;
  const brand = others.length ? (
    <DropdownMenu><DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-lg p-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{mark}{title}<ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden /></DropdownMenuTrigger><DropdownMenuContent align="start" className="w-56"><DropdownMenuLabel>Your other websites</DropdownMenuLabel>{others.map((w) => <DropdownMenuItem key={w.slug} asChild><Link href={`/dashboard/${w.slug}`}>{w.name}</Link></DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
  ) : <div className="flex items-center gap-3 p-2">{mark}{title}</div>;
  const nav = (
    <nav aria-label="Your admin" className="grid gap-0.5">{tabs.map(([key, label]) => {
      const Icon = ICONS[key], active = key === current;
      return <Link key={key} href={`/dashboard/${slug}${key === "home" ? "" : `?tab=${key}`}`} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}><Icon className="size-4.5" aria-hidden />{label}{marks[key] && <span className="ml-auto rounded-full bg-primary px-2 text-xs font-semibold leading-5 text-primary-foreground">{marks[key]}</span>}</Link>;
    })}</nav>
  );
  const foot = (
    <div className="mt-auto grid gap-3">
      {url && <Button asChild variant="outline" className="w-full"><a href={url} target="_blank"><ExternalLink aria-hidden />Visit website</a></Button>}
      <DropdownMenu><DropdownMenuTrigger className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><span className="min-w-0 flex-1 truncate">{email}</span><ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden /></DropdownMenuTrigger><DropdownMenuContent align="start" className="w-56"><DropdownMenuItem asChild><Link href="/reset-password">Change password</Link></DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => void signOut()}><LogOut aria-hidden />Sign out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
      <p className="px-3 text-xs text-muted-foreground">Website managed by OceanX</p>
    </div>
  );
  return (
    <div className="min-h-svh bg-[#f5f7fa] lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-svh flex-col gap-6 overflow-y-auto border-r bg-background p-4 lg:flex">{brand}{nav}{foot}</aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-15 items-center gap-3 border-b bg-background px-4 lg:hidden">
          {mark}{title}
          <Sheet open={open} onOpenChange={setOpen}><SheetTrigger asChild><Button variant="ghost" size="icon" className="-mr-2" aria-label="Open menu"><Menu /></Button></SheetTrigger><SheetContent side="left" aria-describedby={undefined} className="w-72 gap-6 overflow-y-auto p-4"><SheetTitle className="sr-only">Menu</SheetTitle><div className="pr-8">{brand}</div>{nav}{foot}</SheetContent></Sheet>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-7 pb-32 sm:px-8 lg:py-10 lg:pb-32">{children}</main>
      </div>
    </div>
  );
}
