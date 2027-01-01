import "server-only";
import { cache } from "react";
import { requireAdmin } from "./auth";
import { check } from "./result";

type Slice = { label: string; value: number };
export type Metrics = {
  currency: string; customers: number; customers_active: number; websites_active: number; websites_published: number; websites_unpublished: number; websites_suspended: number;
  mrr: number; payments_pending: number; overdue: number; outstanding: number; enquiries_new: number; requests_open: number; tickets_open: number;
  monthly: { month: string; revenue: number; customers: number; new_subscriptions: number; cancelled_subscriptions: number }[];
  subscriptions_by_status: Slice[]; subscriptions_by_plan: Slice[]; revenue_by_plan: Slice[]; websites_by_industry: Slice[]; templates_popular: Slice[];
};
export const getMetrics = cache(async () => {
  const { supabase } = await requireAdmin();
  return check(await supabase.rpc("admin_metrics")) as unknown as Metrics;
});
