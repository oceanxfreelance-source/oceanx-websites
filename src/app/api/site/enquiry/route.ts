import { pickDetails, siteEnquirySchema } from "@/lib/site/forms";
import { createServiceClient } from "@/lib/supabase/server";
import { allowRequest, visitorKey } from "@/server/rate-limit";
import { websiteFromRequest } from "@/server/site-request";

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const site = await websiteFromRequest(request);
  if (!site) return fail("This form is not available.", 403);
  const parsed = siteEnquirySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0].message, 400);
  const input = parsed.data;
  if (input.website !== site.id) return fail("This form is not available.", 403);
  if (input.company_url) return Response.json({ ok: true }); // honeypot filled in by a bot
  if (!(await allowRequest("site-enquiry", await visitorKey(), 5, 600))) return fail("Too many messages. Please try again in a few minutes.", 429);
  const { error } = await createServiceClient().rpc("submit_site_enquiry", {
    p_website: site.id, p_name: input.name, p_email: input.email, p_phone: input.phone, p_kind: input.kind, p_message: input.message, p_details: pickDetails(input.kind, input.details),
  });
  if (error) {
    console.error("[site-enquiry]", error.message);
    return fail("Your message was not sent. Please try again.", 500);
  }
  return Response.json({ ok: true });
}
