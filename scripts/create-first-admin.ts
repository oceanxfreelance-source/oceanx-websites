/**
 * Creates the first administrator, or gives an existing one a new password link. Other administrators are added in Settings.
 * With --reset-code it also forgets their phone, for an administrator who lost both phone and recovery codes.
 */
import { createHash, randomBytes } from "node:crypto";
import { Pool } from "@neondatabase/serverless";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email?.includes("@")) throw new Error("Usage: npm run first-admin -- you@example.com");
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in .env.local first.");
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const db = await pool.connect();
  try {
    await db.query("begin");
    await db.query("lock table public.profiles in share row exclusive mode");
    const admins = (await db.query("select id, email from public.profiles where role = 'super_admin' and is_active")).rows;
    let id = admins.find((a) => a.email === email)?.id;
    if (!id && admins.length) throw new Error("An administrator already exists. Ask them to add you in Settings.");
    if (!id) {
      id = (await db.query("select public.create_login($1) id", [email])).rows[0].id;
      await db.query("update public.profiles set role = 'super_admin' where id = $1", [id]);
    }
    if (process.argv.includes("--reset-code")) await db.query("select public.remove_two_step($1)", [id]);
    const token = randomBytes(32).toString("base64url");
    await db.query("select public.create_password_link($1, $2)", [id, createHash("sha256").update(token).digest("hex")]);
    await db.query("commit");
    console.log(`Open this link within one hour to choose a password. It works once:\n${site}/auth/confirm?token=${token}`);
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    db.release();
    await pool.end();
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
