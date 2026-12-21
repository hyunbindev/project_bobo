import {upsertDiscordUser} from "@/lib/db/identity/user-repository";
import {discordLogger} from "@/lib/logger";

type AuthFailure = "invalid_code" | "discord_unavailable" | "playground_unavailable";

function failure(reason: AuthFailure, message: string) {
    return {ok: false as const, reason, message};
}

export async function authenticateActivity(code: string, web?: {redirectUri: string; verifier: string}) {
    const clientId = process.env.NEXT_PUBLIC_MUSIC_CLIENT_ID?.trim();
    const clientSecret = process.env.DISCORD_ACTIVITY_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
        return failure("playground_unavailable", "Discord Activity OAuth 환경 변수를 확인해 주세요.");
    }
    if (!process.env.PLAYGROUND_DATABASE_URL?.trim()) {
        return failure("playground_unavailable", "Playground 데이터베이스 연결 설정을 확인해 주세요.");
    }

    let accessToken: string;
    let discordUserId: string;
    let nickname: string;
    let avatar: string | null = null;
    try {
        const response = await fetch("https://discord.com/api/oauth2/token", {
            method: "POST",
            body: new URLSearchParams({
                client_id: clientId,
                client_secret: clientSecret,
                grant_type: "authorization_code",
                code,
                ...(web && {redirect_uri: web.redirectUri, code_verifier: web.verifier}),
            }),
            cache: "no-store",
            signal: AbortSignal.timeout(10000),
            redirect: "error",
        });
        if (!response.ok) {
            discordLogger.warn({
                event: "discord.activity_token_exchange_rejected",
                status: response.status
            }, "Discord 토큰 교환 거부");
            return failure(response.status === 400 ? "invalid_code" : "discord_unavailable", "Discord에서 인증 코드 교환을 거부했어요.");
        }

        const token: unknown = await response.json();
        if (typeof token !== "object" || token === null || !("access_token" in token) ||
            typeof token.access_token !== "string" || !token.access_token) {
            return failure("discord_unavailable", "Discord 액세스 토큰을 받지 못했어요.");
        }
        accessToken = token.access_token;
        const profile = await fetch("https://discord.com/api/v10/users/@me", {
            headers: {Authorization: `Bearer ${accessToken}`},
            cache: "no-store",
            signal: AbortSignal.timeout(10000),
            redirect: "error",
        });
        if (!profile.ok) {
            discordLogger.warn({
                event: "discord.activity_profile_failed",
                status: profile.status
            }, "Discord 본인 계정 확인 실패");
            return failure("discord_unavailable", "Discord 계정을 확인하지 못했어요.");
        }
        const discordUser: unknown = await profile.json();
        if (typeof discordUser !== "object" || discordUser === null || !("id" in discordUser) ||
            typeof discordUser.id !== "string" || !/^\d{17,20}$/.test(discordUser.id)) {
            return failure("discord_unavailable", "Discord 계정 ID를 확인하지 못했어요.");
        }
        discordUserId = discordUser.id;
        if ("avatar" in discordUser && typeof discordUser.avatar === "string" &&
            /^(?:a_)?[a-f0-9]{32}$/i.test(discordUser.avatar)) avatar = discordUser.avatar;
        const displayName = "global_name" in discordUser && typeof discordUser.global_name === "string"
            ? discordUser.global_name.trim() : "";
        const username = "username" in discordUser && typeof discordUser.username === "string"
            ? discordUser.username.trim() : "";
        nickname = displayName || username;
        if (!nickname) return failure("discord_unavailable", "Discord 표시 이름을 확인하지 못했어요.");
    } catch {
        discordLogger.warn({event: "discord.activity_oauth_request_failed"}, "Discord OAuth 서버 연결 실패");
        return failure("discord_unavailable", "Discord 인증 서버에 연결하지 못했어요.");
    }

    try {
        const user = await upsertDiscordUser(discordUserId, nickname);
        discordLogger.info({event: "discord.activity_account_saved"}, "Playground 계정 등록 또는 갱신 완료");
        return {ok: true as const, accessToken, user, avatar};
    } catch (error) {
        const details = error instanceof Error && "cause" in error ? error.cause : error;
        const code = typeof details === "object" && details !== null && "code" in details ? details.code : undefined;
        discordLogger.warn({
            event: "discord.activity_account_save_failed",
            code: typeof code === "string" ? code : undefined,
        }, "Playground 계정 등록 또는 갱신 실패");
        return failure("playground_unavailable", "Playground 계정을 등록하거나 갱신하지 못했어요.");
    }
}
