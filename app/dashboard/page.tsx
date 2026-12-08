import type { Metadata } from "next";
import { HubLoader } from "../hub-loader";

export const metadata: Metadata = {
  title: "Dashboard · TeraFuse",
};

export default function DashboardPage() {
  return <HubLoader />;
}
