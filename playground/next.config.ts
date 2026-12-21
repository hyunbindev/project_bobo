import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
  serverExternalPackages: ["discord.js", "@discordjs/voice", "pino"],
  logging: {
    browserToTerminal: "warn",
    incomingRequests: { ignore: [/\/api\/music\/room\/audio\?/] },
  },
  images: {
    remotePatterns: [
      new URL("https://cdn.discordapp.com/avatars/*/*.png?size=64"),
      new URL("https://cdn.discordapp.com/embed/avatars/*.png"),
    ],
  },
};

export default config;
