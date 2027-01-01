import { redirect } from "next/navigation";
import { AuthShell } from "@/components/app/auth-shell";
import { Button } from "@/components/ui/button";
import { signOut } from "@/server/actions/auth";
import { requireCustomer } from "@/server/auth";

export default async function Page() {
  const { websites } = await requireCustomer();
  if (websites[0]) redirect(`/dashboard/${websites[0].slug}`);
  return <AuthShell title="Your website is being prepared" description="It appears here as soon as OceanX has set it up."><form action={signOut} className="mt-8"><Button variant="outline">Sign out</Button></form></AuthShell>;
}
