/** One-time setup: creates the first administrator. Refuses to run once one exists; after that, use Settings. */
import { createClient } from "@supabase/supabase-js";

const email = process.argv[2]?.trim().toLowerCase();
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!email?.includes("@")) throw new Error("Usage: npm run first-admin -- you@example.com");
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
const db = createClient(url, key, { auth: { persistSession: false } });

async function main() {
  const { data: admins, error } = await db.from("profiles").select("id").eq("role", "super_admin").eq("is_active", true).limit(1);
  if (error) throw new Error(error.message);
  if (admins.length) throw new Error("An administrator already exists. Ask them to add you in Settings.");
  const { data: created, error: failed } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (failed) throw new Error(failed.message);
  const { error: role } = await db.from("profiles").update({ role: "super_admin" }).eq("id", created.user.id);
  if (role) throw new Error(role.message);
  const { data: link, error: noLink } = await db.auth.admin.generateLink({ type: "recovery", email: email! });
  if (noLink) throw new Error(noLink.message);
  console.log(`Administrator created. Open this link once to choose a password:\n${site}/auth/confirm?token=${link.properties.hashed_token}`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
