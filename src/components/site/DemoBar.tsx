export function DemoBar({ contactUrl }: { contactUrl: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-[#0a1b33] px-5 py-2.5 text-sm text-white">
      <p><strong className="font-semibold">Sample website by OceanX.</strong> The business, people and prices are fictional.</p>
      <div className="flex items-center gap-5"><a href={contactUrl.split("?")[0]} className="py-1 underline underline-offset-4">Contact OceanX</a><a href={contactUrl} className="rounded-full bg-white px-4 py-1.5 font-semibold text-[#0a1b33]">Request this website</a></div>
    </div>
  );
}
