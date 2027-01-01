"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "./form";

type CodeAction = (state: unknown, form: FormData) => Promise<ActionResult>;

export function CopyText({ text, label, done }: { text: string; label: string; done: string }) {
  return <Button type="button" variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(text).then(() => toast.success(done), () => toast.error("Copying did not work. Select the text and copy it."))}>{label}</Button>;
}

/** Shown once. Each code replaces the phone one time. */
function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  const text = `OceanX Websites recovery codes\nEach code works once.\n\n${codes.join("\n")}\n`;
  return (
    <div className="grid gap-4">
      <div><p role="status" className="font-medium">Save your recovery codes</p><p className="mt-1 text-sm text-muted-foreground">If you lose your phone, one of these lets you in. Each works once. You cannot see them again after this page. Keep them outside this phone.</p></div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border bg-muted/50 p-4 font-mono text-sm">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="flex flex-wrap gap-2"><Button asChild variant="outline" size="sm"><a download="oceanx-recovery-codes.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}>Download</a></Button><CopyText text={text} label="Copy" done="Codes copied" /></div>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={saved} onChange={(e) => setSaved(e.target.checked)} />I have saved these codes</label>
      <Button type="button" disabled={!saved} onClick={onDone}>Continue</Button>
    </div>
  );
}

/** Asks for a code. When the answer contains recovery codes, shows those instead of the form. */
export function CodeForm({ action, submit, next, onDone, destructive, children }: { action: CodeAction; submit: string; next?: string; onDone?: () => void; destructive?: boolean; children?: React.ReactNode }) {
  const router = useRouter();
  const [state, run, pending] = useActionState<ActionResult | null, FormData>(action, null);
  if (state?.ok && state.codes) return <div className={next ? "mt-8" : undefined}><RecoveryCodes codes={state.codes} onDone={() => { onDone?.(); if (next) router.push(next); else router.refresh(); }} /></div>;
  return (
    <form action={run} className={next ? "mt-8 grid gap-4" : "grid gap-4"}>
      {children}
      <div className="grid gap-1.5"><label htmlFor="code" className="text-sm font-medium">6-digit code</label><Input id="code" name="code" required maxLength={40} autoComplete="one-time-code" inputMode={next ? "numeric" : undefined} className="h-11" /></div>
      {state && !state.ok && <p role="alert" className="rounded-md bg-destructive/8 px-3 py-2 text-sm text-destructive">{state.error}</p>}
      <Button size="lg" className="h-11" variant={destructive ? "destructive" : "default"} disabled={pending}>{pending ? "One moment" : submit}</Button>
    </form>
  );
}

export function CodeDialog({ trigger, title, description, ...form }: { trigger: string; title: string; description: string; action: CodeAction; submit: string; destructive?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">{trigger}</Button></DialogTrigger>
      {/* Closing by accident would lose codes that are shown only once. */}
      <DialogContent onInteractOutside={(e) => e.preventDefault()}><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><CodeForm {...form} onDone={() => setOpen(false)} /></DialogContent>
    </Dialog>
  );
}
