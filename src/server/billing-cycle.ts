import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { check } from "./result";
import { refreshWebsite } from "./website-data";

/** Marks overdue subscriptions, applies the grace period and queues reminders. Safe to run repeatedly. */
export async function runBillingCycle() {
  const db = createServiceClient();
  const { website_ids, ...counts } = check(await db.rpc("run_billing_cycle")) as { website_ids: string[] } & Record<string, number>;
  await Promise.all(website_ids.map((id) => refreshWebsite(db, id)));
  return counts;
}
