"use server";

import { z } from "zod";
import { SITE_URL } from "@/lib/env";
import { schemas } from "@/lib/schemas";
import { createServiceClient } from "@/lib/supabase/server";
import { asAdmin, check, UserError } from "../result";
import { refreshWebsite } from "../website-data";

const uuid = z.uuid();

export async function createCustomer(enquiry: string | null, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.customer.parse(input);
    const row = check(await supabase.from("customers").insert({ ...v, phone: v.phone || null, whatsapp: v.whatsapp || null, address: v.address || null }).select("id").single());
    check(await supabase.rpc("admin_log", { p_entity_type: "customer", p_entity: row.id, p_action: "customer.created", p_summary: `Customer ${v.business_name} added`, p_customer: row.id }));
    if (enquiry) check(await supabase.from("enquiries").update({ status: "converted" }).eq("id", uuid.parse(enquiry)));
    return { ok: true, message: "Customer added", redirectTo: `/admin/customers/${row.id}` };
  });
}

export async function updateCustomer(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.customer.parse(input);
    check(await supabase.from("customers").update({ ...v, phone: v.phone || null, whatsapp: v.whatsapp || null, address: v.address || null }).eq("id", uuid.parse(id)).select("id").single());
    check(await supabase.rpc("admin_log", { p_entity_type: "customer", p_entity: id, p_action: "customer.updated", p_summary: "Customer details updated", p_customer: id }));
    return { ok: true, message: "Details saved" };
  });
}

export async function setCustomerStatus(id: string, status: "active" | "suspended") {
  return asAdmin(async ({ supabase }) => {
    check(await supabase.rpc("set_customer_status", { p_customer: uuid.parse(id), p_status: z.enum(["active", "suspended"]).parse(status) }));
    const sites = check(await supabase.from("websites").select("id").eq("customer_id", id));
    await Promise.all(sites.map((s) => refreshWebsite(supabase, s.id)));
    return { ok: true, message: status === "active" ? "Account restored" : "Account suspended" };
  });
}

export async function addCustomerNote(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const { message } = schemas.note.parse(input);
    check(await supabase.rpc("admin_log", { p_entity_type: "customer", p_entity: uuid.parse(id), p_action: "customer.note", p_summary: "Internal note", p_customer: id, p_message: message }));
    return { ok: true, message: "Note added" };
  });
}

/** Single-use link that lets someone choose their password. */
async function passwordLink(email: string) {
  const { data, error } = await createServiceClient().auth.admin.generateLink({ type: "recovery", email });
  if (error) throw new Error(`generateLink: ${error.message}`);
  return `${SITE_URL}/auth/confirm?token=${data.properties.hashed_token}`;
}

/** Creates the owner's login when there is none yet, and returns a fresh link for choosing a password. */
export async function customerAccess(id: string) {
  return asAdmin(async ({ supabase }) => {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new UserError("Logins cannot be created until the private Supabase key is added in Vercel.");
    const c = check(await supabase.from("customers").select("email, full_name, profile_id, status, profiles(email)").eq("id", uuid.parse(id)).single());
    if (c.status !== "active") throw new UserError("This account is suspended. Restore it first.");
    if (c.profile_id) return { ok: true, link: await passwordLink(c.profiles!.email) };
    const existing = check(await supabase.from("profiles").select("id, role").eq("email", c.email.toLowerCase()).limit(1))[0];
    if (existing?.role === "super_admin") throw new UserError("This email belongs to an administrator. Give the customer a different email address first.");
    let profile = existing?.id;
    if (!profile) {
      const { data, error } = await createServiceClient().auth.admin.createUser({ email: c.email, email_confirm: true, user_metadata: { full_name: c.full_name } });
      if (error) throw new UserError("A login could not be created for this customer's email address.");
      profile = data.user.id;
    }
    check(await supabase.rpc("link_customer_profile", { p_customer: id, p_profile: profile }));
    return { ok: true, link: await passwordLink(c.email) };
  });
}

export async function addAdministrator(input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.admin.parse(input);
    const existing = check(await supabase.from("profiles").select("id, role, is_active").eq("email", v.email).limit(1));
    if (existing[0]?.role === "super_admin" && existing[0].is_active) throw new UserError("This person is already an administrator.");
    let id = existing[0]?.id;
    if (!id) {
      const { data, error } = await createServiceClient().auth.admin.createUser({ email: v.email, email_confirm: true, user_metadata: { full_name: v.full_name } });
      if (error) throw new UserError("A login could not be created for this address.");
      id = data.user.id;
    }
    // Runs as the signed-in administrator, so the database itself decides whether the role may be granted.
    check(await supabase.rpc("set_admin_role", { p_profile: id, p_admin: true }));
    return { ok: true, message: "Administrator added", link: await passwordLink(v.email) };
  });
}

export async function removeAdministrator(id: string) {
  return asAdmin(async ({ supabase }) => {
    check(await supabase.rpc("set_admin_role", { p_profile: uuid.parse(id), p_admin: false }));
    return { ok: true, message: "Administrator access removed" };
  });
}

export async function updateEnquiry(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    check(await supabase.from("enquiries").update(schemas.enquiryStatus.parse(input)).eq("id", uuid.parse(id)).select("id").single());
    return { ok: true, message: "Enquiry updated" };
  });
}

export async function deleteEnquiry(id: string) {
  return asAdmin(async ({ supabase }) => {
    check(await supabase.from("enquiries").delete().eq("id", uuid.parse(id)).select("id").single());
    check(await supabase.rpc("admin_log", { p_entity_type: "enquiry", p_entity: id, p_action: "enquiry.deleted", p_summary: "Enquiry deleted" }));
    return { ok: true, message: "Enquiry deleted", redirectTo: "/admin/enquiries" };
  });
}
