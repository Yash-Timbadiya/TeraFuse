import { directOwner } from "./hosted-link";
import type { Book } from "../accounts";
import type { DownloadsSnapshot } from "../types";
import { ownerOf, transfersOf } from "./tracker";

/** Each account this browser holds, by the hash its transfers are filed under. */
export function ownersIn(book: Book, request: Request): Map<string, string> {
  const owners = new Map(book.accounts.map((account) => [ownerOf(account.ndus), account.id]));
  const owner = directOwner(request);
  if (owner) owners.set(owner, "direct-cdn");
  return owners;
}

/** Hosted mode's download list. There are no settings: the browser decides where files go. */
export function hostedSnapshot(book: Book, request: Request): DownloadsSnapshot {
  return { jobs: transfersOf(ownersIn(book, request)), settings: { folder: "", connections: 0, parallel: 0 } };
}
