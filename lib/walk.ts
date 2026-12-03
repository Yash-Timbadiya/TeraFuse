import { listDir, TeraboxError, type Session } from "./terabox";
import type { AccountIssue } from "./types";
import { toIssue } from "./respond";

/** One folder in the exported tree. Sizes are in bytes; a folder's size counts everything below it. */
export type FolderNode = {
  name: string;
  path: string;
  size: number;
  fileCount: number;
  folderCount: number;
  folders: FolderNode[];
  files: FileNode[];
};

export type FileNode = { name: string; size: number; account: string };

export type Tree = {
  generatedAt: string;
  scope: string;
  root: FolderNode;
  issues: AccountIssue[];
  /** True when a folder had more entries than one listing returns, or the folder limit was hit. */
  truncated: boolean;
};

type Account = Session & { id: string; label: string };

/** Folders listed at most at once, per export. TeraBox throttles bursts. */
const CONCURRENCY = 4;
/** A safety stop so one huge drive cannot keep a request running forever. */
export const MAX_FOLDERS = 5000;

function emptyNode(path: string): FolderNode {
  return {
    name: path === "/" ? "/" : path.slice(path.lastIndexOf("/") + 1),
    path,
    size: 0,
    fileCount: 0,
    folderCount: 0,
    folders: [],
    files: [],
  };
}

/**
 * Walks every folder under `dir` in the given accounts and returns one tree.
 * Across accounts, folders with the same path become one node; files keep the
 * label of the account that holds them.
 */
export async function walk(accounts: Account[], dir: string, scope: string): Promise<Tree> {
  const nodes = new Map<string, FolderNode>([[dir, emptyNode(dir)]]);
  const issues = new Map<string, AccountIssue>();
  let truncated = false;
  let visited = 0;

  // A queue of (account, folder) pairs, drained by a few workers.
  const queue: { account: Account; path: string }[] = accounts.map((account) => ({ account, path: dir }));

  async function worker() {
    for (let job = queue.shift(); job; job = queue.shift()) {
      if (issues.has(job.account.id)) continue;
      if (visited >= MAX_FOLDERS) {
        truncated = true;
        continue;
      }
      visited++;
      try {
        const listing = await listDir(job.account, job.path);
        truncated ||= listing.truncated;
        const node = nodes.get(job.path)!;
        for (const entry of listing.entries) {
          if (entry.isDir) {
            if (!nodes.has(entry.path)) {
              const child = emptyNode(entry.path);
              nodes.set(entry.path, child);
              node.folders.push(child);
            }
            queue.push({ account: job.account, path: entry.path });
          } else {
            node.files.push({ name: entry.name, size: entry.size, account: job.account.label });
          }
        }
      } catch (error) {
        if (error instanceof TeraboxError && error.notFound) continue;
        issues.set(job.account.id, toIssue(job.account.id, error));
      }
    }
  }

  // Workers stop when the queue is momentarily empty, so keep starting rounds until no work is left.
  while (queue.length > 0) {
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  }

  const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  function total(node: FolderNode): void {
    node.folders.sort((a, b) => byName.compare(a.name, b.name));
    node.files.sort((a, b) => byName.compare(a.name, b.name));
    node.size = node.files.reduce((sum, file) => sum + file.size, 0);
    node.fileCount = node.files.length;
    node.folderCount = node.folders.length;
    for (const child of node.folders) {
      total(child);
      node.size += child.size;
      node.fileCount += child.fileCount;
      node.folderCount += child.folderCount;
    }
  }
  const root = nodes.get(dir)!;
  total(root);

  return { generatedAt: new Date().toISOString(), scope, root, issues: [...issues.values()], truncated };
}
