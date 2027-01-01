/**
 * Puts the records of a backup back, and copies missing photos and videos back from their second copy.
 *   node --env-file=.env.local --import tsx scripts/restore-backup.ts <backup.json.gz>             tries everything, changes nothing
 *   node --env-file=.env.local --import tsx scripts/restore-backup.ts <backup.json.gz> --replace   replaces the current records
 * Everything happens in one transaction: either all of it works or nothing changes. Passwords are not in a backup: people who
 * still have a login keep theirs, everybody else needs a new private link.
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Pool } from "@neondatabase/serverless";
import { AwsClient } from "aws4fetch";

type Row = Record<string, unknown>;
type Backup = { format: number; taken_at: string; migrations: string[]; logins: Row[]; files: { bucket_id: string; name: string }[]; tables: Record<string, Row[]> };
const q = (name: string) => `"${name.replaceAll('"', '""')}"`;

async function main() {
  const [file, flag] = process.argv.slice(2);
  if (!file || !process.env.DATABASE_URL) throw new Error("Usage: restore-backup.ts <backup.json.gz> [--replace], with DATABASE_URL set.");
  const backup = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8")) as Backup;
  if (backup.format !== 1) throw new Error("This backup has an unknown format.");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const db = await pool.connect();
  const rows = async (sql: string, values?: unknown[]) => (await db.query(sql, values)).rows;
  try {
    await db.query("begin");
    const applied = (await rows("select name from migrations.applied order by name")).map((r) => r.name);
    const missing = backup.migrations.filter((m) => !applied.includes(m));
    if (missing.length) throw new Error(`Run the migrations first. Missing: ${missing.join(", ")}`);

    const tables = Object.keys(backup.tables);
    const existing = (await rows("select tablename from pg_tables where schemaname = 'public'")).map((r) => r.tablename);
    const unknown = tables.filter((t) => !existing.includes(t));
    if (unknown.length) throw new Error(`These tables no longer exist: ${unknown.join(", ")}`);

    // Links between tables are taken off and put back, which also proves that the restored records fit together.
    const links = await rows("select conname, conrelid::regclass::text as tbl, pg_get_constraintdef(oid) as def from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace");
    const all = [...tables.map((t) => `public.${q(t)}`), "auth.users"];
    await db.query([...links.map((l) => `alter table ${l.tbl} drop constraint ${q(l.conname)}`), ...all.map((t) => `alter table ${t} disable trigger user`), ...tables.map((t) => `delete from public.${q(t)}`)].join(";"));

    await db.query("delete from auth.users where id <> all(select (x ->> 'id')::uuid from jsonb_array_elements($1::jsonb) x)", [JSON.stringify(backup.logins)]);
    await db.query(`insert into auth.users (id, email, full_name, created_at) select id, email, full_name, created_at from jsonb_populate_recordset(null::auth.users, $1::jsonb)
      on conflict (id) do update set email = excluded.email, full_name = excluded.full_name`, [JSON.stringify(backup.logins)]);

    const every = await rows("select table_name, column_name, is_identity from information_schema.columns where table_schema = 'public' and is_generated = 'NEVER' order by ordinal_position");
    for (const t of tables) {
      const columns = every.filter((c) => c.table_name === t);
      const known = columns.filter((c) => !backup.tables[t].length || c.column_name in backup.tables[t][0]);
      const list = known.map((c) => q(c.column_name)).join(", ");
      if (backup.tables[t].length) {
        const { rowCount: n } = await db.query(`insert into public.${q(t)} (${list}) overriding system value select ${list} from jsonb_populate_recordset(null::public.${q(t)}, $1::jsonb)`, [JSON.stringify(backup.tables[t])]);
        if (n !== backup.tables[t].length) throw new Error(`${t}: ${n} records instead of ${backup.tables[t].length}`);
      }
      // New payment and ticket numbers continue after the highest restored one, and never go back.
      for (const c of columns.filter((c) => c.is_identity === "YES")) {
        const [{ s }] = await rows("select pg_get_serial_sequence($1, $2) as s", [`public.${q(t)}`, c.column_name]);
        await db.query(`select setval($1, greatest((select coalesce(max(${q(c.column_name)}), 0) + 1 from public.${q(t)}), (select last_value from ${s})), false)`, [s]);
      }
    }
    await db.query("delete from storage.objects");
    await db.query("insert into storage.objects select * from jsonb_populate_recordset(null::storage.objects, $1::jsonb)", [JSON.stringify(backup.files)]);
    await db.query([...all.map((t) => `alter table ${t} enable trigger user`), ...links.map((l) => `alter table ${l.tbl} add constraint ${q(l.conname)} ${l.def}`)].join(";"));

    const again = (await rows("select public.export_backup() as b"))[0].b as Backup;
    const sorted = (list: unknown[]) => list.map((r) => JSON.stringify(r)).sort().join("\n");
    for (const t of tables) if (sorted(again.tables[t]) !== sorted(backup.tables[t])) throw new Error(`${t}: the restored records differ from the backup`);
    if (sorted(again.files) !== sorted(backup.files) || sorted(again.logins) !== sorted(backup.logins)) throw new Error("The restored logins or files differ from the backup");
    console.log(`Backup of ${backup.taken_at}: ${tables.length} tables, ${Object.values(backup.tables).reduce((n, r) => n + r.length, 0)} records, ${backup.logins.length} logins, ${backup.files.length} files. All records match.`);

    if (flag !== "--replace") {
      await db.query("rollback");
      return console.log("This was a test. Nothing was changed. Add --replace to really restore.");
    }
    await db.query("commit");
    console.log("Records restored.");
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    db.release();
    await pool.end();
  }

  const { NEXT_PUBLIC_STORAGE_URL: url, STORAGE_ACCESS_KEY_ID: accessKeyId, STORAGE_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
  if (!url || !accessKeyId || !secretAccessKey) return console.log("Photos were not checked: the storage settings are missing.");
  const s3 = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: /\.storage\.[^.]+\.([a-z0-9-]+)\.aws\./.exec(url)?.[1] });
  let back = 0;
  for (const f of backup.files) {
    const target = `${url.replace(/\/+$/, "")}/${f.bucket_id}/${f.name}`;
    if ((await s3.fetch(target, { method: "HEAD" })).ok) continue;
    const copy = await s3.fetch(target, { method: "PUT", headers: { "x-amz-copy-source": `/backups/files/${f.bucket_id}/${f.name}` } });
    if (copy.ok) back++;
    else console.error(`No copy found for ${f.bucket_id}/${f.name}`);
  }
  console.log(`${back} missing files copied back.`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
