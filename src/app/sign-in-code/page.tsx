import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/app/auth-shell";
import { CodeForm, ConfirmDevice } from "@/components/app/two-step";
import { safeNext } from "@/lib/next-path";
import { listPasskeys } from "@/server/passkeys";
import { readSession, readWaiting } from "@/server/session";

export const metadata: Metadata = { title: "Confirm it is you", robots: { index: false } };
export default async function SignInCode({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const user = await readWaiting();
  // The page is drawn again the moment the step is completed, so someone who is now in goes on instead of back.
  if (!user) redirect((await readSession()) ? safeNext(next) : "/login");
  const devices = (await listPasskeys(user)).length > 0;
  const code = <CodeForm submit="Continue" label={devices ? "Recovery code" : "6-digit code or recovery code"} next={safeNext(next)} />;
  return (
    <AuthShell title="Confirm it is you" description={devices ? "Use your fingerprint, face or screen lock." : "Type the 6 numbers from your authenticator app."}>
      <div className="mt-8 grid gap-6">
        {devices ? <><ConfirmDevice next={safeNext(next)} auto /><details className="text-sm"><summary className="cursor-pointer underline underline-offset-4">Lost your phone?</summary><div className="mt-4">{code}</div></details></> : code}
        <Link href="/login" className="justify-self-start text-sm underline underline-offset-4">Back to sign in</Link>
      </div>
    </AuthShell>
  );
}
