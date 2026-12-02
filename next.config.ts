import type { NextConfig } from "next";

const BACKEND_ORIGIN =
  process.env.BACKEND_API_URL?.replace(/\/api\/v1\/?$/, "") ||
  (process.env.NODE_ENV === "production" ? "" : "http://127.0.0.1:8000");

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true,
  async rewrites() {
    if (!BACKEND_ORIGIN) {
      return [];
    }
    return [
      {
        source: "/api/v1/:path*/",
        destination: `${BACKEND_ORIGIN}/api/v1/:path*/`,
      },
      {
        source: "/api/v1/:path*",
        destination: `${BACKEND_ORIGIN}/api/v1/:path*/`,
      },
    ];
  },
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
