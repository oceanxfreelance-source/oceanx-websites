import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 65536, R = 8, P = 2, LENGTH = 32;
const derive = (password: string, salt: Buffer, n: number, r: number, p: number, length: number) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize("NFKC"), salt, length, { N: n, r, p, maxmem: 256 * n * r }, (error, key) => (error ? reject(error) : resolve(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return ["scrypt", N, R, P, salt.toString("base64url"), (await derive(password, salt, N, R, P, LENGTH)).toString("base64url")].join("$");
}

// Checked when nobody has this email, so the answer takes as long as for a real account.
const DUMMY = ["scrypt", N, R, P, Buffer.alloc(16, 1).toString("base64url"), Buffer.alloc(LENGTH, 1).toString("base64url")].join("$");

export async function checkPassword(password: string, stored: string | null | undefined) {
  const [scheme, n, r, p, salt, hash] = (stored ?? DUMMY).split("$");
  if (scheme !== "scrypt" || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = await derive(password, Buffer.from(salt, "base64url"), Number(n), Number(r), Number(p), expected.length);
  return timingSafeEqual(actual, expected) && Boolean(stored);
}
