import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { allowRequest, visitorKey } from "@/server/rate-limit";
import { websiteFromRequest } from "@/server/site-request";

const schema = z.object({ event: z.enum(["visit", "whatsapp_click", "phone_click", "email_click"]) });

export async function POST(request: Request) {
  const site = await websiteFromRequest(request);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (site && parsed.success && (await allowRequest("track", await visitorKey(), 60, 600))) {
    await createServiceClient().rpc("track_site_event", { p_website: site.id, p_event: parsed.data.event });
  }
  return new Response(null, { status: 204 });
}
