// Makes the website of the collection in site/dist, from the bots themselves. SITE_URL is its address.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { commandsJSON } from "../core/index.mjs";
import { signOn } from "../core/pixel.mjs";
import { shape } from "../core/sprites.mjs";

const root = new URL("../", import.meta.url), out = new URL("dist/", import.meta.url);
const SITE = (process.env.SITE_URL ?? "https://bots.zrzur.com").replace(/\/+$/, ""), GIT = "https://github.com/zrzur/bots", CODE = `${GIT}/blob/main/`;
const read = (path) => readFileSync(new URL(path, root), "utf8");
const write = (path, data) => { const to = new URL(path, out); mkdirSync(new URL("./", to), { recursive: true }); writeFileSync(to, data); };
const h = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
/** Texts of the bots, with their `code` and without coloured emojis */
const words = (text) => h(text).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/enough \u2b50\ufe0f?/gu, "enough stars");
const { version } = JSON.parse(read("package.json"));

const GROUPS = { community: "Community", team: "For the team", fun: "Fun" };
const GROUP = { answers: "team", arcade: "fun", birthdays: "community", coins: "fun", counter: "community", events: "community", giveaways: "fun", guard: "team", herald: "team", ideas: "community", levels: "fun", noor: "community", polls: "community", reminders: "community", roles: "team", stars: "fun", tickets: "team", welcome: "team" };
const PHOTO = { welcome: ["welcome", "Welcome greets a new member with a picture"], polls: ["poll", "A poll with live results"], levels: ["rank", "The level card of a member"], arcade: ["games", "Tic-tac-toe against the bot"], giveaways: ["giveaway", "A giveaway with one button"], answers: ["answers", "A ready answer, posted with one command"], birthdays: ["birthdays", "The next birthdays of a server"], coins: ["coins", "The richest members of a server"], counter: ["counter", "The settings panel of Counter"], events: ["events", "An event with buttons to sign up"], guard: ["guard", "The history of a member"], herald: ["herald", "The planned announcements"], ideas: ["ideas", "An idea with votes"], noor: ["noor", "The prayer times of a city"], reminders: ["reminders", "A reminder that was just made"], roles: ["roles", "A menu with roles to choose"], stars: ["stars", "A message on the star board"], tickets: ["tickets", "The message that opens a ticket"] };

const SAY = { ViewChannel: "View Channel", SendMessages: "Send Messages", ReadMessageHistory: "Read Message History", ManageChannels: "Manage Channel", ManagePermissions: "Manage Permissions", ManageMessages: "Manage Messages", AssignRoles: "Assign Roles", ModerateMembers: "Timeout Members", KickMembers: "Kick Members", BanMembers: "Ban Members", EmbedLinks: "Send Embeds", AttachFiles: "Upload Files", CreatePublicThreads: "Create Threads" };

// --- parts

const code = (text, id = "") => `<div class="code"><pre${id ? ` id="${id}"` : ""} tabindex="0">${h(text.trimEnd())
  .replace(/(^|\s)(#[^\n]*|\/\/[^\n]*)/gm, '$1<span class="c">$2</span>')}</pre><button class="copy" type="button">Copy</button></div>`;

/** The Markdown that our guides use: headings, lists, tables, code, links, bold */
function markdown(text, up) {
  const inline = (t) => h(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])\*([^*]+)\*/g, "$1<em>$2</em>")
    .replace(/&lt;(https?:[^&]+)&gt;/g, '<a href="$1">$1</a>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, words, to) => `<a href="${/^https?:/.test(to) ? to : /BUILD\.md$/.test(to) ? `${up}build/` : /HOSTING\.md$/.test(to) ? `${up}hosting/` : CODE + to.replace(/^(\.\.\/)+/, "")}">${words}</a>`);
  const lines = text.split("\n"), html = [];
  const take = (good) => { const got = []; while (lines.length && good(lines[0])) got.push(lines.shift()); return got; };
  while (lines.length) {
    const line = lines[0]; let m;
    if (!line.trim()) lines.shift();
    else if ((m = /^(#{1,3}) (.+)/.exec(line))) { lines.shift(); const id = m[2].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); html.push(`<h${m[1].length} id="${id}">${inline(m[2])}</h${m[1].length}>`); }
    else if (line.startsWith("```")) { lines.shift(); html.push(code(take((l) => !l.startsWith("```")).join("\n"))); lines.shift(); }
    else if (line.startsWith("|")) { const [top, , ...body] = take((l) => l.startsWith("|")).map((l) => l.slice(1, -1).split("|").map((c) => inline(c.trim()))); html.push(`<table>${top.some(Boolean) ? `<thead><tr>${top.map((c) => `<th>${c}</th>`).join("")}</tr></thead>` : ""}<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`); }
    else if ((m = /^(- |\d+\. )/.exec(line))) {
      const mark = m[1] === "- " ? /^- / : /^\d+\. /, items = [];
      while (lines.length && (mark.test(lines[0]) || /^ {2,}/.test(lines[0]) || (!lines[0].trim() && (/^ {2,}/.test(lines[1] ?? "") || mark.test(lines[1] ?? ""))))) { const l = lines.shift(); if (mark.test(l)) items.push([l.replace(mark, "")]); else items.at(-1).push(l.replace(/^ {2,3}/, "")); }
      html.push(`<${m[1] === "- " ? "ul" : "ol"}>${items.map((i) => `<li>${markdown(i.join("\n"), up).replace(/^<p>([\s\S]*?)<\/p>/, "$1")}</li>`).join("")}</${m[1] === "- " ? "ul" : "ol"}>`);
    } else html.push(`<p>${inline(take((l) => l.trim() && !/^(#{1,3} |```|\||- |\d+\. )/.test(l)).join(" "))}</p>`);
  }
  return html.join("\n");
}

const pages = [], ABSOLUTE = "/";
function page(path, { title, about, here = "", body, picture = "pictures/social.png" }) {
  const lost = path === "404", up = lost ? ABSOLUTE : "../".repeat(path.split("/").length - 1), nav = [["#bots", "Bots"], ["build/", "Build"], ["prompts/", "Prompts"], ["hosting/", "Hosting"]];
  if (!lost) pages.push(path);
  write(lost ? "404.html" : `${path}index.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${h(title)}</title>
<meta name="description" content="${h(about)}">
<link rel="canonical" href="${SITE}/${path}">
<meta property="og:type" content="website"><meta property="og:title" content="${h(title)}"><meta property="og:description" content="${h(about)}"><meta property="og:url" content="${SITE}/${path}"><meta property="og:image" content="${SITE}/${picture}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#11121c">
<link rel="icon" href="${up}signs/arcade.png">
<link rel="preload" href="${up}fonts/handjet.ttf" as="font" crossorigin>
<link rel="stylesheet" href="${up}style.css">
<script src="${up}app.js" type="module"></script>
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
<header><div class="wrap"><a class="home pix" href="${up || "./"}"><img class="px" src="${up}signs/arcade.png" width="36" height="36" alt="">Bots for Zrzur</a>
<nav aria-label="Main">${nav.map(([to, words]) => `<a href="${to.startsWith("#") ? (up || "./") + to : up + to}"${here === to ? ' aria-current="page"' : ""}>${words}</a>`).join("")}<a href="${GIT}">GitHub</a></nav></div></header>
<main id="main">
${body(up)}
</main>
<footer><div class="wrap"><span>Version ${version}, open source under the MIT licence</span><a href="${GIT}">Source code</a><a href="${GIT}/issues">Questions and faults</a><a href="https://zrzur.com">zrzur.com</a><a href="https://developers.zrzur.com">Developer Portal</a></div></footer>
</body>
</html>
`);
}

// --- the bots

const bots = [];
for (const id of readdirSync(new URL("bots/", root)).sort()) {
  const module = await import(`../bots/${id}/bot.mjs`), bot = module.default ?? module.about;
  bots.push({ id, bot, commands: (module.commandsJSON ?? (() => commandsJSON(bot)))() });
}
bots.sort((a, b) => a.bot.name.en.localeCompare(b.bot.name.en));
const sign = async (name, file = name, outline = 3) => { const c = signOn(shape(name), name, 30, { outline }); write(`signs/${file}.png`, await sharp(c.scaled(4), { raw: { width: c.w * 4, height: c.h * 4, channels: 4 } }).png().toBuffer()); };
for (const { id } of bots) { await sign(id); mkdirSync(new URL(`covers/`, out), { recursive: true }); copyFileSync(new URL(`bots/${id}/cover.png`, root), new URL(`covers/${id}.png`, out)); copyFileSync(new URL(`bots/${id}/icon.png`, root), new URL(`covers/${id}-icon.png`, out)); }
await sign("no", "cross", 0); await sign("circle", "ring", 0);
mkdirSync(new URL("pictures/", out), { recursive: true });
for (const file of readdirSync(new URL("docs/images/", root))) copyFileSync(new URL(`docs/images/${file}`, root), new URL(`pictures/${file}`, out));
mkdirSync(new URL("fonts/", out), { recursive: true });
copyFileSync(new URL("assets/fonts/Handjet_500Medium.ttf", root), new URL("fonts/handjet.ttf", out));
copyFileSync(new URL("fonts/plex.woff2", import.meta.url), new URL("fonts/plex.woff2", out));
for (const file of ["style.css", "app.js"]) copyFileSync(new URL(file, import.meta.url), new URL(file, out));
const size = async (name) => { const m = await sharp(readFileSync(new URL(`docs/images/${name}.png`, root))).metadata(); return `width="${m.width}" height="${m.height}"`; };
const photo = async (id, up) => `<img class="photo" src="${up}pictures/${PHOTO[id][0]}.png" ${await size(PHOTO[id][0])} alt="${PHOTO[id][1]}" loading="lazy">`;

const opts = ["Racing", "Chess", "Co-op building"];
const shots = (await Promise.all(["welcome", "levels", "giveaways"].map((id) => photo(id, "")))).join("");
page("", {
  title: "Bots for Zrzur: 18 ready-made open-source bots, and a core to build your own",
  about: "18 ready-made open-source bots for Zrzur: moderation, tickets, levels, polls, events, games and more. Run one, change it, or build your own on the same core.",
  body: () => `<section class="hero"><svg class="flow" viewBox="0 0 1200 560" preserveAspectRatio="none" aria-hidden="true" shape-rendering="crispEdges"><path d="M0 500 C360 560 590 540 620 300 C645 60 900 20 1200 60" fill="none" stroke="#ef8caf" stroke-width="4" vector-effect="non-scaling-stroke"/></svg>
<div class="wrap"><div><h1>Ready-made bots. Yours to change.</h1>
<p class="lead">18 open-source bots for Zrzur, from support tickets to small games. Run one as it is, change what you like, or build your own on the same core.</p>
<div class="row"><a class="btn light" href="#bots">See the bots</a><a class="btn" href="build/">Build your own</a></div></div>
<div class="try"><div class="tabs" role="tablist" aria-label="Try a bot"><button role="tab" id="t1" aria-controls="poll" aria-selected="true">Polls</button><button role="tab" id="t2" aria-controls="xo" aria-selected="false" tabindex="-1">Tic-tac-toe</button></div>
<div id="poll" role="tabpanel" aria-labelledby="t1"><div class="msg"><img class="px" src="signs/polls.png" width="44" height="44" alt=""><div><p class="who">Polls <i>BOT</i></p><div class="card"><h3>Which game on Friday?</h3>${opts.map((o, n) => `<div class="opt"><strong>${n + 1}.</strong> ${o}<div class="bar">${"<b></b>".repeat(8)}<span></span></div></div>`).join("")}<p class="soft voters"></p><div class="say">${opts.map((o, n) => `<button type="button">${n + 1}. ${o}</button>`).join("")}</div></div></div></div></div>
<div id="xo" role="tabpanel" aria-labelledby="t2" hidden><div class="msg"><img class="px" src="signs/arcade.png" width="44" height="44" alt=""><div><p class="who">Arcade <i>BOT</i></p><div class="card"><h3>You against Arcade</h3><p class="turn" aria-live="polite"></p><div class="xo">${'<button type="button"></button>'.repeat(9)}</div><div class="say"><button type="button" class="again" hidden>Play again</button></div></div></div></div></div>
<p class="hint">Try it. Here it runs in your browser, on Zrzur it runs for your whole server.</p></div></div></section>

<section id="bots"><div class="wrap"><div class="head"><h2>18 bots, one for each job</h2><div class="find"><input id="find" type="search" placeholder="Search" aria-label="Search the bots"><button type="button" data-group="all" aria-pressed="true">All</button>${Object.entries(GROUPS).map(([id, words]) => `<button type="button" data-group="${id}" aria-pressed="false">${words}</button>`).join("")}</div></div>
<div class="bots">${bots.map(({ id, bot, commands }) => `<a href="${id}/" data-group="${GROUP[id] ?? "community"}" data-words="${h(`${bot.name.en} ${bot.about.en} ${commands.map((c) => c.name).join(" ")}`.toLowerCase())}"><img class="px" src="signs/${id}.png" width="76" height="76" alt="" loading="lazy"><div><h3>${h(bot.name.en)}</h3><p>${words(bot.about.en)}</p></div></a>`).join("")}</div><p class="none soft" hidden>No bot does that yet. <a href="build/">Build it</a>, or <a href="${GIT}/issues/new/choose">tell us your idea</a>.</p></div></section>

<section class="build"><div class="wrap"><div><h2>You don't start from zero</h2><p class="soft">Commands, buttons, a settings panel, seven languages, storage, pictures and privacy are already in the core. Give your bot a name, and you have one that works. Then change it.</p><a class="btn pink" href="build/">Read the guide</a></div>
<div><div class="maker"><label>Name of your bot<input id="name" maxlength="32" placeholder="Hello Bot" autocomplete="off"></label></div>${code(`git clone ${GIT}.git\ncd bots\nnpm install`)}${code('npm run new hello "Hello Bot"\n# put the token of your bot into bots/hello/.env\nnpm run deploy hello\nnpm start hello', "made")}</div></div></section>

<section><div class="wrap"><h2>What they have in common</h2><div class="facts">
<div><h3>Set up without typing</h3><p>Write <code>/settings</code> in your server. Everything is chosen with menus and buttons.</p></div>
<div><h3>Seven languages</h3><p>English, Arabic, German, French, Spanish, Russian and Chinese. Each person is answered in their own.</p></div>
<div><h3>Few permissions</h3><p>A bot asks only for what it needs, never for Administrator, and says so when something is missing.</p></div>
<div><h3>Little data</h3><p>One small file per bot, on your own computer. <code>/my-data</code> shows people what is kept and deletes it.</p></div></div>
<div class="shots">${shots}</div></div></section>`,
});

for (const [n, { id, bot, commands }] of bots.entries()) {
  const list = commands.flatMap((c) => c.type !== "ChatInput" ? [[c.name, `In the Apps menu of a ${c.type === "User" ? "person" : "message"}`, true]] : (c.options ?? []).some((x) => x.type === "SubCommand") ? c.options.map((s) => [`/${c.name} ${s.name}`, s.description]) : [[`/${c.name}`, c.description]]);
  const settings = Object.values(bot.settings ?? {}), before = bots[(n + bots.length - 1) % bots.length], after = bots[(n + 1) % bots.length];
  const special = bot.intents.includes("GuildMembers") ? "Server Members. Switch it on for the bot in the Developer Portal." : "None";
  const shot = PHOTO[id] ? await photo(id, "../") : "";
  page(`${id}/`, {
    title: `${bot.name.en}: an open-source bot for Zrzur`, about: `${bot.about.en}. Open source, ready to run and to change.`, picture: `covers/${id}.png`, here: "#bots",
    body: (up) => `<div class="cover"><img class="px" src="${up}covers/${id}.png" width="1500" height="500" alt=""></div>
<div class="wrap bot"><div><h1>${h(bot.name.en)}</h1><p class="lead">${words(bot.about.en)}.</p><div class="row"><a class="btn pink" href="#run">Run it</a><a class="btn" href="${CODE}bots/${id}/${id === "tickets" ? "tickets" : "bot"}.mjs">See the code</a></div>
${shot ? `<h2>In your server</h2>${shot}` : ""}
<h2>Commands</h2><table><tbody>${list.map(([name, about, menu]) => `<tr><td>${menu ? `<strong>${h(name)}</strong>` : `<code>${h(name)}</code>`}</td><td>${h(about)}</td></tr>`).join("")}</tbody></table>
${settings.length ? `<h2>Settings</h2><ul class="list">${settings.map((s) => `<li>${words(s.desc.en)}</li>`).join("")}</ul>` : ""}
<h2 id="run">Run it</h2>${markdown(`1. Create a bot at <https://developers.zrzur.com> and give it the permissions from this page.\n2. Get the project and put the bot's token into \`bots/${id}/.env\`:\n\n   \`\`\`sh\n   git clone ${GIT}.git\n   cd bots\n   npm install\n   cp bots/${id}/.env.example bots/${id}/.env\n   \`\`\`\n3. Register its commands, give it its icon, and start it:\n\n   \`\`\`sh\n   npm run deploy ${id}\n   npm run look ${id}\n   npm start ${id}\n   \`\`\`\n4. Open the link that it prints and add the bot to your server.`, up)}</div>
<aside><dl><dt>Permissions</dt><dd>${bot.permissions.map((p) => SAY[p] ?? p).join(", ")}</dd>${Object.keys(bot.optional ?? {}).length ? `<dt>Optional</dt><dd>${Object.entries(bot.optional).map(([p, why]) => `${SAY[p] ?? p} (${h(why)})`).join(", ")}</dd>` : ""}<dt>Privileged intents</dt><dd>${special}</dd><dt>What it keeps</dt><dd>${words(bot.stores.en)}</dd><dt>Keep it running</dt><dd><a href="${up}hosting/">With systemd or Docker</a></dd></dl></aside></div>
<div class="wrap next"><a href="${up}${before.id}/">${h(before.bot.name.en)}</a><a href="${up}${after.id}/">${h(after.bot.name.en)}</a></div>`,
  });
}

for (const [path, file, about] of [["build/", "docs/BUILD.md", "Make a bot for Zrzur in five minutes: the parts of a bot, the core, languages, pictures, privacy and tests."], ["hosting/", "docs/HOSTING.md", "Keep your Zrzur bots running with systemd or Docker, back them up, and use them with a server of your own."]]) {
  const text = read(file), title = /^# (.+)/.exec(text)[1];
  page(path, { title: `${title}: Bots for Zrzur`, about, here: path, body: (up) => { const html = markdown(text, up); return `<div class="wrap doc"><article>${html}</article><nav aria-label="On this page"><div>${[...html.matchAll(/<h2 id="([^"]+)">(.+?)<\/h2>/g)].map(([, id, words]) => `<a href="#${id}">${words}</a>`).join("")}</div></nav></div>`; } });
}
const PROMPTS = [["game", "A game", "People open it together in a voice room or a chat. The AI writes the page and the server with the rules."], ["bot", "A bot", "Commands, buttons, forms and settings in seven languages."], ["game-and-bot", "A game and its bot", "One project with both: the bot opens the game with a button and keeps the scores."]];
for (const [id] of PROMPTS) write(`prompts/${id}.txt`, read(`prompts/${id}.txt`));
page("prompts/", { title: "Prompts for AI: build a bot or a game for Zrzur", about: "Three prompts to copy into the AI you use. It builds a bot, a game, or both for Zrzur, by our rules.", here: "prompts/", body: () => `<div class="wrap doc"><article><h1>Build it with AI</h1>
<p>Copy a prompt into the AI you use and write your idea in its last lines, in any language. The prompt tells the AI how Zrzur works, what it may use, and the rules of Zrzur.</p>
<p>Read what it made and try it before others use it: you answer for it. <strong>Never paste your bot's token into an AI chat.</strong></p>
${PROMPTS.map(([id, name, what]) => `<h2 id="${id}">${name}</h2><p>${what}</p><div class="code prompt"><pre tabindex="0" aria-label="The prompt: ${name}">${h(read(`prompts/${id}.txt`).trimEnd())}</pre><button class="copy" type="button">Copy</button></div><p><a href="${id}.txt" download="zrzur-${id}.txt">Download as a text file</a></p>`).join("\n")}
<h2 id="games-today">Where games run today</h2><p>You can build a game and play it in the test room on your computer now: <code>npm run dev</code>. Games are not open on zrzur.com yet. Bots are.</p></article><nav aria-label="On this page"><div>${PROMPTS.map(([id, name]) => `<a href="#${id}">${name}</a>`).join("")}<a href="#games-today">Where games run today</a></div></nav></div>` });
page("404", { title: "Not found: Bots for Zrzur", about: "This page does not exist.", body: (up) => `<section><div class="wrap"><h1>Nothing here</h1><p class="lead gap">This page does not exist, or it has moved.</p><a class="btn pink" href="${up}#bots">See the bots</a></div></section>` });
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) => `<url><loc>${SITE}/${p}</loc></url>`).join("")}</urlset>\n`);
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`${pages.length} pages in site/dist`);
