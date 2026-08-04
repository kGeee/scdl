import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  output: "standalone",
  // Docker image builds skip the type-check pass and cap build workers
  // (they OOM in small build VMs); run `pnpm build` locally to validate
  // types before shipping.
  typescript: { ignoreBuildErrors: process.env.SKIP_TYPECHECK === "1" },
  experimental: process.env.NEXT_BUILD_CPUS
    ? { cpus: Number(process.env.NEXT_BUILD_CPUS) }
    : {},
  allowedDevOrigins: ["scdl.dev"],
  turbopack: {
    root: path.resolve(__dirname),
  },
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
