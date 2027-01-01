import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createServiceClient } from "@/lib/db/server";
import { isDatabaseConfigured } from "@/lib/env";
import { UserError } from "./result";

/** Visitor fingerprint for rate limiting. Hashed, so raw IP addresses are never stored. */
export async function visitorKey() {
  const h = await headers();
  const ip = h.get("x-vercel-forwarded-for") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return createHash("sha256").update(`${ip}:${process.env.NEON_JWT_PRIVATE_KEY ?? ""}`).digest("hex").slice(0, 32);
}

export async function allowRequest(bucket: string, subject: string, max: number, windowSeconds: number) {
  if (!isDatabaseConfigured) throw new UserError("This is not available yet. OceanX is still finishing the setup.");
  const { data, error } = await createServiceClient().rpc("take_rate_limit", { p_key: `${bucket}:${subject}`, p_max: max, p_window_seconds: windowSeconds });
  if (error) {
    console.error("[rate-limit]", error.message);
    return false;
  }
  return data === true;
}
