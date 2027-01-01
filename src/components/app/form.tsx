"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useForm, type FieldValues } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { slugify } from "@/lib/host";
import { schemas, type SchemaKey } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export type ActionResult = { ok: true; message?: string; redirectTo?: string; link?: string; id?: string; codes?: string[] } | { ok: false; error: string; fieldErrors?: Record<string, string> };
export type FormField = {
  name: string; label: string; type?: "text" | "email" | "tel" | "number" | "date" | "url" | "password" | "textarea" | "select" | "checkbox" | "color" | "lines";
  options?: { value: string; label: string }[]; hint?: string; step?: string; wide?: boolean;
  /** Fill this field with a web address made from another field until the person edits it. */
  slugFrom?: string; slugPrefix?: string;
  /** Only show when another field has one of these values. */
  when?: { field: string; in: string[] };
};
export type FormProps = {
  schema: SchemaKey; fields: FormField[]; values?: Record<string, unknown>; submitLabel?: string;
  action: (values: unknown) => Promise<ActionResult>; onDone?: () => void; className?: string;
};

const noSubscription = () => () => {};
/** False until the page is interactive. Anything chosen before that would be lost when the form starts up. */
const useReady = () => useSyncExternalStore(noSubscription, () => true, () => false);

export const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 aria-invalid:border-destructive";

/** One link the person has to copy, such as a sign-in invitation. */
export function CopyLink({ link }: { link: string }) {
  return <div className="grid gap-3"><p className="text-sm text-muted-foreground">Send this private link. It works once and expires soon.</p><Input readOnly value={link} aria-label="Private link" onFocus={(e) => e.target.select()} /><Button type="button" onClick={async () => { await navigator.clipboard.writeText(link); toast.success("Link copied"); }}>Copy link</Button></div>;
}

export function SchemaForm({ schema, fields, values, submitLabel = "Save", action, onDone, className }: FormProps) {
  const router = useRouter();
  const ready = useReady();
  const [link, setLink] = useState("");
  const defaults = Object.fromEntries(fields.map((f) => {
    const v = values?.[f.name];
    return [f.name, f.type === "checkbox" ? Boolean(v) : f.type === "lines" ? (Array.isArray(v) ? v.join("\n") : "") : v ?? ""];
  }));
  const { register, handleSubmit, setError, setValue, watch, getFieldState, formState } = useForm<FieldValues>({ resolver: zodResolver(schemas[schema] as unknown as z.ZodType<FieldValues, FieldValues>), defaultValues: defaults });
  const { errors, isSubmitting } = formState;
  // eslint-disable-next-line react-hooks/incompatible-library -- react-hook-form's watch is the supported way to read live values
  const current = watch();

  const submit = handleSubmit(async (data) => {
    const result = await action(data).catch((): ActionResult => ({ ok: false, error: "Could not reach the server. Check your connection and try again." }));
    if (!result) return; // the action redirected
    if (!result.ok) {
      for (const [name, message] of Object.entries(result.fieldErrors ?? {})) setError(name, { message });
      return setError("root", { message: result.error });
    }
    if (result.message) toast.success(result.message);
    if (result.link) return setLink(result.link);
    onDone?.();
    if (result.redirectTo) router.push(result.redirectTo);
    else router.refresh();
  });
  if (link) return <CopyLink link={link} />;

  return (
    <form onSubmit={submit} noValidate >
      <fieldset disabled={!ready} className={cn("grid min-w-0 gap-4 sm:grid-cols-2", className)}>
      {fields.filter((f) => !f.when || f.when.in.includes(String(current[f.when.field]))).map((f) => {
        const error = errors[f.name]?.message as string | undefined;
        const common = { id: `f-${f.name}`, "aria-invalid": Boolean(error), "aria-describedby": error ? `e-${f.name}` : f.hint ? `h-${f.name}` : undefined };
        const wide = f.wide ?? ["textarea", "lines"].includes(f.type ?? "");
        if (f.type === "checkbox") return <label key={f.name} className="flex items-start gap-3 text-sm sm:col-span-2"><input type="checkbox" className="mt-0.5 size-4 accent-primary" {...common} {...register(f.name)} /><span><span className="font-medium">{f.label}</span>{f.hint && <span id={`h-${f.name}`} className="block text-muted-foreground">{f.hint}</span>}</span></label>;
        const reg = register(f.name, { onChange: (e) => fields.filter((t) => t.slugFrom === f.name && !getFieldState(t.name).isDirty).forEach((t) => setValue(t.name, slugify(`${t.slugPrefix ?? ""}${e.target.value}`))) });
        return (
          <div key={f.name} className={cn("grid content-start gap-1.5", wide && "sm:col-span-2")}>
            <label htmlFor={common.id} className="text-sm font-medium">{f.label}</label>
            {f.type === "select" ? <select className={selectClass} {...common} {...reg}>{!defaults[f.name] && !f.options?.some((o) => o.value === "") && <option value="">Choose</option>}{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              : f.type === "textarea" || f.type === "lines" ? <Textarea rows={f.type === "lines" ? 6 : 4} {...common} {...reg} />
              : f.type === "color" ? <div className="flex gap-2"><input type="color" aria-label={`${f.label} picker`} className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1" value={/^#[0-9a-f]{6}$/i.test(String(current[f.name])) ? String(current[f.name]) : "#000000"} onChange={(e) => setValue(f.name, e.target.value, { shouldDirty: true })} /><Input {...common} {...reg} /></div>
              : <Input type={f.type ?? "text"} step={f.step ?? (f.type === "number" ? "any" : undefined)} autoComplete={f.type === "password" ? undefined : "off"} {...common} {...reg} />}
            {error ? <p id={`e-${f.name}`} className="text-sm text-destructive">{error}</p> : f.hint && <p id={`h-${f.name}`} className="text-sm text-muted-foreground">{f.hint}</p>}
          </div>
        );
      })}
      {errors.root?.message && <p role="alert" className="rounded-md bg-destructive/8 px-3 py-2 text-sm text-destructive sm:col-span-2">{errors.root.message}</p>}
      <div className="sm:col-span-2"><Button disabled={isSubmitting}>{isSubmitting ? "Saving" : submitLabel}</Button></div>
      </fieldset>
    </form>
  );
}

export function FormDialog({ trigger, title, description, variant = "default", size = "default", icon, ...form }: FormProps & { trigger: string; title: string; description?: string; variant?: React.ComponentProps<typeof Button>["variant"]; size?: React.ComponentProps<typeof Button>["size"]; icon?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant={variant} size={size}>{icon}{trigger}</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription className={description ? "" : "sr-only"}>{description ?? title}</DialogDescription></DialogHeader>{open && <SchemaForm {...form} onDone={() => setOpen(false)} />}</DialogContent>
    </Dialog>
  );
}
