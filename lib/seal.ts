import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, HOSTED, MIN_SECRET_LENGTH, SECRET } from "./config";

/**
 * Encrypts small values the server hands to a browser and reads back later:
 * the account list in hosted mode, the state of a QR sign-in, a share link.
 * AES-256-GCM, so a value cannot be read or changed without the secret.
 *
 * The secret is TERAFUSE_SECRET. Without one, local mode makes its own and
 * keeps it in the data folder; hosted mode refuses to start sealing, because a
 * server without a disk would forget a made-up secret on every restart.
 */

/** A setting the person running the app has to fix; the message says how. */
export class SetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SetupError";
  }
}

let cached: Buffer | undefined;

function master(): Buffer {
  if (cached) return cached;
  if (SECRET) {
    if (SECRET.length < MIN_SECRET_LENGTH) {
      throw new SetupError(`TERAFUSE_SECRET is too short. Use at least ${MIN_SECRET_LENGTH} random characters.`);
    }
    return (cached = Buffer.from(SECRET, "utf8"));
  }
  if (HOSTED) {
    throw new SetupError(
      `Hosted mode needs TERAFUSE_SECRET: at least ${MIN_SECRET_LENGTH} random characters, kept the same across restarts.`,
    );
  }
  const file = path.join(DATA_DIR, "secret.key");
  try {
    const saved = fs.readFileSync(file, "utf8").trim();
    if (saved.length >= MIN_SECRET_LENGTH) return (cached = Buffer.from(saved, "utf8"));
  } catch {
    // Not made yet.
  }
  const made = randomBytes(48).toString("base64url");
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(file, made, { encoding: "utf8", mode: 0o600 });
  return (cached = Buffer.from(made, "utf8"));
}

const keys = new Map<string, Buffer>();

/** One key per purpose, so a value sealed for one use is never accepted for another. */
function keyFor(purpose: string): Buffer {
  let key = keys.get(purpose);
  if (!key) {
    key = Buffer.from(hkdfSync("sha256", master(), Buffer.alloc(0), `terafuse:${purpose}`, 32));
    keys.set(purpose, key);
  }
  return key;
}

/** Throws SetupError when no usable secret is configured. */
export function checkSecret(): void {
  master();
}

type Envelope = { v: unknown; e?: number };

/** `ttlSeconds` makes the value expire; without it, it is good for as long as the secret is. */
export function seal(purpose: string, value: unknown, ttlSeconds?: number): string {
  const envelope: Envelope = { v: value };
  if (ttlSeconds) envelope.e = Math.floor(Date.now() / 1000) + ttlSeconds;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(purpose), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(envelope), "utf8"), cipher.final()]);
  return Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64url");
}

/** The sealed value, or null when it was not sealed here for this purpose, was changed, or has expired. */
export function unseal<T>(purpose: string, token: string): T | null {
  if (!token || token.length > 16_384 || !/^[\w-]+$/.test(token)) return null;
  const raw = Buffer.from(token, "base64url");
  if (raw.length < 12 + 16 + 2) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", keyFor(purpose), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(raw.length - 16));
    const text = Buffer.concat([decipher.update(raw.subarray(12, raw.length - 16)), decipher.final()]).toString("utf8");
    const envelope = JSON.parse(text) as Envelope;
    if (envelope.e && envelope.e < Date.now() / 1000) return null;
    return envelope.v as T;
  } catch (error) {
    if (error instanceof SetupError) throw error;
    return null;
  }
}
