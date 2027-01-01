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
  check(await createServiceClient().rpc("start_session", { p_user: user, p_token_hash: fingerprint(token) }));
  await remember(token);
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
