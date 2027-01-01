"use client";
import { Button } from "@/components/ui/button";
export default function AdminError({ reset }: { reset: () => void }) {
  return <div role="alert" className="rounded-xl border px-6 py-12 text-center"><p className="font-medium">This page could not be loaded</p><p className="mt-1 text-sm text-muted-foreground">Your data is safe. Try again, and check the database connection if it keeps happening.</p><Button className="mt-4" onClick={reset}>Try again</Button></div>;
}
