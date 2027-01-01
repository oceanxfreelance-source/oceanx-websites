import { createPrivateKey, sign, type JsonWebKey, type KeyObject } from "node:crypto";

export type DbRole = "anonymous" | "authenticated" | "service_role";
const LIFETIME = 300;

let signer: { key: KeyObject; kid: string } | null = null;
function getSigner() {
  if (signer) return signer;
  const raw = process.env.NEON_JWT_PRIVATE_KEY;
  if (!raw) throw new Error("NEON_JWT_PRIVATE_KEY is not configured.");
  const jwk = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as JsonWebKey & { kid: string };
  return (signer = { key: createPrivateKey({ key: jwk, format: "jwk" }), kid: jwk.kid });
}

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Short-lived pass for the Neon Data API. The database checks it against the public key in /.well-known. */
export function databaseToken(role: DbRole, user?: string, now = Math.floor(Date.now() / 1000)) {
  const { key, kid } = getSigner();
  const body = `${encode({ alg: "ES256", typ: "JWT", kid })}.${encode({ role, ...(user && { sub: user }), aud: process.env.NEON_JWT_AUDIENCE, iat: now - 5, exp: now + LIFETIME })}`;
  return `${body}.${sign("sha256", Buffer.from(body), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
}
