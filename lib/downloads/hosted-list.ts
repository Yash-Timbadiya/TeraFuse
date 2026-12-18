import type { Book } from "../accounts";
import type { DownloadsSnapshot } from "../types";
import { ownerOf, transfersOf } from "./tracker";

/** Each account this browser holds, by the hash its transfers are filed under. */
export function ownersIn(book: Book): Map<string, string> {
  return new Map(book.accounts.map((account) => [ownerOf(account.ndus), account.id]));
}

/** Hosted mode's download list. There are no settings: the browser decides where files go. */
export function hostedSnapshot(book: Book): DownloadsSnapshot {
  return { jobs: transfersOf(ownersIn(book)), settings: { folder: "", connections: 0, parallel: 0 } };
}
