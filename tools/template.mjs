// NAME: a bot of your own. Change everything here. docs/BUILD.md explains each part.
import { ButtonStyle, L, button, o, row } from "../../core/index.mjs";

export default {
  id: "ID",
  name: L("NAME"),
  color: 0xe0195f,
  about: L("Counts how often people say hello"),
  // What the bot keeps about people, in plain words. /my-data and PRIVACY.md show it.
  stores: L("For each server: your user id and how often you said hello."),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages"],

  // A table with guild_id is emptied when a server removes the bot, one with user_id when a person uses /my-data.
  schema: "CREATE TABLE IF NOT EXISTS hellos (guild_id TEXT, user_id TEXT, count INTEGER NOT NULL, PRIMARY KEY (guild_id, user_id));",

  // Each of these gets a menu in /settings.
  settings: {
    greeting: { type: "string", default: "Hello", min: 1, max: 60, desc: L("The word it greets with") },
  },

  // Write a second and third text for Arabic, German and so on: L(en, ar, de, fr, es, ru, zh). English is used where one is missing.
  texts: {
    hello: L("👋 {greeting}, {name}! That was hello number **{count}**."),
    again: L("Say hello too"),
  },

  commands: {
    hello: {
      desc: L("Say hello"),
      options: [o.user("member", L("To whom"))],
      run: (i, x) => i.reply(greet(i, x, i.options.getUser("member") ?? i.user)),
    },
  },

  // The first part of a button's id is the name of the handler: button("hello", …) comes here.
  buttons: {
    hello: { run: (i, x) => i.reply(greet(i, x, i.user)) },
  },
};

function greet(i, x, person) {
  const { count } = x.q("INSERT INTO hellos VALUES (?, ?, 1) ON CONFLICT (guild_id, user_id) DO UPDATE SET count = count + 1 RETURNING count").get(i.guildId, i.user.id);
  const { greeting } = x.settings(i.guildId);
  return x.card("", x.pub(i.guildId, "hello", { greeting, name: `<@${person.id}>`, count }), [row(button("hello", x.pub(i.guildId, "again"), ButtonStyle.Primary))]);
}
