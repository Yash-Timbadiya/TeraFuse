import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { HOSTED } from "@/lib/config";

export const alt = "TeraFuse: every TeraBox account in one drive, with fast downloads";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The card shown when a link to the site is shared: the mark, the claim, and the measured figures. */
export default async function Image() {
  const mark = await readFile(join(process.cwd(), "app/icon.svg"), "base64");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          color: "#fafafa",
          backgroundColor: "#0a0a0a",
          backgroundImage: "radial-gradient(900px 420px at 50% 115%, rgba(35,129,252,0.45), rgba(10,10,10,0))",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 700 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/svg+xml;base64,${mark}`} width={64} height={64} alt="" />
          TeraFuse
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 700, lineHeight: 1.05, letterSpacing: -3 }}>Every TeraBox account, one fast drive</div>
          <div style={{ display: "flex", fontSize: 32, color: "#a1a1aa" }}>
            {HOSTED ? "Free and open source. No sign-up, nothing to install." : "Free, open source, runs on your computer"}
          </div>
        </div>
        {HOSTED ? (
          // The measured figures are from a local install, so a hosted site does not lead with them.
          <div style={{ display: "flex", fontSize: 28, color: "#a1a1aa" }}>Browse, upload, share and download from one place</div>
        ) : (
          <div style={{ display: "flex", gap: 56, fontSize: 28, color: "#a1a1aa" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
              <span style={{ fontSize: 48, fontWeight: 700, color: "#38b000" }}>9 MB/s</span> over 16 connections
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
              <span style={{ fontSize: 48, fontWeight: 700, color: "#fafafa" }}>647 MB</span> in 71 seconds
            </div>
          </div>
        )}
      </div>
    ),
    size,
  );
}
