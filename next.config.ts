import type { NextConfig } from "next";

const devOrigin = process.env.NEXT_DEV_ALLOWED_ORIGIN?.trim();

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/recap/2026": ["./app/recap/2026/battles.sql", "./app/recap/2026/weekly-growth.sql"],
  },
  allowedDevOrigins: process.env.NODE_ENV === "development" && devOrigin ? [devOrigin] : [],
  // discord.js는 Node.js Gateway 런타임 패키지이므로 Next 서버 번들에 포함하지 않는다.
  serverExternalPackages: ["discord.js", "@discordjs/ws", "zlib-sync"],
};

export default nextConfig;
