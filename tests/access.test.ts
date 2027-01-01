import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { databaseToken } from "@/lib/db/token";
import { checkPassword, hashPassword } from "@/server/password";

describe("passwords", () => {
  it("accepts only the right password and never stores it", async () => {
    const stored = await hashPassword("correct-horse-9");
    expect(stored).not.toContain("correct-horse-9");
    expect(await checkPassword("correct-horse-9", stored)).toBe(true);
    expect(await checkPassword("correct-horse-8", stored)).toBe(false);
    expect(await hashPassword("correct-horse-9")).not.toBe(stored);
  });
  it("refuses unknown people, unfinished logins and damaged records", async () => {
    for (const stored of [undefined, null, "", "plain", "scrypt$1"]) expect(await checkPassword("anything", stored)).toBe(false);
  });
});

describe("database token", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  beforeAll(() => {
    process.env.NEON_JWT_PRIVATE_KEY = Buffer.from(JSON.stringify({ ...privateKey.export({ format: "jwk" }), kid: "test" })).toString("base64url");
    process.env.NEON_JWT_AUDIENCE = "test";
  });
  it("is signed, short-lived and carries the role and person", () => {
    const [head, body, signature] = databaseToken("authenticated", "u1", 1000).split(".");
    expect(JSON.parse(Buffer.from(body, "base64url").toString())).toEqual({ role: "authenticated", sub: "u1", aud: "test", iat: 995, exp: 1300 });
    expect(verify("sha256", Buffer.from(`${head}.${body}`), { key: createPublicKey(publicKey.export({ type: "spki", format: "pem" })), dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"))).toBe(true);
  });
});
