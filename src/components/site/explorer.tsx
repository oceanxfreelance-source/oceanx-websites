"use client";

import { useId, useRef, useState } from "react";

export type ExplorerSite = { id: string; title: string; description: string; facts: [string, string][]; range: [number, number] | null };

/** Dive sites drawn at the depth they are dived at. Choosing one changes the photo and the briefing. */
export function DepthExplorer({ sites, photos, unit, max, heading, action }: { sites: ExplorerSite[]; photos: React.ReactNode[]; unit: string; max: number; heading: React.ReactNode; action: { href: string; label: string } | null }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const site = sites[active] ?? sites[0];
  const step = max <= 20 ? 5 : max <= 50 ? 10 : 20;
  const marks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);

  const move = (e: React.KeyboardEvent) => {
    const to = e.key === "ArrowRight" ? active + 1 : e.key === "ArrowLeft" ? active - 1 : e.key === "Home" ? 0 : e.key === "End" ? sites.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = (to + sites.length) % sites.length;
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <>
      <div className="explorer-photos" aria-hidden>{photos.map((p, i) => <div key={sites[i].id} data-on={i === active || undefined}>{p}</div>)}</div>
      <div className="wrap relative">
        {heading}
        <div className="grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-20">
          <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${active}`} className="order-2 lg:order-1 lg:self-end">
            <div key={site.id} className="brief">
              <h3 className="brief-title">{site.title}</h3>
              <p className="mt-4 max-w-md text-lg">{site.description}</p>
              {site.facts.length > 0 && <dl className="mt-7 grid grid-cols-2 gap-x-8">{site.facts.map(([label, value]) => <div key={label} className="rule py-3"><dt className="muted text-[.9375rem]">{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>}
              {action && <a href={`${action.href}?about=${encodeURIComponent(site.title)}`} className="btn mt-7">{action.label}</a>}
            </div>
          </div>
          <div className="chart order-1 lg:order-2">
            <div aria-hidden className="chart-marks">{marks.map((m) => <div key={m} style={{ top: `${(m / max) * 100}%` }}><span>{m === 0 ? "Surface" : `${m} ${unit}`}</span></div>)}</div>
            <div role="tablist" aria-label="Dive sites by depth" onKeyDown={move} className="chart-bars">
              {sites.map((s, i) => {
                const [from, to] = s.range ?? [0, max];
                return (
                  <button key={s.id} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`${id}-${i}`} aria-selected={i === active} aria-controls={`${id}-panel`} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}>
                    <span className="bar" style={{ top: `${(from / max) * 100}%`, height: `${Math.max(12, ((to - from) / max) * 100)}%` }}><span>{s.title}</span></span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
