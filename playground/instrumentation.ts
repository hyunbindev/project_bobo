export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.MUSIC_BOT_TOKEN?.trim()) {
    const { connect } = await import("./lib/discord/client");
    await connect(process.env.MUSIC_BOT_TOKEN.trim());
  }
}
