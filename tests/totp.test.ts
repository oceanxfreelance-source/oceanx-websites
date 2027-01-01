import { beforeAll, describe, expect, it } from "vitest";
import { safeNext } from "@/lib/next-path";
import { codeAt, hashRecoveryCode, matchCode, newRecoveryCodes, newSecret, seal, toBase32, unseal } from "@/server/totp";

const secret = Buffer.from("12345678901234567890");
describe("sign-in codes", () => {
  it("matches the published RFC 6238 examples", () => {
    for (const [time, code] of [[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [20000000000, "353130"]] as const) expect(codeAt(secret, Math.floor(time / 30))).toBe(code);
    expect(toBase32(secret)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  });
  it("accepts a clock half a minute off and nothing else", () => {
    const now = 1111111109_000, step = Math.floor(now / 30000);
    for (const s of [step - 1, step, step + 1]) expect(matchCode(secret, codeAt(secret, s), now)).toBe(s);
    for (const bad of [codeAt(secret, step - 2), codeAt(secret, step + 2), "", "12345", "1234567"]) expect(matchCode(secret, bad, now)).toBeNull();
  });
  it("makes different recovery codes that can be typed loosely", () => {
    const codes = newRecoveryCodes();
    expect(new Set(codes).size).toBe(8);
    expect(codes[0]).toMatch(/^[a-z2-9]{4}(-[a-z2-9]{4}){2}$/);
    expect(hashRecoveryCode(codes[0].toUpperCase().replaceAll("-", " "))).toBe(hashRecoveryCode(codes[0]));
  });
});
describe("stored secrets", () => {
  beforeAll(() => { process.env.NEON_JWT_PRIVATE_KEY ??= "test-key"; });
  it("only open for the person they belong to", () => {
    const s = newSecret(), sealed = seal(s, "a");
    expect(unseal(sealed, "a").equals(s)).toBe(true);
    expect(() => unseal(sealed, "b")).toThrow();
    expect(() => unseal(`${sealed.slice(0, -2)}AA`, "a")).toThrow();
  });
});
it("follows only our own pages after signing in", () => {
  for (const good of ["/admin/settings", "/dashboard/x", "/reset-password"]) expect(safeNext(good)).toBe(good);
  for (const bad of ["https://evil.test", "//evil.test", "/admin//evil?x", "/login", undefined]) expect(safeNext(bad)).toBe("/admin/dashboard");
});
