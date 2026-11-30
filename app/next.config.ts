import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // This folder sits inside a parent repository that has its own lockfile.
  turbopack: { root: path.resolve(".") },
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
