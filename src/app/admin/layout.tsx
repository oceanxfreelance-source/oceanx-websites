import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/shell";
import { fmtDateTime } from "@/lib/list";
import { requireAdmin } from "@/server/auth";
import { getMetrics } from "@/server/metrics";

export const metadata: Metadata = { title: { default: "Administration", template: "%s | OceanX admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireAdmin();
  const [m, notices] = await Promise.all([getMetrics(), supabase.from("notifications").select("id, title, body, link, read_at, created_at").is("customer_id", null).order("created_at", { ascending: false }).limit(8)]);
  return <AdminShell name={profile.full_name || profile.email} counts={{ payments: m.payments_pending, enquiries: m.enquiries_new, "change-requests": m.requests_open, support: m.tickets_open }} notices={(notices.data ?? []).map((n) => ({ ...n, when: fmtDateTime(n.created_at) }))}>{children}</AdminShell>;
}
