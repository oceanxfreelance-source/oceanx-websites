import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/app/auth-form";
import { AuthShell } from "@/components/app/auth-shell";
import { isSupabaseConfigured } from "@/lib/env";
import { signIn } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell title="Sign in" description={isSupabaseConfigured ? (typeof next === "string" && next.startsWith("/dashboard") ? "Edit the photos, videos and text on your website." : undefined) : "The database is not connected yet. Sign-in starts working once the Supabase keys are added."}>
      <AuthForm action={signIn} submit="Sign in" hidden={{ next: typeof next === "string" ? next : "" }} fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }, { name: "password", label: "Password", type: "password", autoComplete: "current-password" }]} />
      <Link href="/forgot-password" className="mt-5 inline-block text-sm underline underline-offset-4">Forgot your password?</Link>
    </AuthShell>
  );
}
