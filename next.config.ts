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
  // Old addresses: the section used to be called Trades, and our crawler used
  // to send website owners to /how-we-verify.
  redirects: async () => [
    { source: "/trades/:path*", destination: "/career-training/:path*", permanent: true },
    { source: "/how-we-verify", destination: "/crawler", permanent: false },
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
