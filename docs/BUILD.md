# Build your own bot

You don't start from zero here. The core in `core/` already does the dull part: commands, permission checks, a settings panel, cards,
pages, storage, translations, drawn pictures and privacy commands. A bot is one file with plain data and a few functions.

There are two ways:

- **Change a bot that is there.** Open `bots/ID/bot.mjs`, change a text, a limit or a command, run `npm test` and start it again.
- **Make a new one.** `npm run new` gives you a small bot that works at once.

## Your first bot in five minutes

```sh
npm install
npm run new hello "Hello Bot"
```

1. Create a bot at <https://developers.zrzur.com> and copy its token.
2. Copy `bots/hello/.env.example` to `bots/hello/.env` and put the token there.
3. Register the commands and start it:

   ```sh
   npm run deploy hello
   npm start hello
   ```

4. Open the link that it prints, add the bot to a server of yours and write `/hello`.

You have a command with an option, a button, a setting, a small database, `/help`, `/settings` and `/my-data`. Now change
`bots/hello/bot.mjs` until it is yours.

## The parts of a bot

```js
export default {
  id: "hello",                              // the name of its folder
  name: L("Hello Bot"),
  about: L("Counts how often people say hello"),
  stores: L("For each server: your user id and how often you said hello."),
  intents: ["Guilds"],                      // what it wants to hear
  permissions: ["ViewChannel", "SendMessages"],
  schema: "CREATE TABLE IF NOT EXISTS …",   // SQLite
  settings: { … }, texts: { … }, commands: { … }, buttons: { … },
};
```

| Part | What it is |
|---|---|
| `commands` | Slash commands. Each has `desc`, `options` and `run(i, x)`. With `subs` it has subcommands, with `permission: "ManageGuild"` only people who have it may use it. |
| `menus` | Entries in the Apps menu of a person or a message. |
| `buttons` | Handlers of buttons, menus and forms. `button("vote:7:2", …)` calls `buttons.vote.run(i, x, "7", "2")`. |
| `settings` | One entry for each line in `/settings`. Types: `string`, `integer`, `boolean`, `channel`, `role`. The panel with its menus is built for you. |
| `texts` | Words of the bot. `x.say(i, "key")` is in the language of the person, `x.pub(guildId, "key")` in the language of the server. |
| `lists` | Long lists with pages and arrows, shown with `x.list(i, "name")`. |
| `events` | Other things that happen, like `GuildMemberAdd: (x, member) => …`. |
| `tick` | Runs again and again while the bot is on, for things with a time. |
| `schema`, `columns` | Tables of its database. `columns` adds a column to a database that is already in use. |

`i` is what the person did (the command or the button) and `x` is what the core gives you:

| | |
|---|---|
| `x.reply(i, "key")` | a private answer with one of your texts |
| `x.card(title, body, rows, more)` | a framed message, the same look for every bot |
| `x.settings(guildId)` | the settings of a server, with the defaults |
| `x.q("SELECT …").get(a, b)` | a prepared database statement; values are always parameters |
| `x.atomic(() => …)` | several statements, all or nothing |
| `x.send(channelId, message)` | a message into a channel |
| `x.list(i, "name")` | a list with pages |
| `x.log(error)` | writes an error down without secrets |

The best way to learn more is to read a bot that does something like yours:

| You want | Look at |
|---|---|
| the smallest bot | [`counter`](../bots/counter/bot.mjs) |
| buttons that count | [`polls`](../bots/polls/bot.mjs) |
| something at a set time | [`reminders`](../bots/reminders/bot.mjs), [`herald`](../bots/herald/bot.mjs) |
| roles for people | [`roles`](../bots/roles/bot.mjs) |
| private channels | [`tickets`](../bots/tickets/tickets.mjs) |
| games | [`arcade`](../bots/arcade/bot.mjs) |
| pictures | [`levels`](../bots/levels/bot.mjs), [`welcome`](../bots/welcome/bot.mjs) |
| new members | [`welcome`](../bots/welcome/bot.mjs) |

## Languages

`L("Hello", "مرحبًا", "Hallo", "Bonjour", "Hola", "Привет", "你好")` is one text in English, Arabic, German, French, Spanish, Russian and
Chinese. One language is enough to begin with: where a text is missing, the English one is shown.

## Pictures and signs

Everything you see is pixel art drawn by code, without image files.

- `core/sprites.mjs` has the signs. A sign is a few simple forms: a white body and one pink part. Add one with the id of your bot and it
  becomes its icon.
- `core/pixel.mjs` turns forms into whole pixels and has the parts of a picture: panels, names, bars, avatars.
- `core/image.mjs` has the finished pictures: a card for a person, a banner, a leaderboard, a chart.
- `core/emoji.mjs` says which sign replaces which emoji. Write normal emojis in your bot; they are replaced when a message is sent.

`npm run docs` then draws the icon and the cover and writes the README and the privacy text of every bot. `npm run look hello` gives your
bot that icon and cover on Zrzur.

## Privacy comes along

- A table with a column `guild_id` is emptied when a server removes the bot.
- A table with a column `user_id` is emptied for a person who uses `/my-data`. List tables that must stay in `keep`.
- `stores` says in plain words what is kept. `/my-data` and `PRIVACY.md` show it.

## Tests

`npm test` plays the bots against a fake Zrzur, without network and without a token. Look in `test/bots.test.mjs` for a bot like yours
and copy its test: a person runs a command, presses a button, and you check what was sent. With `ZRZUR_OPENAPI=path/to/openapi.json`
(from <https://github.com/zrzur/sdk-js>) every request is also checked against the real API description, and the tests of Ticket Desk run
too; without it they are skipped. GitHub always runs all of them.

## Before you show it to others

- Ask for as few permissions as you can, never for Administrator.
- Give the bot a name and an icon of its own, and fill in who is responsible in its `PRIVACY.md`.
- Never publish `.env` or the folder `data`.
