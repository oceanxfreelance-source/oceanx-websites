"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { sendEnquiry } from "./actions";
import { enquirySchema, type Enquiry } from "./schema";

const FIELDS = [["name", "Your name", "text", "name"], ["business", "Business name", "text", "organization"], ["phone", "Phone or WhatsApp", "tel", "tel"], ["email", "Email (optional)", "email", "email"]] as const;

export function ContactForm({ website }: { website: string }) {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Enquiry>({
    resolver: zodResolver(enquirySchema), defaultValues: { name: "", business: "", phone: "", email: "", message: "", website, company_url: "" },
  });
  const submit = handleSubmit(async (values) => {
    const result = await sendEnquiry(values).catch(() => ({ ok: false as const, error: "Your message was not sent. Check your connection and try again." }));
    if (result.ok) setSent(true);
    else setError("root", { message: result.error });
  });
  if (sent) return <div role="status" className="rounded-xl bg-muted p-8"><h2 className="text-xl font-semibold">Thank you, we have your message</h2><p className="mt-2 text-muted-foreground">We will contact you on the number you gave us.</p></div>;
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      {FIELDS.map(([name, label, type, autoComplete]) => (
        <div key={name} className="grid gap-2"><Label htmlFor={name}>{label}</Label><Input id={name} type={type} autoComplete={autoComplete} aria-invalid={Boolean(errors[name])} {...register(name)} />{errors[name] && <p className="text-sm text-destructive">{errors[name].message}</p>}</div>))}
      <div className="grid gap-2"><Label htmlFor="message">What do you need?</Label><Textarea id="message" rows={5} aria-invalid={Boolean(errors.message)} {...register("message")} />{errors.message && <p className="text-sm text-destructive">{errors.message.message}</p>}</div>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" {...register("company_url")} />
      {errors.root && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
      <Button size="lg" disabled={isSubmitting}>{isSubmitting ? "Sending" : "Send enquiry"}</Button>
    </form>
  );
}
