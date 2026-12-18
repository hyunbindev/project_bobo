import "server-only";

import type {GuildMember, VoiceState} from "discord.js";

import {collectVoiceDiscordAccount, hasDiscordRegistration} from "@/lib/discord-accounts/repository";
import {discordLogger} from "@/lib/logger";

const pendingMembers = new Set<string>();
const DISPLAY_NAME_PATTERN = /^\s*([가-힣A-Za-z]+)\s*(\d{2})\s*\/\s*([A-Za-z0-9_-]+)\s*$/;

function parseVoiceProfile(displayName: string) {
    const match = displayName.match(DISPLAY_NAME_PATTERN);
    if (!match) return;

    const [, name, birthYearSuffix, nickname] = match;
    const yearSuffix = Number.parseInt(birthYearSuffix, 10);
    const birthYear = yearSuffix > 50 ? 1900 + yearSuffix : 2000 + yearSuffix;
    if (birthYear > new Date().getFullYear() || name.length > 30 || nickname.length > 64) return;

    return {name, birthYear, nickname, platform: "kakao" as const};
}

/** Discord 계정을 수집하고 유효한 표시 이름이 있으면 클랜원과 연결한다. */
export async function handleVoiceStateUpdate(oldState: VoiceState, newState: VoiceState) {
    if (!newState.channelId || oldState.channelId === newState.channelId) return;

    const identity = {discordGuildId: newState.guild.id, discordUserId: newState.id};
    const key = `${identity.discordGuildId}:${identity.discordUserId}`;
    if (pendingMembers.has(key)) return;
    pendingMembers.add(key);

    try {
        const member: GuildMember = newState.member ?? await newState.guild.members.fetch(newState.id);

        if (member.user.bot || await hasDiscordRegistration(identity)) return;

        const account = await collectVoiceDiscordAccount({
            ...identity,
            discordUsername: member.user.username,
            discordDisplayName: member.displayName,
            profile: parseVoiceProfile(member.displayName),
        });
        if (!account) return;

        discordLogger.info({event: "discord.voice_member_collected", ...identity, linked: account.playerId !== null},
            "Collected Discord member from voice activity");

    } catch (error) {
        const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
        discordLogger.warn({
            event: "discord.voice_member_collection_failed", ...identity,
            code: typeof code === "number" || typeof code === "string" ? code : undefined,
        }, "Could not collect Discord member from voice activity");
    } finally {
        pendingMembers.delete(key);
    }
}
