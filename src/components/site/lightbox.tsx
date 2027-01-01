"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export type Slide = { src: string; caption: string; optimize: boolean };

/** Opens photos from the gallery full screen. Photos are found by their `data-slide` number. */
export function Lightbox({ slides, children }: { slides: Slide[]; children: React.ReactNode }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const startX = useRef(0);
  const open = index !== null;
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const go = (by: number) => setIndex((i) => (i === null ? i : (i + by + slides.length) % slides.length));
  const slide = index === null ? null : slides[index];
  return (
    <div onClick={(e) => { const n = (e.target as Element).closest?.("[data-slide]")?.getAttribute("data-slide"); if (n) setIndex(Number(n)); }}>
      {children}
      <dialog ref={dialog} aria-label="Photo viewer" className="lightbox" onClose={() => setIndex(null)} onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}
        onPointerDown={(e) => { startX.current = e.clientX; }} onPointerUp={(e) => { const moved = e.clientX - startX.current; if (Math.abs(moved) > 60) go(moved < 0 ? 1 : -1); }}>
        {slide && <>
          <div key={slide.src} className="lightbox-photo"><Image src={slide.src} alt={slide.caption} fill sizes="100vw" unoptimized={!slide.optimize} draggable={false} /></div>
          <div className="lightbox-bar"><p aria-live="polite">{slide.caption}</p><div className="flex items-center gap-1">
            {slides.length > 1 && <><span className="mr-3 tabular-nums">{index! + 1} / {slides.length}</span><button type="button" aria-label="Previous photo" onClick={() => go(-1)}><ChevronLeft /></button><button type="button" aria-label="Next photo" onClick={() => go(1)}><ChevronRight /></button></>}
            <button type="button" aria-label="Close photo" onClick={() => dialog.current?.close()}><X /></button>
          </div></div>
        </>}
      </dialog>
    </div>
  );
}
