import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { windowsFolderDialog } from "./windows-folder-dialog";

const run = promisify(execFile);
const TITLE = "Choose a download folder";
const macFolderDialog = [
  "on run args",
  "  try",
  "    activate",
  '    set picked to choose folder with prompt "Choose a download folder" default location (POSIX file (item 1 of args) as alias)',
  "    return POSIX path of picked",
  "  on error number -128",
  '    return ""',
  "  end try",
  "end run",
].flatMap((line) => ["-e", line]);

export class FolderPickerUnavailable extends Error {}

async function isDirectory(folder: string) {
  return (await stat(folder).catch(() => null))?.isDirectory() === true;
}

async function startingFolder(value: unknown) {
  if (typeof value === "string" && path.isAbsolute(value) && !value.includes("\0")) {
    const folder = path.normalize(value);
    // Do not resolve network or device paths supplied by the browser before the picker opens.
    if ((process.platform !== "win32" || /^[a-z]:\\/i.test(folder)) && await isDirectory(folder)) return folder;
  }
  const downloads = path.join(homedir(), "Downloads");
  return await isDirectory(downloads) ? downloads : homedir();
}

async function linuxDialog(start: string, signal: AbortSignal) {
  if (!process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
    throw new FolderPickerUnavailable("Open TeraFuse from a Linux desktop session to use Browse, or enter the folder path.");
  }

  const folder = start.endsWith("/") ? start : `${start}/`;
  const gtk = ["zenity", ["--file-selection", "--directory", `--title=${TITLE}`, `--filename=${folder}`]] as const;
  const kde = ["kdialog", ["--title", TITLE, "--getexistingdirectory", start]] as const;
  const tools = /kde|plasma/i.test(process.env.XDG_CURRENT_DESKTOP ?? "") ? [kde, gtk] : [gtk, kde];

  for (const [command, args] of tools) {
    try {
      const { stdout } = await run(command, [...args], { signal });
      return stdout.replace(/\r?\n$/, "");
    } catch (error) {
      const failure = error as NodeJS.ErrnoException & { stderr?: string };
      if (failure.code === "ENOENT") continue;
      if (signal.aborted) throw error;
      const desktopFailed = /cannot open display|could not connect to display|failed to (?:initialize|open)|platform plugin/i.test(failure.stderr ?? "");
      if (Number(failure.code) === 1 && !desktopFailed) return "";
      if (!desktopFailed) throw error;
    }
  }
  throw new FolderPickerUnavailable("A Linux folder picker is unavailable. Use Zenity or KDialog on your desktop, or enter the folder path.");
}

export async function pickDownloadFolder(value: unknown, signal: AbortSignal): Promise<string | null> {
  const start = await startingFolder(value);
  let selected: string;
  switch (process.platform) {
    case "win32": {
      const command = Buffer.from(windowsFolderDialog, "utf16le").toString("base64");
      const { stdout } = await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-STA", "-EncodedCommand", command], {
        env: { ...process.env, TERAFUSE_FOLDER_PICKER_START: start },
        signal,
        windowsHide: true,
      });
      selected = stdout;
      break;
    }
    case "darwin": {
      const { stdout } = await run("/usr/bin/osascript", [...macFolderDialog, start], { signal });
      selected = stdout.replace(/\r?\n$/, "");
      break;
    }
    case "linux":
      selected = await linuxDialog(start, signal);
      break;
    default:
      throw new FolderPickerUnavailable("Browse is available on Windows, macOS, and Linux. Enter the folder path to continue.");
  }
  if (!selected) return null;
  if (!path.isAbsolute(selected) || !await isDirectory(selected)) {
    throw new FolderPickerUnavailable("The selected folder could not be opened. Choose another folder or enter its full path.");
  }
  return path.normalize(selected);
}
