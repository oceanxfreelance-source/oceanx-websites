"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "./form";

type Props = Omit<React.ComponentProps<typeof Button>, "onClick" | "action"> & { action: () => Promise<ActionResult>; confirm?: { title: string; description: string; label?: string }; onDone?: () => void; /** Shown while a slow action runs. */ busy?: string };

/** Runs a server action, with an optional confirmation step, and reports the outcome. */
export function ActionButton({ action, confirm, onDone, busy, children, disabled, ...props }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const run = () => start(async () => {
    const result = await action().catch((): ActionResult => ({ ok: false, error: "Could not reach the server. Check your connection and try again." }));
    setOpen(false);
    if (!result) return;
    if (!result.ok) return void toast.error(result.error);
    if (result.message) toast.success(result.message);
    onDone?.();
    if (result.redirectTo) router.push(result.redirectTo);
    else router.refresh();
  });
  return (
    <>
      <Button type="button" disabled={disabled || pending} onClick={() => (confirm ? setOpen(true) : run())} {...props}>{pending && busy ? busy : children}</Button>
      {confirm && <AlertDialog open={open} onOpenChange={setOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm.title}</AlertDialogTitle><AlertDialogDescription>{confirm.description}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={pending}>Keep as is</AlertDialogCancel><Button variant={props.variant === "destructive" ? "destructive" : "default"} disabled={pending} onClick={run}>{pending ? "Working" : confirm.label ?? "Continue"}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>}
    </>
  );
}
