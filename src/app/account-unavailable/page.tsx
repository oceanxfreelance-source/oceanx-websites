import { redirect } from "next/navigation";
import { AuthShell } from "@/components/app/auth-shell";
import { Button } from "@/components/ui/button";
import { signOut } from "@/server/actions/auth";
import { getViewer } from "@/server/auth";

export default async function Page() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.profile.role === "super_admin" && viewer.profile.is_active) redirect("/admin/dashboard");
  return <AuthShell title="No access yet" description="This login does not have access to the administration area. Contact OceanX if you think this is a mistake."><form action={signOut} className="mt-8"><Button variant="outline">Sign out</Button></form></AuthShell>;
}
