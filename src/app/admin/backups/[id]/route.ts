import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";
import { backupUrl } from "@/server/storage";

/** Downloads one backup through a link that works for five minutes. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireAdmin();
  const id = z.uuid().safeParse((await params).id);
  const { data } = id.success ? await db.from("backups").select("id, path").eq("id", id.data).maybeSingle() : { data: null };
  if (!data) notFound();
  check(await db.rpc("admin_log", { p_entity_type: "backup", p_entity: data.id, p_action: "backup.downloaded", p_summary: "Backup downloaded" }));
  redirect(await backupUrl(data.path));
}
