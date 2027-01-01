"use client";

import { Activity, BarChart3, Bell, CreditCard, FileStack, Globe, Inbox, LayoutDashboard, LifeBuoy, LogOut, Menu, MonitorSmartphone, PencilRuler, Receipt, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { signOut } from "@/server/actions/auth";
import { markNotificationsRead } from "@/server/actions/operations";

const NAV = [
  [["dashboard", "Dashboard", LayoutDashboard], ["customers", "Customers", Users], ["websites", "Websites", MonitorSmartphone], ["templates", "Templates", FileStack], ["domains", "Domains", Globe]],
  [["subscriptions", "Subscriptions", CreditCard], ["payments", "Payments", Receipt]],
  [["enquiries", "Enquiries", Inbox], ["change-requests", "Change requests", PencilRuler], ["support", "Support", LifeBuoy]],
  [["analytics", "Analytics", BarChart3], ["activity-logs", "Activity log", Activity], ["settings", "Settings", Settings]],
] as const;
export type Counts = Partial<Record<string, number>>;
export type Notice = { id: string; title: string; body: string; link: string | null; read_at: string | null; when: string };

function Nav({ counts, onNavigate }: { counts: Counts; onNavigate?: () => void }) {
  const path = usePathname();
  return <nav aria-label="Administration" className="grid gap-5">{NAV.map((group, i) => <ul key={i} className="grid gap-0.5">{group.map(([slug, label, Icon]) => {
    const active = path.startsWith(`/admin/${slug}`);
    return <li key={slug}><Link href={`/admin/${slug}`} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#8fc0f2]", active ? "bg-white/14 text-white" : "text-[#c3d3e6] hover:bg-white/8 hover:text-white")}><Icon className="size-4.5" aria-hidden />{label}{Boolean(counts[slug]) && <span className="ml-auto rounded-full bg-[#b9d8f7] px-2 text-xs font-bold leading-5 text-[#0a2547]" aria-label={`${counts[slug]} waiting`}>{counts[slug]}</span>}</Link></li>;
  })}</ul>)}</nav>;
}

export function AdminShell({ name, counts, notices, children }: { name: string; counts: Counts; notices: Notice[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const unread = notices.filter((n) => !n.read_at).length;
  const brand = <Link href="/admin/dashboard" className="block px-3 text-lg font-bold text-white">OceanX Websites</Link>;
  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[15.5rem_1fr]">
      <aside className="sticky top-0 hidden h-svh flex-col gap-7 overflow-y-auto bg-primary px-3 py-6 lg:flex">{brand}<Nav counts={counts} /></aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background px-4 sm:px-8">
          <Sheet open={open} onOpenChange={setOpen}><SheetTrigger asChild><Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label="Open menu"><Menu /></Button></SheetTrigger><SheetContent side="left" aria-describedby={undefined} className="w-72 gap-7 overflow-y-auto border-0 bg-primary px-3 py-6 text-white"><SheetTitle className="sr-only">Menu</SheetTitle>{brand}<Nav counts={counts} onNavigate={() => setOpen(false)} /></SheetContent></Sheet>
          <span className="font-bold lg:hidden">OceanX</span>
          <div className="ml-auto flex items-center gap-1">
            <DropdownMenu onOpenChange={(o) => { if (o && unread) void markNotificationsRead(); }}>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} className="relative"><Bell />{unread > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-[#b42318]" />}</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[min(22rem,90vw)]"><DropdownMenuLabel>Notifications</DropdownMenuLabel>{notices.length === 0 && <p className="px-2 py-4 text-sm text-muted-foreground">Nothing yet.</p>}{notices.map((n) => <DropdownMenuItem key={n.id} asChild><Link href={n.link ?? "/admin/dashboard"} className="!flex-col !items-start gap-0.5"><span className={n.read_at ? "" : "font-semibold"}>{n.title}</span>{n.body && <span className="line-clamp-2 text-muted-foreground">{n.body}</span>}<span className="text-xs text-muted-foreground">{n.when}</span></Link></DropdownMenuItem>)}</DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" className="max-w-48"><span className="truncate">{name}</span></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem asChild><Link href="/reset-password">Change password</Link></DropdownMenuItem><DropdownMenuItem asChild><Link href="/">Public website</Link></DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => void signOut()}><LogOut aria-hidden />Sign out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
