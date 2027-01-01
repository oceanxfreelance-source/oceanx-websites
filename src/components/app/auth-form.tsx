"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "./form";

type Field = { name: string; label: string; type: string; autoComplete?: string; inputMode?: "text" | "numeric" };
export function AuthForm({ action, fields, submit, hidden }: { action: (state: unknown, form: FormData) => Promise<ActionResult>; fields: Field[]; submit: string; hidden?: Record<string, string> }) {
  const [state, run, pending] = useActionState<ActionResult | null, FormData>(action, null);
  return (
    <form action={run} className="mt-8 grid gap-4">
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => <div key={f.name} className="grid gap-1.5"><label htmlFor={f.name} className="text-sm font-medium">{f.label}</label><Input id={f.name} required className="h-11" {...f} /></div>)}
      {state && (state.ok ? <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm">{state.message}</p> : <p role="alert" className="rounded-md bg-destructive/8 px-3 py-2 text-sm text-destructive">{state.error}</p>)}
      <Button size="lg" className="h-11" disabled={pending}>{pending ? "One moment" : submit}</Button>
    </form>
  );
}
