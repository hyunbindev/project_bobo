import {randomUUID} from "node:crypto";
import type {authenticateActivity} from "./activity-auth-service";
import {discordLogger} from "@/lib/logger";
import {admitRadioListener} from "@/lib/music/radio-room-service";

export const webSessionCookie = "bobo_web_radio";
export const webOAuthCookie = "bobo_web_oauth";
export const webCookieOptions = {httpOnly: true, secure: true, sameSite: "lax", path: "/"} as const;
export const webSessionSeconds = 4 * 60 * 60;

type Identity = Pick<Extract<Awaited<ReturnType<typeof authenticateActivity>>, {ok: true}>, "user" | "avatar">;
type WebSession = Identity & {expiresAt: number; expectedChannelId?: string};
const store = globalThis as typeof globalThis & {playgroundWebSessions?: Map<string, WebSession>};
const sessions = store.playgroundWebSessions ??= new Map<string, WebSession>();

export function webRadioConfig() {
    const clientId = process.env.NEXT_PUBLIC_MUSIC_CLIENT_ID?.trim();
    const guildId = process.env.PLAYGROUND_WEB_GUILD_ID?.trim();
    const botToken = process.env.DISCORD_ACTIVITY_BOT_TOKEN?.trim() || process.env.MUSIC_BOT_TOKEN?.trim();
    const redirectUri = process.env.PLAYGROUND_WEB_REDIRECT_URI?.trim();
    if (!clientId || !guildId || !/^\d{17,20}$/.test(guildId) || !botToken ||
        !redirectUri || !process.env.DISCORD_ACTIVITY_CLIENT_SECRET?.trim()) return null;
    const callback = URL.parse(redirectUri);
    if (!callback || callback.protocol !== "https:" || callback.username || callback.password ||
        callback.pathname !== "/api/discord/web/callback" || callback.search || callback.hash) return null;
    return {clientId, guildId, botToken, callback};
}

export function createWebSession({user, avatar}: Identity, previousToken?: string, expectedChannelId?: string) {
    const now = Date.now();
    if (previousToken) sessions.delete(previousToken);
    for (const [token, session] of sessions) {
        if (session.expiresAt <= now) sessions.delete(token);
    }
    const token = randomUUID();
    sessions.set(token, {user, avatar, expectedChannelId, expiresAt: now + webSessionSeconds * 1000});
    return token;
}

export function getWebSession(token?: string) {
    const session = token ? sessions.get(token) : undefined;
    return session && session.expiresAt > Date.now() ? session : undefined;
}

export async function joinWebRadio(session: WebSession, config: NonNullable<ReturnType<typeof webRadioConfig>>) {
    const {user, avatar} = session;
    const name = user.nickname || "Discord 사용자";
    const profile = {
        id: user.discordUserId,
        name,
        avatarUrl: avatar
            ? `https://cdn.discordapp.com/avatars/${user.discordUserId}/${avatar}.png?size=64`
            : `https://cdn.discordapp.com/embed/avatars/${(BigInt(user.discordUserId) >> 22n) % 6n}.png`,
    };
    const signedIn = {user, profile};

    try {
        const response = await fetch(`https://discord.com/api/v10/guilds/${config.guildId}/voice-states/${user.discordUserId}`, {
            headers: {Authorization: `Bot ${config.botToken}`},
            cache: "no-store", signal: AbortSignal.timeout(8000), redirect: "error",
        });

        if (response.status === 404) return {...signedIn, error: "클랜 Discord 음성 채널에 입장한 뒤 다시 연결해 주세요."};

        if (!response.ok) {
            discordLogger.warn({event: "discord.web_voice_lookup_failed", status: response.status}, "웹 라디오 음성 채널 조회 실패");
            return {...signedIn, error: "음성 채널을 확인하지 못했어요. 잠시 뒤 다시 연결해 주세요."};
        }

        const {channel_id: channelId, user_id: userId} = await response.json() as {channel_id?: string; user_id?: string};
        if (userId !== user.discordUserId || !channelId || !/^\d{17,20}$/.test(channelId)) {
            return {...signedIn, error: "클랜 Discord 음성 채널에 입장한 뒤 다시 연결해 주세요."};
        }

        if (session.expectedChannelId && channelId !== session.expectedChannelId) {
            return {...signedIn, error: "방송이 열린 음성 채널에 입장한 뒤 다시 연결해 주세요."};
        }

        delete session.expectedChannelId;
        return {...signedIn, radio: {channelId, roomToken: admitRadioListener(channelId, userId, name, profile.avatarUrl)}};
    } catch {
        discordLogger.warn({event: "discord.web_voice_lookup_failed"}, "웹 라디오 음성 채널 조회 실패");
        return {...signedIn, error: "Discord 연결이 지연되고 있어요. 잠시 뒤 다시 연결해 주세요."};
    }
}
