// What all bots share: commands from plain data, permission checks, settings, storage, privacy.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

import {
  ActionRowBuilder, ActivityType, ApplicationCommandType, AttachmentBuilder, ButtonBuilder, ButtonStyle, ChannelSelectMenuBuilder,
  ChannelType, Client, ContainerBuilder, ContextMenuCommandBuilder, Events, GatewayIntentBits, LabelBuilder, MessageFlags,
  ModalBuilder, PermissionFlagsBits as P, RoleSelectMenuBuilder, SlashCommandBuilder, StringSelectMenuBuilder, TextInputStyle,
} from "@zrzur/sdk/bot";

import { inviteOf, serverAddress } from "./address.mjs";
import { common, commonCommands, permissionNames } from "./common.mjs";

export { inviteOf, serverAddress };
import { signOf, withSigns, withSignsAll } from "./emoji.mjs";
import { panelButtons, showPanel } from "./panel.mjs";
import { clean, cut, fill, languageOf } from "./text.mjs";

export { P, Events, ButtonStyle, ChannelSelectMenuBuilder, RoleSelectMenuBuilder, StringSelectMenuBuilder };
export * from "./text.mjs";

// ------------------------------------------------------------------ building blocks

const option = (type) => (name, desc, extra = {}) => ({ type, name, desc, ...extra });
/** Options of a command: o.user("member", L(…), { required: true }) */
export const o = Object.fromEntries(["string", "integer", "boolean", "user", "role", "channel"].map((t) => [t, option(t)]));

export const button = (id, label, style = ButtonStyle.Secondary, emoji) => {
  const b = new ButtonBuilder().setCustomId(id).setStyle(style);
  if (label && !emoji && signOf(label) !== label) return b.setEmoji(signOf(label)); // ◀ and ▶
  if (label) b.setLabel(cut(label, 80)); // an emoji alone is enough
  return emoji ? b.setEmoji(signOf(emoji)) : b;
};
export const row = (...items) => new ActionRowBuilder().addComponents(...items);
/** Buttons in rows of five */
export const rows = (items, size = 5) => {
  const result = [];
  for (let n = 0; n < items.length; n += size) result.push(row(...items.slice(n, n + size)));
  return result;
};

/** A button that opens an address */
export const link = (label, url, emoji) => {
  const b = new ButtonBuilder().setLabel(cut(label, 80)).setStyle(ButtonStyle.Link).setURL(url);
  return emoji ? b.setEmoji(signOf(emoji)) : b;
};
/** A menu with own choices: [{ label, value, description, emoji, default }] */
export const menu = (id, placeholder, choices, { min = 1, max = 1 } = {}) =>
  new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(cut(placeholder, 150)).setMinValues(min).setMaxValues(Math.min(max, choices.length))
    .addOptions(...choices.slice(0, 25).map((c) => ({ ...c, ...(c.emoji ? { emoji: signOf(c.emoji) } : {}), label: cut(oneLineOf(c.label), 100), ...(c.description ? { description: cut(oneLineOf(c.description), 100) } : {}) })));
const oneLineOf = (text) => String(text).replace(/\s+/g, " ").trim() || "–";
/** A form: fields [{ id, label, hint, long, min, max, value, optional, placeholder }] */
export function form(id, title, fields) {
  return new ModalBuilder().setCustomId(id).setTitle(cut(title, 45)).addLabelComponents(...fields.map((f) => {
    const label = new LabelBuilder().setLabel(cut(f.label, 45));
    if (f.hint) label.setDescription(cut(f.hint, 100));
    return label.setTextInputComponent((t) => {
      t.setCustomId(f.id).setStyle(f.long ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(!f.optional).setMaxLength(f.max ?? 1000);
      if (f.min && !f.optional) t.setMinLength(f.min);
      if (f.placeholder) t.setPlaceholder(cut(f.placeholder, 100));
      if (f.value) t.setValue(cut(f.value, f.max ?? 1000));
      return t;
    });
  }));
}

const queue = new Map();
/** Work with the same key runs one after the other: two quick presses never read the same old state */
export function oneByOne(key, work) {
  const mine = (queue.get(key) ?? Promise.resolve()).catch(() => {}).then(work);
  queue.set(key, mine);
  mine.catch(() => {}).finally(() => queue.get(key) === mine && queue.delete(key));
  return mine;
}

// Rights that no bot hands out by a button, a level or a shop
const POWERS = [
  "Administrator", "ManageGuild", "ManageRoles", "ManagePermissions", "ManageChannels", "ManageMessages", "ManageWebhooks",
  "ManageNicknames", "ManageGuildExpressions", "ManageEvents", "AssignRoles", "KickMembers", "BanMembers", "ModerateMembers",
  "MuteMembers", "DeafenMembers", "MoveMembers", "MentionEveryone", "ViewAuditLog", "ManageJoinRequests",
].filter((name) => name in P).map((name) => P[name]);

/**
 * A bot that is added while it runs hears about its new role too early and only in part, so it would not know what it may do.
 * A few seconds later it asks for the roles itself.
 */
export function learnRoles(client) {
  client.on(Events.GuildCreate, (guild) => setTimeout(() => guild.roles.fetch().catch(() => {}), 3_000).unref());
}

/**
 * A member as the server has them now. The library adds new data to what it knew before, so a role or a timeout that
 * was taken away would still be there: the old member is forgotten first.
 */
export async function freshMember(guild, id) {
  if (!guild) return undefined;
  guild.members.cache.delete(id);
  return guild.members.fetch({ user: id, force: true });
}

/** Errors that say: the thing is not there any more */
export const isGone = (error) =>
  ["UnknownChannel", "UnknownServer", "UnknownMessage", "UnknownUser", "InvalidRole", "NotFound"].includes(error?.code);

// ------------------------------------------------------------------ commands as JSON

const describe = (builder, desc) => {
  const { en, ...others } = desc;
  return builder.setDescription(en).setDescriptionLocalizations(others);
};
const ADD = { string: "addStringOption", integer: "addIntegerOption", boolean: "addBooleanOption", user: "addUserOption", role: "addRoleOption", channel: "addChannelOption" };

function addOptions(builder, options = []) {
  for (const x of options)
    builder[ADD[x.type]]((b) => {
      describe(b.setName(x.name), x.desc).setRequired(!!x.required);
      if (x.type === "string") {
        if (x.min !== undefined) b.setMinLength(x.min);
        if (x.max !== undefined) b.setMaxLength(x.max);
      }
      if (x.type === "integer") {
        if (x.min !== undefined) b.setMinValue(x.min);
        if (x.max !== undefined) b.setMaxValue(x.max);
      }
      if (x.type === "channel") b.addChannelTypes(...(x.voice ? [ChannelType.GuildText, ChannelType.GuildVoice] : [ChannelType.GuildText]));
      if (x.choices)
        b.addChoices(...Object.entries(x.choices).map(([value, name]) => {
          const choice = { value: x.type === "integer" ? Number(value) : value };
          if (typeof name === "string") return { ...choice, name };
          const { en, ...others } = name;
          return { ...choice, name: en, name_localizations: others };
        }));
      if (x.find) b.setAutocomplete(true);
      return b;
    });
  return builder;
}

/** The bot's own commands together with /help, /settings and /my-data */
export function allCommands(bot) {
  return {
    help: { desc: commonCommands.help, dm: true, run: showHelp },
    ...bot.commands,
    settings: { desc: commonCommands.settings, permission: "ManageGuild", run: (i, x) => showPanel(i, x) },
    "my-data": { desc: commonCommands.myData, dm: true, run: showData },
  };
}

export function commandsJSON(bot) {
  const slash = Object.entries(allCommands(bot)).map(([name, c]) => {
    const builder = describe(new SlashCommandBuilder().setName(name), c.desc);
    if (c.permission) builder.setDefaultMemberPermissions(P[c.permission]);
    if (c.subs) for (const [sub, s] of Object.entries(c.subs)) builder.addSubcommand((b) => addOptions(describe(b.setName(sub), s.desc), s.options));
    else addOptions(builder, c.options);
    return builder.toJSON();
  });
  // What appears in the Apps menu of a person or a message
  const menus = (bot.menus ?? []).map((m) => {
    const { en, ...others } = m.name;
    const builder = new ContextMenuCommandBuilder().setName(en).setNameLocalizations(others).setType(ApplicationCommandType[m.type]);
    if (m.permission) builder.setDefaultMemberPermissions(P[m.permission]);
    return builder.toJSON();
  });
  return [...slash, ...menus];
}

// ------------------------------------------------------------------ /help, /settings, /my-data

function showHelp(i, x) {
  const may = (c) => !c.permission || i.memberPermissions?.has(P[c.permission]);
  const groups = { everyone: [], team: [] };
  for (const [name, c] of Object.entries(allCommands(x.bot))) {
    if (!may(c) || ["help", "my-data", "settings"].includes(name)) continue;
    for (const [sub, s] of Object.entries(c.subs ?? { "": c }))
      if (may(s)) groups[c.permission || s.permission ? "team" : "everyone"].push(`${x.command(sub ? `${name} ${sub}` : name)}\n-# ${x.words(i, s.desc)}`);
  }
  const menus = (x.bot.menus ?? []).filter(may).map((m) => `**${x.words(i, m.name)}**`);
  const parts = [groups.everyone.join("\n"), groups.team.length ? `**${x.say(i, "forTeam")}**\n${groups.team.join("\n")}` : "", menus.length ? `**${x.say(i, "appsMenu")}**\n${menus.join(" · ")}` : ""];
  const buttons = [button("my-data", x.say(i, "dataTitle"), ButtonStyle.Secondary, "🔒"), link(x.say(i, "addMe"), inviteOf(x.client), "🔗")];
  if (i.guild && i.memberPermissions?.has(P.ManageGuild)) buttons.unshift(button("settings", x.say(i, "settingsTitle"), ButtonStyle.Primary, "⚙️"));
  return x.answer(i, x.card(x.words(i, x.bot.name), x.words(i, x.bot.about), [row(...buttons)], { thumb: x.client.user.displayAvatarURL(), parts }));
}

function showData(i, x) {
  const count = x.personTables.reduce((sum, table) => sum + x.q(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(i.user.id).n, x.bot.count?.(x, i.user.id) ?? 0);
  return x.answer(i, x.card(`🔒 ${x.say(i, "dataTitle")}`, x.words(i, x.bot.stores), count ? [row(button("my-data-delete", x.say(i, "dataButton"), ButtonStyle.Danger, "🗑️"))] : [], { parts: [x.say(i, "dataCount", { count })] }));
}

async function deleteData(i, x) {
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  await x.bot.forget?.(x, i.user.id);
  for (const table of x.personTables) x.q(`DELETE FROM ${table} WHERE user_id = ?`).run(i.user.id);
  return x.reply(i, "dataDone");
}

// ------------------------------------------------------------------ the running bot

/**
 * Connects a bot's description with a client. Returns its toolbox `x`.
 * Every table with a column guild_id is emptied for a server that removed the bot, and every table with a
 * column user_id for a person who asks, except those named in `bot.keep`.
 */
export function install(bot, client, file) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA secure_delete = ON; CREATE TABLE IF NOT EXISTS settings (guild_id TEXT PRIMARY KEY, json TEXT NOT NULL);");
  if (bot.schema) db.exec(bot.schema);
  // Columns that came with a later version are added to a database that is older
  for (const [table, columns] of Object.entries(bot.columns ?? {})) {
    const there = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    for (const [name, type] of Object.entries(columns)) if (!there.includes(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
  }

  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map((r) => r.name);
  const having = (column) => tables.filter((t) => db.prepare(`PRAGMA table_info(${t})`).all().some((c) => c.name === column));
  const guildTables = having("guild_id");
  const statements = new Map();
  const texts = { ...common, ...bot.texts };
  const commands = allCommands(bot);
  const buttons = {
    ...bot.buttons, ...panelButtons,
    "my-data": { dm: true, run: showData },
    "my-data-delete": { dm: true, run: deleteData },
    page: {
      dm: true,
      run(i, x_, name, page, ...args) {
        if (/^[bnf]$/.test(args.at(-1) ?? "")) args.pop(); // it came from an arrow, see x.list
        return /^\d{1,4}$/.test(page ?? "") && Object.hasOwn(bot.lists ?? {}, name) ? x.list(i, name, Number(page), ...args) : x.reply(i, "gone");
      },
    },
  };
  const commandIds = new Map();
  const defaults = Object.fromEntries(Object.entries(bot.settings ?? {}).filter(([, s]) => s.default !== undefined).map(([k, s]) => [k, s.default]));

  const x = {
    bot, client, db,
    personTables: having("user_id").filter((t) => !bot.keep?.includes(t)),
    /** A prepared statement. Values go in as parameters only. */
    q(sql) {
      if (!statements.has(sql)) statements.set(sql, db.prepare(sql));
      return statements.get(sql);
    },
    /** All or nothing. `work` must not wait for anything. */
    atomic(work) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = work();
        db.exec("COMMIT");
        return result;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    stored: (guildId) => JSON.parse(x.q("SELECT json FROM settings WHERE guild_id = ?").get(guildId)?.json ?? "{}"),
    settings: (guildId) => ({ language: "en", ...defaults, ...x.stored(guildId) }),
    store: (guildId, value) => x.q("INSERT INTO settings VALUES (?, ?) ON CONFLICT (guild_id) DO UPDATE SET json = excluded.json").run(guildId, JSON.stringify(value)),
    configured: () => x.q("SELECT guild_id FROM settings").all().map((r) => client.guilds.cache.get(r.guild_id)).filter(Boolean),

    /** A text for one person, in their language */
    say(i, key, values) {
      if (key === "needPermission" || key === "botNeeds") // by the names that the app shows
        values = { name: values.name.split(", ").map((p) => (permissionNames[p] ? x.words(i, permissionNames[p]) : p)).join(", ") };
      return fill(texts[key], languageOf(i.locale), values);
    },
    words: (i, text, values) => fill(text, languageOf(i.locale), values),
    /** A text for everybody, in the server's language */
    pub: (guildId, key, values) => fill(texts[key], x.settings(guildId).language, values),

    /** A command people can press, as soon as the ids are known */
    command: (name) => (commandIds.has(name.split(" ")[0]) ? `</${name}:${commandIds.get(name.split(" ")[0])}>` : `\`/${name}\``),

    /**
     * A framed message, the same look for every bot. Needs no permission for embeds.
     * `thumb` and `image` are addresses (`attachment://name` with `files`), `parts` are texts between lines.
     */
    card(title, body = "", components = [], { thumb, image, parts = [], color = bot.color } = {}) {
      const box = new ContainerBuilder().setAccentColor(color);
      const texts_ = [title && `### ${title}`, body].filter(Boolean).join("\n") || "–";
      let room = 3900;
      const fit = (text) => { const short = cut(text, Math.max(1, room)); room -= Array.from(short).length; return short; };
      const [main, ...others] = withSignsAll([texts_, ...parts.filter(Boolean)].map(fit));
      if (thumb) box.addSectionComponents((s) => s.addTextDisplayComponents((t) => t.setContent(main)).setThumbnailAccessory((m) => m.setURL(thumb)));
      else box.addTextDisplayComponents((t) => t.setContent(main));
      if (image) box.addMediaGalleryComponents((g) => g.addItems((m) => m.setURL(image)));
      for (const part of others) box.addSeparatorComponents((s) => s.setDivider(true)).addTextDisplayComponents((t) => t.setContent(part));
      const own = components.filter(Boolean);
      if (own.length) box.addSeparatorComponents((s) => s.setDivider(false)).addActionRowComponents(...own);
      return { components: [box] };
    },
    /** A list with pages. `bot.lists[name]` returns { title, lines, size, thumb, buttons } */
    async list(i, name, page = 0, ...args) {
      const { title, lines, size = 10, thumb, buttons: more = [], parts } = await bot.lists[name](i, x, ...args);
      if (!lines.length) return x.reply(i, "empty");
      const pages = Math.ceil(lines.length / size);
      const at = Math.min(Math.max(0, page), pages - 1);
      const id = (n) => ["page", name, n, ...args].join(":");
      const arrows = pages > 1 ? [button(`${id(Math.max(0, at - 1))}:b`, "◀").setDisabled(at === 0), button(`${id(at)}:n`, `${at + 1} / ${pages}`).setDisabled(true), button(`${id(Math.min(pages - 1, at + 1))}:f`, "▶").setDisabled(at === pages - 1)] : [];
      // Only the arrows turn the page. A button on a message for everybody opens a private list of its own.
      const message = x.card(title, lines.slice(at * size, at * size + size).join("\n"), [arrows.length ? row(...arrows) : null, ...more], { thumb, parts });
      return i.isMessageComponent() && /^page:.*:[bnf]$/.test(i.customId) ? i.update(message) : x.answer(i, message);
    },
    /** A file made here, to send with a message */
    file: (data, name) => new AttachmentBuilder(data, { name }),
    /**
     * Answers with a picture that everybody sees. False when the bot may not show pictures here:
     * then nothing was answered yet and the caller answers in words.
     */
    async picture(i, draw, what = {}) {
      if (!i.appPermissions?.has([P.SendMessages, P.EmbedLinks, P.AttachFiles])) return false;
      await i.deferReply();
      const media = await client.rest.uploadFile("attachments", await draw(), "card.png", "image/png");
      await i.editReply({ embeds: [{ media, colour: `#${bot.color.toString(16).padStart(6, "0")}` }], ...what });
      return true;
    },

    /** A private answer, also when the interaction was deferred before */
    async answer(i, what) {
      const message = typeof what === "string" ? { content: withSigns(what), components: [] } : { ...what };
      if (i.deferred || i.replied) return i.editReply(message);
      if (!message.content) delete message.content;
      return i.reply({ ...message, flags: MessageFlags.Ephemeral });
    },
    reply: (i, key, values) => x.answer(i, x.say(i, key, values)),
    /** An answer that everybody sees */
    async publish(i, what) {
      const message = typeof what === "string" ? { content: withSigns(what) } : { ...what, ...(what.content ? { content: withSigns(what.content) } : {}) };
      if (!message.content) delete message.content;
      return i.reply(message);
    },
    defer: (i) => i.deferReply({ flags: MessageFlags.Ephemeral }),
    async send(channelId, what) {
      const message = typeof what === "string" ? { content: withSigns(what) } : { ...what, ...(what.content ? { content: withSigns(what.content) } : {}) };
      if (!message.content) delete message.content;
      const channel = client.channels.cache.get(channelId);
      if (!channel?.isSendable()) return null;
      return channel.send(message);
    },

    /** A message with a picture. When drawing or uploading fails, the words go out alone: nothing gets lost. */
    async sendWithPicture(channelId, content, draw, name) {
      let files;
      try {
        files = [x.file(await draw(), name)];
      } catch (error) {
        x.log(error);
        return x.send(channelId, content);
      }
      try {
        return await x.send(channelId, { content, files });
      } catch (error) {
        x.log(error);
        if (isGone(error) || !error?.status) throw error; // no answer: it may have arrived, so it is not sent twice
        return x.send(channelId, content);
      }
    },

    /** Why a channel can't be used: [text key, values], or null. The person has to be able to write there too. */
    channelProblem(i, channelId, needs = ["ViewChannel", "SendMessages"]) {
      const channel = i.guild.channels.cache.get(channelId);
      if (!channel || ![ChannelType.GuildText, ChannelType.GuildVoice].includes(channel.type)) return ["gone"];
      const missing = (who) => needs.filter((name) => !channel.permissionsFor(who)?.has(P[name])).join(", ");
      const person = missing(i.member);
      if (person) return ["needPermission", { name: person }];
      const mine = missing(i.guild.members.me);
      return mine ? ["botNeeds", { name: mine }] : null;
    },
    /** Whether the bot may hand out a role. `by` is the person who chose it, if there is one. */
    canGive(guild, roleId, by) {
      const role = guild.roles.cache.get(roleId);
      const me = guild.members.me;
      if (!role || !me || role.id === guild.id || role.raw.owner) return false;
      if (!me.permissions.has(P.AssignRoles) || me.roles.highest.comparePositionTo(role) <= 0) return false;
      if (by && by.id !== guild.ownerId && by.roles.highest.comparePositionTo(role) <= 0) return false;
      return !POWERS.some((power) => role.permissions.has(power, false));
    },

    /** A table with guild_id forgets the server */
    dropGuild(guildId) {
      for (const table of guildTables) x.q(`DELETE FROM ${table} WHERE guild_id = ?`).run(guildId);
    },
    log: (error) => console.error(`[${bot.id}]`, error?.message ?? error),
  };

  // --- interactions

  async function allowed(i, ...rules) {
    for (const rule of rules) {
      if (!rule?.permission || i.memberPermissions?.has(P[rule.permission])) continue;
      await x.reply(i, "needPermission", { name: rule.permission });
      return false;
    }
    return true;
  }
  function commandOf(i) {
    const command = Object.hasOwn(commands, i.commandName) ? commands[i.commandName] : undefined;
    if (!command?.subs) return [command, command];
    const sub = i.options.getSubcommand();
    return [command, Object.hasOwn(command.subs, sub) ? command.subs[sub] : undefined];
  }
  async function dispatch(i) {
    if (i.isAutocomplete()) {
      const focused = i.options.getFocused(true);
      const [, command] = commandOf(i);
      const wanted = command?.options?.find((x_) => x_.name === focused.name);
      return i.respond((await wanted?.find?.(String(focused.value ?? ""), i, x)) ?? []);
    }
    if (i.isStart()) return showHelp(i, x);
    if (i.isChatInputCommand()) {
      const [command, sub] = commandOf(i);
      if (!sub) return x.reply(i, "gone");
      if (!i.guild && !command.dm) return x.reply(i, "serverOnly");
      if (await allowed(i, command, sub)) return sub.run(i, x);
      return;
    }
    if (i.isContextMenuCommand()) {
      const chosen = (bot.menus ?? []).find((m) => m.name.en === i.commandName);
      if (!chosen) return x.reply(i, "gone");
      if (!i.guild) return x.reply(i, "serverOnly");
      if (await allowed(i, chosen)) return chosen.run(i, x);
      return;
    }
    if (i.isMessageComponent() || i.isModalSubmit()) {
      const [name, ...args] = i.customId.split(":");
      const handler = Object.hasOwn(buttons, name) ? buttons[name] : undefined;
      if (!handler) return x.reply(i, "gone");
      const { run, ...rule } = typeof handler === "function" ? { run: handler } : handler;
      if (!i.guild && !rule.dm) return x.reply(i, "serverOnly");
      if (await allowed(i, rule)) return run(i, x, ...args);
    }
  }
  client.on(Events.InteractionCreate, async (i) => {
    try {
      await dispatch(i);
    } catch (error) {
      x.log(error);
      if (!i.isAutocomplete()) await x.reply(i, "wentWrong").catch(() => {});
    }
  });
  const quietly = (work) => async (...args) => {
    try {
      await work(...args);
    } catch (error) {
      if (!isGone(error)) x.log(error);
    }
  };
  for (const [event, work] of Object.entries(bot.events ?? {})) client.on(Events[event], quietly((...args) => work(x, ...args)));

  // --- servers that removed the bot

  learnRoles(client);
  client.on(Events.GuildDelete, (guild) => x.dropGuild(guild.id));
  client.on(Events.GuildMemberRemove, (member) => {
    if (member.id === client.user.id) x.dropGuild(member.guild.id);
  });
  async function checkServers() {
    const known = new Set(guildTables.flatMap((t) => x.q(`SELECT DISTINCT guild_id FROM ${t}`).all().map((r) => r.guild_id)));
    for (const guildId of known) {
      if (client.guilds.cache.has(guildId)) continue;
      try {
        await client.rest.get(`/servers/${guildId}/members/${client.user.id}`);
      } catch (error) {
        if (isGone(error) || error?.code === "MissingPermission") x.dropGuild(guildId);
      }
    }
  }

  // --- work that repeats

  let busy = false;
  let lastCheck = 0;
  x.tick = async () => {
    if (busy || !client.isReady()) return;
    busy = true;
    await quietly(async () => bot.tick?.(x))();
    if (Date.now() - lastCheck > 60 * 60_000) {
      lastCheck = Date.now();
      await quietly(checkServers)();
      await quietly(async () => bot.hourly?.(x))();
    }
    busy = false;
  };
  x.learnCommands = quietly(async () => {
    const known = await client.application.commands.fetch();
    for (const c of Array.isArray(known) ? known : []) if (c.type === "ChatInput") commandIds.set(c.name, c._id);
  });
  client.once(Events.ClientReady, () => { x.learnCommands(); x.tick(); });
  const timer = setInterval(x.tick, 20_000);
  x.stop = () => {
    clearInterval(timer);
    db.close();
  };
  return x;
}

/** Starts a bot with the token from the environment */
export async function start(bot, file) {
  const token = process.env.ZRZUR_BOT_TOKEN;
  if (!token) throw new Error("ZRZUR_BOT_TOKEN is empty");
  const client = new Client({
    ...serverAddress(),
    intents: bot.intents.map((name) => GatewayIntentBits[name]),
    presence: { status: "online", activities: [{ name: `/help · ${bot.name.en}`, type: ActivityType.Custom }] },
    onError: (error) => console.error(`[${bot.id}]`, error.message),
  });
  const x = install(bot, client, file);
  client.once(Events.ClientReady, (ready) =>
    console.log(`[${bot.id}] ready as ${ready.user.tag} in ${ready.guilds.cache.size} servers. Add it: ${inviteOf(ready)}`));
  const stop = () => {
    x.stop();
    client.destroy();
    process.exit(0);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  await client.login(token);
}
