// /settings: one private message with menus and buttons. No setting has to be typed as a command.
import { ButtonStyle, ChannelSelectMenuBuilder, ChannelType, RoleSelectMenuBuilder } from "@zrzur/sdk/bot";
import { button, form, menu, row } from "./index.mjs";
import { commonCommands } from "./common.mjs";
import { LANGUAGES, clean, cut, latinDigits } from "./text.mjs";

const MANAGER = { permission: "ManageGuild" };
const spec = (x, key) => (key === "language" ? { type: "string", default: "en", choices: LANGUAGES, desc: commonCommands.language } : Object.hasOwn(x.bot.settings ?? {}, key) ? x.bot.settings[key] : null);

/** A value in words. `plain` for places that show no mentions. */
function inWords(i, x, s, value, plain) {
  if (value === undefined || value === null) return x.say(i, "off");
  if (s.type === "channel") return plain ? `#${i.guild.channels.cache.get(value)?.name ?? "?"}` : `<#${value}>`;
  if (s.type === "role") return plain ? `@${i.guild.roles.cache.get(value)?.name ?? "?"}` : `<%${value}>`;
  if (s.type === "boolean") return x.say(i, value ? "yes" : "no");
  if (s.show) return s.show(value);
  const choice = s.choices?.[value];
  return choice ? (typeof choice === "string" ? choice : x.words(i, choice)) : cut(clean(value), plain ? 60 : 300);
}
function home(i, x, note) {
  const now = x.settings(i.guildId);
  const all = [...Object.keys(x.bot.settings ?? {}), "language"];
  const mark = (key) => (now[key] === undefined ? "▫️" : spec(x, key).type === "boolean" ? (now[key] ? "🟢" : "⚪") : "🔹");
  return x.card(`⚙️ ${x.say(i, "settingsTitle")} · ${x.words(i, x.bot.name)}`, all.map((key) => `${mark(key)} ${x.words(i, spec(x, key).desc)}\n-# ${inWords(i, x, spec(x, key), now[key])}`).join("\n"),
    [row(menu("cfg", x.say(i, "choose"), all.map((key) => ({ label: x.words(i, spec(x, key).desc), value: key, description: inWords(i, x, spec(x, key), now[key], true) }))))], { parts: [note] });
}
export const showPanel = (i, x) => x.answer(i, home(i, x));

/** Checks a value and stores it: [text key, values] when it does not fit, else null */
export function saveSetting(i, x, key, value) {
  const s = spec(x, key);
  const bad = ["badValue", { name: x.words(i, s.desc) }];
  if (s.type === "integer") value = latinDigits(value);
  if (s.type === "channel") {
    const problem = x.channelProblem(i, value, s.needs);
    if (problem) return problem;
  } else if (s.type === "role") {
    if (!i.guild.roles.cache.has(value)) return ["gone"];
    if (s.give && !x.canGive(i.guild, value, i.member)) return ["roleNotGivable"];
  } else if (s.type === "integer") {
    if (!/^\d{1,9}$/.test(String(value))) return bad;
    value = Number(value);
    if (value < (s.min ?? 0) || value > (s.max ?? 1e9)) return bad;
  } else if (s.type === "string") {
    if (s.parse) value = s.parse(value);
    if (typeof value !== "string" || value.length < (s.min ?? 1) || value.length > (s.max ?? 1000)) return bad;
  }
  if (s.choices && !Object.hasOwn(s.choices, String(value))) return bad;
  x.store(i.guildId, { ...x.stored(i.guildId), [key]: value });
  x.bot.changed?.(x, i.guildId, key);
  return null;
}
const finish = (i, x, problem) => i.update(home(i, x, problem ? `⚠️ ${x.say(i, ...problem)}` : x.say(i, "saved")));

/** One setting with the control that fits it */
function edit(i, x, key) {
  const s = spec(x, key);
  const now = x.settings(i.guildId)[key];
  if (s.type === "boolean") return finish(i, x, saveSetting(i, x, key, !now));
  if (!s.choices && (s.type === "string" || s.type === "integer"))
    return i.showModal(form(`cfg-form:${key}`, x.say(i, "settingsTitle"), [{
      id: "value", label: x.words(i, s.desc), hint: x.words(i, s.desc), max: s.type === "integer" ? 9 : (s.max ?? 1000), long: (s.max ?? 0) > 200,
      optional: s.default === undefined, value: now === undefined ? undefined : s.show ? s.show(now) : String(now),
    }]));
  const id = `cfg-set:${key}`;
  const control = s.type === "channel" ? new ChannelSelectMenuBuilder().setCustomId(id).setPlaceholder(x.say(i, "pick")).addChannelTypes(...(s.voice ? [ChannelType.GuildText, ChannelType.GuildVoice] : [ChannelType.GuildText]))
    : s.type === "role" ? new RoleSelectMenuBuilder().setCustomId(id).setPlaceholder(x.say(i, "pick"))
      : menu(id, x.say(i, "pick"), Object.entries(s.choices).map(([value, name]) => ({ value, label: typeof name === "string" ? name : x.words(i, name), default: String(now) === value })));
  const buttons = [button("cfg-home", x.say(i, "back"), ButtonStyle.Secondary, "↩️")];
  if (s.default === undefined && now !== undefined) buttons.push(button(`cfg-off:${key}`, x.say(i, "turnOff"), ButtonStyle.Danger));
  return i.update(x.card(`⚙️ ${x.words(i, s.desc)}`, inWords(i, x, s, now), [row(control), row(...buttons)]));
}

export const panelButtons = {
  settings: { ...MANAGER, run: showPanel },
  "cfg-home": { ...MANAGER, run: (i, x) => i.update(home(i, x)) },
  cfg: { ...MANAGER, run: (i, x) => (spec(x, i.values?.[0]) ? edit(i, x, i.values[0]) : x.reply(i, "gone")) },
  "cfg-set": { ...MANAGER, run: (i, x, key) => (spec(x, key) && i.values?.[0] ? finish(i, x, saveSetting(i, x, key, spec(x, key).type === "integer" ? Number(i.values[0]) : i.values[0])) : x.reply(i, "gone")) },
  "cfg-off": {
    ...MANAGER, run(i, x, key) {
      const next = { ...x.stored(i.guildId) };
      delete next[key];
      x.store(i.guildId, next);
      return finish(i, x);
    },
  },
  "cfg-form": {
    ...MANAGER, async run(i, x, key) {
      const s = spec(x, key);
      if (!s || !i.isModalSubmit()) return x.reply(i, "gone");
      const typed = latinDigits((i.fields.getTextInputValue("value") ?? "").trim());
      if (!typed && s.default === undefined) return panelButtons["cfg-off"].run(i, x, key); // an empty field switches it off
      if (s.find) { // several things can fit: let the person choose
        const found = await s.find(typed, i, x);
        if (found.length > 1 && !found.some((f) => f.value === typed)) return i.update(x.card(`⚙️ ${x.words(i, s.desc)}`, "", [
          row(menu(`cfg-set:${key}`, x.say(i, "pick"), found.map((f) => ({ label: f.name, value: f.value })))), row(button("cfg-home", x.say(i, "back"), ButtonStyle.Secondary, "↩️"))]));
        return finish(i, x, saveSetting(i, x, key, found[0]?.value ?? typed));
      }
      return finish(i, x, saveSetting(i, x, key, typed));
    },
  },
};
