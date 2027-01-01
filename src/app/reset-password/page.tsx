import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/app/auth-form";
import { AuthShell } from "@/components/app/auth-shell";
import { setPassword } from "@/server/actions/auth";
import { readSession, readWaiting } from "@/server/session";

export const metadata: Metadata = { title: "Choose a password", robots: { index: false } };
export default async function ResetPassword() {
  const person = await readSession();
  if (!person) redirect((await readWaiting()) ? "/sign-in-code?next=/reset-password" : "/login");
  const current = person.can_set_password ? [] : [{ name: "current", label: "Current password", type: "password", autoComplete: "current-password" }];
  return <AuthShell title="Choose a password" description="At least 10 characters."><AuthForm action={setPassword} submit="Save password" fields={[...current, { name: "password", label: "New password", type: "password", autoComplete: "new-password" }, { name: "confirm", label: "Repeat password", type: "password", autoComplete: "new-password" }]} /></AuthShell>;
}
