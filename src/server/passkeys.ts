import "server-only";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/db/server";
import { SITE_URL } from "@/lib/env";
import { allowRequest } from "./rate-limit";
import { check, UserError } from "./result";
import { currentSession } from "./session";

// A passkey only works on the address it was made for. If the platform moves, everybody adds their devices again.
const rpID = new URL(SITE_URL).hostname;
const origin = new URL(SITE_URL).origin;
const db = createServiceClient;
type Transport = "ble" | "cable" | "hybrid" | "internal" | "nfc" | "smart-card" | "usb";

const response = (extra: z.ZodRawShape) => z.object({ id: z.string().max(1400), rawId: z.string().max(1400), type: z.literal("public-key"), clientExtensionResults: z.looseObject({}), authenticatorAttachment: z.enum(["platform", "cross-platform"]).optional(), response: z.looseObject({ clientDataJSON: z.string().max(5000), ...extra }) });
const created = response({ attestationObject: z.string().max(20000), transports: z.array(z.string().max(20)).max(10).optional() });
const used = response({ authenticatorData: z.string().max(5000), signature: z.string().max(10000) });

async function limit(user: string) {
  if (!(await allowRequest("passkey", user, 30, 600))) throw new UserError("Too many attempts. Wait ten minutes and try again.");
}
const keep = async (challenge: string) => void check(await db().rpc("set_challenge", { p_token_hash: await currentSession(), p_challenge: challenge }));
/** Each challenge works once, only in the session that asked for it and only for five minutes. */
async function take() {
  const challenge = check(await db().rpc("take_challenge", { p_token_hash: await currentSession() })) as string | null;
  if (!challenge) throw new UserError("This took too long. Try again.");
  return challenge;
}

export const listPasskeys = async (user: string) => check(await db().rpc("list_passkeys", { p_user: user }));

export async function registrationOptions(user: { id: string; email: string; full_name: string }) {
  await limit(user.id);
  const options = await generateRegistrationOptions({
    rpName: "OceanX Websites", rpID, userID: new Uint8Array(Buffer.from(user.id)), userName: user.email, userDisplayName: user.full_name || user.email, attestationType: "none",
    excludeCredentials: (await listPasskeys(user.id)).map((k) => ({ id: k.id, transports: k.transports as Transport[] })),
    authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
  });
  await keep(options.challenge);
  return options;
}

export async function readRegistration(raw: unknown) {
  const parsed = created.safeParse(raw);
  if (!parsed.success) throw new UserError("That did not work. Try again.");
  const expectedChallenge = await take();
  const result = await verifyRegistrationResponse({ response: parsed.data as never, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true }).catch((error) => { console.error("[passkey] add", error.message); return null; });
  if (!result?.verified) throw new UserError("That did not work. Try again.");
  const { credential } = result.registrationInfo;
  return { id: credential.id, key: Buffer.from(credential.publicKey).toString("base64url"), counter: credential.counter, transports: credential.transports ?? [], elsewhere: parsed.data.authenticatorAttachment === "cross-platform" };
}

export async function authenticationOptions(user: string) {
  await limit(user);
  const options = await generateAuthenticationOptions({ rpID, userVerification: "required", allowCredentials: (await listPasskeys(user)).map((k) => ({ id: k.id, transports: k.transports as Transport[] })) });
  await keep(options.challenge);
  return options;
}

/** Checks the signature of one of this person's own devices. The caller still has to use it up with `use_passkey`. */
export async function readPasskey(user: string, raw: unknown) {
  const failed = new UserError("That did not work. Try again, or use another way.");
  const parsed = used.safeParse(raw);
  if (!parsed.success) throw failed;
  const expectedChallenge = await take();
  const key = (await listPasskeys(user)).find((k) => k.id === parsed.data.id);
  if (!key) throw new UserError("This device is not connected to your account.");
  const result = await verifyAuthenticationResponse({
    response: parsed.data as never, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
    credential: { id: key.id, publicKey: new Uint8Array(Buffer.from(key.public_key, "base64url")), counter: key.counter, transports: key.transports as Transport[] },
  }).catch((error) => { console.error("[passkey] use", error.message); return null; });
  if (!result?.verified) throw failed;
  return { id: key.id, counter: result.authenticationInfo.newCounter };
}
