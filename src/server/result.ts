import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { getViewer } from "./auth";

export type ActionResult = { ok: true; message?: string; redirectTo?: string; link?: string; id?: string; codes?: string[] } | { ok: false; error: string; fieldErrors?: Record<string, string> };

type Viewer = NonNullable<Awaited<ReturnType<typeof getViewer>>>;

/** An error whose message is safe and useful to show to the person. */
export class UserError extends Error {}

export function check<T>(result: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (result.error) {
    const { code, message } = result.error;
    // P0001 = raised by our own workflow functions with a readable message.
    if (code === "P0001") throw new UserError(message);
    if (code === "42501") throw new UserError("You do not have permission to do that.");
    if (code === "23505") throw new UserError("That value is already in use. Choose a different one.");
    if (code === "23503") throw new UserError("This record is still linked to other records, so it cannot be removed.");
    if (code === "23514") throw new UserError("One of the values is not valid.");
    if (code === "PGRST116") throw new UserError("That item no longer exists, or you do not have permission to change it.");
    throw new Error(`${code}: ${message}`);
  }
  return result.data as NonNullable<T>;
}

async function run(fn: () => Promise<ActionResult | void>): Promise<ActionResult> {
  try {
    return (await fn()) ?? { ok: true };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
      return { ok: false, error: "Check the highlighted fields.", fieldErrors };
    }
    console.error("[action]", error);
    return { ok: false, error: "Something went wrong on our side. Please try again." };
  }
}

/** Every administrator action goes through here: session, role and active flag are re-checked on the server. */
export function asAdmin(fn: (viewer: Viewer) => Promise<ActionResult | void>) {
  return run(async () => {
    const viewer = await getViewer();
    if (!viewer || viewer.profile.role !== "super_admin" || !viewer.profile.is_active) throw new UserError("You do not have permission to do that.");
    return fn(viewer);
  });
}

export function asCustomer(fn: (viewer: Viewer & { customerId: string }) => Promise<ActionResult | void>) {
  return run(async () => {
    const viewer = await getViewer();
    const { data: customer } = viewer ? await viewer.db.from("customers").select("id").eq("profile_id", viewer.profile.id).maybeSingle() : { data: null };
    if (!viewer || !customer) throw new UserError("You do not have permission to do that.");
    return fn({ ...viewer, customerId: customer.id });
  });
}

/** Administrator, or the customer who owns the data (row level security decides what they can touch). */
export function asMember(fn: (viewer: Viewer & { isAdmin: boolean }) => Promise<ActionResult | void>) {
  return run(async () => {
    const viewer = await getViewer();
    if (!viewer || !viewer.profile.is_active) throw new UserError("You do not have permission to do that.");
    return fn({ ...viewer, isAdmin: viewer.profile.role === "super_admin" });
  });
}

export const asVisitor = run;
