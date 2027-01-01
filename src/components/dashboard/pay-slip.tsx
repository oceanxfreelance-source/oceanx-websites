"use client";

import { Check, Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { prepareSlip, submitSlip } from "@/server/actions/payments";

const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function CopyValue({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return <Button type="button" size="sm" variant="outline" aria-label={`Copy ${label}`} onClick={async () => { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 2000); }}>{done ? <Check aria-hidden /> : <Copy aria-hidden />}{done ? "Copied" : "Copy"}</Button>;
}

export function PaySlip({ subscription, amount, currency, today }: { subscription: string; amount: number; currency: string; today: string }) {
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const file = data.get("slip");
    setError("");
    if (!(file instanceof File) || !file.size) return setError("Choose a photo or PDF of your transfer slip.");
    if (!TYPES.includes(file.type)) return setError("Use a JPG, PNG, WebP or PDF file.");
    if (file.size > 5 * 1024 * 1024) return setError("Choose a file smaller than 5 MB.");
    setBusy(true);
    try {
      const ticket = await prepareSlip({ type: file.type, size: file.size });
      if (!ticket.ok) return setError(ticket.error);
      const stored = await fetch(ticket.url, { method: "PUT", headers: ticket.headers, body: file }).catch(() => null);
      if (!stored?.ok) return setError("The upload was interrupted. Check your connection and try again.");
      const result = await submitSlip(subscription, ticket.path, { amount: data.get("amount"), reference: data.get("reference"), date: data.get("date") });
      if (!result.ok) return setError(Object.values(result.fieldErrors ?? {})[0] ?? result.error);
      toast.success(result.message);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const label = "grid gap-1.5 text-sm font-medium";
  return (
    <form onSubmit={send} className="grid gap-4 sm:grid-cols-2">
      <label htmlFor={`${id}-slip`} className={`${label} sm:col-span-2`}>Photo or PDF of the slip<Input id={`${id}-slip`} name="slip" type="file" accept={TYPES.join(",")} required /></label>
      <label htmlFor={`${id}-amount`} className={label}>Amount sent ({currency})<Input id={`${id}-amount`} name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" defaultValue={amount} required /></label>
      <label htmlFor={`${id}-date`} className={label}>Date of transfer<Input id={`${id}-date`} name="date" type="date" max={today} defaultValue={today} required /></label>
      <label htmlFor={`${id}-reference`} className={`${label} sm:col-span-2`}>Bank reference number, if you have one<Input id={`${id}-reference`} name="reference" maxLength={120} /></label>
      {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2"><Button disabled={busy}>{busy ? "Sending" : "Send slip"}</Button></div>
    </form>
  );
}
