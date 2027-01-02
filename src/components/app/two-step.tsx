"use client";

import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { Fingerprint } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addPasskey, enterCode, newPasskeyOptions, passkeyOptions, replaceRecoveryCodes, usePasskey as sendPasskey } from "@/server/actions/two-step";
import type { ActionResult } from "./form";

const OFFLINE = "Could not reach the server. Check your connection and try again.";
const Problem = ({ children }: { children: string }) => <p role="alert" className="rounded-md bg-destructive/8 px-3 py-2 text-sm text-destructive">{children}</p>;

export function CopyText({ text, label, done }: { text: string; label: string; done: string }) {
  return <Button type="button" variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(text).then(() => toast.success(done), () => toast.error("Copying did not work. Select the text and copy it."))}>{label}</Button>;
}

/** Shown once. Each code replaces the device one time. */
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

/** What the phone or computer reports when its own window was closed, or the device cannot do this. */
function explain(error: unknown, adding: boolean) {
  const name = error instanceof Error ? error.name : "";
  if (name === "InvalidStateError") return "This device is already connected.";
  if (name === "NotAllowedError" || name === "AbortError") return adding ? "Nothing was saved. Press the button again and follow the steps on your screen. Your phone needs a screen lock." : "Not confirmed. Press the button to try again.";
  return "This device or browser cannot do this. Use the other way below.";
}

/** The first device during setup, or one more in Settings. */
export function AddDevice({ next, label = "Use fingerprint" }: { next?: string; label?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [problem, setProblem] = useState("");
  const [codes, setCodes] = useState<string[]>();
  const add = () => start(async () => {
    setProblem("");
    if (!browserSupportsWebAuthn()) return setProblem("This browser cannot do this. Open the page in Chrome, or use the other way below.");
    try {
      const asked = await newPasskeyOptions();
      if (!asked.ok) return setProblem(asked.error);
      const answer = await startRegistration({ optionsJSON: asked.options }).catch((e) => { setProblem(explain(e, true)); return null; });
      if (!answer) return;
      const result = await addPasskey(answer);
      if (!result.ok) return setProblem(result.error);
      if (result.codes) return setCodes(result.codes);
      toast.success(result.message);
      router.refresh();
    } catch { setProblem(OFFLINE); }
  });
  if (codes) return <RecoveryCodes codes={codes} onDone={() => (next ? router.push(next) : router.refresh())} />;
  return (
    <div className="grid gap-3">
      <Button type="button" size={next ? "lg" : "sm"} variant={next ? "default" : "outline"} className={next ? "h-12" : "justify-self-start"} disabled={pending} onClick={add}><Fingerprint aria-hidden />{pending ? "Follow the steps on your screen" : label}</Button>
      {problem && <Problem>{problem}</Problem>}
    </div>
  );
}

/** Confirms with a connected device. `auto` asks straight away after the password. */
export function ConfirmDevice({ next, auto = false }: { next?: string; auto?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [problem, setProblem] = useState("");
  const asked = useRef(false);
  const confirm = (quiet: boolean) => start(async () => {
    setProblem("");
    try {
      const made = await passkeyOptions();
      if (!made.ok) return setProblem(made.error);
      // Some browsers only ask after a press. The button is there for that, so the automatic try fails silently.
      const answer = await startAuthentication({ optionsJSON: made.options }).catch((e) => { if (!quiet) setProblem(explain(e, false)); return null; });
      if (!answer) return;
      const result = await sendPasskey(answer, next);
      if (!result.ok) return setProblem(result.error);
      if (result.redirectTo) router.push(result.redirectTo);
      else router.refresh();
    } catch { setProblem(OFFLINE); }
  });
  useEffect(() => {
    if (!auto || asked.current || !browserSupportsWebAuthn()) return;
    asked.current = true;
    confirm(true);
  });
  return (
    <div className="grid gap-3">
      <Button type="button" size="lg" className="h-12" disabled={pending} onClick={() => confirm(false)}><Fingerprint aria-hidden />{pending ? "Waiting for your fingerprint" : "Use fingerprint"}</Button>
      {problem && <Problem>{problem}</Problem>}
    </div>
  );
}

/** Asks for a code from the authenticator app, or a recovery code. */
export function CodeForm({ action = enterCode, submit, label, next, numbers, children }: { action?: (state: unknown, form: FormData) => Promise<ActionResult>; submit: string; label: string; next?: string; numbers?: boolean; children?: React.ReactNode }) {
  const router = useRouter();
  const [state, run, pending] = useActionState<ActionResult | null, FormData>(action, null);
  useEffect(() => {
    if (!state?.ok || state.codes) return;
    if (state.redirectTo) router.push(state.redirectTo);
    else router.refresh();
  }, [state, router]);
  if (state?.ok && state.codes) return <RecoveryCodes codes={state.codes} onDone={() => (next ? router.push(next) : router.refresh())} />;
  return (
    <form action={run} className="grid gap-4">
      {children}
      {next && <input type="hidden" name="next" value={next} />}
      <div className="grid gap-1.5"><label htmlFor="code" className="text-sm font-medium">{label}</label><Input id="code" name="code" required maxLength={40} autoComplete="one-time-code" inputMode={numbers ? "numeric" : undefined} className="h-11" /></div>
      {state && !state.ok && <Problem>{state.error}</Problem>}
      <Button size="lg" variant="outline" className="h-11" disabled={pending}>{pending ? "One moment" : submit}</Button>
    </form>
  );
}

export function NewRecoveryCodes() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [codes, setCodes] = useState<string[]>();
  if (codes) return <div className="w-full max-w-sm"><RecoveryCodes codes={codes} onDone={() => { setCodes(undefined); router.refresh(); }} /></div>;
  return <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => start(async () => { const r = await replaceRecoveryCodes().catch((): ActionResult => ({ ok: false, error: OFFLINE })); if (!r.ok) toast.error(r.error); else setCodes(r.codes); })}>Make new codes</Button>;
}
