/** Turns a `dir` query value into a clean absolute path: no empty, `.` or `..` parts. */
export function normalizeDir(input: string | null): string {
  const parts = (input ?? "/").split("/").filter((part) => part && part !== "." && part !== "..");
  return `/${parts.join("/")}`;
}
