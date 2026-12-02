import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keeps Next's dev badge off the sidebar footer.
  devIndicators: { position: "bottom-right" },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
};

export default nextConfig;
