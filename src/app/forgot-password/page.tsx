import type { Metadata } from "next";
import { AuthForm } from "@/components/app/auth-form";
import { AuthShell } from "@/components/app/auth-shell";
import { requestReset } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };
export default function ForgotPassword() {
  return <AuthShell title="Reset your password" description="We will email you a link."><AuthForm action={requestReset} submit="Send reset link" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]} /></AuthShell>;
}
