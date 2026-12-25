import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg", "an-array-of-english-words"],
  webpack: (config, { isServer }) => {
    if (isServer) {
      const existing = config.externals || [];
      config.externals = [
        ...(Array.isArray(existing) ? existing : [existing]),
        "node:sqlite",
      ];
    }
    return config;
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
