import type { Metadata } from "next";
import Link from "next/link";
import { InstallButton } from "@/components/app/install-button";
import { AuthShell } from "@/components/app/auth-shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Get the OceanX Admin app", robots: { index: false }, manifest: "/app/admin.webmanifest", icons: { apple: "/app/apple-touch-icon.png" } };

export default function GetApp() {
  return (
    <AuthShell title="Get the app" description="For OceanX administrators. You need your email, password and fingerprint to sign in.">
      <div className="mt-8 grid gap-8 text-sm">
        <section>
          <h2 className="text-base font-semibold">Android phone</h2>
          <p className="mt-1 text-muted-foreground">Open this page in Chrome, then press the button.</p>
          <InstallButton />
        </section>
        <section>
          <h2 className="text-base font-semibold">Windows PC</h2>
          <p className="mt-1 text-muted-foreground">If Windows shows a blue warning, press More info, then Run anyway.</p>
          <Button asChild variant="outline" className="mt-3"><a href="/app/OceanX-Admin-Setup.exe" download>Download for Windows</a></Button>
        </section>
        <section>
          <h2 className="text-base font-semibold">Other ways</h2>
          <p className="mt-1 text-muted-foreground"><a className="underline underline-offset-4" href="/app/OceanX-Admin.apk" download>Download the Android file</a>, or <Link className="underline underline-offset-4" href="/login">sign in without an app</Link>.</p>
        </section>
      </div>
    </AuthShell>
  );
}
