import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Verified with the auth server on every request; the role always comes from the database. */
export const getViewer = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("id, email, full_name, phone, role, is_active").eq("id", data.user.id).maybeSingle();
  return profile ? { supabase, profile } : null;
});

export const requireAdmin = cache(async () => {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/admin");
  if (viewer.profile.role !== "super_admin" || !viewer.profile.is_active) redirect("/dashboard");
  return viewer;
});

export const requireCustomer = cache(async () => {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/dashboard");
  if (viewer.profile.role === "super_admin" && viewer.profile.is_active) redirect("/admin/dashboard");
  const { data: customer } = await viewer.supabase.from("customers").select("*").maybeSingle();
  if (!customer) redirect("/account-unavailable");
  const { data: websites } = await viewer.supabase.from("websites").select("*, domains(hostname, is_primary, status)").neq("status", "archived").order("created_at");
  return { ...viewer, customer, websites: websites ?? [] };
});
