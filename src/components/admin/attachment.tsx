import { Paperclip } from "lucide-react";
import type { requireAdmin } from "@/server/auth";
import { privateFileUrl } from "@/server/storage";

export async function Attachment({ db, path }: { db: Awaited<ReturnType<typeof requireAdmin>>["db"]; path: string | null }) {
  const link = path ? await privateFileUrl(db, "support-attachments", path) : null;
  return link ? <a href={link} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm underline underline-offset-4"><Paperclip className="size-4" aria-hidden />Open attachment</a> : null;
}
