import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() { return <div aria-label="Loading" className="grid gap-6"><Skeleton className="bg-muted h-9 w-56" /><Skeleton className="bg-muted h-40" /><Skeleton className="bg-muted h-64" /></div>; }
