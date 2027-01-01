import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { SITE_URL } from "@/lib/env";
import { Toaster } from "sonner";
import "./globals.css";

const font = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-oceanx" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "OceanX Websites", template: "%s | OceanX Websites" },
  description: "Professionally designed, hosted and managed websites through affordable monthly subscriptions.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={font.variable}><body>{children}<Toaster richColors position="top-center" /></body></html>;
}
