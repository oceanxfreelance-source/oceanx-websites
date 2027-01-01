import "server-only";
import { randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { createServiceClient } from "@/lib/db/server";
import { check } from "./result";
import { copyToBackup, deleteBackupFile, saveBackupFile } from "./storage";

const KEEP_DAYS = 30;
const DAY = 86400_000;
type Export = { logins: unknown[]; files: unknown[]; tables: Record<string, unknown[]> };

/** Saves all records as one file, and a second copy of every upload that has none yet. `seconds` limits the copying; the rest follows next time. */
export async function runBackup(seconds = 200) {
  const db = createServiceClient();
  const stopAt = Date.now() + seconds * 1000;

  const data = check(await db.rpc("export_backup")) as unknown as Export;
  const records = data.logins.length + data.files.length + Object.values(data.tables).reduce((n, rows) => n + rows.length, 0);
  const file = new Uint8Array(await promisify(gzip)(JSON.stringify(data)));
  // The random end keeps the address unguessable and two backups in the same second apart.
  const path = `data/${new Date().toISOString().slice(0, 19).replaceAll(":", "-")}-${randomBytes(6).toString("hex")}.json.gz`;
  if (!(await saveBackupFile(path, file)).equals(file)) throw new Error("The saved backup is not the same as the original");

  const waiting = check(await db.rpc("files_to_copy"));
  let copied = 0;
  for (let i = 0; i < waiting.length && Date.now() < stopAt; i += 5) {
    await Promise.all(waiting.slice(i, i + 5).map(async (f) => {
      try {
        await copyToBackup(f.bucket, f.name, f.size_bytes);
        check(await db.rpc("file_copied", { p_bucket: f.bucket, p_name: f.name }));
        copied++;
      } catch (error) {
        console.error("[backup]", f.bucket, error);
      }
    }));
  }
  const files_waiting = waiting.length - copied;
  check(await db.from("backups").insert({ path, size_bytes: file.length, records, files_saved: check(await db.rpc("copies_count")), files_waiting }).select("id").single());
  await removeOld().catch((error) => console.error("[backup] cleaning up", error));
  return { records, copied, files_waiting };
}

/** Removes what is older than 30 days, but never the seven newest backups. */
async function removeOld() {
  const db = createServiceClient();
  const all = check(await db.from("backups").select("id, path, created_at").order("created_at", { ascending: false }));
  for (const old of all.slice(7).filter((b) => Date.now() - Date.parse(b.created_at) > KEEP_DAYS * DAY)) {
    await deleteBackupFile(old);
    check(await db.from("backups").delete().eq("id", old.id).select("id"));
  }
  for (const copy of check(await db.rpc("expired_copies"))) {
    await deleteBackupFile(copy);
    check(await db.rpc("forget_copy", { p_bucket: copy.bucket, p_name: copy.name }));
  }
}

/** The nightly run. Problems show up in the administrator's notifications. */
export async function runDailyBackup() {
  const tell = async (title: string, body: string) => {
    const day = new Date().toISOString().slice(0, 10);
    const { error } = await createServiceClient().from("notifications").upsert({ event: "backup.problem", title, body, link: "/admin/settings?tab=backups", dedupe_key: `backup-problem:${day}` }, { onConflict: "dedupe_key", ignoreDuplicates: true });
    if (error) console.error("[backup] notification", error.message);
  };
  try {
    const result = await runBackup();
    if (result.files_waiting) await tell("Some photos have no backup yet", `${result.files_waiting} uploaded files could not be copied last night. They are tried again tonight.`);
    return result;
  } catch (error) {
    await tell("Last night's backup failed", "Open Backups and press Back up now.");
    throw error;
  }
}
