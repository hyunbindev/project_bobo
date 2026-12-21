import {NextRequest, NextResponse} from "next/server";
import {upsertDiscordUser} from "@/lib/db/identity/user-repository";
import {discordLogger} from "@/lib/logger";
import {createWebSession, webCookieOptions, webRadioConfig, webSessionCookie, webSessionSeconds} from "@/lib/discord/web-radio-service";
import {consumeRadioTicket} from "@/lib/discord/web-radio-ticket";

export async function POST(request: NextRequest) {
    const headers = {"Cache-Control": "no-store"};
    const config = webRadioConfig();
    if (!config) return new Response(null, {status: 503, headers});
    if (request.headers.get("origin") !== config.callback.origin) {
        return new Response(null, {status: 403, headers});
    }
    const body = await request.json().catch(() => null);
    const identity = typeof body?.ticket === "string" ? consumeRadioTicket(body.ticket) : undefined;
    if (!identity) return new Response(null, {status: 410, headers});

    try {
        const user = await upsertDiscordUser(identity.discordUserId, identity.nickname);
        const token = createWebSession({user, avatar: identity.avatar}, request.cookies.get(webSessionCookie)?.value, identity.channelId);
        const response = new NextResponse(null, {status: 204, headers});
        response.cookies.set(webSessionCookie, token, {...webCookieOptions, maxAge: webSessionSeconds});
        return response;
    } catch {
        discordLogger.warn({event: "discord.web_radio_ticket_redeem_failed"}, "일회용 웹 라디오 입장 처리 실패");
        return new Response(null, {status: 503, headers});
    }
}
