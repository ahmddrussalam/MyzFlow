import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page in MyzFlow shows live, per-store financial data, so pages render
  // per request. Cache Components is left off on purpose: a stale balance is a bug.
  cacheComponents: false,
  // PGlite loads its own WASM/data files at runtime and must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
