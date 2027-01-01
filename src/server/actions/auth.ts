"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createServiceClient } from "@/lib/db/server";
import { isDatabaseConfigured } from "@/lib/env";
import { checkPassword, hashPassword } from "../password";
import { allowRequest, visitorKey } from "../rate-limit";
import { asVisitor, check, UserError } from "../result";
import { safeNext } from "@/lib/next-path";
import { endSession, openPasswordLink, readSession, savePassword, startSession } from "../session";

const credentials = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1).max(200), next: z.string().optional() });

export async function signIn(_: unknown, form: FormData) {
  return asVisitor(async () => {
    if (!isDatabaseConfigured) throw new UserError("The database is not connected yet, so nobody can sign in.");
    const v = credentials.parse(Object.fromEntries(form));
    if (!(await allowRequest("login", await visitorKey(), 10, 600)) || !(await allowRequest("login-email", v.email, 10, 600))) throw new UserError("Too many attempts. Wait ten minutes and try again.");
    const login = check(await createServiceClient().rpc("find_login", { p_email: v.email }))[0];
    if (!(await checkPassword(v.password, login?.password_hash)) || !login) throw new UserError("The email or password is not correct.");
    const { needsCode } = await startSession(login.id);
    const next = safeNext(v.next);
    redirect(needsCode ? `/sign-in-code?next=${encodeURIComponent(next)}` : next);
  });
}

export async function signOut() {
  await endSession();
  redirect("/login");
}

/** Completes an invitation. Runs on a button press so link previews in chat apps cannot use up the link. */
export async function confirmInvite(_: unknown, form: FormData) {
  return asVisitor(async () => {
    const token = z.string().min(40).max(60).safeParse(form.get("token"));
    if (!(await allowRequest("link", await visitorKey(), 20, 600))) throw new UserError("Too many attempts. Wait ten minutes and try again.");
    if (!token.success || !(await openPasswordLink(token.data))) throw new UserError("This link has expired or was already used. Ask for a new one.");
    redirect("/reset-password");
  });
}

/** After a private link, a new password is enough. Otherwise the current one is needed too. */
export async function setPassword(_: unknown, form: FormData) {
  return asVisitor(async () => {
    const password = String(form.get("password") ?? "");
    if (password.length < 10 || password.length > 72) throw new UserError("Use between 10 and 72 characters.");
    if (password !== form.get("confirm")) throw new UserError("The two passwords do not match.");
    const person = await readSession();
    if (!person) throw new UserError("You are signed out. Sign in again, or ask OceanX for a new link.");
    if (!person.can_set_password) {
      if (!(await allowRequest("password", person.id, 10, 600))) throw new UserError("Too many attempts. Wait ten minutes and try again.");
      const current = check(await createServiceClient().rpc("login_password", { p_user: person.id })) as string | null;
      if (!(await checkPassword(String(form.get("current") ?? "").slice(0, 200), current))) throw new UserError("Your current password is not correct.");
    }
    await savePassword(person.id, await hashPassword(password));
    redirect("/admin/dashboard");
  });
}
