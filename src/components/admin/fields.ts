import type { FormField } from "@/components/app/form";
import { INDUSTRIES } from "@/lib/site/collections";
import { toOptions } from "@/lib/schemas";

/** Form definitions used on more than one admin page. */
export const industryOptions = Object.entries(INDUSTRIES).map(([value, label]) => ({ value, label }));
export const customerFields: FormField[] = [
  { name: "business_name", label: "Business name" }, { name: "full_name", label: "Contact person" },
  { name: "email", label: "Email", type: "email" }, { name: "industry", label: "Industry", type: "select", options: industryOptions },
  { name: "phone", label: "Phone", type: "tel" }, { name: "whatsapp", label: "WhatsApp", type: "tel" },
  { name: "address", label: "Address" }, { name: "country", label: "Country" },
];
type Option = { value: string; label: string };
export const cycleOptions = toOptions(["monthly", "annual"]);
export const subscriptionFields = (websites: Option[], plans: Option[]): FormField[] => [
  { name: "website", label: "Website", type: "select", options: websites, wide: true }, { name: "plan", label: "Plan", type: "select", options: plans }, { name: "cycle", label: "Billing", type: "select", options: cycleOptions },
  { name: "price", label: "Price per period", type: "number", hint: "Leave empty for the plan price" }, { name: "discount", label: "Discount per period", type: "number" },
  { name: "setup_fee", label: "Setup fee", type: "number", hint: "Leave empty for the plan fee" }, { name: "grace", label: "Grace period in days", type: "number", hint: "Leave empty for the default" },
];
export const websiteFields = (customers: Option[], templates: Option[]): FormField[] => [
  { name: "customer", label: "Customer", type: "select", options: customers }, { name: "template", label: "Template", type: "select", options: templates },
  { name: "name", label: "Website name" }, { name: "slug", label: "OceanX address", slugFrom: "name", hint: "Used before a custom domain is connected" },
];
export const paymentFields: FormField[] = [{ name: "amount", label: "Amount received", type: "number" }, { name: "date", label: "Payment date", type: "date" }, { name: "method", label: "Method", type: "select", options: toOptions(["bank_transfer", "cash", "card", "other"]) }, { name: "reference", label: "Reference" }];
export const statusOptions = {
  website: ["draft", "setup_in_progress", "awaiting_customer", "awaiting_payment", "ready_for_review", "published", "suspended", "archived"],
  subscription: ["pending", "active", "past_due", "suspended", "cancelled", "expired"],
  payment: ["pending", "verified", "rejected"], enquiry: ["new", "contacted", "converted", "closed"],
  request: ["submitted", "reviewing", "in_progress", "waiting_for_customer", "completed", "rejected"],
  ticket: ["open", "in_progress", "waiting_for_customer", "resolved", "closed"], priority: ["low", "normal", "high", "urgent"], domain: ["pending", "active", "error"],
} as const;
export const filterOf = (label: string, values: readonly string[], name = "status") => ({ name, label, options: toOptions(values) });
