import { photo } from "../site/photos";
import type { TemplateDefinition } from "./index";

/**
 * Dive & Excursion Centre. The homepage is one dive: it opens at the waterline, and the water darkens
 * as the visitor scrolls past the boat trips, the reef, the dive sites at their real depths and the courses.
 * Pages about time above the water (excursions, contact, about) stay light.
 */
export const diveExcursion: TemplateDefinition = {
  slug: "dive-excursion",
  name: "Dive & Excursion Centre",
  industry: "diving",
  description: "For island dive centres that also run boat trips. Dive sites with depth and level, excursions, courses, packages and one enquiry form for all of it.",
  preview: photo("dive3"),
  demo: { slug: "demo-diving", name: "Kandu & Reef (sample)" },
  config: {
    theme: {
      bg: "#ffffff", surface: "#e2eff6", text: "#061f2e", muted: "#3f5b6b", primary: "#07628f", onPrimary: "#ffffff", accent: "#ff8a66", dark: "#021524", onDark: "#ecf8f7",
      display: "archivo-expanded", body: "figtree", radius: 20, weight: 600, caps: false, tracking: -0.035, scale: 0.82, button: "pill",
    },
    header: "float",
    footer: "seabed",
    editable: ["business", "hero", "contact", "hours", "social", "dive_sites", "excursions", "packages", "certifications", "gallery", "team", "faq", "testimonials"],
    pages: [
      { slug: "", title: "Home", sections: [
        { type: "hero", variant: "waterline" },
        { type: "items", collection: "excursions", layout: "panels", tone: "water", limit: 5, heading: "Days out on the boat", intro: "No dive card needed. Every trip leaves from our jetty with snorkel gear, water and a guide.", link: "excursions", linkLabel: "All excursions" },
        { type: "about", variant: "immersed", tone: "water", link: "about", linkLabel: "Meet the team" },
        { type: "items", collection: "dive_sites", layout: "depth-chart", tone: "water", heading: "Pick your depth", intro: "Every site, drawn where we dive it. We choose each morning, once we have seen the current.", link: "diving", linkLabel: "More about diving" },
        { type: "items", collection: "certifications", layout: "lines", tone: "water", limit: 4, heading: "Learn to go deeper", intro: "Start with one breath in the shallows. Each course takes you further down the line.", link: "courses", linkLabel: "Course details" },
        { type: "gallery", layout: "drift", tone: "water", heading: "Seen on our trips", link: "gallery", linkLabel: "Open the gallery" },
        { type: "items", collection: "packages", layout: "plans", tone: "water", heading: "Packages", intro: "Combine dives with time above the water." },
        { type: "enquiry", variant: "planner", tone: "water", form: "dive_trip", intro: "Choose what you like the look of and tell us when you arrive. We will reply with a plan and a price." },
      ] },
      { slug: "diving", title: "Diving", sections: [
        { type: "page_header", variant: "wave", image: photo("dive1"), heading: "Diving", intro: "Channels, thilas and sheltered house reefs, in groups of four or fewer." },
        { type: "items", collection: "dive_sites", layout: "depth-chart", tone: "water", heading: "Our sites by depth" },
        { type: "items", collection: "packages", layout: "plans", tone: "water", heading: "Packages" },
        { type: "cta", image: photo("dive9"), heading: "Bring your certification card and logbook", intro: "Not sure a site suits your level? Ask us before you book.", linkLabel: "Ask about diving" },
      ] },
      { slug: "excursions", title: "Excursions", sections: [
        { type: "page_header", variant: "wave", image: photo("boat8"), heading: "Excursions", intro: "Half a day, a full day or just the sunset." },
        { type: "items", collection: "excursions", layout: "rows" },
        { type: "cta", image: photo("beach2"), heading: "Want the boat to yourselves?", intro: "All of these trips can run privately for families and groups.", linkLabel: "Ask about a private trip" },
      ] },
      { slug: "courses", title: "Courses", sections: [
        { type: "page_header", variant: "wave", image: photo("dive6"), heading: "Courses", intro: "From a first breath underwater to leading your own dives." },
        { type: "items", collection: "certifications", layout: "lines", tone: "water", heading: "One step down at a time" },
        { type: "items", collection: "faq", layout: "faq", tone: "water", heading: "Before you dive" },
        { type: "cta", image: photo("dive13"), heading: "Start with one dive", intro: "If you love it, that dive can count towards your first course.", linkLabel: "Book a first dive" },
      ] },
      { slug: "about", title: "About", sections: [
        { type: "page_header", variant: "wave", image: photo("boat6"), heading: "About us" },
        { type: "about", variant: "overlap" },
        { type: "items", collection: "team", layout: "people", tone: "surface", heading: "On the boat with you" },
        { type: "items", collection: "testimonials", layout: "quotes", heading: "From our guests" },
      ] },
      { slug: "gallery", title: "Gallery", sections: [
        { type: "page_header", tone: "water", intro: "Above and below the surface. Open any photo to see it full size." },
        { type: "gallery", layout: "mosaic", tone: "water" },
      ] },
      { slug: "contact", title: "Plan a trip", sections: [
        { type: "page_header", variant: "wave", image: photo("beach1"), intro: "Write to us here or send a WhatsApp message." },
        { type: "enquiry", variant: "planner", tone: "default", form: "dive_trip", heading: "Your plans", intro: "Choose anything that interests you. Nothing is booked until we have both agreed the day and the price." },
        { type: "hours", tone: "surface", heading: "When to find us" },
        { type: "map" },
      ] },
    ],
  },
  content: {
    singletons: {
      business: {
        name: "Kandu & Reef", logo: "", tagline: "A small centre on a small island", about_image: photo("dive4"),
        description: "Diving, courses and boat excursions from a local island in the Maldives.",
        about: "We are a small dive and excursion centre on a local island. The jetty is a short walk from the guesthouses, and most of our sites are under half an hour away by dhoni.\n\nWe keep groups small, brief every dive properly and turn back when the current says so. On land or in the water, you will usually be with the same guide for your whole stay.",
      },
      hero: { headline: "Breathe in. Drop under.", subheadline: "Guided dives, courses and boat trips from a local island in the Maldives.", image: photo("dive3"), image2: photo("dive7"), image3: photo("dive10"), cta: "Plan a trip" },
      contact: { phone: "+960 000 0000", whatsapp: "+960 000 0000", email: "hello@example.com", address: "Harbour Road\nSample Island, Maldives", map: "Maldives" },
      hours: { features: ["Saturday to Thursday | 07:30 – 19:00", "Friday | 14:00 – 19:00"], note: "Morning boats leave at 08:30. Please be at the centre 30 minutes before." },
    },
    collections: {
      dive_sites: [
        { title: "Coral Garden", description: "A sloping reef covered in hard coral, with anemones from five metres. Our usual first dive of the week.", depth: "5–18 m", level: "All levels", current: "Mild", marine_life: "Clownfish, turtles", image: photo("dive6") },
        { title: "Blue Corner", description: "A channel edge where you hook in and watch. Best on an incoming current with clear water.", depth: "15–30 m", level: "Advanced", current: "Strong", marine_life: "Reef sharks, trevally", image: photo("dive9") },
        { title: "The Overhang", description: "A long ledge packed with soft coral and glassfish. Bring a torch for the colours.", depth: "12–25 m", level: "Open Water", current: "Mild to medium", marine_life: "Glassfish, groupers", image: photo("dive1") },
        { title: "Jack Thila", description: "An underwater pinnacle you can circle in one dive, with schools of jacks on the up-current side.", depth: "10–28 m", level: "Open Water, 20 dives", current: "Medium", marine_life: "Jacks, batfish", image: photo("boat3") },
        { title: "House Reef", description: "Straight in from the beach. Used for check dives, courses and night dives.", depth: "3–20 m", level: "All levels", current: "Mild", marine_life: "Anemonefish, octopus", image: photo("dive13") },
      ],
      excursions: [
        { title: "Sandbank day", description: "A strip of white sand with nobody else on it. We set up shade and lunch, and you swim, snorkel and do very little.", price: "USD 55", duration: "5 hours", image: photo("boat8") },
        { title: "Turtle reef snorkelling", description: "Two drift snorkels along a reef where green and hawksbill turtles feed. Suitable for confident swimmers.", price: "USD 40", duration: "3 hours", image: photo("dive10") },
        { title: "Dolphin cruise", description: "We head for the channel in late afternoon, when spinner dolphins come through. Sightings are common, never guaranteed.", price: "USD 35", duration: "2 hours", image: photo("dive14") },
        { title: "Sunset fishing", description: "Handline fishing the Maldivian way. Your catch can be grilled back on the island.", price: "USD 40", duration: "3 hours", image: photo("dive2") },
        { title: "Island hopping", description: "Two inhabited islands and a picnic beach in one day, with time to walk, eat and swim.", price: "USD 65", duration: "Full day", image: photo("beach3") },
      ],
      packages: [
        { title: "Two-tank morning", description: "Two guided boat dives with a surface interval on deck.", price: "USD 110", duration: "Half day", features: ["Two guided dives", "Tanks and weights", "Water, tea and fruit"], image: "" },
        { title: "Dive and drift week", description: "Our most complete stay: reef, channel and time off the clock.", price: "USD 590", duration: "6 days", features: ["Ten guided dives", "Sandbank day", "Dolphin cruise", "Full equipment rental"], image: "" },
        { title: "Above and below", description: "For couples where one person dives and the other prefers snorkelling.", price: "USD 420", duration: "4 days", features: ["Four dives for one", "Three excursions for one", "Shared sandbank day", "Snorkel gear included"], image: "" },
      ],
      certifications: [
        { title: "First dive", description: "A shallow guided dive for people who have never tried", price: "USD 90", duration: "Half day", level: "None" },
        { title: "Open Water course", description: "Your first certification, to 18 metres", price: "USD 560", duration: "4 days", level: "Able to swim" },
        { title: "Advanced course", description: "Five dives including deep and navigation", price: "USD 430", duration: "2–3 days", level: "Open Water" },
        { title: "Rescue course", description: "Prevent and manage problems underwater", price: "USD 480", duration: "3 days", level: "Advanced and first aid" },
      ],
      team: [
        { title: "Aisha N.", role: "Lead instructor", description: "Teaches most of our beginner courses, in English and Dhivehi.", image: "" },
        { title: "Hassan R.", role: "Captain", description: "Has read these channels for twenty years and decides where we go.", image: "" },
        { title: "Lena K.", role: "Excursion guide", description: "Runs the snorkelling trips and knows each turtle by its shell.", image: "" },
      ],
      gallery: ([["dive3", "Diver descending beside a reef wall"], ["dive5", "Coral garden"], ["dive12", "Clownfish"], ["beach1", "Lagoon from above"], ["dive11", "Anthias"], ["boat3", "School of jacks"], ["dive10", "Sea turtle"], ["beach7", "Seaplane beside a palm-lined beach"], ["dive6", "Sunlight over hard coral"], ["dive9", "Reef shark over sand"]] as const).map(([key, title]) => ({ image: photo(key), title })),
      faq: [
        { title: "Do I need to be certified?", description: "No. First dives and all excursions are open to people without a certification. Guided fun dives need at least Open Water." },
        { title: "Can I fly after diving?", description: "Leave at least 18 to 24 hours between your last dive and your flight, including seaplanes. Tell us your flight time and we will plan around it." },
        { title: "What if the weather turns?", description: "The captain decides each morning. If we cancel, you choose another day or get your money back." },
        { title: "Do you have equipment for children?", description: "We carry small masks, fins and life vests. Children can start diving from age 10 with a parent's consent." },
      ],
    },
  },
};
