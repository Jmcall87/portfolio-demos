import type { NextConfig } from "next";

const previewHost = process.env.PREVIEW_HOST;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Native + worker-based packages must stay outside the server bundle.
  serverExternalPackages: ["better-sqlite3", "unpdf"],
  // The chat preview proxies through a host that differs from the forwarded
  // host, so server actions need to know the browser-facing origin in dev.
  allowedDevOrigins: previewHost ? [previewHost] : undefined,
  experimental: previewHost
    ? {
        serverActions: {
          allowedOrigins: [previewHost],
        },
      }
    : undefined,
};

export default nextConfig;
