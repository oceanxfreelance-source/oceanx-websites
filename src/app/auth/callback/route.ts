import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Lands here from Supabase's password reset email. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const { error } = code ? await (await createClient()).auth.exchangeCodeForSession(code) : { error: true };
  return NextResponse.redirect(new URL(error ? "/forgot-password" : "/reset-password", request.nextUrl.origin));
}
