import "server-only";
import { AwsClient } from "aws4fetch";
import { createServiceClient, type Db } from "@/lib/db/server";
import { STORAGE_URL } from "@/lib/env";
import { check, UserError } from "./result";

const CACHE = "public, max-age=31536000, immutable";
const address = (bucket: string, path: string) => `${STORAGE_URL}/${bucket}/${path}`;

function client() {
  const { STORAGE_ACCESS_KEY_ID: accessKeyId, STORAGE_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
  if (!STORAGE_URL || !accessKeyId || !secretAccessKey) throw new UserError("File storage is not connected yet.");
  return new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: /\.storage\.[^.]+\.([a-z0-9-]+)\.aws\./.exec(STORAGE_URL)?.[1] });
}

async function presign(method: "GET" | "PUT", bucket: string, path: string, seconds: number, headers: Record<string, string> = {}, query: Record<string, string> = {}) {
  const url = new URL(address(bucket, path));
  url.searchParams.set("X-Amz-Expires", String(seconds));
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  return (await client().sign(url, { method, headers, aws: { signQuery: true, allHeaders: true } })).url;
}

/** The database decides whether this person may upload this file. The address only accepts exactly that type and size. */
export async function startUpload(db: Db, file: { bucket: string; path: string; type: string; size: number }) {
  await removeUnfinished();
  check(await db.rpc("request_upload", { p_bucket: file.bucket, p_name: file.path, p_type: file.type, p_size: file.size }));
  return { url: await presign("PUT", file.bucket, file.path, 900, { "content-type": file.type, "content-length": String(file.size), "cache-control": CACHE }), headers: { "Content-Type": file.type, "Cache-Control": CACHE } };
}

/** Confirms that the stored file is the one that was announced. Returns null when it never arrived. */
export async function finishUpload(bucket: string, path: string) {
  const service = createServiceClient();
  const reserved = check(await service.rpc("reserved_object", { p_bucket: bucket, p_name: path }))[0];
  if (!reserved) return null;
  const head = await client().fetch(address(bucket, path), { method: "HEAD", cache: "no-store" });
  if (!head.ok || Number(head.headers.get("content-length")) !== reserved.size_bytes || head.headers.get("content-type") !== reserved.mime_type) return null;
  check(await service.rpc("confirm_upload", { p_bucket: bucket, p_name: path }));
  return { url: address(bucket, path), ...reserved };
}

export async function removeFile(bucket: string, path: string) {
  const response = await client().fetch(address(bucket, path), { method: "DELETE" });
  if (!response.ok && response.status !== 404) throw new Error(`Storage delete failed: ${response.status}`);
  check(await createServiceClient().rpc("forget_object", { p_bucket: bucket, p_name: path }));
}

/** Clears uploads that were started over an hour ago and never finished. */
export async function removeUnfinished() {
  const list = check(await createServiceClient().rpc("unfinished_uploads"));
  await Promise.all(list.map((f) => removeFile(f.bucket, f.name).catch((e) => console.error("[storage]", e))));
  return list.length;
}

/** Copies for the backup live in a private bucket of their own, under files/<bucket>/<name>. */
export const BACKUPS = "backups";
const copyPath = (bucket: string, name: string) => `files/${bucket}/${name}`;

async function expectOk(response: Response, what: string) {
  if (!response.ok) throw new Error(`${what} failed: ${response.status}`);
  return response;
}

/** Copies one uploaded file inside the storage, without downloading it, and checks that it arrived whole. */
export async function copyToBackup(bucket: string, name: string, size: number) {
  const target = address(BACKUPS, copyPath(bucket, name));
  await expectOk(await client().fetch(target, { method: "PUT", headers: { "x-amz-copy-source": `/${bucket}/${name}` } }), "Backup copy");
  const head = await expectOk(await client().fetch(target, { method: "HEAD", cache: "no-store" }), "Backup check");
  if (Number(head.headers.get("content-length")) !== size) throw new Error("Backup copy has the wrong size");
}

export async function saveBackupFile(path: string, body: Uint8Array<ArrayBuffer>) {
  await expectOk(await client().fetch(address(BACKUPS, path), { method: "PUT", body, headers: { "content-type": "application/gzip" } }), "Saving the backup");
  return Buffer.from(await (await expectOk(await client().fetch(address(BACKUPS, path), { cache: "no-store" }), "Reading the backup")).arrayBuffer());
}

export async function deleteBackupFile(file: { path: string } | { bucket: string; name: string }) {
  const response = await client().fetch(address(BACKUPS, "path" in file ? file.path : copyPath(file.bucket, file.name)), { method: "DELETE" });
  if (response.status !== 404) await expectOk(response, "Removing an old backup");
}

/** Five-minute link to one backup. Only call for an administrator. */
export const backupUrl = (path: string) => presign("GET", BACKUPS, path, 300, {}, { "response-content-disposition": `attachment; filename="oceanx-${path.split("/").pop()}"` });

/** Five-minute link to a private file, only for someone the database lets see it. */
export async function privateFileUrl(db: Db, bucket: "payment-receipts" | "support-attachments", path: string) {
  const { data } = await db.rpc("can_access_object", { p_bucket: bucket, p_name: path });
  return data === true ? presign("GET", bucket, path, 300) : null;
}
