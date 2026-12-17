import type { NextRequest } from "next/server";
import { need, withBook } from "@/lib/accounts";
import { cleanName, joinPath, normalizeDir } from "@/lib/paths";
import { readJson } from "@/lib/respond";
import { changeFile, listDir, makeDir, TeraboxError } from "@/lib/terabox";

function refuse(error: string, status = 400): Response {
  return Response.json({ error }, { status });
}

/**
 * Changes one file or folder in one account:
 *
 *   { op: "mkdir",  accountId, dir, name }
 *   { op: "rename", accountId, path, name }
 *   { op: "move" | "copy", accountId, path, dest }   dest is the folder it goes into
 *   { op: "delete", accountId, path }                 goes to the account's recycle bin
 */
export function POST(request: NextRequest) {
  return withBook(request, async (book) => {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const account = need(book, body.accountId);

    if (body.op === "mkdir") {
      const name = cleanName(body.name);
      if (!name) return refuse('A folder name cannot be empty or contain \\ / : * ? " < > |');
      const dir = normalizeDir(typeof body.dir === "string" ? body.dir : "/");
      // TeraBox does not refuse a taken name: it makes the folder under a different one. So look first.
      try {
        const taken = (await listDir(account, dir)).entries.some((entry) => entry.name.toLowerCase() === name.toLowerCase());
        if (taken) return refuse("Something with that name is already there.", 409);
      } catch (error) {
        // The parent is missing in this account (it exists in another one): TeraBox creates it along the way.
        if (!(error instanceof TeraboxError && error.notFound)) throw error;
      }
      const path = await makeDir(account, joinPath(dir, name));
      return Response.json({ path });
    }

    const path = normalizeDir(typeof body.path === "string" ? body.path : "/");
    if (path === "/") return refuse("Choose a file or folder first.");

    if (body.op === "rename") {
      const name = cleanName(body.name);
      if (!name) return refuse('A name cannot be empty or contain \\ / : * ? " < > |');
      await changeFile(account, { op: "rename", path, name });
    } else if (body.op === "move" || body.op === "copy") {
      if (typeof body.dest !== "string") return refuse("Choose the folder it should go to.");
      const dest = normalizeDir(body.dest);
      if (dest === path || dest.startsWith(`${path}/`)) return refuse("A folder cannot go inside itself.");
      await changeFile(account, { op: body.op, path, dest });
    } else if (body.op === "delete") {
      await changeFile(account, { op: "delete", path });
    } else {
      return refuse("Unknown change.");
    }
    return Response.json({ path });
  });
}
