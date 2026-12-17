import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DATA_DIR } from "./config";
import { onHostLearned } from "./terabox";
import type { PublicAccount } from "./types";

/**
 * Connected accounts live in data/accounts.json on this machine. The file holds
 * live session tokens, so it is git-ignored and never sent to the browser.
 */
export type StoredAccount = PublicAccount & {
  ndus: string;
  /** TeraBox user id, when the profile call returned one. Used to spot re-connects. */
  uk?: string;
};

const FILE = path.join(DATA_DIR, "accounts.json");

export const PALETTE_SIZE = 8;

export async function readAccounts(): Promise<StoredAccount[]> {
  let raw: string;
  try {
    raw = await fs.readFile(FILE, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("data/accounts.json is not a list");
  return parsed as StoredAccount[];
}

async function writeAccounts(accounts: StoredAccount[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(accounts, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

// Read-modify-write cycles run one at a time so two requests can't drop each other's change.
let queue: Promise<unknown> = Promise.resolve();

function update<T>(change: (accounts: StoredAccount[]) => { next: StoredAccount[]; result: T }): Promise<T> {
  const run = queue.then(async () => {
    const accounts = await readAccounts();
    const { next, result } = change(accounts);
    // The same list back means nothing changed, so there is nothing to write.
    if (next !== accounts) await writeAccounts(next);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

function freeColor(accounts: StoredAccount[]): number {
  const used = new Set(accounts.map((a) => a.color));
  for (let i = 0; i < PALETTE_SIZE; i++) if (!used.has(i)) return i;
  return accounts.length % PALETTE_SIZE;
}

export type NewAccount = {
  ndus: string;
  host: string;
  label?: string;
  profileName?: string;
  avatar?: string;
  uk?: string;
};

/** Adds an account, or refreshes the token of one that is already connected. */
export function saveAccount(input: NewAccount): Promise<{ account: StoredAccount; updated: boolean }> {
  return update<{ account: StoredAccount; updated: boolean }>((accounts) => {
    const existing = accounts.find((a) => a.ndus === input.ndus || (input.uk !== undefined && a.uk === input.uk));
    if (existing) {
      const account: StoredAccount = {
        ...existing,
        ndus: input.ndus,
        host: input.host,
        label: input.label || existing.label,
        avatar: input.avatar ?? existing.avatar,
        uk: input.uk ?? existing.uk,
      };
      return {
        next: accounts.map((a) => (a.id === existing.id ? account : a)),
        result: { account, updated: true },
      };
    }
    const account: StoredAccount = {
      id: randomUUID(),
      label: input.label || input.profileName || `Account ${accounts.length + 1}`,
      host: input.host,
      color: freeColor(accounts),
      addedAt: Date.now(),
      avatar: input.avatar,
      ndus: input.ndus,
      uk: input.uk,
    };
    return { next: [...accounts, account], result: { account, updated: false } };
  });
}

/** Saves the host an account was found to live on, so the next start asks there first. */
function rememberHost(ndus: string, host: string): Promise<void> {
  return update((accounts) => {
    const stale = accounts.some((a) => a.ndus === ndus && a.host !== host);
    return { next: stale ? accounts.map((a) => (a.ndus === ndus ? { ...a, host } : a)) : accounts, result: undefined };
  });
}

onHostLearned((ndus, host) => {
  rememberHost(ndus, host).catch((error) => console.error("data/accounts.json could not be updated:", error));
});

export function removeAccount(id: string): Promise<boolean> {
  return update((accounts) => {
    const next = accounts.filter((a) => a.id !== id);
    return { next, result: next.length !== accounts.length };
  });
}

/** Gives an account another name. Resolves to the account, or to null when it is not connected. */
export function renameAccount(id: string, label: string): Promise<StoredAccount | null> {
  return update<StoredAccount | null>((accounts) => {
    const existing = accounts.find((a) => a.id === id);
    if (!existing) return { next: accounts, result: null };
    const account = { ...existing, label };
    return { next: accounts.map((a) => (a.id === id ? account : a)), result: account };
  });
}

export function toPublic(account: StoredAccount): PublicAccount {
  return {
    id: account.id,
    label: account.label,
    host: account.host,
    color: account.color,
    addedAt: account.addedAt,
    avatar: account.avatar,
  };
}
