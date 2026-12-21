import "server-only";

import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    InteractionContextType,
    MessageFlags,
    SlashCommandBuilder,
} from "discord.js";

import type {DiscordCommand} from "@/lib/discord/discord-command";

export const musicCommand: DiscordCommand = {
    definition: new SlashCommandBuilder()
        .setName("music")
        .setNameLocalizations({ko: "음악"})
        .setDescription("Open BOBO Music in your browser")
        .setDescriptionLocalizations({ko: "브라우저에서 BOBO Music을 엽니다"})
        .setContexts(InteractionContextType.Guild),

    async execute(interaction) {
        const button = new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel("BOBO Music 열기")
            .setURL("https://music.boboclan.win/api/discord/web/login");

        await interaction.reply({
            content: "Discord 음성 채널에 입장한 뒤 BOBO Music에서 같은 채널의 라디오를 들을 수 있어요.",
            components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)],
            flags: MessageFlags.Ephemeral,
        });
    },
};
