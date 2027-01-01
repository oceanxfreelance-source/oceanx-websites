import { cn } from "@/lib/utils";

/** One measure per chart, so one blue. Values are always available in the table below the plot. */
const BLUE = "#2f6fb7";
const compact = (v: number) => new Intl.NumberFormat("en", { notation: v >= 10_000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(v);
const full = (v: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(v);

function niceMax(max: number) {
  if (max <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 8, 10].map((m) => m * unit).find((v) => v >= max)!;
}
const month = (key: string, long = false) => new Intl.DateTimeFormat("en-GB", { month: long ? "long" : "short", year: long ? "numeric" : undefined, timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));

export function MonthlyBars({ data, label, unit = "" }: { data: { month: string; value: number }[]; label: string; unit?: string }) {
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const say = (v: number) => `${unit ? `${unit} ` : ""}${full(v)}`;
  if (data.every((d) => d.value === 0)) return <p className="grid h-40 place-items-center rounded-lg bg-muted px-4 text-center text-sm text-muted-foreground">Nothing recorded in the last 12 months yet.</p>;
  return (
    <figure>
      <div className="flex gap-3">
        <div aria-hidden className="flex h-44 flex-col justify-between text-right text-xs leading-none text-muted-foreground tabular-nums">{[max, max / 2, 0].map((t) => <span key={t} className="-my-1.5 py-px">{compact(t)}</span>)}</div>
        <div className="min-w-0 flex-1">
          <div className="relative h-44"><div aria-hidden className="absolute inset-0 flex flex-col justify-between">{[0, 1, 2].map((i) => <span key={i} className={cn("border-t", i === 2 && "border-input")} />)}</div>
            <ul aria-label={label} className="absolute inset-0 flex">{data.map((d, i) => (
              <li key={d.month} tabIndex={0} aria-label={`${month(d.month, true)}: ${say(d.value)}`} className="group relative flex flex-1 items-end justify-center outline-none">
                <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-input opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
                <span aria-hidden className="relative w-3/5 max-w-6 rounded-t-[4px]" style={{ height: d.value ? `max(${(d.value / max) * 100}%, 2px)` : 0, background: BLUE }} />
                <span aria-hidden className={cn("pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-md group-hover:block group-focus-visible:block", i < 3 ? "left-0" : i > 8 ? "right-0" : "left-1/2 -translate-x-1/2")}><strong className="block text-sm">{say(d.value)}</strong><span className="text-muted-foreground">{month(d.month, true)}</span></span>
              </li>))}</ul></div>
          <div aria-hidden className="mt-2 flex text-xs text-muted-foreground">{data.map((d, i) => <span key={d.month} className={cn("flex-1 text-center", i % 2 === 0 && "max-sm:invisible")}>{month(d.month)}</span>)}</div>
        </div>
      </div>
      <details className="mt-3 text-sm"><summary className="cursor-pointer text-muted-foreground">Show as table</summary><table className="mt-2 w-full"><caption className="sr-only">{label}</caption><tbody>{data.map((d) => <tr key={d.month} className="border-t"><th scope="row" className="py-1.5 text-left font-normal">{month(d.month, true)}</th><td className="text-right tabular-nums">{say(d.value)}</td></tr>)}</tbody></table></details>
    </figure>
  );
}

export function RankedBars({ data, unit = "", empty }: { data: { label: string; value: number }[]; unit?: string; empty: string }) {
  if (!data.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  const max = Math.max(...data.map((d) => d.value), 1);
  return <ul className="grid gap-3.5">{data.map((d) => <li key={d.label} className="text-sm"><div className="flex justify-between gap-4"><span>{d.label}</span><span className="font-medium tabular-nums">{unit && `${unit} `}{full(d.value)}</span></div><div aria-hidden className="mt-1.5 h-2"><div className="h-full min-w-0.5 rounded-r-[4px]" style={{ width: `${(d.value / max) * 100}%`, background: BLUE }} /></div></li>)}</ul>;
}
