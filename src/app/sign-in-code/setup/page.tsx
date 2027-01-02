import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { renderSVG } from "uqr";
import { AuthShell } from "@/components/app/auth-shell";
import { AddDevice, CodeForm, CopyText } from "@/components/app/two-step";
import { Button } from "@/components/ui/button";
import { confirmSetup } from "@/server/actions/two-step";
import { readSession, readWaiting } from "@/server/session";
import { setupAddress, toBase32 } from "@/server/totp";
import { setupSecret } from "@/server/two-step";

export const metadata: Metadata = { title: "Protect your account", robots: { index: false } };
const DONE = "/admin/dashboard";

export default async function SetupSecondStep({ searchParams }: { searchParams: Promise<{ way?: string | string[] }> }) {
  const person = await readSession();
  if (!person) redirect((await readWaiting()) ? "/sign-in-code" : "/login");
  if (person.role !== "super_admin" || !person.is_active) redirect("/dashboard");
  if (person.has_two_step) redirect(DONE);

  if ((await searchParams).way !== "app") {
    return (
      <AuthShell title="Protect your account" description="Press the button and touch your fingerprint sensor. Face unlock or your screen lock works too. Next time you sign in, you type your password and do the same.">
        <div className="mt-8 grid gap-6">
          <AddDevice next={DONE} />
          <p className="text-sm text-muted-foreground">Do this on your own phone or computer. Your fingerprint stays on the device; we never receive it.</p>
          <Link href="/sign-in-code/setup?way=app" className="justify-self-start text-sm underline underline-offset-4">Use an authenticator app instead</Link>
        </div>
      </AuthShell>
    );
  }

  const setup = await setupSecret(person.id);
  if (!setup) redirect(DONE);
  const address = setupAddress(setup.secret, person.email);
  return (
    <AuthShell title="Use an authenticator app" description="You sign in with your password and a 6-digit code from the app.">
      <div className="mt-8 grid gap-6">
        <CodeForm action={confirmSetup} submit="Turn on" label="6-digit code" next={DONE} numbers>
          <ol className="grid gap-5 text-sm">
            <li><p className="font-medium">1. Get an authenticator app</p><p className="mt-1 text-muted-foreground">Install Google Authenticator on your phone. It is free. Any other authenticator app works too.</p></li>
            <li>
              <p className="font-medium">2. Add OceanX Websites to it</p>
              <p className="mt-1 text-muted-foreground">On a computer: press + in the app and scan this picture.</p>
              <div role="img" aria-label="QR code for your authenticator app" className="mt-3 w-44 rounded-md border bg-white p-2 [&_svg]:block [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: renderSVG(address, { border: 1 }) }} />
              <p className="mt-4 text-muted-foreground">On this phone: open the app with the button, or copy the key and choose “Enter a setup key”.</p>
              <div className="mt-3 flex flex-wrap gap-2"><Button asChild variant="outline" size="sm"><a href={address}>Open in app</a></Button><CopyText text={toBase32(setup.secret)} label="Copy key" done="Key copied" /></div>
            </li>
            <li><p className="font-medium">3. Type the 6 numbers the app shows</p></li>
          </ol>
        </CodeForm>
        <Link href="/sign-in-code/setup" className="justify-self-start text-sm underline underline-offset-4">Use fingerprint instead</Link>
      </div>
    </AuthShell>
  );
}
