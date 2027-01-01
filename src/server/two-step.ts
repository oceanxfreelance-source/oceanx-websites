import "server-only";
import { createServiceClient } from "@/lib/db/server";
import { allowRequest } from "./rate-limit";
import { check, UserError } from "./result";
import { hashRecoveryCode, matchCode, newSecret, seal, unseal } from "./totp";

/** Turns what someone typed into something the database can use up once. Limits guesses first. */
export async function readCode(user: string, typed: string) {
  if (!(await allowRequest("code", user, 5, 600)) || !(await allowRequest("code-day", user, 40, 86400))) throw new UserError("Too many attempts. Wait ten minutes and try again.");
  const plain = typed.replace(/[\s-]/g, "");
  if (!/^\d{6}$/.test(plain)) return { step: null, hash: hashRecoveryCode(plain) };
  const sealed = check(await createServiceClient().rpc("two_step_secret", { p_user: user })) as string | null;
  const step = sealed ? matchCode(unseal(sealed, user), plain) : null;
  if (step === null) throw new UserError(WRONG);
  return { step, hash: null };
}
export const WRONG = "That code is not correct. Use the newest code in the app. Each code works once.";

/** Asks a signed-in administrator for a code again before a sensitive change. */
export async function confirmCode(user: string, typed: string) {
  const { step, hash } = await readCode(user, typed);
  if (check(await createServiceClient().rpc("take_code", { p_user: user, p_step: step, p_code_hash: hash })) !== true) throw new UserError(WRONG);
}

/** The secret of an unfinished setup. Null when the second step is already on. */
export async function setupSecret(user: string) {
  const sealed = check(await createServiceClient().rpc("begin_two_step", { p_user: user, p_secret: seal(newSecret(), user) })) as string | null;
  return sealed ? { sealed, secret: unseal(sealed, user) } : null;
}
