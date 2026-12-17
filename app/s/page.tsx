import type { Metadata } from "next";
import { Shared } from "./shared";

export const metadata: Metadata = {
  title: "Shared with you",
  description: "A file or folder someone shared with you.",
  // The address of this page is the permission to read the files: not for search engines, not for other sites.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * Where a direct link opens. The page is the same for every link; what it
 * shows is decided by the part of the address after the #, which only the
 * browser sees. See lib/direct.ts.
 */
export default function SharedPage() {
  return <Shared />;
}
