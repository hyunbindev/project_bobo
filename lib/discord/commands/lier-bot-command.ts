import "server-only";

import type { DiscordCommand } from "@/lib/discord/discord-command";
import {
    EmbedBuilder,
    SlashCommandBuilder,
} from "discord.js";

export const lierBotCommand: DiscordCommand = {
    definition: new SlashCommandBuilder()
        .setName("lier-bot")
        .setNameLocalization("ko", "구라봇")
        .setDescription("Give a random verdict on a statement")
        .setDescriptionLocalizations({ ko : "구라인지 아닌지를 판별합니다." })
        .addUserOption((option) =>
            option
                .setName("target-member")
                .setNameLocalization("ko", "대상")
                .setDescription("Mention target member")
                .setDescriptionLocalizations({ ko : "대상을 언급해주세요"})
                .setRequired(true)
        )
        .addStringOption((option) =>
            option
                .setName("statement")
                .setNameLocalization("ko", "문장")
                .setDescription("Enter the statement to check")
                .setDescriptionLocalizations({ko : "구라인지 체크할 문장을 입력해주세요."})
                .setMaxLength(900)
                .setRequired(true)
        ),

    async execute(interaction) {
        const isTruth = Math.random() < 0.85;

        const target = interaction.options.getUser("target-member", true);
        const statement = interaction.options.getString("statement", true);

        const embed = new EmbedBuilder()
            .setTitle("구라봇 판별결과")
            .addFields({
                name: "판별할 발언",
                value: `“${statement}”\n — <@${target.id}> —`,
            }, {
                name: "클릭해서 결과를 확인하세요.",
                value: isTruth ? "||** 삐빅… 진실입니다! **||" : "||** 삐빅… 거짓입니다! **||",
            })
            .setFooter({text: "최첨단 AI 구라 판별기 보보봇"});

        await interaction.reply({embeds: [embed]});
    }
};
