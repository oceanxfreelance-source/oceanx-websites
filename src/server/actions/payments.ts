"use server";

import { z } from "zod";
import { schemas } from "@/lib/schemas";
import { asCustomer, check, UserError } from "../result";
import { finishUpload, removeFile, startUpload } from "../storage";

const BUCKET = "payment-receipts";
const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" } as const;
const announced = z.object({ type: z.enum(Object.keys(EXTENSIONS) as (keyof typeof EXTENSIONS)[]), size: z.number().int().positive() });
type Ticket = { path: string; url: string; headers: Record<string, string> };

/** Hands out a private address for one payment slip. It always lands in the signed-in customer's own folder. */
export async function prepareSlip(input: unknown): Promise<({ ok: true } & Ticket) | { ok: false; error: string }> {
  let ticket: Ticket | null = null;
  const result = await asCustomer(async ({ db, customerId }) => {
    const v = announced.parse(input);
    const path = `${customerId}/${crypto.randomUUID()}.${EXTENSIONS[v.type]}`;
    ticket = { path, ...(await startUpload(db, { bucket: BUCKET, path, ...v })) };
  });
  return result.ok && ticket ? { ok: true, ...(ticket as Ticket) } : { ok: false, error: result.ok ? "The upload could not start." : result.error };
}

/** Sends the slip to OceanX for checking. This never activates anything: an administrator verifies the money first. */
export async function submitSlip(subscription: string, path: string, input: unknown) {
  return asCustomer(async ({ db, customerId }) => {
    const v = schemas.slip.parse(input);
    if (!z.string().max(300).parse(path).startsWith(`${customerId}/`)) throw new UserError("That file does not belong to you.");
    if (!(await finishUpload(BUCKET, path))) throw new UserError("The upload did not finish. Please try again.");
    try {
      check(await db.rpc("submit_payment", { p_subscription: z.uuid().parse(subscription), p_amount: v.amount, p_reference: v.reference, p_payment_date: v.date, p_receipt_path: path }));
    } catch (error) {
      // Only remove the file when no payment uses it, so a repeated request cannot delete an accepted slip.
      const { data: used } = await db.from("payments").select("id").eq("receipt_path", path).limit(1);
      if (used?.length === 0) await removeFile(BUCKET, path).catch((e) => console.error("[slip]", e));
      throw error;
    }
    return { ok: true, message: "Slip sent. OceanX will check it against the bank." };
  });
}
