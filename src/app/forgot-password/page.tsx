import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/app/auth-shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Forgot your password", robots: { index: false } };
export default function ForgotPassword() {
  return <AuthShell title="Forgot your password?" description="Send OceanX a message from the email or phone number we know you by. We will send you a new private link."><div className="grid gap-4"><Button asChild><Link href="/contact">Message OceanX</Link></Button><Link href="/login" className="text-sm underline underline-offset-4">Back to sign in</Link></div></AuthShell>;
}
