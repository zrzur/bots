import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from "@zrzur/sdk/bot";

import { LANGUAGES, commandTexts } from "./texts.mjs";

/** Sets the English description and the translations of a command or an option */
function describe(builder, key) {
  const { en, ...others } = commandTexts[key];
  return builder.setDescription(en).setDescriptionLocalizations(others);
}

export const commands = [
  describe(new SlashCommandBuilder().setName("help"), "help"),

  describe(new SlashCommandBuilder().setName("ticket"), "ticket")
    .addSubcommand((s) => describe(s.setName("open"), "ticketOpen"))
    .addSubcommand((s) => describe(s.setName("close"), "ticketClose")),

  describe(new SlashCommandBuilder().setName("my-data"), "myData"),

  // Hidden from people without Manage Server. The bot checks it again on every use.
  describe(new SlashCommandBuilder().setName("ticket-settings"), "settings")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      describe(s.setName("setup"), "settingsSetup")
        .addChannelOption((o) =>
          describe(o.setName("channel"), "optionChannel")
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true),
        )
        .addRoleOption((o) => describe(o.setName("role"), "optionRole").setRequired(true))
        .addStringOption((o) =>
          describe(o.setName("language"), "optionLanguage")
            .setRequired(true)
            .addChoices(...Object.entries(LANGUAGES).map(([value, name]) => ({ name, value }))),
        )
        .addIntegerOption((o) =>
          describe(o.setName("keep-days"), "optionDays").setMinValue(1).setMaxValue(90),
        ),
    )
    .addSubcommand((s) => describe(s.setName("show"), "settingsShow")),
];
