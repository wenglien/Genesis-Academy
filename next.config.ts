import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: { root: process.cwd() },
  // 建置快取曾讓正式站沿用舊的 globals.css；專案很小，每次完整建置即可。
  experimental: { turbopackFileSystemCacheForBuild: false },
};

export default nextConfig;
