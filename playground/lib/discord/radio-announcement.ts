import {randomUUID} from "node:crypto";
import {discordLogger} from "@/lib/logger";
import type {RadioRoomState} from "@/lib/music/radio-room-types";

export type RadioAnnouncement = {
    messageId?: string;
    nonce?: string;
    excluded?: boolean;
    running?: boolean;
    desired?: {body: string; ended: boolean};
    published?: string;
};

function announcementBody(room: RadioRoomState, ended: boolean) {
    const {playback, participants} = room;
    const host = participants.find(({id}) => id === room.hostUserId)?.name;
    const title = ended ? "BOBO 음악 방송 종료" : "BOBO 음악 방송";
    const description = ended
        ? "이 음성 채널에서 새 방송을 열 수 있어요."
        : `${host ? `DJ ${host} · ` : ""}청취자 ${participants.length}명`;
    const status = playback?.preparationId ? "음원 준비 중" : playback?.startedAt != null ? "지금 재생 중" : "일시정지";
    const track = playback?.track;
    const webButton = {type: 2, style: ended ? 1 : 2, custom_id: `bobo-radio:${room.channelId}`,
        label: ended ? "방송방 열기" : "웹으로 참여"};
    return JSON.stringify({
        allowed_mentions: {parse: []},
        embeds: [{
            title, description,
            fields: !ended && track
                ? [{name: status, value: [track.title || track.videoId, track.subtitle].filter(Boolean).join(" — ").slice(0, 500)}]
                : !ended ? [{name: "재생 상태", value: "곡을 기다리는 중"}] : [],
            thumbnail: !ended && track ? {url: `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`} : undefined,
        }],
        components: [{
            type: 1,
            components: ended ? [webButton] : [
                {type: 2, style: 1, custom_id: "bobo-radio:activity", label: "Discord에서 참여"},
                webButton,
            ],
        }],
    });
}

export function syncRadioAnnouncement(announcement: RadioAnnouncement, room: RadioRoomState, ended = false) {
    const guildId = process.env.PLAYGROUND_WEB_GUILD_ID?.trim();
    const botToken = process.env.DISCORD_ACTIVITY_BOT_TOKEN?.trim() || process.env.MUSIC_BOT_TOKEN?.trim();
    const secret = process.env.PLAYGROUND_WEB_LINK_SECRET?.trim();
    if (!guildId || !botToken || !secret || secret.length < 32 || announcement.excluded ||
        (ended && !announcement.messageId && !announcement.running)) return;
    announcement.desired = {body: announcementBody(room, ended), ended};
    if (!announcement.running) void publish(announcement, room.channelId, guildId, botToken);
}

async function publish(announcement: RadioAnnouncement, channelId: string, guildId: string, botToken: string) {
    const endpoint = `https://discord.com/api/v10/channels/${channelId}`;
    const headers = {Authorization: `Bot ${botToken}`, "Content-Type": "application/json"};
    announcement.running = true;
    try {
        while (announcement.desired) {
            const {body, ended} = announcement.desired;
            announcement.desired = undefined;
            if (body === announcement.published || (ended && !announcement.messageId)) continue;
            const request = {headers, signal: AbortSignal.timeout(8000), redirect: "error" as const, cache: "no-store" as const};
            if (!announcement.messageId && !announcement.nonce) {
                const response = await fetch(endpoint, request);
                if (!response.ok) throw new Error(`channel lookup returned ${response.status}`);
                const channel = await response.json() as {guild_id?: string; type?: number};
                if (channel.guild_id !== guildId || (channel.type !== 2 && channel.type !== 13)) {
                    announcement.excluded = true;
                    return;
                }
                announcement.nonce = randomUUID().replaceAll("-", "").slice(0, 24);
            }

            const id = announcement.messageId;
            const response = await fetch(`${endpoint}/messages${id ? `/${id}` : ""}`, {
                ...request, signal: AbortSignal.timeout(8000), method: id ? "PATCH" : "POST",
                body: id ? body : JSON.stringify({...JSON.parse(body), nonce: announcement.nonce, enforce_nonce: true}),
            });
            if (!response.ok) throw new Error(`announcement write returned ${response.status}`);
            if (!id) {
                const message = await response.json() as {id?: string};
                if (!message.id || !/^\d{17,20}$/.test(message.id)) throw new Error("announcement response has no ID");
                announcement.messageId = message.id;
            }
            announcement.published = body;
        }
    } catch (error) {
        discordLogger.warn({event: "discord.radio_announcement_failed", channelId,
            reason: error instanceof Error ? error.message : undefined}, "음악 방송 공지를 갱신하지 못했습니다.");
        // A failed post must not interrupt the room's audio or reconnect loop.
    } finally {
        announcement.running = false;
        if (announcement.desired && !announcement.excluded) void publish(announcement, channelId, guildId, botToken);
    }
}
