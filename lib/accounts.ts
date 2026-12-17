import { randomBytes } from "node:crypto";
import { HOSTED, HOSTED_ACCOUNT_LIMIT } from "./config";
import { guard } from "./guard";
import { fail, Refusal } from "./respond";
import { seal, unseal } from "./seal";
import {
  PALETTE_SIZE,
  readAccounts,
  removeAccount,
  renameAccount,
  saveAccount,
  toPublic,
  type NewAccount,
  type StoredAccount,
} from "./store";
import { findHost, getProfile, isTeraboxHost } from "./terabox";
import type { Connected } from "./types";

/**
 * The accounts behind one request, and the ways to change them.
 *
 * Local mode: the one list in data/accounts.json on this computer.
 *
 * Hosted mode: there is no sign-up and the server keeps nothing. Each browser
 * carries its own list in cookies that only the server can read: encrypted with
 * TERAFUSE_SECRET, HttpOnly so page scripts cannot touch them, and sent to
 * /api only. Whoever holds the browser holds the accounts, as with any site
 * that stays signed in.
 */
export type Book = {
  accounts: StoredAccount[];
  find(id: unknown): StoredAccount | undefined;
  /** Adds an account, or refreshes the session of one that is already there. */
  save(input: NewAccount): Promise<{ account: StoredAccount; updated: boolean }>;
  remove(id: string): Promise<boolean>;
  rename(id: string, label: string): Promise<StoredAccount | null>;
  /** Puts a changed list on its way back to the browser. Every response of a route that changes accounts goes through this. */
  respond(response: Response): Response;
};

export const LABEL_LENGTH = 40;

async function localBook(): Promise<Book> {
  const accounts = await readAccounts();
  return {
    accounts,
    find: (id) => accounts.find((account) => account.id === id),
    save: saveAccount,
    remove: removeAccount,
    rename: renameAccount,
    respond: (response) => response,
  };
}

/* ───────────────────────────── Hosted: the list in cookies ───────────────────────────── */

const COOKIE = "tf_a";
/** A cookie may be about 4096 bytes with its name and attributes; the sealed list is cut into pieces under that. */
const PIECE = 3600;
const MAX_PIECES = 6;
/** Browsers keep a cookie for at most 400 days. */
const MAX_AGE = 400 * 24 * 60 * 60;

/** One account, written as briefly as it can be: every byte travels with each request. */
type Packed = [id: string, ndus: string, host: string, label: string, color: number, addedAt: number, uk: string];

function cookiesOf(request: Request): Map<string, string> {
  const cookies = new Map<string, string>();
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const cut = part.indexOf("=");
    if (cut > 0) cookies.set(part.slice(0, cut).trim(), part.slice(cut + 1).trim());
  }
  return cookies;
}

function unpack(cookies: Map<string, string>): StoredAccount[] {
  let sealed = "";
  for (let piece = 0; piece < MAX_PIECES; piece++) {
    const value = cookies.get(`${COOKIE}${piece}`);
    if (!value) break;
    sealed += value;
  }
  const packed = sealed ? unseal<Packed[]>("accounts", sealed) : null;
  if (!Array.isArray(packed)) return [];
  const accounts: StoredAccount[] = [];
  for (const item of packed.slice(0, HOSTED_ACCOUNT_LIMIT)) {
    if (!Array.isArray(item)) continue;
    const [id, ndus, host, label, color, addedAt, uk] = item;
    if (typeof id !== "string" || typeof ndus !== "string" || typeof host !== "string" || !isTeraboxHost(host)) continue;
    accounts.push({
      id,
      ndus,
      host,
      label: String(label ?? ""),
      color: Number(color) || 0,
      addedAt: Number(addedAt) || 0,
      uk: uk ? String(uk) : undefined,
    });
  }
  return accounts;
}

function pack(accounts: StoredAccount[]): string {
  return seal(
    "accounts",
    accounts.map((a): Packed => [a.id, a.ndus, a.host, a.label, a.color, a.addedAt, a.uk ?? ""]),
  );
}

function freeColor(accounts: StoredAccount[]): number {
  const used = new Set(accounts.map((a) => a.color));
  for (let i = 0; i < PALETTE_SIZE; i++) if (!used.has(i)) return i;
  return accounts.length % PALETTE_SIZE;
}

function hostedBook(request: Request): Book {
  const cookies = cookiesOf(request);
  const book: Book = {
    accounts: unpack(cookies),
    find: (id) => book.accounts.find((account) => account.id === id),

    async save(input) {
      const existing = book.accounts.find((a) => a.ndus === input.ndus || (input.uk !== undefined && a.uk === input.uk));
      if (existing) {
        const account: StoredAccount = {
          ...existing,
          ndus: input.ndus,
          host: input.host,
          label: input.label || existing.label,
          uk: input.uk ?? existing.uk,
        };
        change(book.accounts.map((a) => (a.id === existing.id ? account : a)));
        return { account, updated: true };
      }
      if (book.accounts.length >= HOSTED_ACCOUNT_LIMIT) {
        throw new Refusal(`This browser already holds ${HOSTED_ACCOUNT_LIMIT} accounts, which is the most it can. Disconnect one first.`);
      }
      const account: StoredAccount = {
        id: randomBytes(6).toString("base64url"),
        label: (input.label || input.profileName || `Account ${book.accounts.length + 1}`).slice(0, LABEL_LENGTH),
        host: input.host,
        color: freeColor(book.accounts),
        addedAt: Date.now(),
        ndus: input.ndus,
        uk: input.uk,
      };
      change([...book.accounts, account]);
      return { account, updated: false };
    },

    async remove(id) {
      const next = book.accounts.filter((a) => a.id !== id);
      if (next.length === book.accounts.length) return false;
      change(next);
      return true;
    },

    async rename(id, label) {
      const existing = book.find(id);
      if (!existing) return null;
      const account = { ...existing, label };
      change(book.accounts.map((a) => (a.id === id ? account : a)));
      return account;
    },

    respond(response) {
      if (!changed) return response;
      const sealed = book.accounts.length > 0 ? pack(book.accounts) : "";
      const pieces = sealed.match(new RegExp(`.{1,${PIECE}}`, "g")) ?? [];
      if (pieces.length > MAX_PIECES) throw new Refusal("That is more accounts than one browser can hold. Disconnect one first.");
      const secure = (request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol).startsWith("https");
      const attributes = `Path=/api; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;
      pieces.forEach((piece, index) => {
        response.headers.append("Set-Cookie", `${COOKIE}${index}=${piece}; Max-Age=${MAX_AGE}; ${attributes}`);
      });
      // Pieces a longer, older list left behind would be glued onto the new one.
      for (let index = pieces.length; index < MAX_PIECES; index++) {
        if (cookies.has(`${COOKIE}${index}`)) response.headers.append("Set-Cookie", `${COOKIE}${index}=; Max-Age=0; ${attributes}`);
      }
      return response;
    },
  };

  let changed = false;
  function change(next: StoredAccount[]) {
    book.accounts = next;
    changed = true;
  }
  return book;
}

export async function openBook(request: Request): Promise<Book> {
  return HOSTED ? hostedBook(request) : localBook();
}

/**
 * The frame of nearly every API route: refuse what is not from the app's own
 * page, open the accounts, run the route, and send a changed list back.
 */
export async function withBook(request: Request, route: (book: Book) => Promise<Response>): Promise<Response> {
  const blocked = guard(request);
  if (blocked) return blocked;
  try {
    const book = await openBook(request);
    return book.respond(await route(book));
  } catch (error) {
    return fail(error);
  }
}

/** The account a request names, or a refusal that says it is not connected. */
export function need(book: Book, id: unknown): StoredAccount {
  const account = book.find(id);
  if (!account) throw new Refusal("That account is not connected.", 404);
  return account;
}

/** The accounts a `?account=` value means: all of them, or the one named. */
export function scoped(book: Book, scope: string): StoredAccount[] {
  return scope === "all" ? book.accounts : [need(book, scope)];
}

export function cleanLabel(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, LABEL_LENGTH) : "";
}

const SESSION = /^[\w.~%+-]{16,512}$/;

/**
 * Finds the `ndus` session value in whatever was pasted:
 * the bare value, a Cookie header, the JSON a cookie extension exports
 * (Cookie-Editor, EditThisCookie), or a Netscape cookies.txt file.
 */
export function parseSession(input: string): string | null {
  const text = input.trim();
  if (!text || text.length > 200_000) return null;

  if (text.startsWith("[") || text.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const record = item as Record<string, unknown>;
        const value = record.name === "ndus" ? record.value : record.ndus;
        if (typeof value === "string" && SESSION.test(value)) return value;
      }
    } catch {
      // Not JSON after all; the other shapes are tried below.
    }
  }

  // cookies.txt: domain, flag, path, secure, expiry, name, value, separated by tabs.
  for (const line of text.split(/\r?\n/)) {
    const fields = line.split("\t");
    if (fields.length >= 7 && fields[5].trim() === "ndus" && SESSION.test(fields[6].trim())) return fields[6].trim();
  }

  const bare = text.replace(/^["']|["']$/g, "");
  const named = bare.match(/(?:^|[;\s"'])ndus["']?\s*[=:]\s*["']?([\w.~%+-]{16,512})/);
  if (named) return named[1];
  return SESSION.test(bare) ? bare : null;
}

/** Checks a session with TeraBox and adds its account to the book. */
export async function connect(book: Book, ndus: string, label = ""): Promise<Connected> {
  const host = await findHost(ndus);
  const profile = await getProfile({ ndus, host });
  const { account, updated } = await book.save({
    ndus,
    host,
    label,
    profileName: profile.name,
    avatar: profile.avatar,
    uk: profile.uk,
  });
  return { account: toPublic(account), updated };
}
