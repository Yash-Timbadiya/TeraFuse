import type { Kind } from "../client/format";

const PATHS: Record<Kind, string> = {
  folder: "M2.5 5.5a1.5 1.5 0 0 1 1.5-1.5h3.4l1.6 1.8H16a1.5 1.5 0 0 1 1.5 1.5v6.2A1.5 1.5 0 0 1 16 15H4a1.5 1.5 0 0 1-1.5-1.5z",
  video: "M3.5 5h9a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM13.5 8.6l4-2.2v7.2l-4-2.2",
  image: "M3.5 4h13a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM2.8 13.2l4-3.8 3.4 3 2.6-2.2 4.4 3.6M13 7.6h.01",
  audio: "M7.5 14.5V5l8-1.5V13M7.5 14.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM15.5 13a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  archive: "M4 3.5h12a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4.500a1 1 0 0 1 1-1zM10 3.5v2M10 7v2M8.800 11h2.400v2.600H8.800z",
  document: "M5.5 2.5h6l4 4v10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM11.500 2.500v4h4M7.500 10.500h5M7.500 13.500h5",
  file: "M5.5 2.5h6l4 4v10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM11.500 2.500v4h4",
};

export function KindIcon({ kind }: { kind: Kind }) {
  return (
    <svg
      className="kind-icon"
      data-kind={kind}
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill={kind === "folder" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[kind]} />
    </svg>
  );
}

/** Three offset slabs: several accounts stacked into one drive. */
export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
      <rect x="2" y="3" width="19" height="6" rx="1.500" style={{ fill: "var(--mark-1)" }} />
      <rect x="7" y="11" width="19" height="6" rx="1.500" style={{ fill: "var(--mark-2)" }} />
      <rect x="2" y="19" width="19" height="6" rx="1.500" style={{ fill: "var(--mark-3)" }} />
    </svg>
  );
}
