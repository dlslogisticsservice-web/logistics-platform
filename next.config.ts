import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.8.101"],
  // Turbopack resolver alias (Next.js 16 default bundler)
  turbopack: {
    resolveAlias: {
      // Map the committed generated Prisma client (with WASM engine)
      "@prisma-generated/client": "./prisma/generated/client/index.js",
    },
  },
  // Webpack alias for `next build` (production, non-turbo builds)
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@prisma-generated/client": path.resolve(
        process.cwd(),
        "prisma/generated/client/index.js"
      ),
    };
    return config;
  },
};

export default nextConfig;
