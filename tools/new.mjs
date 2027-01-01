import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

/** A new folder in bots/ with a small bot that works at once */
export async function makeBot(id, name = "", root = new URL("../", import.meta.url)) {
  if (!/^[a-z][a-z0-9-]{1,23}$/.test(id ?? "")) throw new Error("node run.mjs new BOT [NAME]\nBOT is a short id in small letters, like: node run.mjs new hello \"Hello Bot\"");
  const title = name.trim() || id[0].toUpperCase() + id.slice(1);
  if (title.length > 32 || /[\\"`$\n]/.test(title)) throw new Error("The name has at most 32 characters, without quotation marks.");
  const folder = new URL(`bots/${id}/`, root);
  if (existsSync(folder)) throw new Error(`bots/${id} is already there.`);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL("bot.mjs", folder), readFileSync(new URL("template.mjs", import.meta.url), "utf8").replaceAll("NAME", title).replaceAll('"ID"', `"${id}"`));
  writeFileSync(new URL(".env.example", folder), "# The token of this bot, from https://developers.zrzur.com. Never publish it.\nZRZUR_BOT_TOKEN=\n");
  console.log(`bots/${id}/bot.mjs is ready. Next:
1. Make a bot at https://developers.zrzur.com and put its token into bots/${id}/.env, as in .env.example
2. npm run deploy ${id}
3. npm start ${id}
Then change bot.mjs. docs/BUILD.md explains the parts; npm run docs draws an icon and writes the pages.`);
}
