import type { SVGProps } from "react";

/**
 * The TeraFuse mark: a T and an F drawn as one glyph, in three leaning pieces.
 * It takes the current text colour. The same shape is in app/icon.svg and docs/.
 */
export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M19.95 7.91L61 7.91L54.75 20.4L13.71 20.4ZM19.51 23.08L33.78 23.08L17.28 56.09L3 56.09ZM34.23 27.54L47.62 27.54L41.82 39.14L28.43 39.14Z" />
    </svg>
  );
}
