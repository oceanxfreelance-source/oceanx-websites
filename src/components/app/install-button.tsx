"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** Installs straight from Chrome. Other browsers never offer it, so the menu steps are always shown too. */
export function InstallButton() {
  const [offer, setOffer] = useState<InstallEvent | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); setOffer(e as InstallEvent); };
    const installed = () => setDone(true);
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", installed);
    return () => { window.removeEventListener("beforeinstallprompt", keep); window.removeEventListener("appinstalled", installed); };
  }, []);
  if (done) return <p role="status" className="mt-3 rounded-md bg-muted px-3 py-2">Installed. Open OceanX Admin from your home screen.</p>;
  return (
    <>
      {offer && <Button className="mt-3" onClick={async () => { await offer.prompt(); if ((await offer.userChoice).outcome === "accepted") setDone(true); setOffer(null); }}>Install OceanX Admin</Button>}
      <p className="mt-3 text-muted-foreground">{offer ? "Or press" : "Press"} the three dots at the top of Chrome, then <strong className="font-medium text-foreground">Add to Home screen</strong> and <strong className="font-medium text-foreground">Install</strong>.</p>
    </>
  );
}
