import type { NextConfig } from "next";

const DEFAULT_BACKEND_ORIGIN =
  process.env.NODE_ENV === "production"
    ? "https://vault-backend-347487092835.us-central1.run.app"
    : "http://127.0.0.1:8000";

const BACKEND_ORIGIN =
  process.env.BACKEND_API_URL?.replace(/\/api\/v1\/?$/, "") ||
  DEFAULT_BACKEND_ORIGIN;

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true,
  async rewrites() {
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
