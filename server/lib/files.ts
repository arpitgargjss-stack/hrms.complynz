import { mkdir, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { db, schema } from "../db";
import { env } from "../env";
import { sha256 } from "./crypto";

const ALLOWED = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp"]);
const MAX = 10 * 1024 * 1024;

export async function saveFile(opts: { kind: string; buf: Buffer; name: string; mime: string; uploadedBy: string; ownerEmployeeId?: string }) {
  if (!ALLOWED.has(opts.mime)) throw new Error("File type not allowed");
  if (opts.buf.length > MAX) throw new Error("File too large");
  const key = `${new Date().getUTCFullYear()}/${randomUUID()}`;
  const full = path.resolve(env.FILE_STORAGE_DIR, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, opts.buf, { mode: 0o600 });
  const [row] = await db.insert(schema.files).values({
    kind: opts.kind, ownerEmployeeId: opts.ownerEmployeeId, originalName: opts.name.replace(/[^\w.\- ]/g, "_").slice(0, 120),
    mime: opts.mime, sizeBytes: opts.buf.length, sha256: sha256(opts.buf), storageKey: key, uploadedBy: opts.uploadedBy,
  }).returning();
  return row;
}
export async function readFileBytes(storageKey: string): Promise<Buffer> {
  const full = path.resolve(env.FILE_STORAGE_DIR, storageKey);
  if (!full.startsWith(path.resolve(env.FILE_STORAGE_DIR))) throw new Error("Bad path");
  return readFile(full);
}
/** Deletes stored file bytes after their rows are gone. Best effort: a missing file is fine, other failures are only logged. */
export async function removeStoredFiles(storageKeys: string[]): Promise<void> {
  const root = path.resolve(env.FILE_STORAGE_DIR);
  await Promise.all(storageKeys.map(async (k) => {
    const full = path.resolve(root, k);
    if (!full.startsWith(root + path.sep)) return;
    await rm(full, { force: true }).catch(() => console.error("could not delete a stored file"));
  }));
}
