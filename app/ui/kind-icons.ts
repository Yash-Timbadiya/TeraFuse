import { File, FileArchive, FileText, Film, Folder, Image as ImageIcon, Music, type LucideIcon } from "lucide-react";
import type { Kind } from "../client/format";

/** The icon for each kind of file. On its own so the public share page can use it without the file table. */
export const KIND_ICONS: Record<Kind, LucideIcon> = {
  folder: Folder,
  video: Film,
  image: ImageIcon,
  audio: Music,
  archive: FileArchive,
  document: FileText,
  file: File,
};
