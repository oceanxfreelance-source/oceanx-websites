"use client";

import { Copy, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { customerAccess } from "@/server/actions/customers";

const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); toast.success("Copied"); } catch { toast.error("Could not copy. Select the text and copy it yourself."); } };

/** The two links a buyer receives, and the message that gives them access. */
export function OwnerAccess({ customer, hasLogin, name, site, phone, website, live, admin }: { customer: string; hasLogin: boolean; name: string; site: string; phone: string | null; website: string; live: boolean; admin: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const digits = (phone ?? "").replace(/\D/g, "");
  const create = () => start(async () => {
    const result = await customerAccess(customer).catch(() => ({ ok: false as const, error: "Could not reach the server. Please try again." }));
    if (!result.ok) return void toast.error(result.error);
    setMessage(`Hello ${name}, here is the access to ${site}.\n\n1. Choose your password (this link works once, within one hour):\n${result.link}\n\n2. Your admin page, to change photos, videos and text:\n${admin}\n\n3. Your website${live ? "" : " (opens once it is published)"}:\n${website}`);
    router.refresh();
  });
  const row = (label: string, url: string, note: string) => (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"><div className="min-w-0 flex-1 basis-60"><p className="text-sm font-medium">{label}</p><p className="break-all text-sm">{url}</p><p className="text-sm text-muted-foreground">{note}</p></div><Button variant="outline" size="sm" onClick={() => void copy(url)} aria-label={`Copy ${label.toLowerCase()}`}><Copy aria-hidden />Copy</Button></div>
  );
  return (
    <Panel title="Links for the buyer" actions={<Button size="sm" disabled={pending} onClick={create}>{pending ? "One moment" : hasLogin ? "New password link" : "Create buyer login"}</Button>}>
      <div className="-my-3 divide-y">{row("Website link", website, live ? "Open to everyone." : "Opens once the website is published.")}{row("Admin link", admin, hasLogin ? "The buyer signs in with their email and password." : "Works after you create the buyer's login.")}</div>
      <Dialog open={message !== ""} onOpenChange={(o) => !o && setMessage("")}><DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle>Send this to {name}</DialogTitle><DialogDescription>Only send it to the buyer. Anyone with the password link can open their admin page.</DialogDescription></DialogHeader><Textarea readOnly rows={13} value={message} aria-label="Message for the buyer" className="break-all" /><div className="flex flex-wrap gap-2"><Button onClick={() => void copy(message)}><Copy aria-hidden />Copy message</Button>{digits.length >= 7 && <Button asChild variant="outline"><a href={`https://wa.me/${digits}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />Open WhatsApp</a></Button>}</div></DialogContent></Dialog>
    </Panel>
  );
}
