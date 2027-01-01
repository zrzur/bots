// Writes README.md, PRIVACY.md, .env.example, icon.png and cover.png of every bot, and the table in the main README.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { commandsJSON } from "../core/index.mjs";
import { collection, cover, icon } from "./icons.mjs";

const root = new URL("../", import.meta.url);
const write = (path, text) => writeFileSync(new URL(path, root), text);
const SAY = { ViewChannel: "View Channel", SendMessages: "Send Messages", ReadMessageHistory: "Read Message History", ManageChannels: "Manage Channel", ManagePermissions: "Manage Permissions", ManageMessages: "Manage Messages", AssignRoles: "Assign Roles", ModerateMembers: "Timeout Members", KickMembers: "Kick Members", BanMembers: "Ban Members", EmbedLinks: "Send Embeds", AttachFiles: "Upload Files", CreatePublicThreads: "Create Threads" };
const PRIVILEGED = { GuildMembers: "Server Members", MessageContent: "Message Content", GuildPresences: "Presence" };
const say = (permission) => SAY[permission] ?? permission;
const cell = (text) => text.replaceAll("|", "\\|");
const table = [];

for (const id of readdirSync(new URL("bots/", root)).sort()) {
  const module = await import(`../bots/${id}/bot.mjs`);
  const bot = module.default ?? module.about;
  const commands = module.commandsJSON ? module.commandsJSON() : commandsJSON(bot);
  const privileged = bot.intents.filter((i) => PRIVILEGED[i]).map((i) => PRIVILEGED[i]);
  const optional = Object.entries(bot.optional ?? {}).map(([p, why]) => `${say(p)} (${why})`).join(", ");
  const list = commands.flatMap((c) => {
    if (c.type !== "ChatInput") return [`| **${c.name}** | in the Apps menu of a ${c.type === "User" ? "person" : "message"} |`];
    const subs = (c.options ?? []).filter((x) => x.type === "SubCommand");
    return subs.length ? subs.map((s) => `| \`/${c.name} ${s.name}\` | ${cell(s.description)} |`) : [`| \`/${c.name}\` | ${cell(c.description)} |`];
  }).join("\n");
  const settings = Object.values(bot.settings ?? {}).map((s) => `- ${s.desc.en}${s.default !== undefined ? ` (at first: ${s.default})` : ""}`).join("\n");

  write(`bots/${id}/README.md`, `![${bot.name.en}](cover.png)

# ${bot.name.en}

${bot.about.en}.

## Run it

\`\`\`sh
cp bots/${id}/.env.example bots/${id}/.env   # put the bot's token there
npm run deploy ${id}                       # registers the commands
npm start ${id}
\`\`\`

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | ${bot.permissions.map(say).join(", ")} |
${optional ? `| Optional | ${optional} |\n` : ""}| Privileged intents | ${privileged.join(", ") || "none"} |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
${list}
${settings ? `\n## Settings\n\nPeople with *Manage Server* change these with \`/settings\`, without typing:\n\n${settings}\n` : ""}
## Change it

Everything this bot says and does is in [\`bot.mjs\`](bot.mjs)${id === "tickets" ? " and [`tickets.mjs`](tickets.mjs)" : ""}. [Build your own](../../docs/BUILD.md) explains the parts.
`);

  const kept = id === "guard" || id === "tickets";
  write(`bots/${id}/PRIVACY.md`, `# ${bot.name.en}: privacy

This is a template for the person who runs this bot. Write your name, address and email here before you let others use it, and check
that the text is right for your country.

**Responsible:** (name, address, email)

- **What the bot stores:** ${bot.stores.en}
- **Why:** only to do what it is for. In the EU the legal basis is the legitimate interest in running it (Art. 6(1)(f) GDPR).
- **How long:** ${kept ? "as written above" : "until you delete it, or the time written above"}. When the bot is removed from a server, its data about that server is deleted.
- **Who gets it:** nobody else. Nothing is sold, no profiles are built and no AI is trained with it. Messages that the bot posts are on Zrzur.
- **Your rights:** \`/my-data\` shows what is kept about you${id === "guard" ? "" : " and deletes it"}. You can also ask the person who runs the bot for access, correction, deletion, restriction or a copy, object to the processing, and complain to a data protection authority.
`);
  write(`bots/${id}/.env.example`, `# The token of this bot, from https://developers.zrzur.com. Never publish it.
ZRZUR_BOT_TOKEN=

# Only for a Zrzur server of your own:
# ZRZUR_API_URL=https://chat.example.org/api
# ZRZUR_WS_URL=wss://chat.example.org/ws
# ZRZUR_APP_URL=https://chat.example.org
`);
  write(`bots/${id}/icon.png`, await icon(id));
  write(`bots/${id}/cover.png`, await cover(id, bot, [...commands.filter((c) => c.type === "ChatInput" && !["help", "settings", "my-data"].includes(c.name)).map((c) => c.name), "settings", "help"].filter((name) => commands.some((c) => c.name === name))));
  table.push(`| <img src="bots/${id}/icon.png" width="40" alt=""> | [**${bot.name.en}**](bots/${id}/README.md) | ${bot.about.en} | \`${id}\` |`);
}

const ids = readdirSync(new URL("bots/", root)).sort();
write("docs/images/banner.png", await collection(ids));
write("docs/images/social.png", await collection(ids, { width: 320, height: 160, columns: 5, size: 20, gap: 25 }));
const main = readFileSync(new URL("README.md", root), "utf8");
write("README.md", main.replace(/<!-- bots -->[\s\S]*<!-- \/bots -->/, `<!-- bots -->\n| | Bot | What it does | Id |\n|---|---|---|---|\n${table.join("\n")}\n<!-- /bots -->`));
console.log(`${table.length} bots written.`);
