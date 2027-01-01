"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isSupabaseConfigured, SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { allowRequest, visitorKey } from "../rate-limit";
import { asVisitor, UserError } from "../result";

const credentials = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1).max(200), next: z.string().optional() });

export async function signIn(_: unknown, form: FormData) {
  return asVisitor(async () => {
    if (!isSupabaseConfigured) throw new UserError("The database is not connected yet, so nobody can sign in.");
    const v = credentials.parse(Object.fromEntries(form));
    if (!(await allowRequest("login", await visitorKey(), 10, 600)) || !(await allowRequest("login-email", v.email, 10, 600))) throw new UserError("Too many attempts. Wait ten minutes and try again.");
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword(v);
    if (error) throw new UserError("The email or password is not correct.");
    // Only same-site paths are followed after signing in.
    redirect(v.next && /^\/(admin|dashboard)(\/[\w/-]*)?$/.test(v.next) ? v.next : "/admin/dashboard");
  });
}

export async function signOut() {
  await (await createClient()).auth.signOut();
  redirect("/login");
}

export async function requestReset(_: unknown, form: FormData) {
  return asVisitor(async () => {
    if (!isSupabaseConfigured) throw new UserError("The database is not connected yet.");
    const email = z.email().max(200).safeParse(String(form.get("email")).trim());
    if (!email.success) throw new UserError("Enter a valid email address.");
    if (!(await allowRequest("reset", await visitorKey(), 5, 3600))) throw new UserError("Too many attempts. Please try again later.");
    const { error } = await (await createClient()).auth.resetPasswordForEmail(email.data, { redirectTo: `${SITE_URL}/auth/callback` });
    if (error) console.error("[reset]", error.message);
    return { ok: true, message: "If that address has an account, a reset link is on its way." };
  });
}

/** Completes an invitation. Runs on a button press so link previews in chat apps cannot use up the link. */
export async function confirmInvite(_: unknown, form: FormData) {
  return asVisitor(async () => {
    const token = z.string().min(10).max(200).safeParse(form.get("token"));
    const { error } = token.success ? await (await createClient()).auth.verifyOtp({ type: "recovery", token_hash: token.data }) : { error: true };
    if (error) throw new UserError("This link has expired or was already used. Ask for a new one.");
    redirect("/reset-password");
  });
}

export async function setPassword(_: unknown, form: FormData) {
  return asVisitor(async () => {
    const password = String(form.get("password") ?? "");
    if (password.length < 10 || password.length > 72) throw new UserError("Use between 10 and 72 characters.");
    if (password !== form.get("confirm")) throw new UserError("The two passwords do not match.");
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw new UserError("Your link has expired. Request a new one.");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new UserError(error.code === "same_password" ? "Choose a password you have not used before." : "That password could not be saved. Try a stronger one.");
    redirect("/admin/dashboard");
  });
}
