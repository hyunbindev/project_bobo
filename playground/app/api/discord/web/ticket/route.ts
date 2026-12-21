import {timingSafeEqual} from "node:crypto";
import {webRadioConfig} from "@/lib/discord/web-radio-service";
import {issueRadioTicket} from "@/lib/discord/web-radio-ticket";

export async function POST(request: Request) {
    const headers = {"Cache-Control": "no-store"};
    const config = webRadioConfig();
    const secret = process.env.PLAYGROUND_WEB_LINK_SECRET?.trim();
    if (!config || !secret || secret.length < 32) return new Response(null, {status: 503, headers});

    const actual = Buffer.from(request.headers.get("authorization") ?? "");
    const expected = Buffer.from(`Bearer ${secret}`);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        return new Response(null, {status: 401, headers});
    }

    const body = await request.json().catch(() => null);
    const {guildId, discordUserId, nickname, avatar, channelId} = body ?? {};
    if (guildId !== config.guildId) return new Response(null, {status: 403, headers});
    if (typeof discordUserId !== "string" || !/^\d{17,20}$/.test(discordUserId) ||
        typeof nickname !== "string" || !nickname.trim() || nickname.length > 128 ||
        (avatar !== null && (typeof avatar !== "string" || !/^(?:a_)?[a-f0-9]{32}$/i.test(avatar))) ||
        (channelId !== undefined && (typeof channelId !== "string" || !/^\d{17,20}$/.test(channelId)))) {
        return new Response(null, {status: 400, headers});
    }

    const url = new URL("/", config.callback);
    url.hash = new URLSearchParams({radio_ticket: issueRadioTicket({discordUserId, nickname: nickname.trim(), avatar, channelId})}).toString();
    return Response.json({url: url.href}, {headers});
}
