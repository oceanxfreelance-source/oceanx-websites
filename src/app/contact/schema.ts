import { z } from "zod";

export const enquirySchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(120),
  business: z.string().trim().max(160),
  phone: z.string().trim().regex(/^\+?[\d\s()-]{6,24}$/, "Enter a valid phone or WhatsApp number"),
  email: z.union([z.literal(""), z.email("Enter a valid email address").max(200)]),
  message: z.string().trim().min(1, "Tell us a little about your business").max(3000),
  website: z.string().regex(/^[a-z0-9-]*$/).max(60),
  company_url: z.string().max(200),
});
export type Enquiry = z.infer<typeof enquirySchema>;
