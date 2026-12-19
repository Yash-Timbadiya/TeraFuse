import type { Metadata } from "next";
import { HubLoader } from "../hub-loader";

export const metadata: Metadata = {
  title: "Downloads",
  robots: { index: false, follow: false },
};

export default function DownloadsPage() {
  return <HubLoader downloadsPage />;
}
