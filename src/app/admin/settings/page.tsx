import type { Metadata } from "next";
import { ActionButton } from "@/components/app/action-button";
import { FormDialog, SchemaForm, type FormField } from "@/components/app/form";
import { PageHeader, Panel, Status, Tabs } from "@/components/app/ui";
import { ROOT_DOMAIN, WILDCARD_ENABLED } from "@/lib/env";
import { fmtMoney, type SearchParams } from "@/lib/list";
import { runBillingCheck, savePlan, saveSettings } from "@/server/actions/billing";
import { addAdministrator, removeAdministrator } from "@/server/actions/customers";
import { requireAdmin } from "@/server/auth";
import { check } from "@/server/result";
import { isDomainApiConfigured } from "@/server/vercel";

export const metadata: Metadata = { title: "Settings" };
const TABS: [string, string][] = [["business", "Business"], ["billing", "Billing"], ["plans", "Plans"], ["team", "Administrators"], ["connections", "Connections"]];
const planFields: FormField[] = [
  { name: "name", label: "Name" }, { name: "slug", label: "Short name", slugFrom: "name" }, { name: "description", label: "Description", type: "textarea" }, { name: "monthly_price", label: "Monthly price", type: "number" }, { name: "annual_price", label: "Annual price", type: "number", hint: "Leave empty if not offered" },
  { name: "setup_fee", label: "Setup fee", type: "number" }, { name: "currency", label: "Currency" }, { name: "features", label: "Features, one per line", type: "lines" }, { name: "position", label: "Order", type: "number", step: "1" }, { name: "includes_domain", label: "Includes a domain", type: "checkbox" }, { name: "is_featured", label: "Recommended plan", type: "checkbox" }, { name: "is_active", label: "Available to new customers", type: "checkbox" },
];

export default async function Settings({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const { supabase, profile } = await requireAdmin();
  const tab = TABS.find(([k]) => k === query.tab)?.[0] ?? "business";
  const [settings, plans, admins] = await Promise.all([supabase.from("platform_settings").select("key, value"), supabase.from("subscription_plans").select("*").order("position"), supabase.from("profiles").select("id, full_name, email").eq("role", "super_admin").eq("is_active", true).order("email")]);
  const value = (key: string) => (check(settings).find((s) => s.key === key)?.value ?? {}) as Record<string, unknown>;
  const connections: [string, boolean, string][] = [
    ["Database", true, "Connected."], ["Private server key", Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY), "SUPABASE_SERVICE_ROLE_KEY. Needed for enquiry forms and adding administrators."],
    ["Domain verification", isDomainApiConfigured(), "VERCEL_API_TOKEN and VERCEL_API_PROJECT_ID. Needed to connect customer domains."], ["Daily billing check", Boolean(process.env.CRON_SECRET), "CRON_SECRET. Needed to flag overdue subscriptions every night."], ["OceanX subdomains", WILDCARD_ENABLED, `NEXT_PUBLIC_WILDCARD_SUBDOMAINS. Turn on once *.${ROOT_DOMAIN} points here.`],
    ["Email", false, "Not built yet. Reminders and updates are stored but not emailed."],
  ];
  return (
    <>
      <PageHeader title="Settings" />
      <Tabs base="/admin/settings" current={tab} tabs={TABS} />
      <div className="grid max-w-4xl gap-6">
        {tab === "business" && <><Panel title="OceanX contact details"><SchemaForm schema="contactSettings" fields={[{ name: "email", label: "Email", type: "email" }, { name: "phone", label: "Phone", type: "tel" }, { name: "whatsapp", label: "WhatsApp", type: "tel" }, { name: "address", label: "Address" }, { name: "facebook", label: "Facebook link", type: "url" }, { name: "instagram", label: "Instagram link", type: "url" }, { name: "tiktok", label: "TikTok link", type: "url" }]} values={value("contact")} action={saveSettings.bind(null, "contact")} /></Panel>
          <Panel title="Bank details" description="Only signed-in customers can see these."><SchemaForm schema="bankSettings" fields={[{ name: "bank_name", label: "Bank" }, { name: "account_name", label: "Account name" }, { name: "account_number", label: "Account number" }, { name: "notes", label: "Instructions", type: "textarea" }]} values={value("payment_instructions")} action={saveSettings.bind(null, "payment_instructions")} /></Panel></>}
        {tab === "billing" && <Panel title="Renewals and overdue payments" description="Checked automatically every night once the daily check is connected." actions={<ActionButton size="sm" variant="outline" action={runBillingCheck}>Run check now</ActionButton>}><SchemaForm schema="billingSettings" fields={[{ name: "currency", label: "Currency" }, { name: "grace_period_days", label: "Grace period in days", type: "number", step: "1", hint: "How long a website stays online after a missed payment" }, { name: "expire_after_days", label: "Close after days suspended", type: "number", step: "1", hint: "Content is still kept" }, { name: "reminder_days", label: "Remind before renewal, in days", hint: "For example 7, 3, 1" }]} values={{ ...value("billing"), reminder_days: (value("billing").reminder_days as number[] | undefined)?.join(", ") }} action={saveSettings.bind(null, "billing")} /></Panel>}
        {tab === "plans" && <Panel title="Subscription plans" description="Price changes only affect new subscriptions." actions={<FormDialog trigger="Add plan" size="sm" title="Add plan" schema="plan" fields={planFields} values={{ currency: "MVR", setup_fee: 0, position: 10, is_active: true }} submitLabel="Add plan" action={savePlan.bind(null, null)} />}><ul className="-my-2 divide-y">{check(plans).map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-4"><div><p className="font-medium">{p.name}{p.is_featured && <span className="ml-2 text-sm font-normal text-muted-foreground">Recommended</span>}</p><p className="text-sm text-muted-foreground">{fmtMoney(p.monthly_price, p.currency)} a month{p.annual_price !== null && `, ${fmtMoney(p.annual_price, p.currency)} a year`}{p.setup_fee > 0 && `, ${fmtMoney(p.setup_fee, p.currency)} setup`}</p></div><div className="flex items-center gap-3"><Status value={p.is_active ? "active" : "hidden"} /><FormDialog trigger="Edit" size="sm" variant="outline" title={`Edit ${p.name}`} schema="plan" fields={planFields} values={p} action={savePlan.bind(null, p.id)} /></div></li>)}</ul></Panel>}
        {tab === "team" && <Panel title="Administrators" description="Administrators can see and change everything." actions={<FormDialog trigger="Add administrator" size="sm" title="Add administrator" description="You receive a private link to send them, so they can choose a password." schema="admin" fields={[{ name: "full_name", label: "Name" }, { name: "email", label: "Email", type: "email" }]} submitLabel="Add administrator" action={addAdministrator} />}><ul className="-my-2 divide-y">{check(admins).map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-medium">{a.full_name || a.email}{a.id === profile.id && " (you)"}</p><p className="text-sm text-muted-foreground">{a.email}</p></div>{a.id !== profile.id && <ActionButton size="sm" variant="ghost" action={removeAdministrator.bind(null, a.id)} confirm={{ title: `Remove ${a.full_name || a.email}?`, description: "They lose access to the administration area straight away.", label: "Remove access" }}>Remove access</ActionButton>}</li>)}</ul></Panel>}
        {tab === "connections" && <Panel title="Connections" description="Keys are added in the hosting settings, never on this page."><ul className="-my-2 divide-y">{connections.map(([name, ok, note]) => <li key={name} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="font-medium">{name}</p><p className="break-words text-sm text-muted-foreground">{note}</p></div><Status value={ok ? "active" : "missing"} label={ok ? "Connected" : "Not connected"} /></li>)}</ul></Panel>}
      </div>
    </>
  );
}
