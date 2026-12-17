/** Turns a `dir` query value into a clean absolute path: no empty, `.` or `..` parts. */
export function normalizeDir(input: string | null): string {
  const parts = (input ?? "/").split("/").filter((part) => part && part !== "." && part !== "..");
  return `/${parts.join("/")}`;
}

/** A file or folder name as TeraBox takes it: one path part, nothing that would point elsewhere. Null when it is not one. */
export function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  if (!name || name.length > 255 || name === "." || name === ".." || /[\\/:*?"<>|\u0000-\u001f]/.test(name)) return null;
  return name;
}

export function joinPath(dir: string, name: string): string {
  return `${dir === "/" ? "" : dir}/${name}`;
}
