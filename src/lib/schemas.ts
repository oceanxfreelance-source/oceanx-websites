import { z } from "zod";
import { INDUSTRIES } from "./site/collections";
import { ABOUTS, ENQUIRIES, FOOTERS, FORM_KINDS, GALLERIES, HEADERS, HEROES, LAYOUTS, PAGE_HEADS, sectionSettingsSchema, SECTION_TYPES, themeSchema, TONES } from "./site/types";

/** Validation shared by the admin forms (in the browser) and the server actions. */
const req = (label: string, max = 160) => z.string().trim().min(1, `${label} is required`).max(max, `Keep this under ${max} characters`);
const text = (max = 300) => z.string().trim().max(max, `Keep this under ${max} characters`).default("");
const phone = z.union([z.literal(""), z.string().trim().regex(/^\+?[\d\s()-]{6,24}$/, "Enter a valid phone number")]).default("");
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));
const blankToNull = (v: unknown) => (v === "" || v === undefined ? null : v);
const money = z.coerce.number("Enter an amount").min(0, "Cannot be negative").max(9_999_999).multipleOf(0.01, "Use at most two decimals");
const optionalMoney = z.preprocess(blankToNull, money.nullable());
const whole = (min: number, max: number) => z.coerce.number("Enter a number").int("Use a whole number").min(min, `At least ${min}`).max(max, `At most ${max}`);
const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes").max(60);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");
const yes = z.coerce.boolean().default(false);
const id = z.uuid("Choose an option");
const link = z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Enter a full link starting with https://" })]).default("");
const industry = z.enum(Object.keys(INDUSTRIES) as [string, ...string[]], "Choose an industry");
const lines = z.union([z.array(z.string()), z.string().transform((v) => v.split("\n"))]).transform((v) => v.map((x) => x.trim()).filter(Boolean)).pipe(z.array(z.string().max(200)).max(40));

export const schemas = {
  customer: z.object({ business_name: req("Business name"), full_name: req("Contact name"), email, phone, whatsapp: phone, industry, address: text(), country: req("Country", 80) }),
  note: z.object({ message: req("Note", 2000) }),
  website: z.object({ customer: id, template: id, name: req("Website name"), slug }),
  websiteDetails: z.object({ name: req("Website name"), slug, title: text(120), description: text(320), allow_platform_address: yes }),
  websiteStatus: z.object({ status: z.enum(["draft", "setup_in_progress", "awaiting_customer", "awaiting_payment", "ready_for_review"]) }),
  applyTemplate: z.object({ template: id }),
  page: z.object({ title: req("Page name", 60), slug: z.union([z.literal(""), slug]), show_in_nav: yes, is_enabled: yes, seo_title: text(120), seo_description: text(320) }),
  section: z.object({
    type: z.enum(SECTION_TYPES), variant: z.string().max(40).default(""), layout: z.enum(["", ...LAYOUTS, ...GALLERIES]).default(""), collection: z.string().max(40).default(""),
    form: z.enum(["", ...FORM_KINDS]).default(""), tone: z.enum(TONES).default("default"), heading: text(200), intro: text(500), image: link,
    limit: z.preprocess(blankToNull, whole(1, 60).nullable()), link: z.union([z.literal(""), slug]).default(""), linkLabel: text(60),
  }),
  theme: themeSchema.extend({
    radius: whole(0, 40), weight: whole(300, 900), scale: z.coerce.number().min(0.7).max(1.5), tracking: z.coerce.number().min(-0.06).max(0.2), caps: yes,
    header: z.enum(HEADERS), footer: z.enum(FOOTERS),
  }),
  domain: z.object({ hostname: req("Domain", 253), include_www: yes }),
  template: z.object({ name: req("Name", 120), slug, industry, description: text(600) }),
  newTemplate: z.object({ source: id, name: req("Name", 120), slug, industry, description: text(600) }),
  templateVersion: z.object({ changelog: req("What changed", 300) }),
  subscription: z.object({ website: id, plan: id, cycle: z.enum(["monthly", "annual"]), price: optionalMoney, discount: money.default(0), setup_fee: optionalMoney, grace: z.preprocess(blankToNull, whole(0, 90).nullable()) }),
  subscriptionEdit: z.object({ plan: id, cycle: z.enum(["monthly", "annual"]), price: money, discount: money, setup_fee: money, grace: z.preprocess(blankToNull, whole(0, 90).nullable()) })
    .refine((v) => v.discount <= v.price, { message: "The discount cannot exceed the price", path: ["discount"] }),
  payment: z.object({ amount: money.refine((v) => v > 0, "Enter an amount"), method: z.enum(["bank_transfer", "cash", "card", "other"]), reference: text(120), date: day }),
  slip: z.object({ amount: money.refine((v) => v > 0, "Enter an amount"), reference: text(120), date: day }),
  verifyPayment: z.object({ periods: whole(1, 24), allow_short: yes }),
  reason: z.object({ reason: req("Reason", 500) }),
  requestUpdate: z.object({ status: z.enum(["submitted", "reviewing", "in_progress", "waiting_for_customer", "completed", "rejected"]), message: text(5000) }),
  ticketReply: z.object({ body: req("Message", 5000) }),
  ticketUpdate: z.object({ status: z.enum(["open", "in_progress", "waiting_for_customer", "resolved", "closed"]), priority: z.enum(["low", "normal", "high", "urgent"]) }),
  enquiryStatus: z.object({ status: z.enum(["new", "contacted", "converted", "closed"]) }),
  plan: z.object({ name: req("Name", 80), slug, description: text(300), monthly_price: money, annual_price: optionalMoney, setup_fee: money, currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter code such as MVR"), features: lines, includes_domain: yes, is_active: yes, is_featured: yes, position: whole(0, 999) }),
  contactSettings: z.object({ email: z.union([z.literal(""), email]), phone, whatsapp: phone, address: text(), facebook: link, instagram: link, tiktok: link }),
  billingSettings: z.object({ currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter code such as MVR"), grace_period_days: whole(0, 90), expire_after_days: whole(1, 730), reminder_days: z.string().regex(/^\d{1,2}(\s*,\s*\d{1,2})*$/, "Use days separated by commas, e.g. 7, 3, 1") }),
  bankSettings: z.object({ bank_name: text(120), account_name: text(120), account_number: text(60), notes: text(600) }),
  admin: z.object({ full_name: req("Name"), email }),
} as const;
export type SchemaKey = keyof typeof schemas;

const title = (v: string) => (v ? v[0].toUpperCase() + v.slice(1).replace(/[-_]/g, " ") : "");
export const toOptions = (values: readonly string[]) => values.map((v) => ({ value: v, label: title(v) }));
export const humanize = title;

export const SECTION_VARIANTS: Record<string, readonly string[]> = { hero: HEROES, about: ABOUTS, enquiry: ENQUIRIES, page_header: PAGE_HEADS };
export { sectionSettingsSchema };
