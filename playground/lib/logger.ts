import pino from "pino";

const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  timestamp: pino.stdTimeFunctions.isoTime,
  base: {
    service: "bobo-playground",
    environment: process.env.NODE_ENV ?? "development",
  },
  redact: [
    "authorization", "headers.authorization", "req.headers.authorization",
    "token", "access_token", "refresh_token", "client_secret",
    "*.token", "*.access_token", "*.refresh_token", "*.client_secret",
    "env.DISCORD_ACTIVITY_CLIENT_SECRET", "env.DISCORD_ACTIVITY_BOT_TOKEN", "env.MUSIC_BOT_TOKEN", "env.PLAYGROUND_DATABASE_URL",
  ],
});

function categoryLogger(category: "web" | "discord", enabled: string | undefined) {
  const disabled = ["false", "0", "off", "no"].includes(enabled?.trim().toLowerCase() ?? "");
  return logger.child({ logCategory: category }, { level: disabled ? "silent" : logger.level });
}

export const webLogger = categoryLogger("web", process.env.LOG_WEB_ENABLED);
export const discordLogger = categoryLogger("discord", process.env.LOG_DISCORD_ENABLED);
