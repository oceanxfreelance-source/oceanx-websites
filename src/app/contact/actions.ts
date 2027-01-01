"use server";

import { isSupabaseConfigured } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";
import { TEMPLATES } from "@/lib/templates";
import { allowRequest, visitorKey } from "@/server/rate-limit";
import { asVisitor, check, UserError } from "@/server/result";
import { enquirySchema } from "./schema";

export async function sendEnquiry(input: unknown) {
  return asVisitor(async () => {
    const v = enquirySchema.parse(input);
    if (v.company_url) return; // honeypot
    if (!isSupabaseConfigured) throw new UserError("Messages cannot be received yet because the database is not connected.");
    if (!(await allowRequest("enquiry", await visitorKey(), 5, 600))) throw new UserError("Too many messages. Please try again in a few minutes.");
    const db = createServiceClient();
    const shipped = TEMPLATES.find((t) => t.demo.slug === v.website);
    const { data: template } = shipped ? await db.from("templates").select("id").eq("slug", shipped.slug).maybeSingle() : { data: null };
    check(await db.rpc("submit_platform_enquiry", {
      p_name: v.name, p_email: v.email, p_phone: v.phone, p_business: v.business, p_industry: shipped?.industry ?? "other", p_message: v.message,
      p_template: (template?.id ?? null) as unknown as string, // nullable in SQL; the generated type cannot express it
    }));
  });
}
