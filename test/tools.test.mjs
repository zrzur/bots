import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { commandsJSON } from "../core/index.mjs";
import { makeBot } from "../tools/new.mjs";

test("npm run new makes a bot that works, and never writes over one", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "bots-")), root = pathToFileURL(`${folder}/`);
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  t.mock.method(console, "log", () => {});
  await makeBot("hello", "Hello Bot", root);
  const file = new URL("bots/hello/bot.mjs", root);
  writeFileSync(file, readFileSync(file, "utf8").replace("../../core/", new URL("../core/", import.meta.url).href));
  const bot = (await import(file)).default;
  assert.equal(bot.id, "hello"); assert.equal(bot.name.en, "Hello Bot");
  assert.deepEqual(commandsJSON(bot).map((c) => c.name), ["help", "hello", "settings", "my-data"]);
  await assert.rejects(makeBot("hello", "", root), /already there/);
  for (const bad of [undefined, "../up", "Hello", "a"]) await assert.rejects(makeBot(bad, "", root), /small letters/);
  await assert.rejects(makeBot("other", "`${1}`", root), /quotation/);
});
