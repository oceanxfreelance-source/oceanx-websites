import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../src/server/result", () => ({ UserError: class extends Error {} }));
import { checkDomain, isDomainApiConfigured } from "../src/server/vercel";

type Reply = [status: number, body: unknown];
function serve(routes: Record<string, Reply>) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: URL | string, init?: RequestInit) => {
    const u = new URL(url);
    const key = `${init?.method ?? "GET"} ${u.hostname === "api.vercel.com" ? u.pathname : u.hostname}`;
    calls.push(key);
    const reply = routes[key];
    if (!reply) throw new Error(`unexpected ${key}`);
    return new Response(JSON.stringify(reply[1]), { status: reply[0] });
  });
  return calls;
}
beforeEach(() => { vi.stubEnv("VERCEL_API_TOKEN", "t"); vi.stubEnv("VERCEL_API_PROJECT_ID", "p"); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

test("a new domain is attached and stays inactive until DNS and ownership are confirmed", async () => {
  const calls = serve({
    "GET /v9/projects/p/domains/reef.mv": [404, {}], "POST /v10/projects/p/domains": [200, { verified: false, verification: [{ type: "TXT", domain: "_vercel.reef.mv", value: "code" }] }],
    "POST /v9/projects/p/domains/reef.mv/verify": [400, { error: { code: "missing_txt_record" } }], "GET /v6/domains/reef.mv/config": [200, { misconfigured: true, recommendedIPv4: [{ rank: 2, value: ["2.2.2.2"] }, { rank: 1, value: ["1.1.1.1"] }] }],
  });
  const r = await checkDomain("reef.mv");
  expect(r).toMatchObject({ active: false, ssl: false, records: [{ type: "TXT", value: "code" }, { type: "A", value: "1.1.1.1" }] });
  expect(calls).not.toContain("HEAD reef.mv");
});
test("owned but pointing elsewhere is not active", async () => {
  serve({ "GET /v9/projects/p/domains/www.reef.mv": [200, { verified: true }], "GET /v6/domains/www.reef.mv/config": [200, { misconfigured: true }] });
  expect(await checkDomain("www.reef.mv")).toMatchObject({ active: false, records: [{ type: "CNAME" }], error: expect.stringContaining("DNS") });
});
test("verified and pointing here is active, with HTTPS checked for real", async () => {
  serve({ "GET /v9/projects/p/domains/reef.mv": [200, { verified: true }], "GET /v6/domains/reef.mv/config": [200, { misconfigured: false }], "HEAD reef.mv": [200, null] });
  expect(await checkDomain("reef.mv")).toMatchObject({ active: true, ssl: true, error: null });
});
test("without a token nothing claims to be configured", () => { vi.stubEnv("VERCEL_API_TOKEN", ""); expect(isDomainApiConfigured()).toBe(false); });
