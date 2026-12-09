import type { Metadata } from "next";
import { HubLoader } from "../hub-loader";

export const metadata: Metadata = {
  title: "Dashboard",
  // The app itself holds private files. It is never for search engines.
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <HubLoader />;
}
