import type { Metadata } from "next";
import { AuthForm } from "@/components/app/auth-form";
import { AuthShell } from "@/components/app/auth-shell";
import { confirmInvite } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Welcome", robots: { index: false }, referrer: "no-referrer" };
export default async function Confirm({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return <AuthShell title="Welcome to OceanX Websites" description="Continue to choose your password."><AuthForm action={confirmInvite} submit="Continue" hidden={{ token: typeof token === "string" ? token : "" }} fields={[]} /></AuthShell>;
}
