import "server-only";

import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    InteractionContextType,
    MessageFlags,
    SlashCommandBuilder,
    type ButtonInteraction,
    type ChatInputCommandInteraction,
} from "discord.js";

import type {DiscordCommand} from "@/lib/discord/discord-command";

type MusicInteraction = ChatInputCommandInteraction | ButtonInteraction;

async function requestRadioLink(interaction: MusicInteraction, channelId?: string) {
    const endpoint = process.env.PLAYGROUND_WEB_ISSUER_URL?.trim();
    const secret = process.env.PLAYGROUND_WEB_LINK_SECRET?.trim();
    if (!endpoint || !secret || secret.length < 32) return null;

    try {
        const response = await fetch(new URL("/api/discord/web/ticket", endpoint), {
            method: "POST",
            headers: {Authorization: `Bearer ${secret}`, "Content-Type": "application/json"},
            body: JSON.stringify({
                guildId: interaction.guildId,
                discordUserId: interaction.user.id,
                nickname: interaction.user.globalName || interaction.user.username,
                avatar: interaction.user.avatar,
                channelId,
            }),
            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) return null;
        const {url} = await response.json() as {url?: string};
        const link = typeof url === "string" ? URL.parse(url) : null;
        return link?.protocol === "https:" ? link.href : null;
    } catch {
        return null;
    }
}

export const radioAnnouncementButtonPattern = /^bobo-radio:(\d{17,20})$/;

export async function handleRadioAnnouncementButton(interaction: ButtonInteraction) {
    const channelId = interaction.customId.match(radioAnnouncementButtonPattern)?.[1];
    if (!channelId || channelId !== interaction.channelId ||
        interaction.guild?.voiceStates.cache.get(interaction.user.id)?.channelId !== channelId) {
        await interaction.reply({content: "방송이 열린 음성 채널에 먼저 입장해 주세요.", flags: MessageFlags.Ephemeral});
        return;
    }
    await replyWithRadioLink(interaction, channelId);
}

async function replyWithRadioLink(interaction: MusicInteraction, channelId?: string) {
    await interaction.deferReply({flags: MessageFlags.Ephemeral});
    const link = await requestRadioLink(interaction, channelId);
    if (!link && channelId) {
        await interaction.editReply({content: "방송 입장 링크를 발급하지 못했어요. 잠시 뒤 다시 눌러 주세요."});
        return;
    }
    const button = new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setLabel("BOBO Music 열기")
        .setURL(link ?? "https://music.boboclan.win/api/discord/web/login");
    await interaction.editReply({
        content: link
            ? "2분 안에 한 번 열 수 있는 링크예요. 같은 음성 채널의 라디오에 연결됩니다."
            : "일회용 링크를 발급하지 못했어요. 버튼을 누르면 Discord 로그인으로 연결돼요.",
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)],
    });
}

export const musicCommand: DiscordCommand = {
    definition: new SlashCommandBuilder()
        .setName("music")
        .setNameLocalizations({ko: "음악"})
        .setDescription("Open BOBO Music in your browser")
        .setDescriptionLocalizations({ko: "브라우저에서 BOBO Music을 엽니다"})
        .setContexts(InteractionContextType.Guild),

    execute: replyWithRadioLink,
};
