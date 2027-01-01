import {Client, GatewayIntentBits} from "discord.js";
import {discordLogger} from "@/lib/logger";

const state = globalThis as typeof globalThis & {
    playgroundBot?: Client;
    playgroundLogin?: Promise<void>;
};

export function connect(token: string) {
    if (!state.playgroundLogin) {
        const bot = new Client({
            intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
        });
        state.playgroundBot = bot;
        state.playgroundLogin = bot.login(token).then(() => {
            discordLogger.info({event: "discord.login_succeeded"}, "Playground Discord 봇 연결 완료");
            const close = () => void bot.destroy();
            process.once("SIGTERM", close);
            process.once("SIGINT", close);
        }).catch(async () => {
            state.playgroundLogin = undefined;
            state.playgroundBot = undefined;
            await bot.destroy();
            discordLogger.error({event: "discord.login_failed"}, "Playground Discord 봇 로그인 실패");
        });
    }
    return state.playgroundLogin;
}

export function discordStatus() {
    if (!process.env.MUSIC_BOT_TOKEN?.trim()) return "disabled";
    if (!state.playgroundBot) return "offline";
    return state.playgroundBot.isReady() ? "ready" : "connecting";
}
