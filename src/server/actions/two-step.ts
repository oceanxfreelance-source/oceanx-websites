"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createServiceClient } from "@/lib/db/server";
import { safeNext } from "@/lib/next-path";
import { runBackup } from "../backup";
import { allowRequest } from "../rate-limit";
import { asAdmin, asVisitor, check, UserError } from "../result";
import { currentSession, finishSession, readSession, readWaiting } from "../session";
import { hashRecoveryCode, matchCode, newRecoveryCodes } from "../totp";
import { confirmCode, readCode, setupSecret, WRONG } from "../two-step";

const typed = (form: FormData) => z.string().trim().min(1, "Enter the code.").max(40).parse(form.get("code"));
const SIGNED_OUT = "This took too long. Go back and sign in again.";

/** The second step of signing in. */
export async function enterCode(_: unknown, form: FormData) {
  return asVisitor(async () => {
    const user = await readWaiting();
    if (!user) throw new UserError(SIGNED_OUT);
    if (!(await finishSession(await readCode(user, typed(form))))) throw new UserError(WRONG);
    redirect(safeNext(form.get("next")));
  });
}

/** Turns the second step on once a code from the phone proves that it works. Returns the recovery codes, which are never shown again. */
export async function confirmSetup(_: unknown, form: FormData) {
  return asVisitor(async () => {
    const person = await readSession();
    if (!person || person.role !== "super_admin" || !person.is_active) throw new UserError(SIGNED_OUT);
    if (!(await allowRequest("code", person.id, 10, 600))) throw new UserError("Too many attempts. Wait ten minutes and try again.");
    const setup = await setupSecret(person.id);
    if (!setup) throw new UserError("The sign-in code is already on.");
    const step = matchCode(setup.secret, typed(form).replace(/\s/g, ""));
    if (step === null) throw new UserError("That code is not correct. Use the newest code in the app, and check that your phone sets its time automatically.");
    const codes = newRecoveryCodes();
    if (check(await createServiceClient().rpc("enable_two_step", { p_user: person.id, p_secret: setup.sealed, p_step: step, p_codes: codes.map(hashRecoveryCode), p_session_hash: await currentSession() })) !== true) throw new UserError("The sign-in code is already on.");
    return { ok: true, codes };
  });
}

export async function replaceRecoveryCodes(_: unknown, form: FormData) {
  return asAdmin(async ({ profile }) => {
    await confirmCode(profile.id, typed(form));
    const codes = newRecoveryCodes();
    check(await createServiceClient().rpc("set_recovery_codes", { p_user: profile.id, p_codes: codes.map(hashRecoveryCode) }));
    return { ok: true, codes };
  });
}

/** Forgets the old phone. The next page asks to set up the new one. */
export async function changePhone(_: unknown, form: FormData) {
  return asAdmin(async ({ profile }) => {
    await confirmCode(profile.id, typed(form));
    check(await createServiceClient().rpc("remove_two_step", { p_user: profile.id, p_keep_session: await currentSession() }));
    redirect("/sign-in-code/setup");
  });
}

/** For another administrator who lost both phone and recovery codes. They still need their password, then set up a new phone. */
export async function resetAdministratorCode(id: string) {
  return asAdmin(async ({ db, profile }) => {
    const other = check(await db.from("profiles").select("id, email").eq("id", z.uuid().parse(id)).eq("role", "super_admin").single());
    if (other.id === profile.id) throw new UserError("Use Change phone for your own account.");
    check(await createServiceClient().rpc("remove_two_step", { p_user: other.id }));
    check(await db.rpc("admin_log", { p_entity_type: "profile", p_entity: other.id, p_action: "administrator.code_reset", p_summary: `Sign-in code reset for ${other.email}` }));
    return { ok: true, message: "They set up a new phone the next time they sign in." };
  });
}

export async function backUpNow() {
  return asAdmin(async () => {
    if (!(await allowRequest("backup", "all", 6, 3600))) throw new UserError("Several backups were just made. Try again in an hour.");
    const { files_waiting } = await runBackup(40);
    return { ok: true, message: files_waiting ? `Backup saved. ${files_waiting} files are copied tonight.` : "Backup saved" };
  });
}
