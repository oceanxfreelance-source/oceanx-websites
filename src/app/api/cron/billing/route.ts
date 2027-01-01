import { createHash, timingSafeEqual } from "node:crypto";
import { runBillingCycle } from "@/server/billing-cycle";
import { removeUnfinished } from "@/server/storage";

const digest = (v: string) => createHash("sha256").update(v).digest();

/** Called once a day by Vercel Cron, which sends CRON_SECRET as a bearer token. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) return new Response("Unauthorized", { status: 401 });
  try {
    const billing = await runBillingCycle();
    const removed_uploads = await removeUnfinished();
    return Response.json({ ...billing, removed_uploads });
  } catch (error) {
    console.error("[cron]", error);
    return Response.json({ error: "Daily check failed" }, { status: 500 });
  }
}
