import { ActionButton } from "@/components/app/action-button";
import { Empty, Status } from "@/components/app/ui";
import { fmtDateTime } from "@/lib/list";
import type { Json } from "@/lib/supabase/types";
import { makePrimaryDomain, removeDomain, verifyDomain } from "@/server/actions/websites";

export type DomainRow = { id: string; hostname: string; is_primary: boolean; status: string; ssl_status: string; dns_records: Json; last_error: string | null; last_checked_at: string | null };
export const DomainNotice = () => <p className="mb-5 rounded-lg bg-[#fdf0d5] px-4 py-3 text-sm text-[#6f4300]">Domains can be saved, but not verified, until a Vercel access token is added to the project. Settings shows what is missing.</p>;

export function DomainList({ domains, configured }: { domains: DomainRow[]; configured: boolean }) {
  return (
    <>
      {!configured && <DomainNotice />}
      {domains.length === 0 ? <Empty title="No domain yet" /> : <ul className="-my-2 divide-y">{domains.map((d) => {
        const records = d.dns_records as { type: string; name: string; value: string }[];
        return (
          <li key={d.id} className="py-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-3"><strong>{d.hostname}</strong><Status value={d.status} />{d.status === "active" && <Status value={d.ssl_status} label={d.ssl_status === "active" ? "Secure" : "Certificate pending"} />}{d.is_primary && <span className="text-sm text-muted-foreground">Main address</span>}</div>
              <div className="flex flex-wrap gap-2"><ActionButton size="sm" variant="outline" disabled={!configured} action={verifyDomain.bind(null, d.id)}>Check now</ActionButton>{!d.is_primary && <ActionButton size="sm" variant="ghost" action={makePrimaryDomain.bind(null, d.id)}>Make main</ActionButton>}<ActionButton size="sm" variant="ghost" action={removeDomain.bind(null, d.id)} confirm={{ title: `Remove ${d.hostname}?`, description: "The website stops answering on this address.", label: "Remove domain" }}>Remove</ActionButton></div></div>
            {d.status !== "active" && records.length > 0 && <div className="mt-4 overflow-x-auto"><p className="mb-2 text-sm text-muted-foreground">{d.last_error} Set these records where the domain is registered:</p><table className="w-full min-w-lg text-left text-sm"><thead><tr className="text-muted-foreground"><th className="py-1.5 pr-4 font-normal">Type</th><th className="pr-4 font-normal">Name</th><th className="font-normal">Value</th></tr></thead><tbody>{records.map((r) => <tr key={r.type + r.value} className="border-t"><td className="py-2 pr-4">{r.type}</td><td className="pr-4">{r.name}</td><td className="break-all font-medium">{r.value}</td></tr>)}</tbody></table></div>}
            {d.last_checked_at && <p className="mt-2 text-sm text-muted-foreground">Last checked {fmtDateTime(d.last_checked_at)}</p>}
          </li>
        );
      })}</ul>}
    </>
  );
}
