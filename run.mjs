// node run.mjs list | new BOT [NAME] | look BOT | emojis SERVER_ID [BOT] | deploy BOT [SERVER_ID] | start BOT… | start all
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { serverAddress } from "./core/address.mjs";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const ids = readdirSync(here("./bots/")).filter((id) => existsSync(here(`./bots/${id}/bot.mjs`))).sort();
const hasToken = (id) => existsSync(here(`./bots/${id}/.env`));
const [action, ...args] = process.argv.slice(2);

function fail(text) {
  console.error(text);
  process.exit(1);
}
function check(id) {
  if (!ids.includes(id)) fail(`Unknown bot: ${id}\nThere are: ${ids.join(", ")}`);
  if (!hasToken(id)) fail(`bots/${id}/.env is missing. Copy bots/${id}/.env.example to it and put the bot's token there.`);
}
// The file wins over the shell: a token that is set there must not log every bot in as the same one
const NOT_AGAIN = 78;
const loadEnv = (id) => Object.assign(process.env, parseEnv(readFileSync(here(`./bots/${id}/.env`), "utf8")));

if (action === "list") {
  for (const id of ids) console.log(`${hasToken(id) ? "●" : "○"} ${id}`);
  console.log("● has a token   ○ has none yet");
} else if (action === "deploy") {
  const [id, serverId] = args;
  if (!id) fail("Which bot? node run.mjs deploy BOT [SERVER_ID]");
  check(id);
  if (serverId && !/^[0-9A-Z]{26}$/.test(serverId)) fail("A server id has 26 letters and digits.");
  loadEnv(id);
  const { commandsJSON } = await import("./core/index.mjs");
  const { REST, Routes } = await import("@zrzur/sdk/bot");
  const module = await import(`./bots/${id}/bot.mjs`);
  const body = module.commandsJSON ? module.commandsJSON() : commandsJSON(module.default);
  try {
    const { apiUrl } = serverAddress();
    const rest = new REST(apiUrl ? { baseURL: apiUrl } : {}).setToken(process.env.ZRZUR_BOT_TOKEN);
    const me = await rest.get(Routes.user());
    await rest.put(serverId ? Routes.applicationGuildCommands(me._id, serverId) : Routes.applicationCommands(me._id), { body });
    console.log(`${id}: ${body.length} commands registered.`);
  } catch (error) {
    fail(`${id}: ${error.message}`);
  }
} else if (action === "new") {
  const { makeBot } = await import("./tools/new.mjs");
  try {
    await makeBot(args[0], args.slice(1).join(" "));
  } catch (error) {
    fail(error.message);
  }
} else if (action === "look") {
  // Gives the bot its icon and its cover, so nobody has to upload them by hand
  const [id] = args;
  if (!id) fail("Which bot? node run.mjs look BOT");
  check(id);
  loadEnv(id);
  const { dress } = await import("./tools/look.mjs");
  try {
    await dress(process.env.ZRZUR_BOT_TOKEN, here(`./bots/${id}/`));
    console.log(`${id}: icon and cover are set.`);
  } catch (error) {
    fail(`${id}: ${error.message}`);
  }
} else if (action === "emojis") {
  // Uploads the drawn signs to a server of yours. The bot that does it needs Manage Customisation there.
  const [serverId, id = ids.find(hasToken)] = args;
  if (!/^[0-9A-Z]{26}$/.test(serverId ?? "") || !id) fail("node run.mjs emojis SERVER_ID [BOT]");
  check(id);
  loadEnv(id);
  const { uploadEmojis } = await import("./tools/emojis.mjs");
  try {
    await uploadEmojis(process.env.ZRZUR_BOT_TOKEN, serverId);
  } catch (error) {
    fail(error.message);
  }
} else if (action === "start" && args.length === 1 && args[0] !== "all") {
  check(args[0]);
  loadEnv(args[0]);
  const { start } = await import("./core/index.mjs");
  const module = await import(`./bots/${args[0]}/bot.mjs`);
  try {
    await (module.start ?? (() => start(module.default, here(`./data/${args[0]}.db`))))();
  } catch (error) {
    console.error(`[${args[0]}] ${error.message}`);
    // A wrong token or a missing switch does not get better by trying again
    process.exit(/InvalidSession|Disallowed intents|ZRZUR_/.test(error.message) ? NOT_AGAIN : 1);
  }
} else if (action === "start" && args.length) {
  // Each bot in a process of its own: when one fails, the others go on.
  const wanted = args.includes("all") ? ids.filter(hasToken) : [...new Set(args)];
  wanted.forEach(check);
  if (!wanted.length) fail("No bot has a token yet. See: node run.mjs list");
  const children = new Map();
  let stopping = false;
  const run = (id, wait) => {
    if (stopping) return;
    const began = Date.now();
    const child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", here("./run.mjs"), "start", id], { stdio: "inherit" });
    children.set(id, child);
    child.on("exit", (code) => {
      if (stopping) return;
      if (code === NOT_AGAIN) return console.error(`[${id}] stays off until this is put right and it is started again`);
      const next = Date.now() - began > 60_000 ? 5_000 : Math.min(wait * 2, 300_000);
      console.error(`[${id}] stopped (${code}). Starting again in ${next / 1000} s`);
      setTimeout(() => run(id, next), next);
    });
  };
  wanted.forEach((id) => run(id, 2_500));
  const stop = () => {
    stopping = true;
    for (const child of children.values()) child.kill("SIGTERM");
    setTimeout(() => process.exit(0), 1_000);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
} else {
  console.log("node run.mjs list\nnode run.mjs new BOT [NAME]\nnode run.mjs look BOT\nnode run.mjs emojis SERVER_ID [BOT]\nnode run.mjs deploy BOT [SERVER_ID]\nnode run.mjs start BOT…\nnode run.mjs start all");
}
