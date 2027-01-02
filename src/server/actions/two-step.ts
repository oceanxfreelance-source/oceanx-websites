"use server";

import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/server";
import { headers } from "next/headers";
import { z } from "zod";
import { createServiceClient } from "@/lib/db/server";
import { safeNext } from "@/lib/next-path";
import { runBackup } from "../backup";
import { authenticationOptions, readPasskey, readRegistration, registrationOptions } from "../passkeys";
import { allowRequest } from "../rate-limit";
import { asAdmin, asVisitor, check, UserError } from "../result";
import { currentSession, finishSession, finishWithPasskey, readSession, readWaiting } from "../session";
import { hashRecoveryCode, matchCode, newRecoveryCodes } from "../totp";
import { confirmCode, readCode, setupSecret, WRONG } from "../two-step";

const typed = (form: FormData) => z.string().trim().min(1, "Enter the code.").max(40).parse(form.get("code"));
const SIGNED_OUT = "This took too long. Go back and sign in again.";
type Options<T> = { ok: true; options: T } | { ok: false; error: string };

async function options<T>(make: () => Promise<T>): Promise<Options<T>> {
  let made: T | undefined;
  const result = await asVisitor(async () => { made = await make(); });
  return result.ok ? { ok: true, options: made as T } : { ok: false, error: result.error };
}

/** An administrator who is fully signed in. While the second step is off, this is the only thing they can reach. */
async function administrator() {
  const person = await readSession();
  if (!person || person.role !== "super_admin" || !person.is_active) throw new UserError(SIGNED_OUT);
  return person;
}
/** Someone at an unlocked computer must not be able to add their own device or read new recovery codes. */
function mustBeConfirmed(person: { has_two_step: boolean; just_confirmed: boolean }) {
  if (person.has_two_step && !person.just_confirmed) throw new UserError("Confirm that it is you first. Reload this page.");
}

/* Signing in, and confirming again before a sensitive change ------------------- */

export async function passkeyOptions(): Promise<Options<PublicKeyCredentialRequestOptionsJSON>> {
  return options(async () => authenticationOptions((await readWaiting()) ?? (await administrator()).id));
}

export async function usePasskey(response: unknown, next?: string) {
  return asVisitor(async () => {
    const waiting = await readWaiting();
    if (!(await finishWithPasskey(await readPasskey(waiting ?? (await administrator()).id, response), Boolean(waiting)))) throw new UserError("That did not work. Try again, or use another way.");
    return { ok: true, redirectTo: waiting ? safeNext(next) : undefined };
  });
}

export async function enterCode(_: unknown, form: FormData) {
  return asVisitor(async () => {
    const user = await readWaiting();
    if (user) {
      if (!(await finishSession(await readCode(user, typed(form))))) throw new UserError(WRONG);
      return { ok: true, redirectTo: safeNext(form.get("next")) };
    }
    await confirmCode((await administrator()).id, typed(form));
    check(await createServiceClient().rpc("confirm_session", { p_token_hash: await currentSession() }));
    return { ok: true };
  });
}

/* Setting up ------------------------------------------------------------------ */

export async function newPasskeyOptions(): Promise<Options<PublicKeyCredentialCreationOptionsJSON>> {
  return options(async () => {
    const person = await administrator();
    mustBeConfirmed(person);
    return registrationOptions(person);
  });
}

function deviceName(agent: string, elsewhere: boolean) {
  if (elsewhere) return "Phone or security key";
  return /android/i.test(agent) ? "Android phone" : /iphone|ipad/i.test(agent) ? "iPhone or iPad" : /windows/i.test(agent) ? "Windows PC" : /mac os/i.test(agent) ? "Mac" : "This device";
}

/** Connects this device. The first one also returns the recovery codes, which are never shown again. */
export async function addPasskey(response: unknown) {
  return asVisitor(async () => {
    const person = await administrator();
    mustBeConfirmed(person);
    const key = await readRegistration(response);
    const codes = newRecoveryCodes();
    const first = check(await createServiceClient().rpc("add_passkey", { p_user: person.id, p_id: key.id, p_public_key: key.key, p_counter: key.counter, p_transports: key.transports, p_name: deviceName((await headers()).get("user-agent") ?? "", key.elsewhere), p_codes: codes.map(hashRecoveryCode), p_session_hash: await currentSession() }));
    return first === true ? { ok: true, codes } : { ok: true, message: "Device added" };
  });
}

/** The other way: an authenticator app, for devices without a fingerprint reader or screen lock. */
export async function confirmSetup(_: unknown, form: FormData) {
  return asVisitor(async () => {
    const person = await administrator();
    if (person.has_two_step) throw new UserError("Your account is already protected.");
    if (!(await allowRequest("code", person.id, 10, 600))) throw new UserError("Too many attempts. Wait ten minutes and try again.");
    const setup = await setupSecret(person.id);
    const step = setup && matchCode(setup.secret, typed(form).replace(/\s/g, ""));
    if (!setup || step === null) throw new UserError("That code is not correct. Use the newest code in the app, and check that your phone sets its time automatically.");
    const codes = newRecoveryCodes();
    if (check(await createServiceClient().rpc("enable_two_step", { p_user: person.id, p_secret: setup.sealed, p_step: step, p_codes: codes.map(hashRecoveryCode), p_session_hash: await currentSession() })) !== true) throw new UserError("Your account is already protected.");
    return { ok: true, codes };
  });
}

/* Settings -------------------------------------------------------------------- */

export async function replaceRecoveryCodes() {
  return asAdmin(async ({ profile }) => {
    mustBeConfirmed(profile);
    const codes = newRecoveryCodes();
    check(await createServiceClient().rpc("set_recovery_codes", { p_user: profile.id, p_codes: codes.map(hashRecoveryCode) }));
    return { ok: true, codes };
  });
}

/** Removes a device, or the authenticator app when no device is given. After the last one, the next page asks to set up again. */
export async function removeSecondStep(passkey: string | null) {
  return asAdmin(async ({ profile }) => {
    mustBeConfirmed(profile);
    check(await createServiceClient().rpc("remove_second_step", { p_user: profile.id, p_passkey: z.string().max(1400).nullable().parse(passkey) }));
    return { ok: true, message: "Removed" };
  });
}

/** For another administrator who lost both phone and recovery codes. They still need their password, then set up again. */
export async function resetAdministratorCode(id: string) {
  return asAdmin(async ({ db, profile }) => {
    const other = check(await db.from("profiles").select("id, email").eq("id", z.uuid().parse(id)).eq("role", "super_admin").single());
    if (other.id === profile.id) throw new UserError("Change your own devices under Your sign-in.");
    check(await createServiceClient().rpc("remove_two_step", { p_user: other.id }));
    check(await db.rpc("admin_log", { p_entity_type: "profile", p_entity: other.id, p_action: "administrator.code_reset", p_summary: `Second sign-in step reset for ${other.email}` }));
    return { ok: true, message: "They connect a device again the next time they sign in." };
  });
}

export async function backUpNow() {
  return asAdmin(async () => {
    if (!(await allowRequest("backup", "all", 6, 3600))) throw new UserError("Several backups were just made. Try again in an hour.");
    const { files_waiting } = await runBackup(40);
    return { ok: true, message: files_waiting ? `Backup saved. ${files_waiting} files are copied tonight.` : "Backup saved" };
  });
}
