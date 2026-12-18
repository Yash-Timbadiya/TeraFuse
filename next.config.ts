import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keeps Next's dev badge off the sidebar footer.
  devIndicators: { position: "bottom-right" },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  headers() {
    return ["/api/:path*", "/dashboard", "/s", "/llm.txt", "/llms.txt"].map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
  },
};

export default nextConfig;
