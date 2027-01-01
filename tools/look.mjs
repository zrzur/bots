import { readFile } from "node:fs/promises";
import { REST } from "@zrzur/sdk/bot";
import { serverAddress } from "../core/address.mjs";

/** icon.png becomes the bot's picture, cover.png the picture behind its profile */
export async function dress(token, folder) {
  const { apiUrl } = serverAddress();
  const rest = new REST(apiUrl ? { baseURL: apiUrl } : {}).setToken(token);
  const avatar = await rest.uploadFile("avatars", await readFile(`${folder}icon.png`), "icon.png", "image/png");
  const background = await rest.uploadFile("backgrounds", await readFile(`${folder}cover.png`), "cover.png", "image/png");
  await rest.patch("/users/@me", { body: { avatar, profile: { background } } });
}
