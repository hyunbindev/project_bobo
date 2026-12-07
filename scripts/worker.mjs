import { registerHooks } from "node:module";

// The standalone Node entry point never bundles these modules for a browser.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return nextResolve(new URL("./worker-server-only.cjs", import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { logger } = await import("../lib/logger.ts");
const syncEnabled = Boolean(process.env.PUBG_API_KEY?.trim());
const discordEnabled = Boolean(process.env.DISCORD_BOT_TOKEN?.trim());

if (!syncEnabled && !discordEnabled) {
  logger.info({ event: "worker.disabled" }, "Worker features have no credentials");
} else {
  const { pool } = await import("../lib/db/index.ts");
  const { stopDiscordBot } = await import("../lib/discord/runtime/discord-client.ts");
  let schedule;
  let activeSync;
  let stopping = false;

  async function shutdown(signal) {
    if (stopping) return;
    stopping = true;
    logger.info({ event: "worker.stopping", signal }, "Stopping background worker");
    await schedule?.destroy();
    await activeSync;
    await stopDiscordBot(signal);
    await pool.end();
  }

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      void shutdown(signal).catch((err) => {
        logger.error({ err, event: "worker.shutdown_failed" }, "Worker shutdown failed");
        process.exitCode = 1;
      });
    });
  }

  const [
    { bootstrapDiscord },
    { default: syncMatches },
    { default: scheduleMatchSync },
  ] = await Promise.all([
    import("../lib/discord/bootstrap.ts"),
    import("../lib/sync/match/match-sync-job.ts"),
    import("../lib/sync/scheduler.ts"),
  ]);

  function runMatchSync() {
    if (stopping || activeSync) return;
    activeSync = syncMatches().finally(() => {
      activeSync = undefined;
    });
    return activeSync;
  }

  if (!stopping) {
    logger.info({ event: "worker.started", syncEnabled, discordEnabled }, "Background worker started");
    if (discordEnabled) void bootstrapDiscord();
    if (syncEnabled) {
      schedule = scheduleMatchSync(runMatchSync);
      void runMatchSync();
    }
  }
}
