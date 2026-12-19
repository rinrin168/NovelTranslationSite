import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is private and per-request, so caching and prefetching of dynamic data stay off.
  reactCompiler: true,
  transpilePackages: ["@nt/shared", "@nt/db", "@nt/translate", "@nt/extract"],
  serverExternalPackages: ["pg-boss", "postgres", "jsdom", "cedict-json"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // Belt and braces with the noindex meta tag: keep every page out of search engines.
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
