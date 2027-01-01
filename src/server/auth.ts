import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createUserClient } from "@/lib/db/server";
import { readSession } from "./session";

/** The session is checked on every request; the role always comes from the database. */
export const getViewer = cache(async () => {
  const profile = await readSession();
  // Administrators can reach everything, so nothing opens for them until the second step is on.
  if (profile?.role === "super_admin" && profile.is_active && !profile.has_two_step) redirect("/sign-in-code/setup");
  return profile ? { db: createUserClient(profile.id), profile } : null;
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
  const { data: customer } = await viewer.db.from("customers").select("*").maybeSingle();
  if (!customer) redirect("/account-unavailable");
  const { data: websites } = await viewer.db.from("websites").select("*, domains(hostname, is_primary, status)").neq("status", "archived").order("created_at");
  return { ...viewer, customer, websites: websites ?? [] };
});
