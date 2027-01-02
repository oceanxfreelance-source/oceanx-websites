import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { SITE_URL } from "@/lib/env";
import { createServiceClient } from "@/lib/db/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { check } from "./result";

const fingerprint = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

async function remember(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: SITE_URL.startsWith("https:"), sameSite: "lax", path: "/", maxAge: 30 * 86400 });
}

export async function startSession(user: string) {
  const token = newToken();
  const waiting = check(await createServiceClient().rpc("start_session", { p_user: user, p_token_hash: fingerprint(token) }));
  await remember(token);
  return { needsCode: waiting === true };
}

/** Fingerprint of the current cookie, for changes that sign out every other device. */
export async function currentSession() {
  return fingerprint((await cookies()).get(SESSION_COOKIE)?.value ?? "");
}

/** Who has given the right password or link but still has to enter a code. */
export async function readWaiting() {
  if (!(await cookies()).has(SESSION_COOKIE)) return null;
  return check(await createServiceClient().rpc("waiting_session", { p_token_hash: await currentSession() })) as string | null;
}

/** Completes a waiting session with a code and replaces the cookie. */
export async function finishSession(code: { step: number | null; hash: string | null }) {
  const token = newToken();
  const ok = check(await createServiceClient().rpc("finish_session", { p_token_hash: await currentSession(), p_new_hash: fingerprint(token), p_step: code.step, p_code_hash: code.hash }));
  if (ok === true) await remember(token);
  return ok === true;
}

/** The person behind the current cookie, looked up in the database on every request. */
export async function readSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return check(await createServiceClient().rpc("session_profile", { p_token_hash: fingerprint(token) }))[0] ?? null;
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) check(await createServiceClient().rpc("end_session", { p_token_hash: fingerprint(token) }));
  store.delete(SESSION_COOKIE);
}

/** Uses up a checked passkey. Completes a waiting session under a new cookie, or confirms the open one. */
export async function finishWithPasskey(key: { id: string; counter: number }, waiting: boolean) {
  const token = newToken();
  const ok = check(await createServiceClient().rpc("use_passkey", { p_token_hash: await currentSession(), p_new_hash: fingerprint(token), p_id: key.id, p_counter: key.counter }));
  if (ok === true && waiting) await remember(token);
  return ok === true;
}

/** Single-use link that lets someone choose their password. */
export async function passwordLink(user: string) {
  const token = newToken();
  check(await createServiceClient().rpc("create_password_link", { p_user: user, p_token_hash: fingerprint(token) }));
  return `${SITE_URL}/auth/confirm?token=${token}`;
}

export async function openPasswordLink(link: string) {
  const token = newToken();
  const ok = check(await createServiceClient().rpc("use_password_link", { p_token_hash: fingerprint(link), p_session_hash: fingerprint(token) }));
  if (ok === true) await remember(token);
  return ok === true;
}

/** Saves the password and signs out every other device. */
export async function savePassword(user: string, hash: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  check(await createServiceClient().rpc("set_login_password", { p_user: user, p_password_hash: hash, p_session_hash: fingerprint(token) }));
}
