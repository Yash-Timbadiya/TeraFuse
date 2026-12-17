import { DIRECT_LINKS } from "./config";
import { guard } from "./guard";
import { joinPath, normalizeDir } from "./paths";
import { fail, Refusal } from "./respond";
import { seal, unseal } from "./seal";
import { isTeraboxHost, TeraboxError, type Session } from "./terabox";

/**
 * Direct links: a link to one file or folder that anyone can open on this
 * site, without a TeraBox account, the TeraBox app or its waiting pages.
 * Hosted mode only; a server on localhost has no address to hand out.
 *
 * The link is everything there is. It carries, encrypted with the server's
 * secret, the session of the account and the one path it may read, and the
 * server keeps no list of links. So a link cannot be cancelled one at a time:
 * it ends when its time is up, or when the account's session ends (signing
 * that device out in TeraBox, or changing the password).
 */

export const DIRECT_DAYS = [1, 7, 30];

type Sealed = { n: string; h: string; p: string; d: 0 | 1; x: number };

export type Direct = {
  session: Session & { id: string };
  /** The shared file or folder. */
  root: string;
  name: string;
  isDir: boolean;
  /** Unix seconds. */
  expiresAt: number;
};

export function sealDirect(session: Session, path: string, isDir: boolean, days: number): { token: string; expiresAt: number } {
  const seconds = days * 24 * 60 * 60;
  const expiresAt = Math.floor(Date.now() / 1000) + seconds;
  const value: Sealed = { n: session.ndus, h: session.host, p: path, d: isDir ? 1 : 0, x: expiresAt };
  return { token: seal("direct", value, seconds), expiresAt };
}

function open(token: string | null): Direct {
  const value = token ? unseal<Sealed>("direct", token) : null;
  if (!value || typeof value.n !== "string" || typeof value.p !== "string" || !isTeraboxHost(String(value.h)) || value.p === "/") {
    throw new Refusal("This link has run out, or it is not complete. Ask whoever sent it for a new one.", 410);
  }
  return {
    session: { id: "shared", ndus: value.n, host: value.h },
    root: value.p,
    name: value.p.slice(value.p.lastIndexOf("/") + 1),
    isDir: value.d === 1,
    expiresAt: Number(value.x) || 0,
  };
}

/** The full path a visitor's relative path means. It cannot leave the shared folder: `..` parts are dropped. */
export function within(direct: Direct, rel: string | null): string {
  const below = normalizeDir(rel);
  if (below === "/") return direct.root;
  if (!direct.isDir) throw new Refusal("That is not part of what was shared.", 404);
  return joinPath(direct.root, below.slice(1));
}

/** The frame of the routes behind a direct link. They take no cookies: the link is the permission. */
export async function withDirect(request: Request, token: string | null, route: (direct: Direct) => Promise<Response>): Promise<Response> {
  if (!DIRECT_LINKS) return Response.json({ error: "Direct links are not offered on this site." }, { status: 404 });
  const blocked = guard(request);
  if (blocked) return blocked;
  try {
    return await route(open(token));
  } catch (error) {
    // To a visitor, the owner's expired session is simply a link that stopped working.
    if (error instanceof TeraboxError && error.expired) {
      return Response.json({ error: "This link no longer works. Ask whoever sent it for a new one." }, { status: 410 });
    }
    if (error instanceof TeraboxError && error.notFound) {
      return Response.json({ error: "What this link pointed at has been moved or deleted." }, { status: 404 });
    }
    return fail(error);
  }
}
