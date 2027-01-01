import { z } from "zod";
import type { FORM_KINDS } from "./types";

export type FormKind = (typeof FORM_KINDS)[number];
type ExtraField = { name: string; label: string; type: "date" | "time" | "number" | "text" | "select"; options?: string[] };

const date = (name: string, label: string): ExtraField => ({ name, label, type: "date" });
const num = (name: string, label: string): ExtraField => ({ name, label, type: "number" });
const txt = (name: string, label: string): ExtraField => ({ name, label, type: "text" });
const pick = (name: string, label: string, options: string[]): ExtraField => ({ name, label, type: "select", options });

/** Industry-specific enquiry forms. The same definitions drive the form and the API validation. */
export const FORMS: Record<FormKind, { title: string; submit: string; fields: ExtraField[] }> = {
  general: { title: "Send us a message", submit: "Send message", fields: [] },
  reservation: { title: "Check availability", submit: "Request reservation", fields: [date("check_in", "Check in"), date("check_out", "Check out"), num("guests", "Guests"), txt("room", "Preferred room")] },
  table: { title: "Request a table", submit: "Request table", fields: [date("date", "Date"), { name: "time", label: "Time", type: "time" }, num("guests", "Guests")] },
  dive: { title: "Plan your dives", submit: "Send dive enquiry", fields: [date("date", "Arrival date"), num("divers", "Divers"), pick("certification", "Certification", ["Not certified yet", "Open Water", "Advanced", "Rescue or above"])] },
  dive_trip: { title: "Plan your days on the water", submit: "Send enquiry", fields: [pick("interest", "I'm interested in", ["Fun dives", "A dive course", "Excursions", "Dives and excursions"]), date("date", "Arrival date"), num("people", "People"), pick("certification", "Dive certification", ["Not certified yet", "Open Water", "Advanced", "Rescue or above", "Not diving"])] },
  surf: { title: "Book your surf", submit: "Send surf enquiry", fields: [date("date", "Start date"), num("surfers", "Surfers"), pick("level", "Your level", ["First time", "Beginner", "Intermediate", "Advanced"])] },
  booking: { title: "Plan your trip", submit: "Send booking enquiry", fields: [date("date", "Travel date"), num("guests", "Guests"), txt("trip", "Trip or destination")] },
  quote: { title: "Request a quote", submit: "Request quote", fields: [txt("location", "Location"), txt("service", "What do you need?")] },
  viewing: { title: "Arrange a viewing", submit: "Request viewing", fields: [txt("property", "Property"), date("date", "Preferred date"), pick("intent", "I want to", ["Buy", "Rent", "Sell or let my property"])] },
  appointment: { title: "Request an appointment", submit: "Request appointment", fields: [date("date", "Preferred date"), { name: "time", label: "Preferred time", type: "time" }, txt("service", "Service")] },
  rental: { title: "Check a vehicle", submit: "Request vehicle", fields: [date("pickup", "Pick up"), date("return", "Return"), txt("vehicle", "Vehicle")] },
  consultation: { title: "Start a conversation", submit: "Request consultation", fields: [txt("company", "Organisation"), txt("topic", "What is it about?")] },
  trial: { title: "Try a session", submit: "Request trial", fields: [date("date", "Preferred date"), txt("interest", "Class or goal")] },
  shoot: { title: "Tell us about the shoot", submit: "Send enquiry", fields: [pick("type", "Type of shoot", ["Wedding", "Portrait", "Commercial", "Event", "Other"]), date("date", "Date"), txt("location", "Location")] },
};

export const siteEnquirySchema = z.object({
  website: z.uuid(),
  kind: z.enum(Object.keys(FORMS) as [FormKind, ...FormKind[]]),
  name: z.string().trim().min(1, "Enter your name").max(120),
  email: z.union([z.literal(""), z.email("Enter a valid email address").max(200)]).default(""),
  phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[\d\s()-]{6,24}$/, "Enter a valid phone number")]).default(""),
  message: z.string().trim().max(3000).default(""),
  details: z.record(z.string().max(40), z.string().max(200)).default({}),
  company_url: z.string().max(200).default(""), // honeypot: real visitors never see it
}).refine((v) => v.email || v.phone, { message: "Add an email or phone number so we can reply", path: ["email"] });

/** Keeps only the fields that belong to the submitted form. */
export function pickDetails(kind: FormKind, details: Record<string, string>) {
  return Object.fromEntries(FORMS[kind].fields.filter((f) => details[f.name]).map((f) => [f.label, details[f.name]]));
}
