"use server";

import { z } from "zod";
import { schemas } from "@/lib/schemas";
import { runBillingCycle } from "../billing-cycle";
import { asAdmin, check, UserError } from "../result";
import { refreshWebsite } from "../website-data";

const uuid = z.uuid();

export async function createSubscription(input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.subscription.parse(input);
    check(await supabase.rpc("create_subscription", { p_website: v.website, p_plan: v.plan, p_cycle: v.cycle, p_price: v.price ?? undefined, p_discount: v.discount, p_setup_fee: v.setup_fee ?? undefined, p_grace: v.grace ?? undefined }));
    return { ok: true, message: "Subscription created. It starts when the first payment is verified." };
  });
}

export async function updateSubscription(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.subscriptionEdit.parse(input);
    const plan = check(await supabase.from("subscription_plans").select("name, currency").eq("id", v.plan).single());
    const row = check(await supabase.from("subscriptions").update({ plan_id: v.plan, billing_cycle: v.cycle, price: v.price, discount: v.discount, setup_fee: v.setup_fee, grace_period_days: v.grace, currency: plan.currency }).eq("id", uuid.parse(id)).select("customer_id, website_id").single());
    check(await supabase.rpc("admin_log", { p_entity_type: "subscription", p_entity: id, p_action: "subscription.updated", p_summary: `Subscription changed: ${plan.name}, ${plan.currency} ${v.price - v.discount} ${v.cycle}`, p_customer: row.customer_id, p_website: row.website_id, p_visible: true }));
    return { ok: true, message: "Subscription saved" };
  });
}

const actions = z.enum(["suspend", "restore", "cancel_now", "cancel_at_period_end", "keep", "reactivate"]);
export async function changeSubscription(id: string, action: z.infer<typeof actions>) {
  return asAdmin(async ({ supabase }) => {
    check(await supabase.rpc("change_subscription", { p_subscription: uuid.parse(id), p_action: actions.parse(action) }));
    const { website_id } = check(await supabase.from("subscriptions").select("website_id").eq("id", id).single());
    await refreshWebsite(supabase, website_id);
    return { ok: true, message: "Subscription updated" };
  });
}

/** Saves the payment as pending. Nothing is activated until it is verified as a separate step. */
export async function recordPayment(subscription: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.payment.parse(input);
    const id = check(await supabase.rpc("record_payment", { p_subscription: uuid.parse(subscription), p_amount: v.amount, p_method: v.method, p_reference: v.reference, p_payment_date: v.date }));
    return { ok: true, message: "Payment recorded. Check it against your bank, then verify it.", redirectTo: `/admin/payments/${id}` };
  });
}

export async function verifyPayment(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.verifyPayment.parse(input);
    check(await supabase.rpc("verify_payment", { p_payment: uuid.parse(id), p_periods: v.periods, p_allow_short: v.allow_short }));
    const p = check(await supabase.from("payments").select("subscriptions(website_id)").eq("id", id).single());
    await refreshWebsite(supabase, p.subscriptions!.website_id);
    return { ok: true, message: "Payment verified" };
  });
}
export async function rejectPayment(id: string, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    check(await supabase.rpc("reject_payment", { p_payment: uuid.parse(id), p_reason: schemas.reason.parse(input).reason }));
    return { ok: true, message: "Payment rejected" };
  });
}

export async function savePlan(id: string | null, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    const v = schemas.plan.parse(input);
    if (id) check(await supabase.from("subscription_plans").update(v).eq("id", uuid.parse(id)).select("id").single());
    else check(await supabase.from("subscription_plans").insert(v));
    check(await supabase.rpc("admin_log", { p_entity_type: "plan", p_entity: id as string, p_action: "plan.saved", p_summary: `Plan ${v.name} saved at ${v.currency} ${v.monthly_price} a month` }));
    return { ok: true, message: "Plan saved. Existing subscriptions keep their price." };
  });
}

const settings = { contact: schemas.contactSettings, billing: schemas.billingSettings, payment_instructions: schemas.bankSettings };
export async function saveSettings(key: keyof typeof settings, input: unknown) {
  return asAdmin(async ({ supabase }) => {
    if (!Object.hasOwn(settings, key)) throw new UserError("Unknown setting.");
    const v = settings[key].parse(input);
    const value = "reminder_days" in v ? { ...v, reminder_days: v.reminder_days.split(",").map((d) => Number(d)) } : v;
    check(await supabase.from("platform_settings").update({ value }).eq("key", key).select("id").single());
    check(await supabase.rpc("admin_log", { p_entity_type: "settings", p_entity: null as unknown as string, p_action: "settings.updated", p_summary: `Settings updated: ${key.replace("_", " ")}` }));
    return { ok: true, message: "Settings saved" };
  });
}

export async function runBillingCheck() {
  return asAdmin(async () => {
    const n = await runBillingCycle();
    return { ok: true, message: `Checked. ${n.past_due} newly overdue, ${n.suspended} suspended, ${n.reminders} reminders prepared.` };
  });
}
