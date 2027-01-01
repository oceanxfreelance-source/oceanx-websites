import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, ownerUrl, ROOT_DOMAIN, SITE_URL, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";
import { classifyHost, encodeTenant } from "@/lib/host";

const TENANT_API = new Set(["/api/site/enquiry", "/api/site/track"]);
const INTERNAL = /^\/(sites|site-files)(\/|$)/;
const PROTECTED = /^\/(admin|dashboard|preview)(\/|$)/;

export async function proxy(request: NextRequest) {
  const target = classifyHost(request.headers.get("host"), ROOT_DOMAIN);
  const { pathname } = request.nextUrl;

  if (target.kind === "invalid") return new NextResponse("Unknown host", { status: 421 });

  if (target.kind !== "platform") {
    // Customer hosts only ever reach the public renderer, never platform routes such as /admin.
    if (TENANT_API.has(pathname)) return NextResponse.next();
    // "business.com/admin" is easy to remember, so it leads the owner to their sign-in.
    if (pathname === "/admin") return NextResponse.redirect(target.kind === "subdomain" ? ownerUrl(target.slug) : `${SITE_URL}/dashboard`);
    const tenant = encodeTenant(target);
    const url = request.nextUrl.clone();
    if (pathname === "/robots.txt" || pathname === "/sitemap.xml") url.pathname = `/site-files/${tenant}${pathname.replace(/\.\w+$/, "")}`;
    else if (pathname.startsWith("/api/") || pathname === "/favicon.ico") return new NextResponse(null, { status: 404 });
    else url.pathname = `/sites/${tenant}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }

  if (INTERNAL.test(pathname)) return new NextResponse("Not found", { status: 404 });
  if (!PROTECTED.test(pathname)) return NextResponse.next();
  if (!isSupabaseConfigured) return NextResponse.redirect(new URL("/login", request.url));

  // Keep the session fresh. Real authorization happens in every layout, page and server action.
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items) => {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
