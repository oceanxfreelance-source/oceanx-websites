import { Paperclip } from "lucide-react";
import type { requireAdmin } from "@/server/auth";

export async function Attachment({ db, path }: { db: Awaited<ReturnType<typeof requireAdmin>>["supabase"]; path: string | null }) {
  const link = path ? (await db.storage.from("support-attachments").createSignedUrl(path, 300)).data?.signedUrl : null;
  return link ? <a href={link} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm underline underline-offset-4"><Paperclip className="size-4" aria-hidden />Open attachment</a> : null;
}
