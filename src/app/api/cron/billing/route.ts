import { createHash, timingSafeEqual } from "node:crypto";
import { runDailyBackup } from "@/server/backup";
import { runBillingCycle } from "@/server/billing-cycle";
import { removeUnfinished } from "@/server/storage";

// Copying new photos and videos can take a while.
export const maxDuration = 300;

const digest = (v: string) => createHash("sha256").update(v).digest();

/** Called once a day by Vercel Cron, which sends CRON_SECRET as a bearer token. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) return new Response("Unauthorized", { status: 401 });
  // Each job runs even when another one fails.
  const jobs = { billing: runBillingCycle, removed_uploads: removeUnfinished, backup: () => runDailyBackup() };
  const report: Record<string, unknown> = {};
  let failed = false;
  for (const [name, job] of Object.entries(jobs)) {
    try {
      report[name] = await job();
    } catch (error) {
      console.error(`[cron] ${name}`, error);
      report[name] = "failed";
      failed = true;
    }
  }
  return Response.json(report, { status: failed ? 500 : 200 });
}
