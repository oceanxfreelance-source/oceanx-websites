import { z } from "zod";

/**
 * Content model shared by the editor, the validators and the public renderer.
 * A collection is either a singleton (one record) or a list of items.
 */
export type FieldType = "text" | "textarea" | "list" | "image" | "video" | "url" | "tel" | "email";
export type Field = { name: string; label: string; type: FieldType; hint?: string; required?: boolean; max?: number;
  /** Videos only: also accept a YouTube link. */
  youtube?: boolean };
export type Collection = {
  key: string;
  label: string;
  item: string;
  singleton?: boolean;
  fields: Field[];
  /** At least one of these fields must be filled in. */
  anyOf?: string[];
  /** Field names rendered as a compact fact list ("Depth 5–30 m"). */
  specs?: string[];
};

const text = (name: string, label: string, extra: Partial<Field> = {}): Field => ({ name, label, type: "text", max: 200, ...extra });
const area = (name: string, label: string, extra: Partial<Field> = {}): Field => ({ name, label, type: "textarea", max: 3000, ...extra });
const image = (name = "image", label = "Photo"): Field => ({ name, label, type: "image" });
const features = (label = "Included"): Field => ({ name: "features", label, type: "list", hint: "One per line" });
const price = text("price", "Price", { hint: "Shown exactly as written, e.g. MVR 1,450 or From USD 65", max: 60 });
const title = (label = "Name") => text("title", label, { required: true });
const desc = area("description", "Description");

const items = (key: string, label: string, item: string, fields: Field[], specs?: string[]): Collection => ({ key, label, item, fields, specs });

export const COLLECTIONS: Collection[] = [
  { key: "business", label: "Business information", item: "Business information", singleton: true, fields: [
    text("name", "Business name", { required: true }), image("logo", "Logo"), text("tagline", "Tagline"),
    area("description", "Short description", { hint: "One or two sentences. Used in the footer and search results.", max: 320 }),
    area("about", "About the business", { hint: "Leave a blank line between paragraphs." }), image("about_image", "About photo")] },
  { key: "hero", label: "Homepage banner", item: "Homepage banner", singleton: true, fields: [
    text("headline", "Headline", { required: true, max: 120 }), area("subheadline", "Supporting text", { max: 320 }), image("image", "Main photo"),
    { name: "video", label: "Background video", type: "video", hint: "Optional. A short clip that plays without sound instead of the main photo. Up to 15 MB." },
    { ...image("image2", "Second photo"), hint: "Only some designs use this. On the waterline banner it is the photo above the water." }, image("image3", "Third photo"), text("cta", "Button text", { max: 40 })] },
  { key: "contact", label: "Contact details", item: "Contact details", singleton: true, fields: [
    { name: "phone", label: "Phone", type: "tel" }, { name: "whatsapp", label: "WhatsApp number", type: "tel", hint: "Include the country code, e.g. +960 777 0000" },
    { name: "email", label: "Email", type: "email" }, area("address", "Address", { max: 300 }), text("map", "Map location", { hint: "Place name or address to show on the map" })] },
  { key: "hours", label: "Opening hours", item: "Opening hours", singleton: true, fields: [
    { name: "features", label: "Hours", type: "list", hint: "One per line, e.g. Saturday to Thursday | 08:00 – 18:00" }, text("note", "Note")] },
  { key: "social", label: "Social media", item: "Social media", singleton: true, fields: ["facebook", "instagram", "tiktok", "youtube", "tripadvisor"].map((n) => (
    { name: n, label: n === "tiktok" ? "TikTok" : n === "youtube" ? "YouTube" : n[0].toUpperCase() + n.slice(1), type: "url" as const, hint: "Full link starting with https://" })) },

  items("services", "Services", "service", [title(), desc, price, image()]),
  items("packages", "Packages", "package", [title(), desc, price, text("duration", "Duration"), features(), image()], ["duration"]),
  { ...items("gallery", "Gallery", "photo or video", [image(), { name: "video", label: "Video", type: "video", youtube: true, hint: "Upload a video up to 50 MB, or paste a YouTube link. The photo above becomes its cover." }, text("title", "Caption")]), anyOf: ["image", "video"] },
  items("team", "Team", "person", [title(), text("role", "Role"), desc, image()], []),
  items("stats", "Key facts", "fact", [title("Figure"), text("description", "Label", { required: true })]),
  items("faq", "Questions and answers", "question", [title("Question"), { ...desc, label: "Answer", required: true }]),
  items("testimonials", "Customer reviews", "review", [title("Customer name"), text("role", "Where they are from"), { ...desc, label: "Review", hint: "Only add genuine reviews you have permission to publish.", required: true }]),
  items("process", "How it works", "step", [title("Step"), desc, image()]),

  items("dive_sites", "Dive sites", "dive site", [title(), desc, text("depth", "Depth"), text("level", "Level"), text("current", "Current"), text("marine_life", "Often seen"), image()], ["depth", "level", "current", "marine_life"]),
  items("certifications", "Certification courses", "course", [title(), desc, price, text("duration", "Duration"), text("level", "Prerequisite")], ["duration", "level"]),
  items("rooms", "Rooms", "room", [title(), desc, price, text("guests", "Guests"), text("beds", "Beds"), text("size", "Size"), features("Room features"), image()], ["guests", "beds", "size"]),
  items("facilities", "Facilities", "facility", [title(), desc, image()]),
  items("menu", "Menu", "dish", [title("Dish"), text("category", "Category", { required: true }), desc, price, image()]),
  items("surf_spots", "Surf spots", "surf spot", [title(), desc, text("direction", "Direction"), text("level", "Level"), text("season", "Season"), image()], ["direction", "level", "season"]),
  items("lessons", "Lessons", "lesson", [title(), desc, price, text("duration", "Duration"), text("group", "Group size"), image()], ["duration", "group"]),
  items("boats", "Boats", "boat", [title(), desc, price, text("length", "Length"), text("guests", "Guests"), text("cabins", "Cabins"), features("On board"), image()], ["length", "guests", "cabins"]),
  items("excursions", "Excursions", "excursion", [title(), desc, price, text("duration", "Duration"), image()], ["duration"]),
  items("destinations", "Destinations", "destination", [title(), desc, text("best_time", "Best time"), price, image()], ["best_time"]),
  items("itinerary", "Itinerary", "day", [title("Day"), desc, image()]),
  items("projects", "Projects", "project", [title(), desc, text("location", "Location"), text("year", "Year"), text("scope", "Scope"), image()], ["location", "year", "scope"]),
  items("vehicles", "Vehicles", "vehicle", [title(), text("category", "Category"), desc, price, text("seats", "Seats"), text("transmission", "Transmission"), text("fuel", "Fuel"), image()], ["seats", "transmission", "fuel"]),
  items("properties", "Properties", "property", [title(), desc, price, text("location", "Location"), text("beds", "Bedrooms"), text("baths", "Bathrooms"), text("size", "Area"), image()], ["location", "beds", "baths", "size"]),
  items("treatments", "Treatments", "treatment", [title(), text("category", "Category", { required: true }), desc, price, text("duration", "Duration")], ["duration"]),
  items("classes", "Class timetable", "class", [title(), text("category", "Day", { required: true }), text("time", "Time"), text("coach", "Coach")], ["time", "coach"]),
  items("departments", "Departments", "department", [title(), desc, image()]),
  items("dining", "Dining", "venue", [title(), desc, text("hours", "Open"), image()], ["hours"]),
  items("insights", "Case studies", "case study", [title(), text("scope", "Sector"), desc, image()], ["scope"]),
];

export const COLLECTION_MAP = new Map(COLLECTIONS.map((c) => [c.key, c]));
export const COLLECTION_KEYS = COLLECTIONS.map((c) => c.key);

export const INDUSTRIES: Record<string, string> = {
  diving: "Diving", guesthouse: "Guesthouse", hotel: "Hotel", restaurant: "Restaurant", cafe: "Cafe", surf: "Surf school", safari: "Safari", travel: "Travel agency",
  construction: "Construction", "car-rental": "Car rental", photography: "Photography", "real-estate": "Real estate", cleaning: "Cleaning services", consultancy: "Consultancy",
  fitness: "Fitness", beauty: "Beauty salon", medical: "Medical clinic", resort: "Resort", yacht: "Yacht charter", tours: "Tour operator", other: "Other",
};
export const industryLabel = (key: string) => INDUSTRIES[key] ?? key;

export type ContentData = Record<string, string | string[]>;

/** Only http(s) links are ever stored or rendered, which rules out javascript: and data: URLs. */
export function safeUrl(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname)) ? url.href : "";
  } catch {
    return "";
  }
}

export type VideoSource = { kind: "file"; url: string } | { kind: "youtube"; id: string };
/** Understands uploaded MP4 or WebM files and ordinary YouTube links. Anything else is refused. */
export function videoSource(value: unknown): VideoSource | null {
  const href = safeUrl(value);
  if (!href) return null;
  const url = new URL(href);
  const host = url.hostname.replace(/^(www|m)\./, "");
  const id = host === "youtu.be" ? url.pathname.slice(1) : host === "youtube.com" ? url.searchParams.get("v") ?? /^\/(?:shorts|embed|live)\/([^/]+)/.exec(url.pathname)?.[1] : undefined;
  if (id) return /^[\w-]{11}$/.test(id) ? { kind: "youtube", id } : null;
  return /\.(mp4|webm)$/i.test(url.pathname) ? { kind: "file", url: href } : null;
}

const optional = (schema: z.ZodType<string>) => z.union([z.literal(""), schema]).default("");

function fieldSchema(field: Field) {
  const max = field.max ?? 200;
  switch (field.type) {
    case "list":
      return z.array(z.string().trim().max(200)).max(40).transform((rows) => rows.filter(Boolean)).default([]);
    case "image":
    case "url": {
      const url = z.string().trim().max(1000).refine((v) => safeUrl(v) !== "", "Enter a full link starting with https://");
      return field.required ? url : optional(url);
    }
    case "video":
      return optional(z.string().trim().max(1000).refine((v) => { const s = videoSource(v); return s !== null && (field.youtube || s.kind === "file"); }, field.youtube ? "Upload a video or paste a YouTube link" : "Upload a video, or paste a link ending in .mp4"));
    case "email":
      return optional(z.email("Enter a valid email address").max(200));
    case "tel":
      return optional(z.string().trim().regex(/^\+?[\d\s()-]{6,24}$/, "Enter a valid phone number"));
    default: {
      const value = z.string().trim().max(max, `Keep this under ${max} characters`);
      return field.required ? value.min(1, `${field.label} is required`) : value.default("");
    }
  }
}

export function contentSchema(collection: Collection) {
  return z.object(Object.fromEntries(collection.fields.map((f) => [f.name, fieldSchema(f)])))
    .refine((data) => !collection.anyOf || collection.anyOf.some((name) => data[name]), { path: [collection.anyOf?.[0] ?? "form"], message: `Add a ${collection.item}` });
}
