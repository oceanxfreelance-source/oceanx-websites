import "server-only";
import { PostgrestClient } from "@supabase/postgrest-js";
import { databaseToken, type DbRole } from "./token";
import type { Database } from "./types";

function connect(role: DbRole, user?: string) {
  const url = process.env.NEON_DATA_API_URL;
  if (!url) throw new Error("NEON_DATA_API_URL is not configured.");
  return new PostgrestClient<Database>(url, {
    // Signed per request, so a long-running job never outlives its token.
    fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${databaseToken(role, user)}`);
      return fetch(input, { ...init, headers });
    },
  });
}

/** Acts as one signed-in person. Row level security applies. Only call with an id that came from a verified session. */
export const createUserClient = (user: string) => connect("authenticated", user);

/** Anonymous, so results can be cached and shared between visitors. */
export const createPublicClient = () => connect("anonymous");

/** Bypasses row level security. Only for trusted server code that has already authorized the caller. */
export const createServiceClient = () => connect("service_role");

export type Db = ReturnType<typeof createUserClient>;
