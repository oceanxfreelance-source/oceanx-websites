import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PERIOD = 30;

export function toBase32(bytes: Buffer) {
  let bits = 0, value = 0, out = "";
  for (const b of bytes) for (value = (value << 8) | b, bits += 8; bits >= 5; value &= (1 << bits) - 1) out += ALPHABET[value >>> (bits -= 5)];
  return bits ? out + ALPHABET[value << (5 - bits)] : out;
}

/** The code authenticator apps show (RFC 6238, SHA-1, six digits). */
export function codeAt(secret: Buffer, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", secret).update(counter).digest();
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** The time step a code belongs to, allowing a phone clock that is half a minute off. Null when it is wrong. */
export function matchCode(secret: Buffer, code: string, now = Date.now()) {
  const current = Math.floor(now / 1000 / PERIOD);
  return [current, current - 1, current + 1].find((s) => code.length === 6 && timingSafeEqual(Buffer.from(codeAt(secret, s)), Buffer.from(code))) ?? null;
}

export const newSecret = () => randomBytes(20);
export const setupAddress = (secret: Buffer, email: string) => `otpauth://totp/${encodeURIComponent(`OceanX Websites:${email}`)}?secret=${toBase32(secret)}&issuer=${encodeURIComponent("OceanX Websites")}`;

// Without letters and digits that look alike.
const PLAIN = "abcdefghjkmnpqrstuvwxyz23456789";
export const newRecoveryCodes = () => Array.from({ length: 8 }, () => Array.from({ length: 12 }, (_, i) => (i && i % 4 === 0 ? "-" : "") + PLAIN[randomInt(PLAIN.length)]).join(""));
export const hashRecoveryCode = (code: string) => createHash("sha256").update(code.toLowerCase().replace(/[^a-z0-9]/g, "")).digest("hex");

const sealKey = () => {
  const root = process.env.NEON_JWT_PRIVATE_KEY;
  if (!root) throw new Error("NEON_JWT_PRIVATE_KEY is not configured.");
  return Buffer.from(hkdfSync("sha256", root, "", "oceanx two-step secret", 32));
};

/** Encrypts a secret for one person, so it is useless in a copy of the database or on another account. */
export function seal(secret: Buffer, user: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealKey(), iv).setAAD(Buffer.from(user));
  return Buffer.concat([iv, cipher.update(secret), cipher.final(), cipher.getAuthTag()]).toString("base64url");
}
export function unseal(sealed: string, user: string) {
  const raw = Buffer.from(sealed, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", sealKey(), raw.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(user));
  decipher.setAuthTag(raw.subarray(-16));
  return Buffer.concat([decipher.update(raw.subarray(12, -16)), decipher.final()]);
}
