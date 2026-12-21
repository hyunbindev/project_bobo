import { discordLogger } from "@/lib/logger";
import { admitRadioListener } from "@/lib/music/radio-room-service";

export const runtime = "nodejs";

function reply(body: object, status = 200) {
    return Response.json(body, {status, headers: {"Cache-Control": "no-store"}});
}

export async function POST(request: Request) {
    if (request.headers.get("sec-fetch-site") === "cross-site") return reply({error: "허용되지 않은 방 요청이에요."}, 403);
    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) return reply({error: "Discord 인증이 필요해요."}, 401);
    const body = await request.json().catch(() => null);
    const instanceId: unknown = body?.instanceId;
    if (typeof instanceId !== "string" || !/^[\w-]{1,160}$/.test(instanceId)) {
        return reply({error: "Discord Activity 세션을 확인해 주세요."}, 400);
    }

    const appId = process.env.NEXT_PUBLIC_MUSIC_CLIENT_ID?.trim();
    const botToken = process.env.DISCORD_ACTIVITY_BOT_TOKEN?.trim() || process.env.MUSIC_BOT_TOKEN?.trim();
    if (!appId || !botToken) return reply({error: "방 확인에 필요한 Discord 봇 토큰이 설정되지 않았어요."}, 503);

    try {
        const authResponse = await fetch("https://discord.com/api/v10/oauth2/@me", {
            headers: {Authorization: authorization}, cache: "no-store", signal: AbortSignal.timeout(8000), redirect: "error",
        });
        if (!authResponse.ok) return reply({error: "Discord 인증을 확인하지 못했어요."}, authResponse.status === 401 ? 401 : 502);
        const auth = await authResponse.json() as {
            application?: {id: string};
            user?: {id: string; global_name?: string | null; username?: string};
        };
        const discordUserId = auth.user?.id;
        if (auth.application?.id !== appId || !discordUserId) return reply({error: "이 Activity에서 발급한 Discord 인증이 필요해요."}, 403);

        const instanceResponse = await fetch(`https://discord.com/api/v10/applications/${appId}/activity-instances/${encodeURIComponent(instanceId)}`, {
            headers: {Authorization: `Bot ${botToken}`}, cache: "no-store", signal: AbortSignal.timeout(8000), redirect: "error",
        });
        if (!instanceResponse.ok) {
            discordLogger.warn({event: "discord.radio_instance_lookup_failed", status: instanceResponse.status}, "라디오 Activity 세션 조회 실패");
            if (instanceResponse.status === 401 || instanceResponse.status === 403) {
                return reply({error: "Discord가 방 확인용 봇 토큰을 거부했어요. 같은 개발 앱의 DISCORD_ACTIVITY_BOT_TOKEN을 확인해 주세요."}, 503);
            }
            if (instanceResponse.status === 404) {
                return reply({error: "Discord에 활성 Activity 세션이 없어요. Activity를 닫았다가 다시 열어 주세요."}, 403);
            }
            return reply({error: "Discord에서 Activity 세션을 확인하지 못했어요."}, 502);
        }
        const instance = await instanceResponse.json() as {
            application_id: string;
            instance_id: string;
            users?: string[];
            location?: {channel_id?: string};
        };
        const channelId = instance.location?.channel_id;
        if (instance.application_id !== appId || instance.instance_id !== instanceId ||
            !instance.users?.includes(discordUserId) || !channelId || !/^\d{17,20}$/.test(channelId)) {
            return reply({error: "이 Activity에서 접속 중인 채널을 확인하지 못했어요."}, 403);
        }
        const displayName = auth.user?.global_name?.trim() || auth.user?.username?.trim();
        return reply({channelId, roomToken: admitRadioListener(channelId, discordUserId, displayName)});
    } catch {
        return reply({error: "Discord 방을 확인하는 중 연결에 실패했어요."}, 502);
    }
}
