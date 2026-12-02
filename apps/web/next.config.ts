import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config as loadDotenv } from "dotenv";
import type { NextConfig } from "next";

// Local dev: reuse the monorepo-root .env. On Vercel, env vars come from project settings.
const rootEnv = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnv)) loadDotenv({ path: rootEnv, quiet: true });

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@job95/core", "@job95/db", "@job95/bot"],
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "www.google.com", pathname: "/s2/favicons/**" }],
  },
};

export default nextConfig;
