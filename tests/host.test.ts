import { describe, expect, it } from "vitest";
import { classifyHost, decodeTenant, encodeTenant, isApexDomain, parseDomainInput } from "../src/lib/host";
import { safeUrl } from "../src/lib/site/collections";

const ROOT = "oceanxwebsites.com";
describe("hostname resolution", () => {
  it("recognises the platform", () => {
    for (const h of [ROOT, `www.${ROOT}`, "localhost:3000", "app-git-x.vercel.app"]) expect(classifyHost(h, ROOT)).toEqual({ kind: "platform" });
  });
  it("maps subdomains and custom domains", () => {
    expect(classifyHost(`demo-diving.${ROOT}`, ROOT)).toEqual({ kind: "subdomain", slug: "demo-diving" });
    expect(classifyHost("WWW.BlueOcean.com:443", ROOT)).toEqual({ kind: "custom", hostname: "www.blueocean.com" });
  });
  it("rejects malformed, nested and reserved hosts", () => {
    for (const h of [null, "", "evil.com/../admin", "a b.com", "x@y.com", `admin.${ROOT}`, `a.b.${ROOT}`, "-bad.com"]) expect(classifyHost(h, ROOT)).toEqual({ kind: "invalid" });
  });
  it("round-trips tenant keys and rejects forged ones", () => {
    expect(decodeTenant(encodeTenant({ kind: "custom", hostname: "a.com" }))).toEqual({ hostname: "a.com" });
    expect(decodeTenant("s_../admin")).toBeNull();
  });
  it("parses domain input", () => {
    expect(parseDomainInput("https://www.Example.com/path", ROOT)).toBe("www.example.com");
    expect(parseDomainInput(`x.${ROOT}`, ROOT)).toBeNull();
    expect(isApexDomain("dive.com.mv")).toBe(true);
    expect(isApexDomain("www.dive.com")).toBe(false);
  });
});
it("only allows web links", () => {
  expect(safeUrl("javascript:alert(1)")).toBe("");
  expect(safeUrl("https://a.com/x")).toBe("https://a.com/x");
});
