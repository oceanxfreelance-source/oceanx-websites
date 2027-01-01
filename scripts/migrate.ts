/** Applies the files in db/migrations that this database does not have yet, in order, each in its own transaction. */
import { readdirSync, readFileSync } from "node:fs";
import { Pool } from "@neondatabase/serverless";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL first.");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const db = await pool.connect();
  try {
    await db.query("create schema if not exists migrations; create table if not exists migrations.applied (name text primary key, applied_at timestamptz not null default now())");
    const done = new Set((await db.query("select name from migrations.applied")).rows.map((r) => r.name));
    for (const name of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      try {
        await db.query(`begin;\n${readFileSync(`db/migrations/${name}`, "utf8")}\n;insert into migrations.applied (name) values ('${name.replaceAll("'", "''")}');\ncommit;`);
      } catch (error) {
        await db.query("rollback");
        throw new Error(`${name}: ${error instanceof Error ? error.message : error}`);
      }
      console.log(`applied ${name}`);
    }
    console.log("Database is up to date. If anything was applied, press Refresh schema cache on the Data API page in Neon.");
  } finally {
    db.release();
    await pool.end();
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
