import { createHash, timingSafeEqual } from "node:crypto";
import { runBillingCycle } from "@/server/billing-cycle";

const digest = (v: string) => createHash("sha256").update(v).digest();

/** Called once a day by Vercel Cron, which sends CRON_SECRET as a bearer token. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) return new Response("Unauthorized", { status: 401 });
  try {
    return Response.json(await runBillingCycle());
  } catch (error) {
    console.error("[cron] billing", error);
    return Response.json({ error: "Billing check failed" }, { status: 500 });
  }
}
