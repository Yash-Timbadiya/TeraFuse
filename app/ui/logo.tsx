import type { SVGProps } from "react";

/**
 * The TeraFuse mark: a T and an F drawn as one glyph, in three pieces leaning at
 * 45 degrees. It takes the current text colour; the brand's orange is the
 * `brand` token in app/globals.css. The same shape is in app/icon.svg and docs/.
 */
export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 65.19 40" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M36.2 0.84Q37.04 0 38.22 0L64 0Q65.19 0 64.35 0.84L53.43 11.75Q52.59 12.59 51.41 12.59L25.63 12.59Q24.44 12.59 25.28 11.75ZM25.38 14.62Q26.22 13.78 27.41 13.78L39.11 13.78Q40.3 13.78 39.46 14.62L14.91 39.16Q14.07 40 12.89 40L1.19 40Q0 40 0.84 39.16ZM37.98 17.88Q38.81 17.04 40 17.04L49.19 17.04Q50.37 17.04 49.53 17.88L39.36 28.05Q38.52 28.89 37.33 28.89L28.15 28.89Q26.96 28.89 27.8 28.05Z" />
    </svg>
  );
}
