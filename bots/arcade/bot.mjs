import { randomInt } from "node:crypto";
import { ButtonStyle, L, button, isId, o, row, rows } from "../../core/index.mjs";
import { four, slide, turnOf, xo } from "./games.mjs";

const COUNTRIES = "AD AE AL AM AR AT AU AZ BA BB BD BE BG BH BO BR BT BW CA CH CL CM CN CO CR CU CZ DE DK DO DZ EC EE EG ES ET FI FR GB GE GH GR GT HN HR HU ID IE IN IQ IS IT JM JO JP KE KH KR KW KZ LA LB LK LT LU LV LY MA MD MG MK MN MT MX MY NA NG NI NL NO NP NZ OM PA PE PH PK PL PT PY QA RO RS RU RW SA SD SE SG SI SK SN SO SV SY TH TN TR TZ UA UG US UY UZ VE VN YE ZA ZM ZW".split(" ");
const flag = (code) => String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));
const shuffle = (list) => { for (let n = list.length - 1; n > 0; n--) { const k = randomInt(n + 1); [list[n], list[k]] = [list[k], list[n]]; } return list; };

// --- two players. The whole game is in the buttons, so it also goes on after a restart.

const GAMES = {
  xo: { rules: xo, name: "❌⭕", pack: (b) => b, unpack: (b) => b, marks: ["❌", "⭕"] },
  four: { rules: four, name: "🔴🟡", pack: four.pack, unpack: four.unpack, marks: ["🔴", "🟡"] },
};
function board(x, guildId, kind, one, two, b) {
  const g = GAMES[kind];
  const result = g.rules.result(b);
  const people = [one, two];
  const turn = Number(turnOf(b)) - 1;
  const line = result === "draw" ? x.pub(guildId, "draw") : result ? x.pub(guildId, "wins", { user: `<@${people[Number(result) - 1]}>` }) : x.pub(guildId, "turn", { user: `<@${people[turn]}>`, mark: g.marks[turn] });
  const id = (n) => `${kind}:${one}:${two}:${g.pack(b)}:${n}`;
  const buttons = kind === "xo"
    ? [...b].map((c, n) => button(id(n), c === "0" ? "·" : ["", "X", "O"][c], [ButtonStyle.Secondary, ButtonStyle.Primary, ButtonStyle.Danger][c]).setDisabled(c !== "0" || !!result))
    : Array.from({ length: 7 }, (_, c) => button(id(c), String(c + 1)).setDisabled(!!result || !four.play(b, c)));
  return x.card(`${g.name}`, `<@${one}> ${g.marks[0]} · ${g.marks[1]} <@${two}>\n\n${kind === "four" ? `${four.draw(b)}\n\n` : ""}${line}`, [...rows(buttons, kind === "xo" ? 3 : 5), ...(result ? [row(button(`rematch:${kind}:${two}:${one}`, x.pub(guildId, "again"), ButtonStyle.Primary, "🔁"))] : [])], { thumb: result && result !== "draw" ? x.client.users.cache.get(people[Number(result) - 1])?.displayAvatarURL() : undefined });
}
function begin(kind) {
  return (i, x) => {
    const other = i.options.getUser("opponent") ?? x.client.user;
    if (other.id === i.user.id || (other.bot && other.id !== x.client.user.id)) return x.reply(i, "noOpponent");
    if (kind === "rps") return x.publish(i, duel(x, newDuel(x, i.guildId, i.user.id, other.id)));
    return x.publish(i, board(x, i.guildId, kind, i.user.id, other.id, GAMES[kind].rules.empty));
  };
}
function move(kind) {
  return async (i, x, one, two, packed, place) => {
    const { rules, unpack } = GAMES[kind];
    let b = unpack(packed ?? "");
    if (!isId(one) || !isId(two ?? "") || !rules.valid(b) || !/^[0-8]$/.test(place ?? "")) return x.reply(i, "gone");
    if (i.user.id !== one && i.user.id !== two) return x.reply(i, "notYours");
    if (i.user.id !== (turnOf(b) === "1" ? one : two)) return x.reply(i, "wait");
    b = rules.play(b, Number(place));
    if (!b) return x.reply(i, "gone");
    if (two === x.client.user.id && !rules.result(b)) b = rules.play(b, rules.best(b));
    return i.update({ components: board(x, i.guildId, kind, one, two, b).components });
  };
}

// --- 2048: one person, the board is in the buttons too

const TILES = ["▪️", "2️⃣", "4️⃣", "8️⃣", "🔶", "🟠", "🟤", "🟣", "🔵", "💚", "🟨", "🌟", "🏆", "💎", "👑", "🔥"];
function addTile(b) {
  const free = [...b].flatMap((c, n) => (c === "0" ? [n] : []));
  const n = free[randomInt(free.length)];
  return b.slice(0, n) + (randomInt(10) ? "1" : "2") + b.slice(n + 1);
}
function twenty(x, guildId, who, b, score) {
  const moves = { l: "⬅️", u: "⬆️", d: "⬇️", r: "➡️" };
  const open = Object.keys(moves).filter((m) => slide(b, m).board !== b);
  const best = Math.max(...[...b].map((c) => parseInt(c, 16)));
  // each line is marked as left to right: else an Arabic app would turn the board around, and the arrows would be wrong
  const grid = Array.from({ length: 4 }, (_, y) => `\u2066${[...b.slice(y * 4, y * 4 + 4)].map((c) => TILES[parseInt(c, 16)]).join(" ")}\u2069`).join("\n");
  const numbers = Array.from({ length: best }, (_, n) => `${TILES[n + 1]} ${2 ** (n + 1)}`).slice(3).join(" · ");
  return x.card("2048", `<@${who}> · **${score}**\n\n${grid}${open.length ? "" : `\n\n**${x.pub(guildId, "over", { score })}**`}`, [
    open.length ? row(...Object.entries(moves).map(([m, sign]) => button(`slide:${who}:${b}:${score}:${m}`, "", ButtonStyle.Primary, sign).setDisabled(!open.includes(m))))
      : row(button("new2048", x.pub(guildId, "again"), ButtonStyle.Primary, "🔁"))], { parts: [numbers ? `-# ${numbers}` : ""] });
}
const newBoard = () => addTile(addTile("0".repeat(16)));

// --- rock, paper, scissors: the choices stay secret until both have chosen

const HANDS = { rock: "🪨", paper: "📄", scissors: "✂️" };
const BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };
const hands = (id) => row(...Object.entries(HANDS).map(([h, sign]) => button(`hand:${id}:${h}`, "", ButtonStyle.Primary, sign)));
function duel(x, d) {
  const p = (key, values) => x.pub(d.guild_id, key, values);
  if (!d.hand_one || !d.hand_two) return x.card("🪨 📄 ✂️", `<@${d.one}> ${d.hand_one ? "✅" : "…"} · ${d.hand_two ? "✅" : "…"} <@${d.two}>\n\n${p("secret")}`, [hands(d.id)]);
  const line = d.hand_one === d.hand_two ? p("draw") : p("wins", { user: `<@${BEATS[d.hand_one] === d.hand_two ? d.one : d.two}>` });
  return x.card("🪨 📄 ✂️", `<@${d.one}> ${HANDS[d.hand_one]} · ${HANDS[d.hand_two]} <@${d.two}>\n\n${line}`, [row(button(`rematch:rps:${d.two}:${d.one}`, p("again"), ButtonStyle.Primary, "🔁"))]);
}
function newDuel(x, guildId, one, two) {
  const hand = two === x.client.user.id ? Object.keys(HANDS)[randomInt(3)] : one === x.client.user.id ? Object.keys(HANDS)[randomInt(3)] : null;
  return x.q("INSERT INTO duels (guild_id, one, two, hand_one, hand_two, at) VALUES (?, ?, ?, ?, ?, ?) RETURNING *")
    .get(guildId, one, two, one === x.client.user.id ? hand : null, two === x.client.user.id ? hand : null, Date.now());
}

// --- questions for everybody. The right answer stays here and is never in a button.

function question(i, x, title, choices, right, kind) {
  const round = Number(x.q("INSERT INTO rounds (guild_id, answer, title, at) VALUES (?, ?, ?, ?)").run(i.guildId, choices.indexOf(right), `${title}|${right}|${kind}`, Date.now()).lastInsertRowid);
  return x.publish(i, x.card(title, x.pub(i.guildId, "first"), rows(choices.map((c, n) => button(`pick:${round}:${n}`, String(c), ButtonStyle.Primary)), 2)));
}
function makeSum() {
  const kind = randomInt(3);
  const [a, b] = kind === 2 ? [randomInt(3, 13), randomInt(3, 13)] : [randomInt(12, 99), randomInt(12, 99)];
  const [p, q] = kind === 1 && b > a ? [b, a] : [a, b];
  const right = [p + q, p - q, p * q][kind];
  const choices = new Set([right]);
  while (choices.size < 4) choices.add(right + randomInt(1, 13) * (randomInt(2) ? 1 : -1));
  return [`${p} ${"+−×"[kind]} ${q} = ?`, shuffle([...choices]), right];
}

const ASK = {
  flags(i, x) {
    const names = new Intl.DisplayNames([x.settings(i.guildId).language], { type: "region" });
    const some = shuffle([...COUNTRIES]).slice(0, 4);
    return question(i, x, `${flag(some[0])} ${x.pub(i.guildId, "flag")}`, shuffle(some.map((c) => names.of(c))), names.of(some[0]), "flags");
  },
  sums: (i, x) => question(i, x, ...makeSum(), "sums"),
};

const opponent = o.user("opponent", L("Against whom. Empty: against the bot", "ضد من. فارغ: ضد البوت", "Gegen wen. Leer: gegen den Bot", "Contre qui. Vide : contre le bot", "Contra quién. Vacío: contra el bot", "Против кого. Пусто: против бота", "对手。留空则与机器人对战"));

// --- memory and mines: one person, the secret stays in the database

const CARDS = ["🌙", "⭐", "🔥", "🎁", "💎", "👑", "🎯", "🔔"];
const MINES = 5;
const open = (i, x, id, game) => { const g = x.q("SELECT * FROM boards WHERE id = ? AND guild_id = ? AND game = ?").get(Number(id), i.guildId, game); return !g ? "gone" : g.user_id !== i.user.id ? "notYours" : { ...g, field: JSON.parse(g.field), seen: JSON.parse(g.seen) }; };
const keep = (x, g) => x.q("UPDATE boards SET field = ?, seen = ?, tries = ? WHERE id = ?").run(JSON.stringify(g.field), JSON.stringify(g.seen), g.tries, g.id);
const deal = (i, x, game, field) => { x.q("DELETE FROM boards WHERE user_id = ? AND guild_id = ? AND game = ?").run(i.user.id, i.guildId, game); const g = x.q("INSERT INTO boards (guild_id, user_id, game, field, at) VALUES (?, ?, ?, ?, ?) RETURNING *").get(i.guildId, i.user.id, game, JSON.stringify(field), Date.now()); return { ...g, field, seen: [] }; };
const score = (x, guildId, userId, points) => x.q("INSERT INTO scores VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET points = points + excluded.points").run(guildId, userId, points);
const encore = (x, g, game) => row(button(`again-${game}`, x.pub(g.guild_id, "again"), ButtonStyle.Primary, "🔁"), button("scores", x.pub(g.guild_id, "scores"), ButtonStyle.Secondary, "🏆"));

/** seen: the pairs that were found, and after them one or two cards that are open now */
const found = (g) => g.seen.filter((a) => g.seen.some((b) => a !== b && g.field[a] === g.field[b]));
function memory(x, g, over = false) {
  const pairs = found(g), one = g.seen.length - pairs.length === 1;
  return x.card("🧠", `<@${g.user_id}> · ${x.pub(g.guild_id, over ? "memoryDone" : "tries", { count: g.tries })}`, [...rows(g.field.map((c, n) => {
    const shown = g.seen.includes(n), b = button(`flip:${g.id}:${n}`, shown ? "" : "·", shown ? ButtonStyle.Primary : ButtonStyle.Secondary, shown ? CARDS[c] : undefined);
    return b.setDisabled(over || pairs.includes(n) || (shown && one)); // two different cards can be pressed again
  }), 4), ...(over ? [encore(x, g, "memory")] : [])]);
}
const newMemory = (i, x) => x.publish(i, memory(x, deal(i, x, "memory", shuffle([...CARDS.keys(), ...CARDS.keys()]))));
function flip(i, x, id, n) {
  const g = open(i, x, id, "memory"), card = Number(n);
  if (typeof g === "string") return x.reply(i, g);
  if (!/^\d{1,2}$/.test(n ?? "") || card > 15) return x.reply(i, "gone");
  const pairs = found(g), now = g.seen.filter((a) => !pairs.includes(a));
  if (pairs.includes(card) || (now.length === 1 && now[0] === card)) return x.reply(i, "gone");
  g.seen = [...pairs, ...(now.length === 2 ? [] : now), card]; // two different cards are turned back with the next press
  if (now.length !== 1) { keep(x, g); return i.update(memory(x, g)); }
  g.tries++;
  keep(x, g);
  const done = g.seen.length === 16 && g.field[now[0]] === g.field[card];
  if (done) { x.q("DELETE FROM boards WHERE id = ?").run(g.id); score(x, g.guild_id, g.user_id, Math.max(1, 6 - Math.floor((g.tries - 8) / 3))); }
  return i.update(memory(x, g, done));
}

const around = (n) => [-6, -5, -4, -1, 1, 4, 5, 6].map((d) => n + d).filter((k) => k >= 0 && k < 25 && Math.abs((k % 5) - (n % 5)) <= 1);
function mines(x, g, end) {
  const NUMBERS = ["▪️", "1", "2", "3", "4", "5", "6", "7", "8"];
  return x.card("💣", `<@${g.user_id}> · ${x.pub(g.guild_id, end ?? "minesHow", { count: MINES })}`, rows(Array.from({ length: 25 }, (_, n) => {
    const mine = g.field.includes(n), shown = g.seen.includes(n), near = around(n).filter((k) => g.field.includes(k)).length;
    const b = end && mine ? button(`dig:${g.id}:${n}`, "", end === "minesWon" ? ButtonStyle.Primary : ButtonStyle.Danger, "💣") : shown ? button(`dig:${g.id}:${n}`, near ? NUMBERS[near] : "", ButtonStyle.Primary, near ? undefined : NUMBERS[0]) : button(`dig:${g.id}:${n}`, "·");
    return b.setDisabled(!!end || shown);
  })), end ? { parts: [`-# ${x.pub(g.guild_id, "minesAgain")}`] } : {});
}
const newMines = (i, x) => x.publish(i, mines(x, deal(i, x, "mines", [])));
function dig(i, x, id, n) {
  const g = open(i, x, id, "mines"), cell = Number(n);
  if (typeof g === "string") return x.reply(i, g);
  if (!/^\d{1,2}$/.test(n ?? "") || cell > 24 || g.seen.includes(cell)) return x.reply(i, "gone");
  if (!g.field.length) g.field = shuffle(Array.from({ length: 25 }, (_, k) => k).filter((k) => k !== cell && !around(cell).includes(k))).slice(0, MINES); // the first press is always safe
  if (g.field.includes(cell)) { x.q("DELETE FROM boards WHERE id = ?").run(g.id); return i.update(mines(x, g, "minesLost")); }
  for (const todo = [cell]; todo.length;) { const k = todo.pop(); if (g.seen.includes(k)) continue; g.seen.push(k); if (!around(k).some((a) => g.field.includes(a))) todo.push(...around(k)); }
  if (g.seen.length < 25 - MINES) { keep(x, g); return i.update(mines(x, g)); }
  x.q("DELETE FROM boards WHERE id = ?").run(g.id);
  score(x, g.guild_id, g.user_id, 3);
  return i.update(mines(x, g, "minesWon"));
}

export default {
  id: "arcade",
  name: L("Arcade", "الألعاب", "Spielhalle", "Arcade", "Arcade", "Аркада", "游戏厅"),
  color: 0xe0195f,
  about: L("Eight small games in the chat, against friends or the bot", "ثماني ألعاب خفيفة في المحادثة، ضد الأصدقاء أو البوت", "Acht kleine Spiele im Chat, gegen Freunde oder den Bot", "Huit petits jeux, contre des amis ou le bot", "Ocho juegos en el chat, contra amigos o el bot", "Восемь мини-игр в чате, с друзьями или с ботом", "八款聊天小游戏，与朋友或机器人对战"),
  stores: L("Your user id and your points in each server, for the scoreboard. A wrong answer or an open game is kept for a day at most.", "معرّفك ونقاطك في كل سيرفر من أجل لوحة النقاط. تُحفظ الإجابة الخاطئة أو اللعبة المفتوحة ليوم واحد كحد أقصى.", "Deine Nutzer-ID und deine Punkte pro Server, für die Punktetafel. Eine falsche Antwort oder ein offenes Spiel bleibt höchstens einen Tag.", "Ton identifiant et tes points par serveur, pour le tableau. Une mauvaise réponse ou une partie en cours est gardée un jour au plus.", "Tu identificador y tus puntos en cada servidor, para el marcador. Una respuesta errónea o una partida abierta se guarda un día como máximo.", "Ваш идентификатор и очки на каждом сервере для таблицы. Неверный ответ или незаконченная игра хранится не больше суток.", "你在每个服务器的用户 ID 和积分，用于积分榜。错误答案或未完成的游戏最多保留一天。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages"],
  schema: `
    CREATE TABLE IF NOT EXISTS scores (guild_id TEXT, user_id TEXT, points INTEGER, PRIMARY KEY (guild_id, user_id));
    CREATE TABLE IF NOT EXISTS rounds (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, answer INTEGER, title TEXT, at INTEGER);
    CREATE TABLE IF NOT EXISTS wrong (round_id INTEGER, guild_id TEXT, user_id TEXT, PRIMARY KEY (round_id, user_id));
    CREATE TABLE IF NOT EXISTS duels (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, one TEXT, two TEXT, hand_one TEXT, hand_two TEXT, at INTEGER);
    CREATE TABLE IF NOT EXISTS boards (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, user_id TEXT, game TEXT, field TEXT, seen TEXT DEFAULT '[]', tries INTEGER DEFAULT 0, at INTEGER);`,
  texts: {
    turn: L("{mark} {user}, it is your turn.", "{mark} {user}، دورك الآن.", "{mark} {user}, du bist dran.", "{mark} {user}, à toi de jouer.", "{mark} {user}, te toca.", "{mark} {user}, ваш ход.", "{mark} {user}，轮到你了。"),
    wins: L("🏆 {user} wins!", "🏆 فاز {user}!", "🏆 {user} gewinnt!", "🏆 {user} gagne !", "🏆 ¡Gana {user}!", "🏆 Побеждает {user}!", "🏆 {user} 获胜！"),
    draw: L("🤝 A draw.", "🤝 تعادل.", "🤝 Unentschieden.", "🤝 Match nul.", "🤝 Empate.", "🤝 Ничья.", "🤝 平局。"),
    wait: L("It is not your turn.", "ليس دورك.", "Du bist nicht dran.", "Ce n’est pas ton tour.", "No es tu turno.", "Сейчас не ваш ход.", "还没轮到你。"),
    noOpponent: L("Choose another person, or nobody to play against me.", "اختر شخصًا آخر، أو لا تختر أحدًا لتلعب ضدي.", "Wähle eine andere Person, oder niemanden, um gegen mich zu spielen.", "Choisis une autre personne, ou personne pour jouer contre moi.", "Elige a otra persona, o a nadie para jugar contra mí.", "Выберите другого человека или никого, чтобы играть со мной.", "请选择其他人，或留空与我对战。"),
    first: L("The first right answer gets a point.", "أول إجابة صحيحة تنال نقطة.", "Die erste richtige Antwort bekommt einen Punkt.", "La première bonne réponse gagne un point.", "La primera respuesta correcta gana un punto.", "Очко за первый верный ответ.", "第一个答对的人得一分。"),
    flag: L("Which country is this?", "ما هذه الدولة؟", "Welches Land ist das?", "Quel est ce pays ?", "¿Qué país es?", "Какая это страна?", "这是哪个国家？"),
    right: L("✅ {user} knew it: **{answer}**", "✅ أجاب {user}: **{answer}**", "✅ {user} wusste es: **{answer}**", "✅ {user} a trouvé : **{answer}**", "✅ {user} lo sabía: **{answer}**", "✅ {user} знает ответ: **{answer}**", "✅ {user} 答对了：**{answer}**"),
    itWas: L("The answer is **{answer}**. Keep it to yourself while others play.", "الإجابة **{answer}**. احتفظ بها لنفسك ما دام الآخرون يلعبون.", "Die Antwort ist **{answer}**. Behalte sie für dich, solange andere spielen.", "La réponse est **{answer}**. Garde-la pour toi tant que d’autres jouent.", "La respuesta es **{answer}**. Guárdatela mientras otros juegan.", "Ответ: **{answer}**. Не раскрывайте его, пока играют другие.", "答案是 **{answer}**。其他人还在玩时请保密。"),
    wrong: L("That is not right. Only one try.", "إجابة غير صحيحة. لديك محاولة واحدة فقط.", "Das stimmt nicht. Nur ein Versuch.", "Ce n’est pas ça. Un seul essai.", "No es correcto. Solo un intento.", "Неверно. Только одна попытка.", "不对。每人只有一次机会。"),
    again: L("Again", "مرة أخرى", "Noch einmal", "Encore", "Otra vez", "Ещё раз", "再来一次"),
    over: L("The end. Your score: {score}", "انتهت اللعبة. نتيجتك: {score}", "Ende. Deine Punkte: {score}", "Fini. Ton score : {score}", "Fin. Tu puntuación: {score}", "Конец. Ваш счёт: {score}", "游戏结束。得分：{score}"),
    secret: L("Choose. Nobody sees it until both have chosen.", "اختارا. لا يظهر الاختيار حتى يختار الاثنان.", "Wählt. Niemand sieht es, bis beide gewählt haben.", "Choisis. Personne ne voit rien avant que les deux aient choisi.", "Elegid. Nadie lo ve hasta que los dos hayan elegido.", "Выбирайте. Никто не увидит, пока не выберут оба.", "请选择。双方都选好后才会揭晓。"),
    tries: L("find the pairs · tries: {count}", "ابحث عن الأزواج · المحاولات: {count}", "finde die Paare · Versuche: {count}", "trouve les paires · essais : {count}", "encuentra las parejas · intentos: {count}", "найдите пары · попыток: {count}", "找出配对 · 次数：{count}"),
    memoryDone: L("🏆 all pairs found in {count} tries!", "🏆 وجدت كل الأزواج في {count} محاولة!", "🏆 alle Paare in {count} Versuchen gefunden!", "🏆 toutes les paires en {count} essais !", "🏆 ¡todas las parejas en {count} intentos!", "🏆 все пары найдены, попыток: {count}!", "🏆 用 {count} 次找到所有配对！"),
    minesHow: L("open every field without a mine. Mines: {count}", "افتح كل الخانات الخالية من الألغام. الألغام: {count}", "öffne alle Felder ohne Mine. Minen: {count}", "ouvre toutes les cases sans mine. Mines : {count}", "abre todas las casillas sin mina. Minas: {count}", "откройте все поля без мин. Мин: {count}", "打开所有没有地雷的格子。地雷：{count}"),
    minesWon: L("🏆 all clear!", "🏆 أحسنت، لا ألغام بقيت!", "🏆 alles geräumt!", "🏆 tout est déminé !", "🏆 ¡campo despejado!", "🏆 поле чистое!", "🏆 全部排除！"),
    minesLost: L("💣 that was a mine.", "💣 كان هذا لغمًا.", "💣 das war eine Mine.", "💣 c’était une mine.", "💣 eso era una mina.", "💣 это была мина.", "💣 踩到地雷了。"),
    minesAgain: L("Play again: /mines", "العب مجددًا: /mines", "Noch einmal: /mines", "Rejouer : /mines", "Otra vez: /mines", "Ещё раз: /mines", "再玩一次：/mines"),
    scores: L("Scoreboard", "لوحة النقاط", "Punktetafel", "Tableau des scores", "Marcador", "Таблица очков", "积分榜"),
  },
  commands: {
    xo: { desc: L("Tic-tac-toe", "إكس أو", "Tic-Tac-Toe", "Morpion", "Tres en raya", "Крестики-нолики", "井字棋"), options: [opponent], run: begin("xo") },
    four: { desc: L("Connect four", "أربعة على التوالي", "Vier gewinnt", "Puissance 4", "Cuatro en línea", "Четыре в ряд", "四子棋"), options: [opponent], run: begin("four") },
    flags: {
      desc: L("Guess the country of a flag", "خمّن دولة العلم", "Errate das Land einer Flagge", "Deviner le pays d’un drapeau", "Adivina el país de una bandera", "Угадать страну по флагу", "看国旗猜国家"),
      run: ASK.flags,
    },
    sums: { desc: L("A quick sum", "مسألة حسابية سريعة", "Schnelles Rechnen", "Calcul rapide", "Un cálculo rápido", "Быстрый счёт", "快速算术"), run: ASK.sums },
    rps: { desc: L("Rock, paper, scissors", "حجر ورقة مقص", "Schere, Stein, Papier", "Pierre, papier, ciseaux", "Piedra, papel o tijera", "Камень, ножницы, бумага", "石头剪刀布"), options: [opponent], run: begin("rps") },
    2048: { desc: L("Slide the tiles and reach 2048", "حرّك المربعات حتى تصل إلى 2048", "Schiebe die Kacheln bis 2048", "Glisse les tuiles jusqu’à 2048", "Desliza las fichas hasta 2048", "Двигайте плитки до 2048", "滑动方块到 2048"), run: (i, x) => x.publish(i, twenty(x, i.guildId, i.user.id, newBoard(), 0)) },
    memory: { desc: L("Find the pairs", "ابحث عن الأزواج", "Finde die Paare", "Trouver les paires", "Encuentra las parejas", "Найти пары", "翻牌配对"), run: newMemory },
    mines: { desc: L("Minesweeper", "كاسحة الألغام", "Minenräumer", "Démineur", "Buscaminas", "Сапёр", "扫雷"), run: newMines },
    scores: {
      desc: L("Who has the most points", "من لديه أكثر النقاط", "Wer die meisten Punkte hat", "Qui a le plus de points", "Quién tiene más puntos", "У кого больше очков", "谁的积分最高"),
      run: (i, x) => x.list(i, "scores"),
    },
  },
  menus: [{ type: "User", name: L("Play tic-tac-toe", "العب إكس أو", "Tic-Tac-Toe spielen", "Jouer au morpion", "Jugar al tres en raya", "Играть в крестики-нолики", "玩井字棋"), run(i, x) {
    const other = i.targetUser;
    return !other || other.id === i.user.id || (other.bot && other.id !== x.client.user.id) ? x.reply(i, "noOpponent") : x.publish(i, board(x, i.guildId, "xo", i.user.id, other.id, xo.empty));
  } }],
  lists: {
    scores: (i, x) => ({ title: `🏆 ${x.say(i, "scores")}`, lines: x.q("SELECT user_id, points FROM scores WHERE guild_id = ? ORDER BY points DESC LIMIT 100").all(i.guildId).map((s, n) => `${["🥇", "🥈", "🥉"][n] ?? `**${n + 1}.**`} <@${s.user_id}> · ${s.points}`) }),
  },
  buttons: {
    flip, dig, "again-memory": newMemory,
    ask: (i, x, kind) => (Object.hasOwn(ASK, kind) ? ASK[kind](i, x) : x.reply(i, "gone")),
    rematch(i, x, kind, one, two) {
      if (!isId(one ?? "") || !isId(two ?? "")) return x.reply(i, "gone");
      if (i.user.id !== one && i.user.id !== two) return x.reply(i, "notYours");
      if (one === x.client.user.id) [one, two] = [two, one]; // the bot never begins
      if (kind === "rps") return x.publish(i, duel(x, newDuel(x, i.guildId, one, two)));
      return Object.hasOwn(GAMES, kind) ? x.publish(i, board(x, i.guildId, kind, one, two, GAMES[kind].rules.empty)) : x.reply(i, "gone");
    },
    scores: (i, x) => x.list(i, "scores"), // private: the result of a game stays for everybody
    new2048: (i, x) => x.publish(i, twenty(x, i.guildId, i.user.id, newBoard(), 0)),
    slide(i, x, who, b, score, way) {
      if (who !== i.user.id) return x.reply(i, "notYours");
      if (!/^[0-9a-f]{16}$/.test(b ?? "") || !/^\d{1,7}$/.test(score ?? "") || !/^[ludr]$/.test(way ?? "")) return x.reply(i, "gone");
      const next = slide(b, way);
      return next.board === b ? x.reply(i, "gone") : i.update(twenty(x, i.guildId, who, addTile(next.board), Number(score) + next.points));
    },
    hand(i, x, id, hand) {
      const d = x.q("SELECT * FROM duels WHERE id = ? AND guild_id = ?").get(Number(id), i.guildId);
      if (!d || !Object.hasOwn(HANDS, hand ?? "")) return x.reply(i, "gone");
      const mine = i.user.id === d.one ? "hand_one" : i.user.id === d.two ? "hand_two" : null;
      if (!mine) return x.reply(i, "notYours");
      if (d[mine]) return x.reply(i, "wait");
      const now = x.q(`UPDATE duels SET ${mine} = ? WHERE id = ? RETURNING *`).get(hand, d.id);
      if (now.hand_one && now.hand_two) x.q("DELETE FROM duels WHERE id = ?").run(d.id);
      return i.update(duel(x, now));
    },
    xo: move("xo"),
    four: move("four"),
    pick(i, x, id, n) {
      const round = x.q("SELECT * FROM rounds WHERE id = ? AND guild_id = ?").get(Number(id), i.guildId);
      if (!round) return x.reply(i, "gone");
      if (x.q("SELECT 1 FROM wrong WHERE round_id = ? AND user_id = ?").get(round.id, i.user.id)) return x.reply(i, "wrong");
      if (Number(n) !== round.answer) {
        x.q("INSERT INTO wrong VALUES (?, ?, ?)").run(round.id, i.guildId, i.user.id);
        const [, answer, kind] = round.title.split("|");
        // Whoever had their try sees the answer, and can go on. The others still can't see it.
        return x.answer(i, x.card("", `${x.say(i, "wrong")}\n${x.say(i, "itWas", { answer })}`, [row(button(`ask:${kind}`, x.say(i, "again"), ButtonStyle.Primary, "🔁"))]));
      }
      if (!x.q("DELETE FROM rounds WHERE id = ?").run(round.id).changes) return x.reply(i, "gone");
      x.q("DELETE FROM wrong WHERE round_id = ?").run(round.id);
      x.q("INSERT INTO scores VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET points = points + 1").run(i.guildId, i.user.id);
      const [title, answer, kind] = round.title.split("|");
      const points = x.q("SELECT points FROM scores WHERE guild_id = ? AND user_id = ?").get(i.guildId, i.user.id).points;
      return i.update(x.card(title, `${x.pub(i.guildId, "right", { user: `<@${i.user.id}>`, answer })}\n🏆 ${points}`, [
        row(button(`ask:${kind}`, x.pub(i.guildId, "again"), ButtonStyle.Primary, "🔁"), button("scores", x.pub(i.guildId, "scores"), ButtonStyle.Secondary, "🏆"))], { thumb: i.user.displayAvatarURL() }));
    },
  },
  forget: (x, userId) => x.q("DELETE FROM duels WHERE one = ?1 OR two = ?1").run(userId),
  hourly(x) {
    const old = Date.now() - 86_400_000;
    x.q("DELETE FROM duels WHERE at < ?").run(old);
    x.q("DELETE FROM boards WHERE at < ?").run(old);
    x.q("DELETE FROM wrong WHERE round_id IN (SELECT id FROM rounds WHERE at < ?)").run(old);
    x.q("DELETE FROM rounds WHERE at < ?").run(old);
  },
};
