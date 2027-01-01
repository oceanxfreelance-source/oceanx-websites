import Link from "next/link";

/** Depth contours, like the lines on a nautical chart: the OceanX motif. */
export function Contours({ className }: { className?: string }) {
  return <svg aria-hidden viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" className={className}>{Array.from({ length: 11 }, (_, i) => { const r = 70 + i * 66; return <path key={i} strokeWidth={i % 4 === 0 ? 1.6 : 0.8} d={`M ${520 - r} 560 C ${520 - r * 1.05} ${560 - r * 0.7}, ${500 - r * 0.35} ${540 - r * 1.08}, ${530 + r * 0.25} ${550 - r * 0.9} S ${530 + r * 1.2} ${570 - r * 0.25}, ${520 + r * 0.95} ${590 + r * 0.45} S ${500 - r * 0.1} ${570 + r * 1.12}, ${490 - r * 0.5} ${580 + r * 0.8} S ${525 - r * 0.98} ${565 + r * 0.4}, ${520 - r} 560 Z`} />; })}</svg>;
}

export function AuthShell({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:block"><Contours className="absolute inset-0 size-full text-[#6fa8e0]/45" /><Link href="/" className="absolute left-12 top-10 text-lg font-bold">OceanX Websites</Link><p className="absolute bottom-12 left-12 max-w-sm text-3xl font-bold leading-tight tracking-tight">Your Business. Your Website. We Manage It.</p></div>
      <div className="flex items-center justify-center px-6 py-16"><div className="w-full max-w-sm"><Link href="/" className="font-bold lg:hidden">OceanX Websites</Link><h1 className="mt-8 text-3xl font-bold tracking-tight lg:mt-0">{title}</h1>{description && <p className="mt-2 text-muted-foreground">{description}</p>}{children}</div></div>
    </main>
  );
}
