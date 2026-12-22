import "server-only";

import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    InteractionContextType,
    MessageFlags,
    SlashCommandBuilder,
    type ButtonInteraction,
} from "discord.js";

import type {DiscordCommand} from "@/lib/discord/discord-command";

const launchButtonId = "bobo-radio:activity";
const webButtonId = "bobo-radio:web";

async function requestRadioLink(interaction: ButtonInteraction, channelId?: string) {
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

export const musicButtonPattern = /^bobo-radio:(activity|web|\d{17,20})$/;

export async function handleMusicButton(interaction: ButtonInteraction) {
    const selection = interaction.customId.match(musicButtonPattern)?.[1];
    const voiceChannelId = interaction.guild?.voiceStates.cache.get(interaction.user.id)?.channelId;
    if (interaction.customId === launchButtonId) {
        if (!voiceChannelId || interaction.channelId !== voiceChannelId) {
            await interaction.reply({
                content: voiceChannelId
                    ? `같은 라디오방에서 Activity를 열려면 <#${voiceChannelId}>의 채팅에서 /music을 실행해 주세요.`
                    : "음성 채널에 입장한 뒤 해당 채널의 채팅에서 /music을 실행해 주세요.",
                flags: MessageFlags.Ephemeral,
            });
            return;
        }
        await interaction.launchActivity();
        return;
    }
    if (interaction.customId === webButtonId) {
        await replyWithRadioLink(interaction);
        return;
    }
    const channelId = selection;
    if (!channelId || channelId !== interaction.channelId ||
        voiceChannelId !== channelId) {
        await interaction.reply({content: "방송이 열린 음성 채널에 먼저 입장해 주세요.", flags: MessageFlags.Ephemeral});
        return;
    }
    await replyWithRadioLink(interaction, channelId);
}

async function replyWithRadioLink(interaction: ButtonInteraction, channelId?: string) {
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
        .setDescription("Open BOBO Music in Discord or your browser")
        .setDescriptionLocalizations({ko: "Discord나 브라우저에서 BOBO Music을 엽니다"})
        .setContexts(InteractionContextType.Guild),

    async execute(interaction) {
        const activity = new ButtonBuilder()
            .setCustomId(launchButtonId)
            .setStyle(ButtonStyle.Primary)
            .setLabel("Discord에서 실행");
        const web = new ButtonBuilder()
            .setCustomId(webButtonId)
            .setStyle(ButtonStyle.Secondary)
            .setLabel("웹 라디오 열기");
        await interaction.reply({
            content: "BOBO Music을 어디에서 열까요?",
            components: [new ActionRowBuilder<ButtonBuilder>().addComponents(activity, web)],
            flags: MessageFlags.Ephemeral,
        });
    },
};
