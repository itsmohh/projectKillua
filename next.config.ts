import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Browsers normally tell the next page the full address you came from,
  // including filters like your age. Share only the site's name.
  headers: async () => [
    {
      source: "/:path*",
      headers: [{ key: "Referrer-Policy", value: "strict-origin" }],
    },
  ],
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
