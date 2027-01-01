// Everything the bot does with tickets.
import { randomBytes } from "node:crypto";

import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  UserSelectMenuBuilder,
  ChannelType,
  Events,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits as P,
  TextInputStyle,
  channelMention,
  roleMention,
  userMention,
} from "@zrzur/sdk/bot";

import { freshMember, learnRoles } from "../../core/index.mjs";
import { permissionNames } from "../../core/common.mjs";
import { fill } from "../../core/text.mjs";
import { signOf, withSigns, withSignsAll } from "../../core/emoji.mjs";
import { clean, oneLine, quote } from "./safe.mjs";
import { LANGUAGES, languageOf, t } from "./texts.mjs";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const TICKETS_PER_DAY = 3; // per person and server
const TICKETS_PER_SERVER = 50; // a Zrzur server holds 200 channels
const KEEP_DAYS = 14;

// What the bot needs on the whole server
const NEEDED = ["ViewChannel", "SendMessages", "ReadMessageHistory", "ManageChannels", "ManagePermissions"];
const TALK = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory];

const ephemeral = MessageFlags.Ephemeral;
const isGone = (error) => ["UnknownChannel", "UnknownServer", "NotFound"].includes(error?.code);
const row = (...buttons) => new ActionRowBuilder().addComponents(...buttons);
const button = (id, label, style) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);

const COLOR = 0xe0195f;
/** The frame around every message of a ticket, with its buttons inside */
function card(text, rows = [], { thumb, parts = [], color = COLOR } = {}) {
  [text, ...parts] = withSignsAll([text, ...parts]);
  const box = new ContainerBuilder().setAccentColor(color);
  if (thumb) box.addSectionComponents((s) => s.addTextDisplayComponents((d) => d.setContent(text)).setThumbnailAccessory((m) => m.setURL(thumb)));
  else box.addTextDisplayComponents((d) => d.setContent(text));
  for (const part of parts) box.addSeparatorComponents((s) => s.setDivider(true)).addTextDisplayComponents((d) => d.setContent(part));
  if (rows.length) box.addSeparatorComponents((s) => s.setDivider(false)).addActionRowComponents(...rows);
  return { components: [box] };
}

export function installTickets(client, store) {
  const recent = new Map(); // "server:person" → times of the last tickets, for the daily limit

  // ---------------------------------------------------------------- answers

  const say = (i, key, values) => {
    const language = languageOf(i.locale);
    return t(language, key, Array.isArray(values?.list) ? { list: values.list.map((p) => (permissionNames[p] ? fill(permissionNames[p], language) : p)).join(", ") } : values);
  };

  /** A private answer, also when the interaction was deferred before */
  const answer = (i, text, components = []) => {
    const content = withSigns(text);
    return i.deferred || i.replied
      ? i.editReply({ content, components })
      : i.reply({ content, components, flags: ephemeral });
  };

  // ------------------------------------------------------------ permissions

  const isManager = (i) => i.memberPermissions?.has(P.ManageGuild) ?? false;
  const isStaff = (i, settings) => isManager(i) || i.member.roles.cache.has(settings.support_role_id);

  // Zrzur gives a bot a role of its own, which no person can get. The API marks it with its bot's id.
  const isMyRole = (role) => role.raw.owner === client.user.id;

  /** Roles that see every channel because of the server's role settings (administrators always do) */
  const openRoles = (guild, supportRole) =>
    [...guild.roles.cache.values()].filter(
      (role) =>
        role.id !== guild.id &&
        role.id !== supportRole.id &&
        !isMyRole(role) &&
        role.permissions.has(P.ViewChannel, false) &&
        !role.permissions.has(P.Administrator),
    );

  /** Why private tickets can't work in this server now: [text key, values], or null */
  async function problemWith(guild, supportRoleId) {
    const me = guild.members.me ?? (await guild.members.fetchMe());
    const missing = me.permissions.missing(NEEDED);
    if (missing.length) return ["missingPermissions", { list: missing }];

    const supportRole = guild.roles.cache.get(supportRoleId);
    if (!supportRole || supportRole.id === guild.id) return ["roleMissing"];
    if (me.roles.highest.comparePositionTo(supportRole) <= 0) return ["roleTooHigh"];

    // A role below the support role gets an explicit "no" on each ticket. For a role above it
    // that would also lock out support people who have it, so the server has to decide.
    // The role of another bot holds no people: it only has to be below this bot's role.
    const above = openRoles(guild, supportRole).filter(
      (role) => role.comparePositionTo(role.raw.owner ? me.roles.highest : supportRole) >= 0,
    );
    if (above.length) return ["roleSeesAll", { list: above.slice(0, 10).map((r) => roleMention(r.id)).join(", ") }];
    return null;
  }

  // ---------------------------------------------------------------- opening

  /** Everything that stops a person from opening a ticket, without a request: [key, values] or null */
  function whyNot(i, settings) {
    if (!settings) return ["notSetUp"];
    const open = store.openOf(i.guildId, i.user.id);
    if (open) return open.channel_id ? ["alreadyOpen", { channel: channelMention(open.channel_id) }] : ["beingMade"];
    if (store.counts(i.guildId).total >= TICKETS_PER_SERVER) return ["serverFull"];
    const times = (recent.get(`${i.guildId}:${i.user.id}`) ?? []).filter((time) => time > Date.now() - DAY);
    if (times.length >= TICKETS_PER_DAY) return ["tooMany"];
    return null;
  }

  async function showForm(i) {
    const no = whyNot(i, store.settings(i.guildId));
    if (no) return answer(i, say(i, ...no));
    await i.showModal(
      new ModalBuilder()
        .setCustomId("ticket:form")
        .setTitle(say(i, "formTitle"))
        .addLabelComponents(
          new LabelBuilder()
            .setLabel(say(i, "formSubject"))
            .setTextInputComponent((input) =>
              input.setCustomId("subject").setStyle(TextInputStyle.Short).setMinLength(3).setMaxLength(80),
            ),
          new LabelBuilder()
            .setLabel(say(i, "formDetails"))
            .setDescription(say(i, "formWarning"))
            .setTextInputComponent((input) =>
              input.setCustomId("details").setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(1000),
            ),
        ),
    );
  }

  /** Nobody but the support role, administrators and the two members may see the channel */
  async function assertPrivate(channel, guild, supportRoleId) {
    await channel.fetch();
    for (const role of guild.roles.cache.values()) {
      if (role.id === supportRoleId || isMyRole(role) || role.permissions.has(P.Administrator)) continue;
      if (channel.permissionsFor(role)?.has(P.ViewChannel))
        throw new Error("a role that should not see the ticket can see it");
    }
  }

  /** Deletes the channel that a failed or interrupted attempt left behind */
  async function removeLeftover(guild, ref) {
    const topicEnd = `#${ref}`;
    for (const channel of guild.channels.cache.values())
      if (channel.type === ChannelType.GuildText && channel.topic?.endsWith(topicEnd))
        await channel.delete("Ticket could not be made");
  }

  async function createTicket(i) {
    const subject = oneLine(i.fields.getTextInputValue("subject"));
    const details = clean(i.fields.getTextInputValue("details"));
    if (subject.length < 3 || details.length < 10) return answer(i, say(i, "tooShort"));

    const settings = store.settings(i.guildId);
    const no = whyNot(i, settings);
    if (no) return answer(i, say(i, ...no));

    // From here to reserve() nothing waits, so two forms at once can't make two tickets.
    const { guild, user } = i;
    const ref = randomBytes(8).toString("hex");
    const number = store.reserve(guild.id, user.id, ref);

    try {
      await i.deferReply({ flags: ephemeral });

      const problem = await problemWith(guild, settings.support_role_id);
      if (problem) {
        console.error(`[tickets] server ${guild.id} can't open tickets: ${problem[0]}`);
        store.remove(guild.id, number);
        return await answer(i, say(i, "needsRepair"));
      }

      const supportRole = guild.roles.cache.get(settings.support_role_id);
      // Zrzur lets nobody set permissions of the owner or of people above. They see the channel by themselves, or it is not made.
      const above = user.id === guild.ownerId || guild.members.me.roles.highest.comparePositionTo(i.member.roles.highest) <= 0;
      const channel = await guild.channels.create({
        name: `ticket-${String(number).padStart(4, "0")}`,
        type: ChannelType.GuildText,
        topic: `Ticket ${number} #${ref}`,
        permissionOverwrites: [
          { id: client.user.id, allow: [...TALK, P.ManageChannels] },
          ...(above ? [] : [{ id: user.id, allow: TALK }]),
          { id: supportRole.id, allow: TALK },
          ...openRoles(guild, supportRole).map((role) => ({ id: role.id, deny: [P.ViewChannel] })),
          { id: guild.id, deny: [P.ViewChannel] },
        ],
      });
      await assertPrivate(channel, guild, supportRole.id);
      if (above && !channel.permissionsFor(i.member)?.has(TALK)) throw new Error("the person could not see the ticket");
      store.setChannel(guild.id, number, channel.id);

      // Only now, when the channel is private, the person's words go into it.
      const language = settings.language;
      const me = guild.members.me;
      const ping = channel.permissionsFor(me)?.has(P.MentionRoles) ? `${roleMention(supportRole.id)} ` : "";
      await channel.send({
        content: `${ping}${userMention(user.id)}`,
        ...card(`### 🎫 ${number}\n${t(language, "welcome", { user: userMention(user.id) })}`, [
          row(
            button(`ticket:claim:${number}`, t(language, "claimButton"), ButtonStyle.Primary).setEmoji(signOf("🙋")),
            button(`ticket:add:${number}`, t(language, "addButton"), ButtonStyle.Secondary).setEmoji(signOf("👥")),
            button(`ticket:close:${number}`, t(language, "closeButton"), ButtonStyle.Danger).setEmoji(signOf("🔒")),
          ),
        ], { thumb: user.displayAvatarURL(), parts: [`**${t(language, "subject")}** ${subject}\n${quote(details, 1400)}`] }),
      });

      const key = `${guild.id}:${user.id}`;
      recent.set(key, [...(recent.get(key) ?? []), Date.now()].slice(-TICKETS_PER_DAY));
      await answer(i, say(i, "opened", { channel: channelMention(channel.id) })).catch(() => {});
    } catch (error) {
      // The row stays when the channel could not be deleted: the next start tries again.
      await removeLeftover(guild, ref);
      store.remove(guild.id, number);
      throw error;
    }
  }

  // ------------------------------------------------- claim, close, reopen, delete

  /** The ticket of this channel, or null after a private answer that says why not */
  async function ticketHere(i, number) {
    const ticket = i.channelId ? store.byChannel(i.channelId) : undefined;
    const settings = ticket && store.settings(ticket.guild_id);
    if (!settings || ticket.guild_id !== i.guildId || (number !== undefined && ticket.number !== number)) {
      await answer(i, say(i, "notATicket"));
      return null;
    }
    return { ticket, settings, staff: isStaff(i, settings), owner: ticket.owner_id === i.user.id };
  }

  async function claim(i, here) {
    if (!here.staff) return answer(i, say(i, "staffOnly"));
    if (here.ticket.claimed_by === i.user.id && here.ticket.status === "open") { // pressed again: somebody else may take it
      store.unclaim(i.channelId);
      return i.reply(card(`↩️ ${t(here.settings.language, "released", { user: userMention(i.user.id) })}`, [], { color: 0x6d718c }));
    }
    if (!store.claim(i.channelId, i.user.id)) return answer(i, say(i, "alreadyClaimed"));
    try {
      await i.reply(card(`🙋 ${t(here.settings.language, "claimed", { user: userMention(i.user.id) })}`, [], { color: 0xe0195f }));
    } catch (error) {
      store.unclaim(i.channelId);
      throw error;
    }
  }

  async function askClose(i, here) {
    if (!here.staff && !here.owner) return answer(i, say(i, "notAllowed"));
    if (here.ticket.status !== "open") return answer(i, say(i, "alreadyClosed"));
    return answer(i, say(i, "closeAsk"), [
      row(button(`ticket:close-yes:${here.ticket.number}`, say(i, "closeYes"), ButtonStyle.Danger)),
    ]);
  }

  /** The person who asked can still read, but write only while the ticket is open */
  async function setOwnerWriting(channel, ownerId, writing) {
    const pair = writing
      ? { allow: TALK }
      : { allow: [P.ViewChannel, P.ReadMessageHistory], deny: [P.SendMessages] };
    try {
      await channel.permissionOverwrites.create(ownerId, pair, { type: 1 });
    } catch (error) {
      if (!isGone(error) && error?.code !== "NotElevated") throw error; // has left the server, or stands above the bot
    }
  }

  /** The person who asked, and everybody who was added later */
  async function setAllWriting(channel, ownerId, writing) {
    const added = [...channel.permissionOverwrites.cache.values()].filter((p) => p.type === 1 && p.id !== client.user.id).map((p) => p.id);
    for (const id of new Set([ownerId, ...added])) await setOwnerWriting(channel, id, writing);
  }

  async function close(i, here) {
    const { ticket, settings } = here;
    if (!here.staff && !here.owner) return answer(i, say(i, "notAllowed"));
    if (!store.close(i.channelId)) return answer(i, say(i, "alreadyClosed"));
    try {
      await i.deferUpdate();
      await setAllWriting(i.channel, ticket.owner_id, false);
      const language = settings.language;
      const end = Math.floor((Date.now() + settings.keep_days * DAY) / 1000);
      await i.channel.send(card(`🔒 ${t(language, "closed", { user: userMention(i.user.id), when: `<t:${end}:R>` })}`, [
        row(
          button(`ticket:reopen:${ticket.number}`, t(language, "reopenButton"), ButtonStyle.Primary).setEmoji(signOf("🔓")),
          button(`ticket:delete:${ticket.number}`, t(language, "deleteButton"), ButtonStyle.Danger).setEmoji(signOf("🗑️")),
        ),
      ], { color: 0x6d718c }));
    } catch (error) {
      store.reopen(i.channelId);
      await setAllWriting(i.channel, ticket.owner_id, true).catch(() => {});
      throw error;
    }
    await answer(i, say(i, "closeDone"));
  }

  async function reopen(i, here) {
    const { ticket, settings } = here;
    if (!here.staff) return answer(i, say(i, "staffOnly"));
    if (ticket.status !== "closed") return answer(i, say(i, "isOpen"));
    if (store.openOf(ticket.guild_id, ticket.owner_id)) return answer(i, say(i, "hasAnother"));
    store.reopen(i.channelId);
    try {
      await i.deferReply({ flags: ephemeral });
      await setAllWriting(i.channel, ticket.owner_id, true);
      await i.channel.send(card(`🔓 ${t(settings.language, "reopened", { user: userMention(i.user.id) })}`, [
        row(button(`ticket:close:${ticket.number}`, t(settings.language, "closeButton"), ButtonStyle.Danger).setEmoji(signOf("🔒"))),
      ]));
    } catch (error) {
      store.close(i.channelId);
      throw error;
    }
    await answer(i, say(i, "isOpen"));
  }

  async function askDelete(i, here) {
    if (!here.staff) return answer(i, say(i, "staffOnly"));
    if (here.ticket.status !== "closed") return answer(i, say(i, "closeFirst"));
    return answer(i, say(i, "deleteAsk"), [
      row(button(`ticket:delete-yes:${here.ticket.number}`, say(i, "deleteYes"), ButtonStyle.Danger)),
    ]);
  }

  /** Deletes the channel with its messages, then what the bot knows about it */
  async function deleteTicket(ticket, reason) {
    if (ticket.channel_id) {
      try {
        const channel = await client.channels.fetch(ticket.channel_id);
        await channel.delete(reason);
      } catch (error) {
        if (!isGone(error)) throw error;
      }
    }
    store.remove(ticket.guild_id, ticket.number);
  }

  async function remove(i, here) {
    if (!here.staff) return answer(i, say(i, "staffOnly"));
    if (here.ticket.status !== "closed") return answer(i, say(i, "closeFirst"));
    await i.deferUpdate();
    await answer(i, say(i, "deleting")); // before the channel, and with it this answer, is gone
    await deleteTicket(here.ticket, `Ticket ${here.ticket.number} deleted by the support team`);
  }

  /** The support team lets one more member read and write here */
  async function askAdd(i, here) {
    if (!here.staff) return answer(i, say(i, "staffOnly"));
    return answer(i, say(i, "addAsk"), [row(new UserSelectMenuBuilder().setCustomId(`ticket:add-yes:${here.ticket.number}`))]);
  }
  async function add(i, here) {
    if (!here.staff) return answer(i, say(i, "staffOnly"));
    if (here.ticket.status !== "open") return answer(i, say(i, "alreadyClosed"));
    const id = i.values?.[0];
    await i.deferUpdate();
    const member = id && (await freshMember(i.guild, id).catch((error) => { if (isGone(error)) return null; throw error; }));
    if (!member || member.user.bot || id === here.ticket.owner_id) return answer(i, say(i, "addNot"));
    await i.channel.permissionOverwrites.create(id, { allow: TALK }, { type: 1 });
    await i.channel.send({ content: userMention(id), ...card(`👥 ${t(here.settings.language, "added", { user: userMention(id) })}`) });
    return answer(i, say(i, "addDone"));
  }

  const actions = {
    add: askAdd,
    "add-yes": add,
    claim,
    close: askClose,
    "close-yes": close,
    reopen,
    delete: askDelete,
    "delete-yes": remove,
  };

  // --------------------------------------------------------------- settings

  async function setup(i) {
    const channel = i.options.getChannel("channel", true);
    const role = i.options.getRole("role", true);
    const language = i.options.getString("language", true);
    const keepDays = i.options.getInteger("keep-days") ?? store.settings(i.guildId)?.keep_days ?? KEEP_DAYS;
    if (!Object.hasOwn(LANGUAGES, language) || !Number.isInteger(keepDays) || keepDays < 1 || keepDays > 90)
      return answer(i, say(i, "wentWrong"));

    await i.deferReply({ flags: ephemeral });
    const { guild } = i;
    const post = [P.ViewChannel, P.SendMessages];
    const panel = guild.channels.cache.get(channel.id);
    if (panel?.type !== ChannelType.GuildText) return answer(i, say(i, "wrongChannel"));
    if (!panel.permissionsFor(i.member)?.has(post)) return answer(i, say(i, "youCantPost"));
    const problem = await problemWith(guild, role.id);
    if (problem) return answer(i, say(i, ...problem));
    if (!panel.permissionsFor(guild.members.me)?.has(post)) return answer(i, say(i, "botCantPost"));

    const old = store.settings(guild.id);
    const message = await panel.send(
      card(`## 🎫 ${guild.name.replace(/[\\*_~`|>#[\]<@]/g, "")}\n${t(language, "panel")}`, [row(button("ticket:open", t(language, "openButton"), ButtonStyle.Primary).setEmoji(signOf("✉️")))], { thumb: guild.iconURL() ?? client.user.displayAvatarURL() }),
    );
    store.saveSettings({
      guildId: guild.id,
      panelChannelId: panel.id,
      panelMessageId: message.id,
      supportRoleId: role.id,
      language,
      keepDays,
    });
    if (old) await client.messages.delete(old.panel_channel_id, old.panel_message_id).catch(() => {});
    await answer(i, say(i, "setupDone", { channel: channelMention(panel.id), role: roleMention(role.id) }));
  }

  async function showSettings(i) {
    const settings = store.settings(i.guildId);
    if (!settings) return answer(i, say(i, "notSetUp"));
    await i.deferReply({ flags: ephemeral });
    const problem = await problemWith(i.guild, settings.support_role_id);
    const { total, open } = store.counts(i.guildId);
    const text = say(i, "settings", {
      channel: channelMention(settings.panel_channel_id),
      role: roleMention(settings.support_role_id),
      language: LANGUAGES[settings.language],
      days: settings.keep_days,
      open,
      closed: total - open,
    });
    await answer(i, `${text}\n\n${problem ? `⚠️ ${say(i, ...problem)}` : `✅ ${say(i, "allGood")}`}`);
  }

  // ------------------------------------------------------------ a person's data

  async function myData(i) {
    const count = store.ofPerson(i.user.id).length;
    return answer(i, say(i, "data", { count }), [
      row(button("data:delete", say(i, "dataButton"), ButtonStyle.Danger)),
    ]);
  }

  async function deleteData(i) {
    await i.deferReply({ flags: ephemeral });
    let failed = 0;
    for (const ticket of store.ofPerson(i.user.id)) {
      if (!ticket.channel_id) continue; // being made at this moment
      try {
        await deleteTicket(ticket, `Ticket ${ticket.number} deleted at the person's request`);
      } catch (error) {
        failed++;
        console.error("[tickets] could not delete a ticket:", error.message);
      }
    }
    store.forgetClaims(i.user.id);
    // in its own channel the answer goes away with the ticket
    await answer(i, say(i, failed ? "dataPartly" : "dataDone")).catch(() => {});
  }

  // ---------------------------------------------------------------- routing

  async function onCommand(i) {
    const name = i.commandName;
    if (name === "help") {
      const settings = i.guild && store.settings(i.guildId);
      const parts = [say(i, "help")];
      if (settings && isStaff(i, settings)) parts.push(say(i, "helpStaff"));
      if (i.guild && isManager(i)) parts.push(say(i, "helpManager"));
      return answer(i, parts.join("\n\n"));
    }
    if (name === "my-data") return myData(i);
    if (!i.guild) return answer(i, say(i, "serverOnly"));

    if (name === "ticket") {
      if (i.options.getSubcommand() === "open") return showForm(i);
      const here = await ticketHere(i);
      return here && askClose(i, here);
    }
    if (name === "ticket-settings") {
      if (!isManager(i)) return answer(i, say(i, "managerOnly"));
      return i.options.getSubcommand() === "setup" ? setup(i) : showSettings(i);
    }
  }

  async function onButton(i) {
    if (i.customId === "data:delete") return deleteData(i);
    if (!i.guild) return answer(i, say(i, "serverOnly"));
    if (i.customId === "ticket:open") return showForm(i);
    const match = /^ticket:([a-z-]+):(\d{1,9})$/.exec(i.customId);
    if (!match || !Object.hasOwn(actions, match[1])) return answer(i, say(i, "notATicket"));
    const here = await ticketHere(i, Number(match[2]));
    return here && actions[match[1]](i, here);
  }

  client.on(Events.InteractionCreate, async (i) => {
    try {
      if (i.isChatInputCommand()) await onCommand(i);
      else if (i.isMessageComponent()) await onButton(i);
      else if (i.isModalSubmit() && i.customId === "ticket:form" && i.guild) await createTicket(i);
      else if (i.isStart()) await answer(i, say(i, "help"));
    } catch (error) {
      console.error("[tickets]", error.message);
      await answer(i, say(i, "wentWrong")).catch(() => {});
    }
  });

  // ---------------------------------------------------------------- tidying

  client.on(Events.ChannelDelete, (channel) => store.removeChannel(channel.id));
  learnRoles(client);
  client.on(Events.GuildDelete, (guild) => store.dropGuild(guild.id));
  // SDK 2.5.0 has no GuildDelete when the bot is kicked or banned, only this (2.6.0 has both).
  client.on(Events.GuildMemberRemove, (member) => {
    if (member.id === client.user.id) store.dropGuild(member.guild.id);
  });

  let tidying = false;
  async function tidy() {
    if (tidying || !client.isReady()) return;
    tidying = true;
    try {
      for (const [key, times] of recent)
        if (times.every((time) => time <= Date.now() - DAY)) recent.delete(key);

      // Servers that removed the bot, also while it was offline. Asked again, never assumed.
      for (const guildId of store.guildIds()) {
        try {
          await client.rest.get(`/servers/${guildId}/members/${client.user.id}`);
        } catch (error) {
          const refused = error?.code === "MissingPermission" && !client.guilds.cache.has(guildId);
          if (isGone(error) || refused) store.dropGuild(guildId);
        }
      }

      for (const ticket of store.all()) {
        const guild = client.guilds.cache.get(ticket.guild_id);
        if (!guild) continue;
        if (!ticket.channel_id) {
          // the bot stopped while it made this ticket, or could not take it back
          if (Date.now() - ticket.created_at < 10 * 60_000) continue;
          await removeLeftover(guild, ticket.ref);
          store.remove(ticket.guild_id, ticket.number);
        } else if (!client.channels.cache.has(ticket.channel_id)) {
          // deleted while the bot was offline
          await client.channels.fetch(ticket.channel_id).catch((error) => {
            if (isGone(error)) store.removeChannel(ticket.channel_id);
          });
        }
      }

      for (const ticket of store.expired())
        await deleteTicket(ticket, `Ticket ${ticket.number}: its time is over`).catch((error) =>
          console.error("[tickets] could not delete an old ticket:", error.message),
        );
    } catch (error) {
      console.error("[tickets] tidying failed:", error.message);
    } finally {
      tidying = false;
    }
  }

  client.once(Events.ClientReady, tidy);
  const timer = setInterval(tidy, HOUR);

  return () => {
    clearInterval(timer);
    store.shutdown();
  };
}
