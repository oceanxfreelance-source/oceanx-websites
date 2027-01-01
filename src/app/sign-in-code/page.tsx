import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/app/auth-form";
import { AuthShell } from "@/components/app/auth-shell";
import { safeNext } from "@/lib/next-path";
import { enterCode } from "@/server/actions/two-step";
import { readWaiting } from "@/server/session";

export const metadata: Metadata = { title: "Enter your code", robots: { index: false } };
export default async function SignInCode({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  if (!(await readWaiting())) redirect("/login");
  return (
    <AuthShell title="Enter your code" description="Open the authenticator app on your phone and type the 6 numbers for OceanX Websites.">
      <AuthForm action={enterCode} submit="Continue" hidden={{ next: safeNext(next) }} fields={[{ name: "code", label: "6-digit code", type: "text", autoComplete: "one-time-code" }]} />
      <p className="mt-5 text-sm text-muted-foreground">Lost your phone? Type one of your recovery codes instead.</p>
      <Link href="/login" className="mt-3 inline-block text-sm underline underline-offset-4">Back to sign in</Link>
    </AuthShell>
  );
}
