import { mkdirSync, writeFileSync } from "node:fs";
import { Client } from "@zrzur/sdk/bot";
import { serverAddress } from "../core/address.mjs";
import { NAMES } from "../core/emoji.mjs";
import { tileFile } from "../core/sprites.mjs";

/** 128 × 128 */
export const emojiFile = (name) => tileFile(name);

const file = new URL("../data/emojis.json", import.meta.url);
function save(ids) {
  mkdirSync(new URL("./", file), { recursive: true });
  writeFileSync(file, JSON.stringify(ids, null, 1));
}

/** Signs that are there already are not uploaded again, so this can be started as often as you like */
export async function uploadEmojis(token, serverId, { client = new Client(serverAddress()), keep = save } = {}) {
  await client.loginHttp(token);
  const there = new Map((await client.emojis.list(serverId)).map((e) => [e.name, e._id]));
  const ids = {};
  const missing = NAMES.filter((name) => !there.has(`zb_${name}`)).length;
  if (missing) console.log(`${missing} signs to upload. Zrzur takes them slowly, so this needs a few minutes.`);
  for (const name of NAMES) {
    const known = there.get(`zb_${name}`);
    try {
      ids[name] = known ?? (await client.emojis.create(serverId, `zb_${name}`, await emojiFile(name)))._id;
    } catch (error) {
      if (error?.code !== "TooManyEmoji") throw error;
      console.log(`This server has no room for more emojis. ${Object.keys(ids).length} of ${NAMES.length} are there; the rest stays as it was.`);
      break;
    }
  }
  keep(ids);
  console.log(`${Object.keys(ids).length} signs are ready. Start the bots again to use them.`);
  return ids;
}
