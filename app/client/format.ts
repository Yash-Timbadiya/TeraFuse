import type { CSSProperties } from "react";

const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

/** 1024-based, to match the figures TeraBox itself shows. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const unit = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), UNITS.length - 1);
  const value = bytes / 1024 ** unit;
  const digits = unit === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${UNITS[unit]}`;
}

export function formatSpeed(bytesPerSecond: number): string {
  return `${formatBytes(bytesPerSecond)}/s`;
}

/** A rough time span for "how long is left": seconds, then minutes, then hours and minutes. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  if (seconds < 60) return `${Math.max(Math.round(seconds), 1)} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${Math.floor(minutes / 60)} h`;
}

const dayFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
const fullFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" });
const countFormat = new Intl.NumberFormat();

export function formatDay(unixSeconds: number): string {
  return unixSeconds ? dayFormat.format(unixSeconds * 1000) : "";
}

export function formatMoment(unixSeconds: number): string {
  return unixSeconds ? fullFormat.format(unixSeconds * 1000) : "Unknown";
}

export function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${countFormat.format(count)} ${count === 1 ? singular : plural}`;
}

/**
 * Account colours, taken from the blue and green palettes: [light theme, dark theme].
 * Order alternates blue and green so neighbouring accounts never look alike.
 */
const ACCOUNT_COLORS: [string, string][] = [
  ["#072ac8", "#6cabfd"], // french blue
  ["#38b000", "#77ff38"], // bright fern
  ["#00b4d8", "#4ee1ff"], // turquoise surf
  ["#008000", "#66ff66"], // green
  ["#0508ae", "#5f61fa"], // deep twilight
  ["#70e000", "#a9ff54"], // radioactive grass
  ["#0096c7", "#44d0ff"], // blue green
  ["#9ef01a", "#c5f675"], // slime lime
];

export function tint(color: number): CSSProperties {
  const [light, dark] = ACCOUNT_COLORS[color % ACCOUNT_COLORS.length];
  return { "--acct": `light-dark(${light}, ${dark})` } as CSSProperties;
}

export type Kind = "folder" | "video" | "image" | "audio" | "archive" | "document" | "file";

const KINDS: Record<Exclude<Kind, "folder" | "file">, string[]> = {
  video: ["mp4", "mkv", "avi", "mov", "wmv", "flv", "webm", "m4v", "ts", "3gp", "mpg", "mpeg"],
  image: ["jpg", "jpeg", "png", "gif", "webp", "bmp", "heic", "svg", "tif", "tiff", "avif"],
  audio: ["mp3", "wav", "flac", "aac", "ogg", "m4a", "wma", "opus"],
  archive: ["zip", "rar", "7z", "tar", "gz", "bz2", "xz", "iso"],
  document: ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md", "csv", "rtf", "epub"],
};

const KIND_BY_EXTENSION = new Map<string, Kind>(
  Object.entries(KINDS).flatMap(([kind, extensions]) => extensions.map((ext) => [ext, kind as Kind] as const)),
);

export function kindOf(name: string, isDir: boolean): Kind {
  if (isDir) return "folder";
  const extension = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  return KIND_BY_EXTENSION.get(extension) ?? "file";
}

/** How a browser can show a file in place: in a player, as a picture, or as a page of its own. */
export type Viewer = "video" | "audio" | "image" | "page";

// The same kinds the server sends for viewing rather than saving (lib/downloads/serve.ts), less the ones few browsers play.
const VIEWERS: Record<Viewer, string[]> = {
  video: ["mp4", "m4v", "webm", "mov"],
  audio: ["mp3", "m4a", "aac", "flac", "wav", "ogg", "opus"],
  image: ["jpg", "jpeg", "png", "gif", "webp", "avif", "bmp"],
  page: ["pdf", "txt", "log", "md", "csv", "json", "srt", "vtt"],
};

const VIEWER_BY_EXTENSION = new Map<string, Viewer>(
  Object.entries(VIEWERS).flatMap(([viewer, extensions]) => extensions.map((ext) => [ext, viewer as Viewer] as const)),
);

export function viewerFor(name: string): Viewer | undefined {
  return VIEWER_BY_EXTENSION.get(name.slice(name.lastIndexOf(".") + 1).toLowerCase());
}

export const KIND_LABELS: Record<Kind, string> = {
  folder: "Folder",
  video: "Video",
  image: "Image",
  audio: "Audio",
  archive: "Archive",
  document: "Document",
  file: "Other",
};

export function formatShare(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  const share = (part / whole) * 100;
  return share > 0 && share < 1 ? "<1%" : `${Math.round(share)}%`;
}

export function initials(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/** File-type colours, the same as `[data-kind]` in app/globals.css: [light theme, dark theme]. */
export const KIND_COLORS: Record<Kind, [string, string]> = {
  folder: ["#072ac8", "#6cabfd"],
  video: ["#0077b6", "#3bbaff"],
  image: ["#00b4d8", "#4ee1ff"],
  audio: ["#48cae4", "#92dfef"],
  archive: ["#38b000", "#70e000"],
  document: ["#9ef01a", "#c5f675"],
  file: ["#a1a1aa", "#52525b"],
};
