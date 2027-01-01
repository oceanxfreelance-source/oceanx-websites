import type { Metadata } from "next";
import { AuthForm } from "@/components/app/auth-form";
import { AuthShell } from "@/components/app/auth-shell";
import { setPassword } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Choose a password", robots: { index: false } };
export default function ResetPassword() {
  return <AuthShell title="Choose a password" description="At least 10 characters."><AuthForm action={setPassword} submit="Save password" fields={[{ name: "password", label: "New password", type: "password", autoComplete: "new-password" }, { name: "confirm", label: "Repeat password", type: "password", autoComplete: "new-password" }]} /></AuthShell>;
}
