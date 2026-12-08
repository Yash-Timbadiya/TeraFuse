import os from "node:os";
import path from "node:path";

/**
 * The two places on disk the app writes to. Each can be moved with an
 * environment variable (see .env.example); a relative value starts at the
 * app's own folder.
 */
function resolved(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed ? path.resolve(/* turbopackIgnore: true */ process.cwd(), trimmed) : fallback;
}

/** Holds accounts.json (live session cookies) and downloads.json. */
export const DATA_DIR = resolved(
  process.env.TERAFUSE_DATA_DIR,
  path.join(/* turbopackIgnore: true */ process.cwd(), "data"),
);

/** Where downloads are saved until a folder is set on the Downloads page. */
export const DEFAULT_DOWNLOAD_DIR = resolved(
  process.env.TERAFUSE_DOWNLOAD_DIR,
  path.join(os.homedir(), "Downloads", "TeraFuse"),
);
