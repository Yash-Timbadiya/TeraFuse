import { FolderPickerUnavailable, pickDownloadFolder } from "@/lib/downloads/folder-picker";
import { guardLocal } from "@/lib/guard";
import { readJson } from "@/lib/respond";

let picking = false;

/** Opens a single native folder picker on the machine running TeraFuse. */
export async function POST(request: Request) {
  const blocked = guardLocal(request);
  if (blocked) return blocked;
  const body = await readJson(request);
  if (body instanceof Response) return body;
  if (picking) return Response.json({ error: "The folder picker is already open." }, { status: 409 });

  picking = true;
  try {
    const folder = await pickDownloadFolder(body.folder, request.signal);
    return Response.json({ folder });
  } catch (error) {
    const message = error instanceof FolderPickerUnavailable
      ? error.message
      : "The system folder picker could not open. Enter the full folder path instead.";
    return Response.json({ error: message }, { status: 503 });
  } finally {
    picking = false;
  }
}
