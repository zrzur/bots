import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { PermissionFlagsBits as P } from "@zrzur/sdk/bot";
import { commandsJSON, install } from "../core/index.mjs";
import { saveSetting } from "../core/panel.mjs";
import { BOT, GENERAL, MEMBER_ROLE, MOD_ROLE, OWNER, SAMI, SERVER, VOICE, id, member, readyPacket, startBot, tick, user } from "./fake.mjs";
import { useEmojis } from "../core/emoji.mjs";

useEmojis({}); // the tests look for ordinary emojis, also where the drawn signs are installed already

const LINA = id(5), MODERATOR = id(6), SENIOR = id(7), STAFF = id(22), HIGH = id(23), POWER = id(24);
const PEOPLE = { [OWNER]: [], [SAMI]: [MEMBER_ROLE], [LINA]: [], [MODERATOR]: [STAFF], [SENIOR]: [HIGH] };
const bits = (...names) => Number(names.reduce((sum, n) => sum | P[n], 0n));
const ALL = (1n << 52n) - 1n;
const json = (type, status = 404) => Response.json({ type }, { status });
let n = 1000;

/** One bot in a small server. `say` acts as a person and returns what came back. */
async function world(name, { botRoles = true } = {}) {
  const bot = (await import(`../bots/${name}/bot.mjs`)).default;
  const ready = readyPacket();
  const server = ready.servers[0];
  server.default_permissions = bits("ViewChannel", "SendMessages", "ReadMessageHistory");
  server.roles = {
    [MOD_ROLE]: { name: "Bot", owner: BOT, rank: 1, permissions: { a: botRoles ? bits(...bot.permissions) : 0, d: 0 } },
    [HIGH]: { name: "Senior", rank: 2, permissions: { a: bits("BanMembers", "KickMembers", "ModerateMembers"), d: 0 } },
    [STAFF]: { name: "Staff", rank: 3, permissions: { a: bits("BanMembers", "KickMembers", "ModerateMembers", "ManageMessages"), d: 0 } },
    [POWER]: { name: "Power", rank: 6, permissions: { a: bits("ManageGuild"), d: 0 } },
    [MEMBER_ROLE]: { name: "Members", rank: 8, permissions: { a: 0, d: 0 } },
    [id(25)]: { name: "Blue", rank: 9, permissions: { a: 0, d: 0 } },
  };
  ready.channels.find((c) => c._id === GENERAL).role_permissions = undefined;
  const people = new Map(Object.entries(PEOPLE).map(([k, v]) => [k, [...v]]));
  ready.users = [user(BOT, { bot: { owner: OWNER } }), ...[...people.keys()].map((k) => user(k))];
  ready.members = [member(BOT, { roles: [MOD_ROLE] }), ...[...people].map(([k, roles]) => member(k, { roles }))];
  const posts = [], edits = [], calls = [];
  const fetch = async (url, init = {}) => {
    const { pathname: path } = new URL(String(url));
    const method = (init.method ?? "GET").toUpperCase();
    const body = typeof init.body === "string" && init.body ? JSON.parse(init.body) : undefined;
    const call = { method, path, body };
    calls.push(call);
    if (body) checkMessage(body.data ?? body);
    await api(url, init).catch((error) => { call.error = error; problems.push(error.message); }); // checks routes and fields when the API document is there
    if (method === "POST" && String(url).startsWith("http://cdn.test")) return Response.json({ id: `UPLOAD${++n}` });
    const part = path.split("/");
    if (path === "/" && method === "GET") return Response.json({ features: { autumn: { url: "http://cdn.test" } } });
    if (path === "/users/@me") return Response.json(user(BOT, { bot: { owner: OWNER } }));
    if (/^\/servers\/\w+\/members\/\w+$/.test(path)) {
      const who = part[4];
      if (who === BOT) return Response.json(member(BOT, { roles: [MOD_ROLE] }));
      if (!people.has(who)) return json("NotFound");
      if (method === "PATCH") people.set(who, body.roles ?? people.get(who));
      if (method === "DELETE") people.delete(who);
      return Response.json(member(who, { roles: people.get(who) ?? [] }));
    }
    if (method === "POST" && /^\/channels\/\w+\/messages$/.test(path)) {
      const m = { _id: id(++n), channel: part[2], author: BOT, ...body };
      posts.push(m);
      return Response.json(m);
    }
    if (method === "PATCH" && /^\/channels\/\w+\/messages\/\w+$/.test(path)) { edits.push(body); return Response.json({ _id: part[4], channel: part[2], author: BOT, ...body }); }
    if (method === "PATCH" && /^\/channels\/\w+$/.test(path)) { edits.push(body); return Response.json({ ...ready.channels.find((c) => c._id === part[2]), ...body }); }
    if (method === "GET" && /^\/channels\/\w+\/messages\/\w+$/.test(path)) return Response.json(posts.find((m) => m._id === part[4]) ?? { _id: part[4], channel: part[2], author: SAMI, content: "" });
    if (method === "POST" && /\/messages\/\w+\/threads$|^\/channels\/\w+\/threads$/.test(path)) return Response.json({ _id: id(++n), channel_type: "TextChannel", server: SERVER, parent: part[2], name: body.name, thread: { owner: BOT, archived: false, locked: false, tags: [], message_count: 0 } });
    if (method === "PUT" && path.includes("/permissions/")) return Response.json(ready.channels.find((c) => c._id === part[2]));
    if (method === "GET" && /^\/applications\/\w+\/commands$/.test(path)) return Response.json(commandsJSON(bot).map((c, k) => ({ ...c, _id: id(700 + k) })));
    if (method === "GET" && /^\/channels\/\w+\/messages$/.test(path)) return Response.json({ messages: [1, 2, 3].map(() => ({ _id: ulidNow(), channel: part[2], author: SAMI, content: "" })), users: [], members: [] });
    if (method === "PUT" && path.includes("/bans/")) return Response.json({ _id: { server: SERVER, user: part[4] } });
    if (method === "DELETE" && path.includes("/bans/")) return json("NotFound");
    if (method === "GET" && /^\/servers\/\w+$/.test(path)) return Response.json({ ...server, approximate_member_count: 42 });
    return new Response(null, { status: 204 });
  };
  const problems = [];
  const { fakeApi } = await import("./fake.mjs");
  const api = fakeApi();
  const started = await startBot({ ready, options: { fetch, intents: bot.intents } });
  const x = install(bot, started.client, ":memory:");
  const errors = [];
  x.log = (error) => errors.push(error?.message ?? String(error));
  await x.learnCommands();
  const say = async (who, raw, { channel = GENERAL, permissions, locale = "en", server: at = SERVER } = {}) => {
    const from = calls.length;
    const roles = people.get(who) ?? [];
    const held = permissions ? permissions.reduce((s, p) => s | P[p], BigInt(server.default_permissions))
      : who === OWNER ? ALL : roles.reduce((s, r) => s | BigInt(server.roles[r]?.permissions.a ?? 0), BigInt(server.default_permissions));
    started.push({ type: "InteractionCreate", interaction: {
      _id: id(++n), token: "tok", app_permissions: Number(ALL), app_permissions_string: String(ALL), application_id: BOT, version: 1, channel_id: channel, server_id: at ?? undefined, user: user(who), member: at ? member(who, { roles }) : undefined,
      locale, user_permissions: Number(held), user_permissions_string: String(held), ...raw,
    } });
    await tick(25);
    const open = () => { const mine = calls.slice(from), first = mine.find((c) => c.path.endsWith("/callback")); return !first || (/^Defer/.test(first.body.type) && !mine.some((c) => c.method === "PATCH" && c.path.includes("/interactions/"))); };
    for (let k = 0; k < 200 && open(); k++) await tick(20); // pictures take a moment
    const mine = calls.slice(from);
    const first = mine.filter((c) => c.path.endsWith("/callback"));
    assert.equal(first.length, 1, `exactly one first answer, got ${first.length}: ${errors}`);
    const last = mine.filter((c) => c.method === "PATCH" && c.path.includes("/interactions/")).at(-1)?.body;
    const shown = last ?? first[0].body.data ?? first[0].body;
    return { ms: undefined, type: first[0].body.type, data: first[0].body.data, last, private: first[0].body.data?.ephemeral === true, text: JSON.stringify(shown), ids: [...JSON.stringify(shown).matchAll(/"custom_id":"([^"]+)"/g)].map((m) => m[1]), modal: first[0].body.modal };
  };
  const TYPES = { string: "String", number: "Integer", boolean: "Boolean" };
  const options = (values = {}) => Object.entries(values).map(([name, v]) => (v && typeof v === "object" ? { name, type: Object.keys(v)[0], value: Object.values(v)[0] } : { name, type: TYPES[typeof v], value: v }));
  const run = (who, command, values, more) => {
    const [name, sub] = command.split(" ");
    const list = options(values);
    const resolved = { users: {}, members: {}, roles: {}, channels: {} };
    for (const { type, value } of list) {
      if (type === "User") { resolved.users[value] = user(value, value === BOT ? { bot: { owner: OWNER } } : {}); if (people.has(value)) resolved.members[value] = member(value, { roles: people.get(value) }); }
      if (type === "Role") resolved.roles[value] = { _id: value, ...server.roles[value] };
      if (type === "Channel") resolved.channels[value] = ready.channels.find((c) => c._id === value);
    }
    return say(who, { type: "Command", command: { id: id(301), name, type: "ChatInput", options: sub ? [{ name: sub, type: "SubCommand", options: list }] : list, resolved } }, more);
  };
  const press = (who, custom_id, more) => say(who, { type: "Component", message_id: id(400), component: { custom_id, component_type: "Button" } }, more);
  const choose = (who, custom_id, values, more) => say(who, { type: "Component", message_id: id(400), component: { custom_id, component_type: "StringSelect", values: [].concat(values) } }, more);
  const apps = (who, name, target, type = "User") => say(who, { type: "Command", command: { id: id(302), name, type, target_id: target, resolved: type === "User" ? { users: { [target]: user(target) }, members: people.has(target) ? { [target]: member(target, { roles: people.get(target) }) } : {} } : {} } });
  /** Settings the way the panel saves them */
  const set = (values) => { for (const [key, value] of Object.entries(values)) { const problem = saveSetting({ guild: started.client.guilds.cache.get(SERVER), guildId: SERVER, member: started.client.guilds.cache.get(SERVER).members.cache.get(OWNER), locale: "en" }, x, key, value); if (problem) return problem[0]; } };
  const submit = (who, custom_id, fields, more) => say(who, { type: "ModalSubmit", message_id: id(400), modal: { custom_id, fields: Object.entries(fields).map(([k, value]) => ({ custom_id: k, value })) } }, more);
  const complete = (who, command, focused, value) => { const [name, sub] = command.split(" "); const o = [{ name: focused, type: "String", value }]; return say(who, { type: "Autocomplete", command: { id: id(301), name, type: "ChatInput", options: sub ? [{ name: sub, type: "SubCommand", options: o }] : o, focused } }); };
  const end = (expected = 0) => {
    x.stop(); started.client.destroy();
    assert.deepEqual(problems, []);
    assert.equal(errors.length, expected, errors.join("\n"));
  };
  return { bot, x, server, people, posts, edits, calls, errors, choose, apps, set, run, press, submit, complete, end, push: started.push, client: started.client, chat: async (who, content = "") => { started.push({ type: "Message", _id: id(++n), channel: GENERAL, author: who, user: user(who), member: member(who, { roles: people.get(who) ?? [] }), content }); await tick(15); } };
}
const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function ulidNow() { let t = Date.now() - 1000, s = ""; for (let k = 0; k < 10; k++) { s = ABC[t % 32] + s; t = Math.floor(t / 32); } return s + String(++n).padStart(16, "0"); }
const CHANNEL = GENERAL;
/** The limits the server has for messages */
function checkMessage(m) {
  const ids = [], count = { all: 0, text: 0 };
  const walk = (b) => {
    if (Array.isArray(b)) return b.forEach(walk);
    if (!b || typeof b !== "object") return;
    if (b.type) count.all++;
    if (b.type === "ActionRow") assert.ok(b.components.length >= 1 && b.components.length <= 5);
    if (b.type === "Container") assert.ok(b.components.filter((c) => c.type === "ActionRow").length <= 5 && b.components.length);
    if (b.type === "Text") { assert.ok(b.content.trim(), "empty text"); count.text += b.content.length; }
    if (b.custom_id !== undefined) { assert.ok(b.custom_id.length >= 1 && b.custom_id.length <= 100, `custom id: ${b.custom_id}`); ids.push(b.custom_id); }
    if (b.type === "Button") { assert.ok(b.label || b.emoji, "a button with nothing on it"); assert.ok((b.label ?? "x").trim(), "an empty label"); }
    for (const o of b.options ?? []) for (const key of ["label", "value", "description"]) if (o[key] !== undefined && o[key] !== null) assert.ok(o[key].length >= 1 && o[key].length <= 100, `option ${key}: ${o[key]}`);
    for (const key of ["components", "accessory", "text", "items"]) if (b[key] && typeof b[key] === "object") walk(b[key]);
  };
  walk(m.components);
  if (!m.components) return;
  assert.equal(new Set(ids).size, ids.length, `double custom id: ${ids}`);
  assert.ok(count.all <= 40 && count.text <= 4000, JSON.stringify(count));
}
/** Runs work with a clock that is `ms` ahead */
const until = async (ready) => { for (let k = 0; k < 200 && !ready(); k++) await tick(20); };
async function later(ms, work) { const real = Date.now; Date.now = () => real() + ms; try { await work(); } finally { Date.now = real; } }

const bots = readdirSync(new URL("../bots/", import.meta.url)).filter((b) => b !== "tickets");
for (const name of bots)
  test(`${name}: help, settings, data, and no settings for everybody`, async () => {
    const w = await world(name);
    const commands = commandsJSON(w.bot);
    assert.equal(new Set(commands.map((c) => c.name)).size, commands.length);
    for (const locale of ["ar", "de", "fr", "es", "ru", "zh-CN", "xx"]) assert.ok((await w.run(LINA, "help", {}, { locale })).private);
    assert.doesNotMatch((await w.run(LINA, "help")).text, /settings/);
    assert.match((await w.run(OWNER, "help")).text, /"settings"/);
    assert.ok(!/`\/\w/.test((await w.run(OWNER, "help")).text), "commands can be pressed");
    assert.match((await w.press(LINA, "my-data")).text, /What I keep/);
    assert.match((await w.run(LINA, "settings")).text, /Manage server/);
    assert.match((await w.choose(LINA, "cfg", "language")).text, /Manage server/);
    for (const locale of ["ar", "zh"]) assert.match((await w.run(OWNER, "settings", {}, { locale })).text, /"cfg"/);
    for (const [key, s] of Object.entries(w.bot.settings ?? {})) { // every setting can be opened, set and switched off
      const opened = await w.choose(OWNER, "cfg", key);
      if (s.type === "boolean") assert.match(opened.text, /Saved/);
      else if (s.choices || ["channel", "role"].includes(s.type)) {
        const value = s.type === "channel" ? (s.voice ? VOICE : GENERAL) : s.type === "role" ? MEMBER_ROLE : Object.keys(s.choices).at(-1);
        assert.ok(opened.ids.includes(`cfg-set:${key}`));
        assert.match((await w.choose(OWNER, `cfg-set:${key}`, value)).text, /Saved/);
        if (s.type === "role" && s.give) assert.match((await w.choose(OWNER, `cfg-set:${key}`, POWER)).text, /can't give/);
      } else {
        assert.equal(opened.type, "Modal");
        const value = s.type === "integer" ? String(s.min ?? 1) : s.find ? "vienna" : "Hello {count}";
        let now = await w.submit(OWNER, `cfg-form:${key}`, { value });
        if (now.ids.includes(`cfg-set:${key}`)) { assert.match(now.text, /Vienna/); now = await w.choose(OWNER, `cfg-set:${key}`, JSON.parse(now.text).components[0].components.at(-2).components[0].options[0].value); }
        assert.match(now.text, /Saved/, key);
        if (s.type === "integer") assert.match((await w.submit(OWNER, `cfg-form:${key}`, { value: "-5" })).text, /does not fit/);
      }
      if (s.default === undefined) { await w.press(OWNER, `cfg-off:${key}`); assert.equal(w.x.settings(SERVER)[key], undefined); }
    }
    assert.match((await w.choose(OWNER, "cfg-set:language", "de")).text, /Deutsch/);
    assert.match((await w.run(LINA, "my-data")).text, /What I keep/);
    assert.match((await w.run(LINA, "help", {}, { server: null })).text, /./);
    assert.match((await w.press(LINA, "unknown:1")).text, /no longer/);
    assert.match((await w.press(LINA, "constructor")).text, /no longer/);
    await w.x.tick();
    w.push({ type: "ServerMemberLeave", id: SERVER, user: BOT, reason: "Kick" });
    await tick();
    assert.equal(w.x.q("SELECT COUNT(*) AS n FROM settings").get().n, 0);
    w.end();
  });

test("levels: XP, one a minute, announcement, reward, stop", async () => {
  const w = await world("levels");
  assert.equal(w.set({ channel: CHANNEL, language: "en" }), undefined);
  assert.match((await w.run(OWNER, "level-rewards add", { level: 1, role: { Role: POWER } })).text, /can't give/);
  assert.match((await w.run(OWNER, "level-rewards add", { level: 1, role: { Role: id(25) } })).text, /Done/);
  await w.chat(LINA); await w.chat(LINA);
  assert.equal(w.x.q("SELECT messages FROM xp").get().messages, 1);
  w.x.q("UPDATE xp SET xp = 150, last = 0").run();
  await w.chat(LINA); await until(() => w.posts.length);
  assert.match(w.posts.at(-1).content, /level \*\*1\*\*/);
  assert.ok(w.people.get(LINA).includes(id(25)));
  const card = await w.run(LINA, "rank"); assert.ok(!card.private); assert.match(card.text, /UPLOAD/);
  assert.match((await w.apps(SAMI, "Show level", LINA)).text, /UPLOAD/);
  assert.match((await w.press(SAMI, "page:top:0:week")).text, /This week/);
  assert.match((await w.press(SAMI, "board:all")).text, /UPLOAD/);
  const join = (who) => w.push({ type: "VoiceChannelJoin", id: VOICE, state: { id: who, joined_at: 0, is_receiving: true, is_publishing: true } });
  join(LINA); await tick(); await later(61_000, () => w.x.tick()); assert.equal(w.x.q("SELECT minutes FROM xp").get().minutes, 0); // alone
  join(SAMI); await tick(); await later(122_000, () => w.x.tick()); assert.equal(w.x.q("SELECT SUM(minutes) AS n FROM xp").get().n, 2);
  await w.press(SAMI, "my-data-delete");
  assert.match((await w.run(SAMI, "top")).text, /🥇/);
  await w.run(LINA, "level-stop"); await w.chat(LINA); await later(183_000, () => w.x.tick()); await w.press(SAMI, "my-data-delete");
  assert.equal(w.x.q("SELECT COUNT(*) AS n FROM xp").get().n, 0);
  w.end();
});

test("guard: ranks, confirmation, log, history", async () => {
  const w = await world("guard");
  assert.equal(w.set({ log: CHANNEL, language: "en" }), undefined);
  const against = (who) => ({ member: { User: who }, reason: "being rude" });
  assert.match((await w.run(LINA, "ban", against(SAMI))).text, /Ban members/);
  assert.match((await w.run(MODERATOR, "ban", against(MODERATOR))).text, /yourself/);
  assert.match((await w.run(MODERATOR, "ban", against(OWNER))).text, /protected/);
  assert.match((await w.run(MODERATOR, "ban", against(BOT))).text, /protected/);
  assert.match((await w.run(MODERATOR, "ban", against(SENIOR))).text, /below your highest/);
  const asked = await w.run(MODERATOR, "ban", against(SAMI));
  assert.match((await w.press(SENIOR, asked.ids[0])).text, /not for you/);
  assert.equal(w.calls.filter((c) => c.path.includes("/bans/")).length, 0);
  assert.match((await w.press(MODERATOR, asked.ids[0])).text, /Done/);
  assert.equal(w.calls.filter((c) => c.method === "PUT" && c.path.endsWith(`/bans/${SAMI}`)).length, 1);
  assert.match((await w.press(MODERATOR, asked.ids[0])).text, /no longer/);
  assert.match(JSON.stringify(w.posts.at(-1)), /Case 1/);
  const quiet = await w.run(MODERATOR, "timeout", { member: { User: LINA }, time: 60, reason: "flooding" });
  w.people.set(LINA, [HIGH]); // got a higher role before the press
  assert.match((await w.press(MODERATOR, quiet.ids[0])).text, /below your highest/);
  w.people.set(LINA, []);
  const again = await w.run(MODERATOR, "timeout", { member: { User: LINA }, time: 60, reason: "flooding" });
  assert.match((await w.press(MODERATOR, again.ids[0])).text, /Done/);
  const warn = await w.run(MODERATOR, "warn", { member: { User: LINA }, reason: "<@x> @everyone stop" });
  assert.ok(!warn.private && !warn.text.includes("@everyone"));
  assert.match((await w.run(MODERATOR, "history", { member: { User: LINA } })).text, /Case 3/);
  assert.equal((await w.apps(LINA, "Report message", id(950), "Message")).type, "Modal");
  assert.match((await w.submit(LINA, `report-form:${id(950)}`, { reason: "insult <@x>" })).text, /Thank you/);
  assert.match(JSON.stringify(w.posts.at(-1)), /Report 1/);
  assert.match((await w.press(LINA, "report:1:delete")).text, /Manage messages/);
  assert.equal((await w.press(MODERATOR, "report:1:warn")).type, "Modal");
  assert.match((await w.press(MODERATOR, "report:1:timeout")).text, /not in the server|are you sure/);
  assert.match((await w.press(MODERATOR, "report:1:delete")).text, /Message deleted by/);
  assert.match((await w.apps(LINA, "Warn", SAMI)).text, /Timeout members/);
  w.set({ warnings: 2 }); w.x.q("DELETE FROM cases").run();
  for (let k = 0; k < 2; k++) await w.submit(MODERATOR, `warn-form:${LINA}`, { reason: "again" });
  assert.deepEqual(w.x.q("SELECT action FROM cases ORDER BY number").all().map((c) => c.action), ["warn", "warn", "timeout"]);
  assert.match((await w.press(LINA, `page:history:0:${LINA}`)).text, /Timeout members/);
  assert.match((await w.run(OWNER, "lock")).text, /Manage permissions/);
  assert.match((await w.run(MODERATOR, "purge", { count: 3 })).text, /deleted: 3/);
  assert.match((await w.run(MODERATOR, "unban", { "user-id": id(99), reason: "mistake" })).text, /not banned/);
  assert.match((await w.run(OWNER, "case-delete", { number: 3 })).text, /Done/);
  w.end();
});

test("roles: choose, get, give back, only one, list, change", async () => {
  const w = await world("roles");
  const make = (more) => w.run(OWNER, "role-menu create", { channel: { Channel: GENERAL }, title: "Pick", ...more });
  assert.match((await make({ "only-one": true })).text, /choose the roles/);
  assert.match((await w.choose(LINA, "roles-chosen:1", [MEMBER_ROLE])).text, /Manage roles/);
  assert.match((await w.choose(OWNER, "roles-chosen:1", [MEMBER_ROLE, POWER])).text, /can't give/);
  assert.match((await w.choose(OWNER, "roles-chosen:1", [MEMBER_ROLE, id(25)])).text, /Done/);
  assert.equal(w.posts.length, 1);
  await w.press(LINA, `role:1:${MEMBER_ROLE}`); assert.deepEqual(w.people.get(LINA), [MEMBER_ROLE]);
  await w.press(LINA, `role:1:${id(25)}`); assert.deepEqual(w.people.get(LINA), [id(25)]);
  await w.press(LINA, `role:1:${id(25)}`); assert.deepEqual(w.people.get(LINA), []);
  assert.match((await w.press(LINA, `role:1:${STAFF}`)).text, /no longer/);
  await make({ style: "list" }); await w.choose(OWNER, "roles-chosen:2", [MEMBER_ROLE, id(25)]);
  w.people.set(LINA, [HIGH]);
  await w.choose(LINA, "roles:2", [MEMBER_ROLE, id(25)]); assert.deepEqual(w.people.get(LINA), [HIGH, MEMBER_ROLE, id(25)]);
  await w.choose(LINA, "roles:2", []); assert.deepEqual(w.people.get(LINA), [HIGH]); // other roles stay
  assert.match((await w.choose(LINA, "roles:2", [STAFF])).text, /no longer/);
  assert.match((await w.run(OWNER, "role-menu change", { number: 2 })).text, /choose the roles/);
  await w.choose(OWNER, "roles-chosen:2", [MEMBER_ROLE]); assert.equal(w.posts.length, 2); assert.equal(w.edits.length, 1);
  assert.match((await w.run(OWNER, "role-menu delete", { number: 1 })).text, /Done/);
  w.end();
});

test("welcome: greeting, first role, goodbye, no flood", async () => {
  const w = await world("welcome");
  assert.equal(w.set({ channel: CHANNEL, goodbye: CHANNEL, role: MEMBER_ROLE, text: "Hi {user} @everyone in {server}", language: "en" }), undefined);
  assert.match((await w.run(OWNER, "welcome-test")).text, /Done/); assert.equal(w.posts.at(-1).attachments.length, 1); assert.match((await w.press(LINA, `wave:${OWNER}`)).text, /waved/); await w.x.tick(); w.posts.length = 0;
  w.push({ type: "ServerMemberJoin", id: SERVER, user: LINA, member: member(LINA) }); await until(() => w.posts.length);
  assert.ok(w.people.get(LINA).includes(MEMBER_ROLE));
  assert.ok(JSON.stringify(w.posts.at(-1)).includes(`Hi <@${LINA}>`) && !JSON.stringify(w.posts.at(-1)).includes("@everyone"));
  w.push({ type: "ServerMemberLeave", id: SERVER, user: SAMI, reason: "Leave" }); await until(() => w.posts.length > 1);
  assert.match(w.posts.at(-1).content, /has left/);
  for (let k = 0; k < 20; k++) w.push({ type: "ServerMemberJoin", id: SERVER, user: LINA, member: member(LINA, { roles: [MEMBER_ROLE] }) });
  await tick(60);
  assert.ok(w.posts.length <= 10);
  w.end();
});

test("giveaways: enter, leave, role, end, reroll, forget", async () => {
  const w = await world("giveaways");
  assert.match((await w.run(OWNER, "giveaway start", { prize: "A mug", time: 10, role: { Role: MEMBER_ROLE } })).text, /Done/);
  assert.match((await w.press(LINA, "enter:1")).text, /Only with the role/);
  assert.match((await w.press(SAMI, "enter:1")).text, /You are in/);
  assert.match((await w.press(SAMI, "enter:1")).text, /left/);
  await w.press(SAMI, "enter:1"); await w.x.tick();
  assert.match(JSON.stringify(w.edits.at(-1)), /Enter · 1/); assert.equal(w.edits.at(-1).embeds[0].progress.duration_ms, 600_000);
  assert.match((await w.press(LINA, "page:people:0:1")).text, new RegExp(SAMI));
  await later(11 * 60_000, () => w.x.tick());
  assert.ok(w.posts.at(-1).content.includes(SAMI)); assert.equal(w.posts.at(-1).attachments.length, 1);
  const count = w.posts.length; await later(12 * 60_000, () => w.x.tick()); assert.equal(w.posts.length, count);
  assert.match((await w.press(SAMI, "enter:1")).text, /no longer/);
  assert.match((await w.run(OWNER, "giveaway reroll", { number: 1 })).text, /Nobody/);
  await w.press(SAMI, "my-data-delete");
  assert.ok(!JSON.stringify(w.x.q("SELECT * FROM giveaways").all()).includes(SAMI));
  w.end();
});

test("giveaways: cancel, and a stranger can't start one", async () => {
  const w = await world("giveaways");
  assert.match((await w.run(LINA, "giveaway start", { prize: "A mug", time: 10 })).text, /Manage server/);
  await w.run(OWNER, "giveaway start", { prize: "A mug", time: 4320 });
  assert.equal(w.posts[0].embeds?.length ?? 0, 0); // a bar lasts a day at most
  assert.match((await w.run(OWNER, "giveaway cancel", { number: 1 })).text, /Done/);
  assert.match(JSON.stringify(w.edits.at(-1)), /cancelled/);
  w.end();
});

test("ideas: form, votes, decision, forget", async () => {
  const w = await world("ideas");
  assert.match((await w.run(LINA, "suggest")).text, /not set up/);
  assert.equal(w.set({ channel: CHANNEL, language: "en" }), undefined);
  assert.equal((await w.run(LINA, "suggest")).type, "Modal");
  assert.match((await w.submit(LINA, "idea", { text: "More @everyone emojis please" })).text, /Thank you/);
  assert.ok(!JSON.stringify(w.posts.at(-1)).includes("@everyone"));
  assert.equal((await w.press(SAMI, "vote:1:1")).type, "UpdateMessage");
  await w.press(SAMI, "vote:1:-1"); assert.equal(w.x.q("SELECT vote FROM votes").get().vote, -1);
  await w.press(SAMI, "vote:1:-1"); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM votes").get().n, 0);
  assert.match((await w.press(SAMI, "talk:1")).text, /discussion is here/);
  assert.match((await w.press(LINA, "manage:1")).text, /Manage messages/); assert.match((await w.press(MODERATOR, "manage:1")).text, /decide:1/);
  assert.equal((await w.choose(MODERATOR, "decide:1", "planned")).type, "Modal"); assert.match((await w.submit(MODERATOR, "decided:1:planned", { words: "" })).text, /Done/);
  assert.match((await w.run(LINA, "ideas")).text, /🛠️/);
  assert.match((await w.run(LINA, "idea-answer", { number: 1, decision: "approved" })).text, /Manage messages/);
  assert.match((await w.run(MODERATOR, "idea-answer", { number: 1, decision: "approved", answer: "Good" })).text, /Done/);
  assert.match(JSON.stringify(w.edits.at(-1)), /Approved.*Good/);
  await w.press(LINA, "my-data-delete");
  assert.equal(w.x.q("SELECT COUNT(*) AS n FROM ideas").get().n, 0);
  w.end();
});

test("noor: city, times, verse, notices only once", async () => {
  const w = await world("noor");
  assert.match((await w.run(LINA, "prayer")).text, /Choose a city/);
  const found = await w.complete(LINA, "prayer", "city", "دمش"); assert.match(found.text, /Damascus/);
  assert.match((await w.run(LINA, "prayer", { city: "Vienna" }, { locale: "de" })).text, /Gebetszeiten · Vienna, Österreich/);
  assert.match((await w.run(LINA, "prayer", { city: "القدس" }, { locale: "ar", server: null })).text, /مواقيت الصلاة · القدس"|مواقيت الصلاة · القدس\\n/);
  assert.match((await w.run(LINA, "qibla", { city: "Vienna" })).text, /136\.\d°|137\.\d°/);
  assert.match((await w.run(LINA, "verse", { surah: "البقرة", number: 255 })).text, /2:255/);
  assert.match((await w.run(LINA, "verse", { surah: "2", number: 282 })).text, /2:282/);
  assert.match((await w.run(LINA, "verse", { surah: "1", number: 8 })).text, /no such verse/);
  assert.match((await w.press(LINA, "verse:2:2:f")).text, /2:2"/); assert.match((await w.press(LINA, "verse:200:1")).text, /no longer/);
  const shared = await w.press(LINA, "share:v:1:1"); assert.ok(!shared.private); assert.match(shared.text, /1:1/);
  for (const what of ["share:u:3", "share:d:2"]) assert.ok(!(await w.press(LINA, what)).private);
  assert.match((await w.press(LINA, "another:dua")).text, /another:dua/);
  const times = await w.run(LINA, "prayer", { city: "Vienna" }); const key = times.ids.find((i) => i.startsWith("prayer-day"));
  assert.match((await w.press(LINA, key)).text, /Today/);
  assert.match((await w.press(LINA, times.ids.find((i) => i.startsWith("prayer-show")))).text, /UPLOAD/);
  assert.match((await w.run(LINA, "hijri")).text, /Ramadan\*\*: \d+ days/);
  const { daysUntil } = await import("../bots/noor/bot.mjs"); assert.equal(daysUntil(9, 1, Date.parse("2027-02-07T12:00Z"), "Asia/Riyadh"), 1);
  for (const c of ["verse", "dua", "dhikr", "tasbih"]) for (const locale of ["ar", "de", "zh"]) assert.ok((await w.run(LINA, c, {}, { locale })).private);
  assert.match((await w.press(LINA, "tasbih:33")).text, /# 33/);
  assert.equal(w.set({ city: "Nowhereville" }), "badValue");
  assert.equal(w.set({ channel: CHANNEL, city: "Makkah", dhikr_hours: 6, language: "ar" }), undefined);
  const { findCities, timesFor } = await import("../bots/noor/bot.mjs");
  const at = timesFor(findCities("Makkah")[0], Date.now() + 86_400_000).maghrib + 60_000;
  await later(at - Date.now(), async () => { await w.x.tick(); await w.x.tick(); });
  const all = w.posts.map((p) => JSON.stringify(p));
  assert.equal(all.filter((p) => p.includes("حان الآن وقت صلاة المغرب")).length, 1);
  assert.equal(all.filter((p) => p.includes("ذكر")).length, 1);
  w.end();
});

test("arcade: whole games, turns, strangers, questions", async () => {
  const w = await world("arcade");
  assert.equal(w.set({ language: "en" }), undefined);
  const start = await w.run(SAMI, "xo", { opponent: { User: LINA } });
  assert.ok(start.ids.every((x) => x.length <= 100) && start.ids.length === 9);
  assert.match((await w.press(OWNER, start.ids[0])).text, /not for you/);
  assert.match((await w.press(LINA, start.ids[0])).text, /not your turn/);
  let now = start;
  for (const [who, cell] of [[SAMI, 0], [LINA, 3], [SAMI, 1], [LINA, 4], [SAMI, 2]]) now = await w.press(who, now.ids[cell]);
  assert.match(now.text, /wins/);
  assert.match((await w.press(OWNER, now.ids.at(-1))).text, /not for you/); assert.equal((await w.press(LINA, now.ids.at(-1))).ids.length, 9);
  const rps = await w.run(SAMI, "rps", { opponent: { User: LINA } });
  const half = await w.press(SAMI, rps.ids[0]); assert.ok(!/🪨 ·/.test(half.text) && half.ids.length === 3);
  assert.match((await w.press(OWNER, rps.ids[1])).text, /not for you/);
  assert.match((await w.press(LINA, rps.ids[1])).text, new RegExp(`🏆 <@${LINA}>`));
  assert.match((await w.press(SAMI, (await w.run(SAMI, "rps")).ids[0])).text, /draw|wins/);
  const { slide } = await import("../bots/arcade/games.mjs");
  assert.deepEqual(slide("1111000000000000", "l"), { board: "2200000000000000", points: 8 }); assert.equal(slide("1000100000000000", "d").board, "0000000000002000");
  const tiles = await w.run(SAMI, "2048"); assert.match((await w.press(LINA, tiles.ids[0])).text, /not for you/);
  let game = tiles; for (let k = 0; k < 12 && game.ids.length === 4; k++) { const before = game.ids; for (const q of before) { const next = await w.press(SAMI, q); if (next.type === "UpdateMessage") { game = next; break; } } }
  assert.equal((await w.apps(SAMI, "Play tic-tac-toe", LINA)).ids.length, 9);
  const { xo, four } = await import("../bots/arcade/games.mjs");
  for (let round = 0; round < 30; round++) { // nobody beats the bot at tic-tac-toe
    let b = xo.empty;
    while (!xo.result(b)) { const free = [...b].flatMap((c, k) => (c === "0" ? [k] : [])); b = xo.play(b, free[Math.floor(Math.random() * free.length)]); if (!xo.result(b)) b = xo.play(b, xo.best(b)); }
    assert.notEqual(xo.result(b), "1");
  }
  const c4 = await w.run(SAMI, "four", {}); assert.equal(c4.ids.length, 7); assert.ok(c4.ids.every((x) => x.length <= 100));
  const played = await w.press(SAMI, c4.ids[0]); assert.match(played.text, /🔴/); assert.match(played.text, /🟡/);
  for (const b of [four.empty, "2".repeat(42), "120".repeat(14)]) assert.equal(four.unpack(four.pack(b)), b);
  assert.equal(four.result("0".repeat(35) + "1111000"), "1");
  for (const game of ["flags", "sums"]) {
    const q = await w.run(SAMI, game);
    const right = w.x.q("SELECT id, answer FROM rounds ORDER BY id DESC").get();
    assert.match((await w.press(LINA, `pick:${right.id}:${(right.answer + 1) % 4}`)).text, /not right/);
    assert.match((await w.press(LINA, `pick:${right.id}:${right.answer}`)).text, /not right/);
    assert.match((await w.press(SAMI, `pick:${right.id}:${right.answer}`)).text, /✅/);
    assert.equal(q.ids.length, 4);
  }
  assert.match((await w.press(SAMI, "ask:flags")).text, /Which country/);
  assert.match((await w.run(LINA, "scores")).text, /· 2/);
  w.end();
});

test("herald: dates, zones, form, posting, once", async () => {
  const { nextTime } = await import("../bots/herald/bot.mjs");
  const at = (text) => Date.parse(text);
  assert.equal(nextTime({ date: "2027-03-27", time: "09:00", repeat: "daily" }, "Europe/Vienna", at("2027-03-27T10:00Z")), at("2027-03-28T07:00Z")); // summer time begins
  assert.equal(nextTime({ date: "2027-01-01", time: "18:00", repeat: "weekly" }, "UTC", at("2027-01-01T18:00Z")), at("2027-01-08T18:00Z"));
  assert.equal(nextTime({ date: "2027-01-01", time: "18:00", repeat: "once" }, "UTC", at("2027-01-01T18:00Z")), null);
  const w = await world("herald");
  assert.equal(w.set({ timezone: "Mars/Base" }), "badValue");
  assert.equal(w.set({ timezone: "Europe/Vienna" }), undefined);
  assert.match((await w.run(OWNER, "announce add", { channel: { Channel: GENERAL }, time: "25:00", repeat: "daily" })).text, /18:30/);
  assert.match((await w.run(OWNER, "announce add", { channel: { Channel: GENERAL }, time: "10:00", repeat: "daily", date: "2027-02-31" })).text, /18:30/);
  const form = await w.run(OWNER, "announce add", { channel: { Channel: GENERAL }, time: "10:00", repeat: "daily" });
  assert.equal(form.type, "Modal");
  assert.match((await w.submit(LINA, "job:1", { text: "x" })).text, /Manage server/);
  const words = { title: "", text: "Good morning @everyone", url: "", label: "" };
  for (const url of ["http://x.example", "javascript:alert(1)", "https://a:b@x.example"]) assert.match((await w.submit(OWNER, "job:1", { ...words, url })).text, /can't be used/);
  assert.match((await w.submit(OWNER, "job:1", words)).text, /Next time/);
  assert.match((await w.run(OWNER, "announce list")).text, /open/); assert.match((await w.press(LINA, "page:jobs:0")).text, /Manage server/);
  assert.match((await w.choose(OWNER, "open", "1")).text, /do:1:send/);
  assert.match((await w.press(OWNER, "do:1:pause")).text, /Paused/); await later(26 * 3_600_000, () => w.x.tick()); assert.equal(w.posts.length, 0);
  assert.match((await w.press(OWNER, "do:1:pause")).text, /⏰/); assert.equal((await w.press(OWNER, "do:1:edit")).type, "Modal");
  await later(25 * 3_600_000, async () => { w.x.q("UPDATE jobs SET next_at = ?").run(Date.now() - 1000); await w.x.tick(); await w.x.tick(); });
  assert.equal(w.posts.length, 1); assert.ok(!w.posts[0].content.includes("@everyone"));
  assert.match((await w.run(OWNER, "announce list")).text, /Every day/);
  await w.submit(OWNER, "job:1", { ...words, title: "News", url: "https://zrzur.com/news", label: "Read" });
  assert.match((await w.press(OWNER, "do:1:send")).text, /Sent/); assert.match(JSON.stringify(w.posts.at(-1)), /News.*zrzur\.com\/news/);
  assert.match((await w.press(OWNER, "do:1:delete")).text, /Done/);
  w.end();
});

test("birthdays: save, post once, people who left", async () => {
  const w = await world("birthdays");
  assert.match((await w.run(LINA, "birthday set", { day: 31, month: 2 })).text, /no such day/);
  assert.match((await w.run(LINA, "birthday set", { day: 5, month: 3 })).text, /March 5|5 March/);
  await w.run(SAMI, "birthday set", { day: 5, month: 3 }); w.people.delete(SAMI);
  assert.equal(w.set({ channel: CHANNEL, hour: 9, language: "en", role: id(25) }), undefined);
  const day = Date.UTC(new Date().getUTCFullYear() + 1, 2, 5, 9, 5);
  await later(day - Date.now(), async () => { await w.x.tick(); await w.x.tick(); });
  assert.equal(w.posts.length, 1); assert.ok(w.posts[0].content.includes(LINA) && !w.posts[0].content.includes(SAMI));
  assert.equal(w.posts[0].attachments.length, 1); assert.ok(w.people.get(LINA).includes(id(25)));
  await later(day - Date.now() + 25 * 3_600_000, () => w.x.tick()); assert.ok(!w.people.get(LINA).includes(id(25)));
  assert.match((await w.run(LINA, "birthday next")).text, new RegExp(LINA));
  assert.match((await w.run(LINA, "birthday remove")).text, /Done/);
  w.end();
});

test("answers: write, find, post, delete", async () => {
  const w = await world("answers");
  assert.match((await w.run(LINA, "answer-edit write", { name: "Rules" })).text, /Manage messages/);
  const form = await w.run(MODERATOR, "answer-edit write", { name: "Rules: all" }); assert.equal(form.type, "Modal");
  assert.match((await w.submit(LINA, "write:1", { name: "rules all", text: "x" })).text, /Manage messages/);
  assert.match((await w.submit(MODERATOR, "write:1", { name: "Rules", text: "Be kind" })).text, /Be kind/); assert.match((await w.submit(MODERATOR, "write:1", { name: "Rules", text: "Be kind" })).text, /wrong/);
  await w.run(MODERATOR, "answer-edit write", { name: "rules" }); await w.submit(MODERATOR, "write:2", { name: "Rules all", text: "Be kind" }); // renamed
  assert.equal(w.x.q("SELECT COUNT(*) AS n FROM answers").get().n, 1);
  assert.match((await w.run(MODERATOR, "answer-edit panel")).text, /Done/); assert.match(JSON.stringify(w.posts.at(-1)), /rules all/);
  const faq = await w.choose(LINA, "faq", "rules all"); assert.ok(faq.private); assert.match(faq.text, /Be kind/);
  assert.match((await w.apps(MODERATOR, "Save as answer", id(951), "Message")).text, /can't read/);
  assert.match((await w.complete(LINA, "answer", "name", "RUL")).text, /rules all/);
  const shown = await w.run(LINA, "answer", { name: "rules all", for: { User: SAMI } }); assert.ok(!shown.private); assert.match(shown.text, /Be kind/);
  assert.ok((await w.run(LINA, "answer", { name: "rules all", private: true })).private);
  assert.match((await w.run(LINA, "answer-list")).text, /rules all/);
  assert.match((await w.run(MODERATOR, "answer-edit delete", { name: "rules all" })).text, /Done/);
  w.end();
});

test("coins: daily, gifts, shop, money back", async () => {
  const w = await world("coins");
  assert.equal(w.set({ language: "en" }), undefined);
  assert.match((await w.run(LINA, "daily")).text, /\+100/);
  assert.match((await w.run(LINA, "daily")).text, /already/);
  await later(21 * 3_600_000, async () => assert.match((await w.run(LINA, "daily")).text, /\+110/));
  const gift = (who, to, coins) => w.run(who, "gift", { member: { User: to }, coins });
  assert.match((await gift(LINA, SAMI, 1000)).text, /enough/);
  assert.match((await gift(LINA, LINA, 1)).text, /another person/);
  assert.match((await gift(LINA, SAMI, -50)).text, /wrong/);
  assert.match((await gift(LINA, SAMI, 60)).text, /60/);
  assert.match((await w.run(SAMI, "balance")).text, /🪙 60/);
  assert.equal((await w.apps(SAMI, "Give coins", LINA)).type, "Modal"); assert.match((await w.submit(SAMI, `give:${LINA}`, { coins: "1e3" })).text, /wrong/); assert.match((await w.submit(SAMI, `give:${LINA}`, { coins: "61" })).text, /enough/);
  assert.match((await w.run(OWNER, "shop-edit add", { role: { Role: POWER }, price: 10 })).text, /can't give/);
  await w.run(OWNER, "shop-edit add", { role: { Role: id(25) }, price: 100 });
  assert.match((await w.run(LINA, "shop show")).text, /🟢/); assert.match((await w.choose(LINA, "want", id(25))).text, /buy:/); assert.match((await w.press(LINA, "store-back")).text, /want/);
  assert.match((await w.run(SAMI, "shop buy", { role: { Role: id(25) } })).text, /enough/);
  assert.match((await w.run(LINA, "shop buy", { role: { Role: id(25) } })).text, /is yours/);
  assert.match((await w.run(LINA, "shop buy", { role: { Role: id(25) } })).text, /already have/);
  w.people.set(LINA, []); w.x.q("UPDATE wallets SET coins = 100").run();
  w.people.delete(LINA); // the role can't be given
  await w.run(LINA, "shop buy", { role: { Role: id(25) } });
  assert.match((await w.run(LINA, "balance")).text, /🪙 100/);
  w.end(1);
});

test("counter: renames only when the number changed", async () => {
  const w = await world("counter");
  assert.equal(w.set({ name: "no number" }), "badValue");
  assert.equal(w.set({ members: VOICE, name: "People {count}", language: "en" }), undefined);
  await w.x.tick();
  assert.equal(w.edits.at(-1)?.name, "People 42");
  const count = w.edits.length; await w.x.tick(); assert.equal(w.edits.length, count);
  w.end();
});

test("drawn signs: every emoji of the bots has one, in texts, buttons and menus", async () => {
  const { NAMES, SIGNS, withSigns, signOf } = await import("../core/emoji.mjs");
  const { DRAW } = await import("../core/sprites.mjs");
  const { readdirSync, readFileSync } = await import("node:fs");
  assert.deepEqual(NAMES.filter((name) => !DRAW[name]), []);
  const source = readdirSync(new URL("../bots/", import.meta.url)).flatMap((b) => readdirSync(new URL(`../bots/${b}/`, import.meta.url)).filter((f) => f.endsWith(".mjs")).map((f) => readFileSync(new URL(`../bots/${b}/${f}`, import.meta.url), "utf8"))).join("");
  const plain = (e) => e.replace(/\uFE0F/g, ""), known = new Set(Object.keys(SIGNS).map(plain));
  assert.deepEqual([...new Set(source.match(/\p{Extended_Pictographic}/gu))].filter((e) => !known.has(e) && !"©®".includes(e)), []);
  const ids = Object.fromEntries(NAMES.map((name, n) => [name, id(9000 + n)]));
  assert.equal(withSigns("✅ Done"), "✅ Done");
  useEmojis(ids);
  try {
    assert.equal(withSigns("🗑️ a ⚠ b"), `:${ids.trash}: a :${ids.warning}: b`);
    assert.equal(signOf("👋"), ids.wave); assert.equal(signOf("🦑"), "🦑");
    const long = "✅ ".repeat(400); assert.equal(withSigns(long), long);
    for (const name of ["welcome", "coins", "roles", "ideas", "noor", "arcade"]) {
      const w = await world(name);
      const help = await w.run(OWNER, "help"); assert.doesNotMatch(help.text, /\p{Extended_Pictographic}/u); assert.ok(help.text.length < 12_000);
      const panel = (await w.run(OWNER, "settings")).text; assert.doesNotMatch(panel, /\p{Extended_Pictographic}/u);
      w.end();
    }
    const w = await world("arcade"); const game = await w.run(LINA, "2048"); assert.match(game.text, new RegExp(ids.n2 + "|" + ids.slot)); w.end();
  } finally { useEmojis({}); }
});

test("drawn signs: uploading them, a full server, a second time", async () => {
  const { uploadEmojis, emojiFile } = await import("../tools/emojis.mjs"), { NAMES } = await import("../core/emoji.mjs");
  assert.ok((await emojiFile("trophy")).length < 100_000);
  const there = []; let room = 5, kept;
  const client = { loginHttp: async () => {}, emojis: { list: async () => there, create: async (server, name, data) => { assert.match(name, /^[a-z0-9_]{1,32}$/); assert.ok(data.length); if (there.length >= room) throw Object.assign(new Error("full"), { code: "TooManyEmoji" }); const e = { _id: id(9500 + there.length), name }; there.push(e); return e; } } };
  const go = () => uploadEmojis("token", SERVER, { client, keep: (ids) => (kept = ids) });
  await go(); assert.equal(Object.keys(kept).length, 5);
  room = 500; await go(); assert.equal(Object.keys(kept).length, NAMES.length); assert.equal(there.length, NAMES.length);
  await go(); assert.equal(there.length, NAMES.length);
});

test("polls: who may start, votes, one answer, secret, end, picture, forget", async () => {
  const w = await world("polls");
  assert.match((await w.run(LINA, "poll create", { time: 60 })).text, /Manage messages/);
  assert.equal((await w.run(OWNER, "poll create", { time: 60 })).type, "Modal");
  const make = (kind, answers) => w.submit(OWNER, `new:60:${kind}`, { question: "Pizza or <@01ABC> pasta?", answers });
  assert.match((await make("0:0", "Pizza")).text, /2 to 10/);
  assert.match((await make("0:0", "Pizza\nPasta\n\nSalad\nPizza")).text, /Done/);
  const post = JSON.stringify(w.posts.at(-1)); assert.equal((post.match(/"vote:1:/g)).length, 3); assert.ok(!post.includes("<@01ABC>"));
  assert.match((await w.press(LINA, "vote:1:0")).text, /100 % · 1/);
  assert.match((await w.press(LINA, "vote:1:1")).text, /0 % · 0.*100 % · 1/s); // only one answer
  await w.press(SAMI, "vote:1:1"); assert.match((await w.press(SAMI, "vote:1:1")).text, /Voters: 1/); await w.press(SAMI, "vote:1:0");
  assert.match((await w.press(SAMI, "vote:1:7")).text, /no longer/);
  await make("1:1", "A\nB"); const secret = await w.press(LINA, "vote:2:0"); assert.doesNotMatch(secret.text, /100 %/); await w.press(LINA, "vote:2:1"); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM ballots WHERE poll_id = 2").get().n, 2);
  assert.match((await w.run(LINA, "poll end", { number: 1 })).text, /nothing here/);
  assert.match((await w.run(LINA, "poll list")).text, /Pizza/);
  w.posts.length = 0; await later(61 * 60_000, () => w.x.tick());
  assert.equal(w.posts.length, 2); assert.equal(w.posts[0].attachments.length, 1); assert.match(w.posts[0].content, /Pizza/);
  const count = w.posts.length; await later(62 * 60_000, () => w.x.tick()); assert.equal(w.posts.length, count);
  await w.press(LINA, "my-data-delete"); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM ballots WHERE user_id = ?").get(LINA).n, 0);
  assert.equal(w.set({ everyone: true }), undefined); assert.equal((await w.run(LINA, "poll create", { time: 60 })).type, "Modal");
  w.end();
});

test("times: what people type", async () => {
  const { momentOf, spanOf, findMoments } = await import("../core/time.mjs"), { nextTime } = await import("../bots/reminders/bot.mjs");
  const now = Date.parse("2027-01-31T17:00:00Z"), at = (text, zone = "Europe/Vienna") => { const ms = momentOf(text, zone, now); return ms && new Date(ms).toISOString().slice(0, 16); };
  assert.equal(spanOf("1d 2h"), 93_600_000); assert.equal(spanOf("٣س"), 10_800_000); assert.equal(spanOf("soon"), null);
  assert.equal(at("45m"), "2027-01-31T17:45"); assert.equal(at("18:30"), "2027-01-31T17:30"); assert.equal(at("9:00"), "2027-02-01T08:00"); assert.equal(at("24.12. 18:30"), "2027-12-24T17:30"); assert.equal(at("1.1. 10:00"), "2028-01-01T09:00"); assert.equal(at("2027-07-01 12:00"), "2027-07-01T10:00");
  for (const bad of ["25:00", "31.2. 10:00", "2020-01-01 10:00", "0m", "9999d", "", "'; DROP"]) assert.equal(momentOf(bad, "UTC", now), null, bad);
  assert.equal(new Date(nextTime(now, "month", "UTC")).toISOString().slice(0, 10), "2027-02-28"); assert.equal(new Date(nextTime(Date.parse("2027-03-27T17:00Z"), "day", "Europe/Vienna")).toISOString(), "2027-03-28T16:00:00.000Z"); // the clocks change
  assert.ok(findMoments("UTC")("").length >= 5); assert.equal(findMoments("UTC")("2")[1].value, "2h");
});

test("reminders: ring once, repeat, again, only mine", async () => {
  const w = await world("reminders");
  assert.match((await w.run(LINA, "remind", { when: "someday", what: "x" })).text, /can't read/);
  assert.match((await w.run(LINA, "remind", { when: "1h", what: "Water the plants @everyone" })).text, /remind you/);
  await w.run(LINA, "remind", { when: "2h", what: "Stretch", repeat: "day" });
  assert.match((await w.complete(LINA, "remind", "when", "3")).text, /3h/);
  const list = await w.run(LINA, "reminders"); assert.match(list.text, /Water/); assert.match((await w.run(SAMI, "reminders")).text, /nothing here/);
  await later(61 * 60_000, async () => { await w.x.tick(); await w.x.tick(); });
  assert.equal(w.posts.length, 1); assert.equal(w.posts[0].content, `<@${LINA}>`); assert.ok(!JSON.stringify(w.posts[0]).includes("@everyone"));
  assert.match((await w.press(SAMI, "again:1:10")).text, /not for you/); assert.match((await w.press(SAMI, "drop:1")).text, /not for you/);
  assert.match((await w.press(LINA, "again:1:10")).text, /remind you/);
  await later(121 * 60_000, () => w.x.tick()); assert.equal(w.posts.length, 3); assert.ok(w.x.q("SELECT at FROM reminders WHERE id = 2").get().at > Date.now() + 20 * 3_600_000); // tomorrow again
  await later(3 * 86_400_000, () => w.x.tick()); assert.equal(w.posts.length, 4); // after a long break only once
  const about = await w.apps(LINA, "Remind me", id(900), "Message"); assert.match((await w.press(LINA, about.ids[0])).text, /remind you/); assert.match(w.x.q("SELECT url FROM reminders ORDER BY id DESC").get().url, /^http/);
  assert.match((await w.choose(LINA, "drop", "2")).text, /Stretch/); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM reminders WHERE id = 2").get().n, 0);
  w.end();
});

test("events: places, waiting list, reminder, cancel, over", async () => {
  const w = await world("events");
  assert.match((await w.run(LINA, "event create", { title: "Chess", when: "3h" })).text, /Manage events/);
  assert.match((await w.run(OWNER, "event create", { title: "Chess", when: "never" })).text, /can't read/);
  assert.match((await w.run(OWNER, "event create", { title: "Chess", when: "3h", places: 1, text: "Bring a board" })).text, /Done/);
  assert.match((await w.press(LINA, "come:1:yes")).text, /Coming · 1\/1/);
  await w.press(SAMI, "come:1:yes"); assert.ok(w.calls.some((c) => c.path.includes("followups") && JSON.stringify(c.body).includes("waiting list")));
  assert.match((await w.press(LINA, "come:1:no")).text, new RegExp(`Coming\\*\\*: <@${SAMI}>`)); // moves up
  assert.match((await w.run(LINA, "events-list")).text, /Chess/); assert.match((await w.press(LINA, "come:1:later")).text, /no longer/);
  w.posts.length = 0; await w.x.tick(); assert.equal(w.posts.length, 0);
  await later(151 * 60_000, async () => { await w.x.tick(); await w.x.tick(); }); assert.equal(w.posts.length, 1); assert.ok(w.posts[0].content.includes(SAMI) && !w.posts[0].content.includes(LINA));
  await later(6 * 3_600_000, () => w.x.tick()); assert.match(JSON.stringify(w.edits.at(-1)), /over/); assert.match((await w.press(LINA, "come:1:yes")).text, /no longer/);
  await w.run(OWNER, "event create", { title: "Go", when: "1d" }); await w.press(SAMI, "come:2:maybe"); await w.run(OWNER, "event cancel", { number: 2 }); assert.match(w.posts.at(-1).content, /was cancelled/); assert.ok(w.posts.at(-1).content.includes(SAMI));
  await w.press(OWNER, "my-data-delete"); await w.x.tick(); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM events WHERE host_id IS NOT NULL").get().n, 0);
  w.end();
});

test("stars: enough stars, own star, private channels, going down, deleted", async () => {
  const w = await world("stars"), BOARD = id(77), message = id(4001);
  const { everyone } = w.client.guilds.cache.get(SERVER).roles; assert.ok(everyone);
  w.push({ type: "ChannelCreate", _id: BOARD, channel_type: "TextChannel", server: SERVER, name: "best" }); await tick();
  w.posts.push({ _id: message, channel: GENERAL, author: SAMI, content: "Something **wise** @everyone", reactions: {} });
  const react = async (who, type = "MessageReact", emoji = "⭐") => { const m = w.posts.find((p) => p._id === message), set = new Set(m.reactions[emoji] ?? []); if (type === "MessageReact") set.add(who); else set.delete(who); m.reactions = { ...m.reactions, [emoji]: [...set] }; w.push({ type, id: message, channel_id: GENERAL, user_id: who, emoji_id: emoji }); await tick(); await w.x.tick(); };
  const shown = () => w.calls.filter((c) => c.method === "POST" && c.path === `/channels/${BOARD}/messages`).length;
  assert.match((await w.run(LINA, "best")).text, /not set up/);
  assert.equal(w.set({ channel: BOARD, count: 2 }), undefined); assert.match((await w.run(LINA, "best")).text, /2 stars/);
  await react(SAMI); await react(LINA); await react(OWNER, "MessageReact", "👍"); assert.equal(shown(), 0); // one's own star does not count
  await react(OWNER); assert.equal(shown(), 1); await react(MODERATOR); assert.equal(shown(), 1); assert.match(JSON.stringify(w.edits.at(-1)), /⭐ 3/); assert.ok(!JSON.stringify(w.edits.at(-1)).includes("@everyone"));
  await react(MODERATOR, "MessageUnreact"); assert.match(JSON.stringify(w.edits.at(-1)), /⭐ 2/); assert.match((await w.run(LINA, "best")).text, /🥇/);
  w.push({ type: "MessageDelete", id: message, channel: GENERAL }); await tick(); assert.ok(w.calls.some((c) => c.method === "DELETE" && c.path.startsWith(`/channels/${BOARD}/messages/`)));
  w.end();
});

test("welcome: the check lets people in, and wrong answers wait", async () => {
  const w = await world("welcome");
  assert.match((await w.run(OWNER, "welcome-check")).text, /not set up/);
  assert.equal(w.set({ verified: MEMBER_ROLE, language: "en" }), undefined); assert.match((await w.run(OWNER, "welcome-check")).text, /Done/);
  const SIGN = /this picture: ([^"\\]+)/, which = (r) => { const wanted = SIGN.exec(r.text)[1], row = JSON.parse(r.text).components[0].components.find((c) => c.type === "ActionRow").components; return [row.findIndex((b) => b.emoji === wanted), row.length]; };
  let now = await w.press(LINA, "check"); for (let k = 0; k < 3; k++) { const [right] = which(now); now = await w.press(LINA, `check:${(right + 1) % 5}`); }
  assert.match(now.text, /try again/); assert.match((await w.press(LINA, "check")).text, /try again/); assert.match((await w.press(LINA, "check:0")).text, /no longer/); assert.ok(!w.people.get(LINA).includes(MEMBER_ROLE));
  now = await later(6 * 60_000, () => {}).then(() => w.press(MODERATOR, "check")); const [right, five] = which(now); assert.equal(five, 5);
  assert.match((await w.press(MODERATOR, `check:${right}`)).text, /Welcome to/); assert.ok(w.people.get(MODERATOR).includes(MEMBER_ROLE)); assert.match((await w.press(SAMI, "check")).text, /already/);
  w.end();
});

test("giveaways: double chance and days as a member", async () => {
  const w = await world("giveaways");
  await w.run(OWNER, "giveaway start", { prize: "A mug", time: 60, "bonus-role": { Role: MEMBER_ROLE }, days: 300 });
  const old = await w.press(SAMI, "enter:1"); assert.match(old.text, /You are in|300 days/);
  await w.run(OWNER, "giveaway start", { prize: "A cup", time: 60, "bonus-role": { Role: MEMBER_ROLE } });
  assert.match((await w.press(SAMI, "enter:2")).text, /You are in/); assert.match((await w.press(LINA, "enter:2")).text, /You are in/);
  assert.deepEqual(w.x.q("SELECT user_id, weight FROM entries WHERE giveaway_id = 2 ORDER BY weight").all().map((r) => [r.user_id, r.weight]), [[LINA, 1], [SAMI, 2]]);
  await w.run(OWNER, "giveaway end", { number: 2 }); assert.equal(JSON.parse(w.x.q("SELECT won FROM giveaways WHERE id = 2").get().won).length, 1);
  w.end();
});

test("levels, coins, guard: the new commands", async () => {
  let w = await world("levels");
  assert.match((await w.run(LINA, "level-set", { member: { User: SAMI }, level: 5 })).text, /Manage server/); await w.run(OWNER, "level-rewards add", { level: 3, role: { Role: id(25) } });
  assert.match((await w.run(OWNER, "level-set", { member: { User: LINA }, level: 5 })).text, /Done/); assert.ok(w.people.get(LINA).includes(id(25)));
  const { levelOf } = await import("../bots/levels/bot.mjs"); assert.equal(levelOf(w.x.q("SELECT xp FROM xp").get().xp), 5);
  assert.equal(w.set({ bonus: MEMBER_ROLE }), undefined); await w.chat(SAMI); assert.ok(w.x.q("SELECT xp FROM xp WHERE user_id = ?").get(SAMI).xp >= 30); w.end();

  w = await world("coins"); assert.match((await w.run(LINA, "work")).text, /Well done/); assert.match((await w.run(LINA, "work")).text, /just worked/); await later(61 * 60_000, async () => assert.match((await w.run(LINA, "work")).text, /Well done/));
  assert.match((await w.run(LINA, "coins-set", { member: { User: LINA }, coins: 9 })).text, /Manage server/); await w.run(OWNER, "coins-set", { member: { User: LINA }, coins: 9 }); assert.equal(w.x.q("SELECT coins FROM wallets").get().coins, 9);
  assert.equal(w.set({ gift: 50 }), undefined); assert.match((await w.run(LINA, "daily")).text, /\+50/); w.end();

  w = await world("guard"); assert.equal(w.set({ flood: 5, log: CHANNEL }), undefined);
  for (let k = 0; k < 6; k++) await w.chat(LINA); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM cases WHERE action = 'timeout'").get().n, 1); for (let k = 0; k < 7; k++) await w.chat(MODERATOR); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM cases").get().n, 1); // the team is not stopped
  await w.run(MODERATOR, "note", { member: { User: SAMI }, reason: "asked for help" }); assert.match((await w.run(MODERATOR, "history", { member: { User: SAMI } })).text, /Note/);
  const asked = await w.run(MODERATOR, "tempban", { member: { User: SAMI }, time: 60, reason: "being rude" }); assert.match(asked.text, /1 h/); await w.press(MODERATOR, asked.ids[0]); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM bans").get().n, 1);
  await w.x.tick(); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM bans").get().n, 1); await later(61 * 60_000, () => w.x.tick()); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM bans").get().n, 0); assert.match(w.x.q("SELECT action FROM cases ORDER BY number DESC").get().action, /unban/); w.end();
});

test("arcade: memory and mines to the end", async () => {
  const w = await world("arcade");
  await w.run(LINA, "memory"); let g = w.x.q("SELECT * FROM boards").get(); const field = JSON.parse(g.field); assert.match((await w.press(SAMI, `flip:${g.id}:0`)).text, /not for you/);
  const two = [0, field.findIndex((c) => c !== field[0])]; await w.press(LINA, `flip:${g.id}:${two[0]}`); assert.match((await w.press(LINA, `flip:${g.id}:${two[1]}`)).text, /tries: 1/); await w.press(LINA, `flip:${g.id}:${two[1]}`); assert.match((await w.press(LINA, `flip:${g.id}:${two[1]}`)).text, /no longer/); await w.press(LINA, `flip:${g.id}:${two[0]}`);
  let last; for (let c = 0; c < 8; c++) for (const n of field.flatMap((v, k) => (v === c ? [k] : []))) last = await w.press(LINA, `flip:${g.id}:${n}`);
  assert.match(last.text, /all pairs found in 10/); assert.ok(w.x.q("SELECT points FROM scores").get().points >= 1); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM boards").get().n, 0);
  await w.run(LINA, "mines"); g = w.x.q("SELECT * FROM boards").get(); last = await w.press(LINA, `dig:${g.id}:12`); const mines = JSON.parse(w.x.q("SELECT field FROM boards").get()?.field ?? "[]"); assert.ok(!mines.includes(12)); assert.equal(mines.length, 5);
  for (let n = 0; n < 25; n++) if (!mines.includes(n) && !JSON.parse(w.x.q("SELECT seen FROM boards").get()?.seen ?? "[]").includes(n) && w.x.q("SELECT 1 FROM boards").get()) last = await w.press(LINA, `dig:${g.id}:${n}`);
  assert.match(last.text, /all clear/);
  await w.run(LINA, "mines"); g = w.x.q("SELECT * FROM boards").get(); await w.press(LINA, `dig:${g.id}:0`); const row = w.x.q("SELECT * FROM boards").get(); if (row) assert.match((await w.press(LINA, `dig:${g.id}:${JSON.parse(row.field)[0]}`)).text, /was a mine/);
  w.end();
});

test("an older database gets the new columns", async () => {
  const { DatabaseSync } = await import("node:sqlite"), { mkdtempSync, rmSync } = await import("node:fs"), { tmpdir } = await import("node:os"), { join } = await import("node:path");
  const folder = mkdtempSync(join(tmpdir(), "zb-")), file = join(folder, "g.db"), db = new DatabaseSync(file);
  db.exec("CREATE TABLE giveaways (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT, message_id TEXT, prize TEXT, text TEXT, host_id TEXT, started_at INTEGER, winners INTEGER, role_id TEXT, ends_at INTEGER, status TEXT, won TEXT); CREATE TABLE entries (giveaway_id INTEGER, guild_id TEXT, user_id TEXT, PRIMARY KEY (giveaway_id, user_id)); INSERT INTO entries VALUES (1, 'a', 'b')"); db.close();
  const bot = (await import("../bots/giveaways/bot.mjs")).default, { Client } = await import("@zrzur/sdk/bot");
  const x = install(bot, new Client({ intents: [] }), file); assert.equal(x.q("SELECT weight FROM entries").get().weight, 1); x.stop(); rmSync(folder, { recursive: true });
});

test("coins: pressing twice pays once, deleting one's data opens no gift, coins-add", async () => {
  const w = await world("coins");
  await w.run(OWNER, "shop-edit add", { role: { Role: id(25) }, price: 100 });
  await w.run(OWNER, "coins-add", { member: { User: LINA }, coins: 250 });
  const both = await Promise.all([w.press(LINA, `buy:${id(25)}:100`), w.press(LINA, `buy:${id(25)}:100`)]).catch((error) => error);
  assert.ok(both); await new Promise((done) => setTimeout(done, 200));
  assert.equal(w.x.q("SELECT coins FROM wallets WHERE user_id = ?").get(LINA).coins, 150);
  w.people.set(LINA, []);
  assert.match((await w.press(LINA, `buy:${id(25)}:99`)).text, /no longer/); // the price changed after the button was shown
  await w.run(OWNER, "coins-add", { member: { User: LINA }, coins: -1000 });
  assert.equal(w.x.q("SELECT coins FROM wallets WHERE user_id = ?").get(LINA).coins, 0);
  assert.match((await w.run(SAMI, "daily")).text, /\+100/);
  await w.press(SAMI, "my-data-delete");
  assert.match((await w.run(SAMI, "daily")).text, /already/);
  assert.match((await w.run(OWNER, "shop buy", { role: { Role: id(25) } })).text, /can't change your roles|enough/);
  w.end();
});

test("guard: lock remembers, end of a timeout, a report's warning lands where it happened", async () => {
  const w = await world("guard");
  w.set({ log: CHANNEL });
  assert.equal(w.x.q("SELECT COUNT(*) AS n FROM locks").get().n, 0);
  assert.match((await w.run(MODERATOR, "untimeout", { member: { User: LINA }, reason: "ok" })).text, /no timeout/);
  await w.submit(LINA, `report-form:${id(950)}`, { reason: "insult" });
  const warn = (await w.press(MODERATOR, "report:1:warn", { channel: VOICE })).modal.custom_id;
  assert.equal(warn, `warn-form:${SAMI}:${GENERAL}`);
  const shown = await w.submit(MODERATOR, warn, { reason: "be kind" }, { channel: VOICE });
  assert.ok(shown.private); assert.ok(w.posts.some((m) => m.channel === GENERAL && JSON.stringify(m).includes("be kind")));
  for (let k = 0; k < 20; k++) await w.submit(LINA, `report-form:${id(951 + k)}`, { reason: "again" });
  const sent = w.x.q("SELECT COUNT(*) AS n FROM reports").get().n;
  await w.press(LINA, "my-data-delete");
  assert.match((await w.submit(LINA, `report-form:${id(980)}`, { reason: "again" })).text, /hour/); // the limit stays
  assert.ok(sent < 20); w.end();
});

test("answers: the limit, no silent overwriting, the menu follows", async () => {
  const w = await world("answers");
  const write = async (name, text) => { const asked = await w.run(OWNER, "answer-edit write", { name }); return w.submit(OWNER, asked.modal.custom_id, { name, text }); };
  await write("rules", "Be kind"); await write("hours", "From nine to five");
  await w.run(OWNER, "answer-edit panel");
  const rename = await w.run(OWNER, "answer-edit write", { name: "hours" });
  assert.match((await w.submit(OWNER, rename.modal.custom_id, { name: "rules", text: "gone?" })).text, /already an answer/);
  assert.equal(w.x.q("SELECT text FROM answers WHERE name = 'rules'").get().text, "Be kind");
  await w.run(OWNER, "answer-edit delete", { name: "hours" }); assert.ok(!JSON.stringify(w.edits.at(-1)).includes("hours"));
  await w.run(OWNER, "answer-edit delete", { name: "rules" }); assert.equal(w.x.q("SELECT COUNT(*) AS n FROM panels").get().n, 0);
  w.end();
});

test("noor: Ramadan, the far north, the date line, cities without a code, typing without hamza", async () => {
  const { timesFor, findCities, cityName } = await import("../bots/noor/bot.mjs");
  const at = (city, day) => timesFor(findCities(city)[0], Date.parse(`${day}T09:00:00Z`));
  const makkah = at("Makkah", "2027-02-15"); assert.equal(Math.round((makkah.isha - makkah.maghrib) / 60_000), 120);
  for (const day of ["2027-06-20", "2027-12-20"]) { const t = at("Tromso", day), list = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].map((k) => t[k]); assert.ok(t.estimated); assert.ok(list.every((v, n) => Number.isFinite(v) && (!n || v > list[n - 1]))); }
  const apia = findCities("Apia")[0], now = Date.parse("2027-03-05T20:00:00Z"), local = (ms) => new Date(ms).toLocaleDateString("en", { timeZone: apia.timezone });
  assert.equal(local(timesFor(apia, now).dhuhr), local(now));
  for (const typed of ["pri", "har"]) for (const c of findCities(typed)) assert.ok(cityName(c, "en"));
  for (const typed of ["ابوظبي", "اسطنبول", "الاسكندرية"]) assert.ok(findCities(typed).length, typed);
});

test("arcade: a wrong try shows the answer only to its person, the scoreboard leaves the result alone", async () => {
  const w = await world("arcade");
  const asked = await w.run(LINA, "sums"), round = w.x.q("SELECT * FROM rounds").get();
  const wrong = await w.press(LINA, asked.ids.find((c) => !c.endsWith(`:${round.answer}`)));
  assert.ok(wrong.private); assert.ok(wrong.text.includes(round.title.split("|")[1]));
  const won = await w.press(SAMI, `pick:${round.id}:${round.answer}`); assert.ok(won.ids.includes("scores"));
  assert.ok((await w.press(LINA, "scores")).private); w.end();
});

test("ideas: one closed channel does not stop the deleting, a lost thread can be made again", async () => {
  const w = await world("ideas");
  w.set({ channel: CHANNEL });
  await w.submit(LINA, "idea", { text: "A reading corner for everybody" });
  w.x.q("UPDATE ideas SET thread_id = ?").run(id(990));
  w.bot.events.ThreadDelete(w.x, { id: id(990) });
  assert.equal(w.x.q("SELECT thread_id FROM ideas").get().thread_id, null);
  w.end();
});
