"use client";

import { useEffect, useRef } from "react";

/** The real homepage at 1280 px wide, scaled down to fit its panel. */
export function Miniature({ src }: { src: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(() => el.style.setProperty("--fit", String(Math.max(el.clientWidth / 1280, el.clientHeight / 800))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <div ref={box} className="relative aspect-[16/10] overflow-hidden border-b bg-muted lg:aspect-auto lg:min-h-80 lg:border-b-0 lg:border-r"><iframe src={src} title="Your homepage" tabIndex={-1} aria-hidden loading="lazy" className="pointer-events-none absolute left-0 top-0 h-[800px] w-[1280px] max-w-none origin-top-left border-0 [transform:scale(var(--fit,0.4))]" /></div>;
}
