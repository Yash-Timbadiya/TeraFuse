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

/** One hue per palette slot; the lightness and chroma come from CSS so both themes work. */
const HUES = [262, 155, 75, 335, 205, 300, 115, 20];

export function tint(color: number): CSSProperties {
  return { "--h": HUES[color % HUES.length] } as CSSProperties;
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
