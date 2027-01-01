import { randomInt } from "node:crypto";
import { ButtonStyle, L, button, form, freshMember, isId, latinDigits, menu, o, oneByOne, plain, row } from "../../core/index.mjs";
import { stamp } from "../../core/time.mjs";

const DAY = 86_400_000;
const MAX_ITEMS = 25;
const MOST = 1_000_000_000;
const role = (required) => o.role("role", L("The role", "الرتبة", "Die Rolle", "Le rôle", "El rol", "Роль", "角色"), { required });
const have = (x, guildId, userId) => x.q("SELECT coins FROM wallets WHERE guild_id = ? AND user_id = ?").get(guildId, userId)?.coins ?? 0;
const add = (x, guildId, userId, coins) => x.q("INSERT INTO wallets (guild_id, user_id, coins) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET coins = MIN(coins + excluded.coins, 1000000000)").run(guildId, userId, coins);
const take = (x, guildId, userId, coins) => x.q("UPDATE wallets SET coins = coins - ?1 WHERE guild_id = ?2 AND user_id = ?3 AND coins >= ?1").run(coins, guildId, userId).changes > 0;

const numberOf = (text) => (/^\d{1,7}$/.test(latinDigits(text).trim()) ? Number(latinDigits(text)) : 0);
// When somebody last took a gift or worked. Only in memory: deleting one's data must not open the gift again.
const lastTime = (i, x, kind, stored) => Math.max(stored ?? 0, (x.waits ??= new Map()).get(`${kind}:${i.guildId}:${i.user.id}`) ?? 0);

/** Somebody's wallet with everything one can do with it */
function wallet(i, x, userId) {
  const w = x.q("SELECT * FROM wallets WHERE guild_id = ? AND user_id = ?").get(i.guildId, userId) ?? { coins: 0, streak: 0, daily_at: 0 };
  const place = x.q("SELECT COUNT(*) AS n FROM wallets WHERE guild_id = ? AND coins > ?").get(i.guildId, w.coins).n + 1;
  const mine = userId === i.user.id;
  const last = mine ? lastTime(i, x, "daily", w.daily_at) : 0, ready = Date.now() - last >= 20 * 3_600_000;
  const days = w.streak ? `\n${"🔥".repeat(Math.min(w.streak, 10))} ${w.streak}` : "";
  return x.card(`🪙 ${w.coins}`, `<@${userId}> · **#${place}**${days}`, [row(
    ...(mine ? [button("daily", x.say(i, "giftToday"), ButtonStyle.Primary, "🎁").setDisabled(!ready)] : [button(`give:${userId}`, x.say(i, "give"), ButtonStyle.Primary, "🎁")]),
    button("store", x.say(i, "shop"), ButtonStyle.Primary, "🛍️"), button("page:rich:0", x.say(i, "rich"), ButtonStyle.Secondary, "🏆"))],
  { thumb: x.client.users.cache.get(userId)?.displayAvatarURL(), parts: [mine && !ready ? `-# 🎁 ${stamp(last + 20 * 3_600_000)}` : ""] });
}
function takeDaily(i, x) {
  const now = Date.now();
  const w = x.q("SELECT * FROM wallets WHERE guild_id = ? AND user_id = ?").get(i.guildId, i.user.id) ?? { daily_at: 0, streak: 0 };
  const last = lastTime(i, x, "daily", w.daily_at);
  if (now - last < 20 * 3_600_000) return x.reply(i, "later", { when: stamp(last + 20 * 3_600_000) });
  x.waits.set(`daily:${i.guildId}:${i.user.id}`, now);
  const streak = now - w.daily_at < 2 * DAY ? w.streak + 1 : 1;
  const { gift } = x.settings(i.guildId), coins = gift + Math.floor((Math.min(streak - 1, 10) * gift) / 10); // ten days in a row double it
  add(x, i.guildId, i.user.id, coins);
  x.q("UPDATE wallets SET daily_at = ?, streak = ? WHERE guild_id = ? AND user_id = ?").run(now, streak, i.guildId, i.user.id);
  const week = Array.from({ length: 7 }, (_, n) => (n < ((streak - 1) % 7) + 1 ? "🟩" : "⬜")).join("");
  return x.answer(i, x.card("🎁", `${x.say(i, "daily", { coins, streak, total: have(x, i.guildId, i.user.id) })}\n\n${week}`, [row(button("store", x.say(i, "shop"), ButtonStyle.Primary, "🛍️"))]));
}
function work(i, x) {
  const now = Date.now(), hour = 3_600_000, last = lastTime(i, x, "work", x.q("SELECT worked_at FROM wallets WHERE guild_id = ? AND user_id = ?").get(i.guildId, i.user.id)?.worked_at);
  if (now - last < hour) return x.reply(i, "tired", { when: stamp(last + hour) });
  x.waits.set(`work:${i.guildId}:${i.user.id}`, now);
  const { wage } = x.settings(i.guildId), coins = randomInt(Math.ceil(wage / 2), Math.ceil(wage * 1.5) + 1);
  add(x, i.guildId, i.user.id, coins);
  x.q("UPDATE wallets SET worked_at = ? WHERE guild_id = ? AND user_id = ?").run(now, i.guildId, i.user.id);
  return x.reply(i, "worked", { coins, total: have(x, i.guildId, i.user.id), when: stamp(now + hour) });
}
/** Moves coins from the person who acts to another one, or nothing at all */
async function give(i, x, toId, coins) {
  if (!Number.isInteger(coins) || coins < 1) return x.reply(i, "wentWrong");
  const member = toId === i.user.id ? null : await i.guild.members.fetch(toId).catch(() => null);
  if (!member || member.user.bot) return x.reply(i, "person");
  const given = x.atomic(() => take(x, i.guildId, i.user.id, coins) && !!add(x, i.guildId, toId, coins));
  return given ? x.publish(i, { ...x.card("", x.pub(i.guildId, "gift", { from: `<@${i.user.id}>`, to: `<@${toId}>`, coins })), content: `<@${toId}>` }) : x.reply(i, "poor");
}
const giveForm = (i, x, toId) => i.showModal(form(`give:${toId}`, x.say(i, "give"), [{ id: "coins", label: x.say(i, "howMany"), min: 1, max: 7, hint: `🪙 ${have(x, i.guildId, i.user.id)}` }]));
function store(i, x) {
  const list = x.q("SELECT * FROM shop WHERE guild_id = ? ORDER BY price").all(i.guildId).filter((s) => i.guild.roles.cache.has(s.role_id));
  if (!list.length) return null;
  const coins = have(x, i.guildId, i.user.id);
  const owned = (s) => i.member.raw.roles?.includes(s.role_id);
  return x.card(`🛍️ ${x.say(i, "shop")}`, list.map((s) => `${owned(s) ? "✅" : s.price <= coins ? "🟢" : "🔒"} <%${s.role_id}> · **${s.price}** 🪙`).join("\n"), [
    row(menu("want", x.say(i, "what"), list.map((s) => ({ value: s.role_id, label: i.guild.roles.cache.get(s.role_id).name, description: `${s.price} 🪙${owned(s) ? " ✅" : ""}` }))))], { parts: [`🪙 **${coins}**`] });
}
async function buy(i, x, roleId, shown) {
  const item = x.q("SELECT * FROM shop WHERE guild_id = ? AND role_id = ?").get(i.guildId, roleId);
  if (!item) return x.reply(i, "empty");
  if (!x.canGive(i.guild, item.role_id)) return x.reply(i, "roleNotGivable");
  if (shown !== undefined && Number(shown) !== item.price) return x.reply(i, "gone"); // another price than on the button
  await x.defer(i);
  return oneByOne(`coins:${i.guildId}:${i.user.id}`, async () => {
    const member = await freshMember(i.guild, i.user.id);
    if (member.raw.roles?.includes(item.role_id)) return x.reply(i, "owned");
    if (!member.manageable) return x.reply(i, "aboveMe");
    if (!take(x, i.guildId, i.user.id, item.price)) return x.reply(i, "poor");
    try {
      await member.roles.add(item.role_id, "Bought with coins");
    } catch (error) {
      add(x, i.guildId, i.user.id, item.price); // no role, no price
      throw error;
    }
    return x.reply(i, "bought", { role: `<%${item.role_id}>` });
  });
}

export default {
  id: "coins",
  name: L("Coins", "العملات", "Münzen", "Pièces", "Monedas", "Монеты", "金币"),
  color: 0xe0195f,
  about: L("Play coins: a daily gift, presents and a shop for roles", "عملات للمرح: هدية يومية وإهداء ومتجر للرتب", "Spielmünzen: tägliches Geschenk, Verschenken und ein Rollen-Laden", "Pièces pour jouer : cadeau du jour, dons et boutique de rôles", "Monedas de juego: regalo diario, obsequios y tienda de roles", "Игровые монеты: ежедневный подарок, переводы и магазин ролей", "娱乐金币：每日礼物、赠送和角色商店"),
  stores: L("For each server: your user id, your coins, how many days in a row you came, and when you last took the gift and worked. Coins are not money and can't be bought.", "لكل سيرفر: معرّفك وعملاتك وعدد أيامك المتتالية ووقت آخر هدية وآخر عمل. العملات ليست نقودًا ولا يمكن شراؤها.", "Pro Server: deine Nutzer-ID, deine Münzen, wie viele Tage in Folge du da warst und wann du zuletzt das Geschenk geholt und gearbeitet hast. Münzen sind kein Geld und nicht käuflich.", "Par serveur : ton identifiant, tes pièces, tes jours d’affilée et la date du dernier cadeau et du dernier travail. Les pièces ne sont pas de l’argent et ne s’achètent pas.", "Por servidor: tu identificador, tus monedas, tus días seguidos y cuándo recogiste el último regalo y trabajaste por última vez. Las monedas no son dinero ni se pueden comprar.", "Для каждого сервера: идентификатор, монеты, число дней подряд и время последнего подарка и работы. Монеты — не деньги, купить их нельзя.", "每个服务器：你的用户 ID、金币、连续天数，以及上次领取礼物和工作的时间。金币不是钱，也无法购买。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "AssignRoles"],
  schema: `
    CREATE TABLE IF NOT EXISTS wallets (guild_id TEXT, user_id TEXT, coins INTEGER NOT NULL DEFAULT 0, daily_at INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (guild_id, user_id));
    CREATE TABLE IF NOT EXISTS shop (guild_id TEXT, role_id TEXT, price INTEGER, PRIMARY KEY (guild_id, role_id));`,
  columns: { wallets: { worked_at: "INTEGER NOT NULL DEFAULT 0" } },
  settings: {
    gift: { type: "integer", default: 100, min: 1, max: 10000, desc: L("Coins of the daily gift", "عملات الهدية اليومية", "Münzen im Tagesgeschenk", "Pièces du cadeau du jour", "Monedas del regalo diario", "Монет в ежедневном подарке", "每日礼物的金币数") },
    wage: { type: "integer", default: 30, min: 1, max: 10000, desc: L("Coins for an hour of work", "عملات ساعة العمل", "Münzen für eine Stunde Arbeit", "Pièces pour une heure de travail", "Monedas por una hora de trabajo", "Монет за час работы", "工作一小时的金币数") },
  },
  texts: {
    worked: L("🛠️ Well done: +{coins} coins. Now you have {total}. Again {when}.", "🛠️ أحسنت: +{coins} عملة. رصيدك الآن {total}. المرة القادمة {when}.", "🛠️ Gut gemacht: +{coins} Münzen. Jetzt hast du {total}. Wieder {when}.", "🛠️ Bien joué : +{coins} pièces. Tu en as {total}. À nouveau {when}.", "🛠️ Buen trabajo: +{coins} monedas. Ahora tienes {total}. Otra vez {when}.", "🛠️ Отлично: +{coins} монет. Теперь у вас {total}. Снова {when}.", "🛠️ 干得好：+{coins} 金币。现在共 {total}。{when} 可再次工作。"),
    tired: L("You have just worked. Again {when}.", "عملت للتو. المرة القادمة {when}.", "Du hast gerade gearbeitet. Wieder {when}.", "Tu viens de travailler. À nouveau {when}.", "Acabas de trabajar. Otra vez {when}.", "Вы только что работали. Снова {when}.", "你刚工作过。{when} 可再次工作。"),
    giftToday: L("Today's gift", "هدية اليوم", "Tagesgeschenk", "Cadeau du jour", "Regalo de hoy", "Подарок дня", "今日礼物"),
    give: L("Give coins", "أهدِ عملات", "Münzen schenken", "Offrir des pièces", "Regalar monedas", "Подарить монеты", "赠送金币"),
    howMany: L("How many?", "كم العدد؟", "Wie viele?", "Combien ?", "¿Cuántas?", "Сколько?", "多少？"),
    what: L("What do you want to buy?", "ماذا تريد أن تشتري؟", "Was möchtest du kaufen?", "Que veux-tu acheter ?", "¿Qué quieres comprar?", "Что вы хотите купить?", "你想买什么？"),
    buy: L("Buy for {price}", "اشترِ مقابل {price}", "Für {price} kaufen", "Acheter pour {price}", "Comprar por {price}", "Купить за {price}", "花费 {price} 购买"),
    daily: L("🎁 +{coins} coins. Days in a row: {streak}. Now you have {total}.", "🎁 +{coins} عملة. الأيام المتتالية: {streak}. رصيدك الآن {total}.", "🎁 +{coins} Münzen. Tage in Folge: {streak}. Jetzt hast du {total}.", "🎁 +{coins} pièces. Jours d’affilée : {streak}. Tu en as {total}.", "🎁 +{coins} monedas. Días seguidos: {streak}. Ahora tienes {total}.", "🎁 +{coins} монет. Дней подряд: {streak}. Всего: {total}.", "🎁 +{coins} 金币。连续天数：{streak}。现有 {total}。"),
    later: L("You already had today's gift. Again {when}.", "حصلت على هدية اليوم. المرة القادمة {when}.", "Das Geschenk von heute hast du schon. Wieder {when}.", "Tu as déjà eu le cadeau du jour. À nouveau {when}.", "Ya tienes el regalo de hoy. Otra vez {when}.", "Сегодняшний подарок уже получен. Снова {when}.", "今天的礼物已领取。{when} 可再次领取。"),
    gift: L("🎁 {from} gave {to} **{coins}** coins.", "🎁 أهدى {from} إلى {to} **{coins}** عملة.", "🎁 {from} schenkt {to} **{coins}** Münzen.", "🎁 {from} offre **{coins}** pièces à {to}.", "🎁 {from} regala **{coins}** monedas a {to}.", "🎁 {from} дарит {to} монеты: **{coins}**.", "🎁 {from} 送给 {to} **{coins}** 金币。"),
    poor: L("You don't have enough coins.", "لا تملك عملات كافية.", "Du hast nicht genug Münzen.", "Tu n’as pas assez de pièces.", "No tienes suficientes monedas.", "Недостаточно монет.", "你的金币不足。"),
    person: L("Choose another person, not a bot.", "اختر شخصًا آخر غير البوتات.", "Wähle eine andere Person, keinen Bot.", "Choisis une autre personne, pas un bot.", "Elige a otra persona, no un bot.", "Выберите другого человека, не бота.", "请选择其他人，不能是机器人。"),
    rich: L("The richest", "الأغنى", "Die Reichsten", "Les plus riches", "Los más ricos", "Самые богатые", "富豪榜"),
    shop: L("Shop", "المتجر", "Laden", "Boutique", "Tienda", "Магазин", "商店"),
    bought: L("The role {role} is yours.", "أصبحت الرتبة {role} لك.", "Die Rolle {role} gehört dir.", "Le rôle {role} est à toi.", "El rol {role} es tuyo.", "Роль {role} ваша.", "角色 {role} 归你了。"),
    owned: L("You already have this role.", "لديك هذه الرتبة بالفعل.", "Diese Rolle hast du schon.", "Tu as déjà ce rôle.", "Ya tienes este rol.", "Эта роль у вас уже есть.", "你已拥有此角色。"),
  },
  menus: [{ type: "User", name: L("Give coins", "أهدِ عملات", "Münzen schenken", "Offrir des pièces", "Regalar monedas", "Подарить монеты", "赠送金币"), run: (i, x) => (i.targetUser?.bot || i.targetId === i.user.id ? x.reply(i, "person") : giveForm(i, x, i.targetId)) }],
  lists: {
    rich(i, x) {
      const list = x.q("SELECT user_id, coins FROM wallets WHERE guild_id = ? AND coins > 0 ORDER BY coins DESC LIMIT 100").all(i.guildId);
      const place = list.findIndex((w) => w.user_id === i.user.id);
      return { title: `🏆 ${x.say(i, "rich")}`, lines: list.map((w, n) => `${["🥇", "🥈", "🥉"][n] ?? `**${n + 1}.**`} <@${w.user_id}> · ${w.coins} 🪙`), parts: [place >= 0 ? `<@${i.user.id}>: **#${place + 1}**` : ""] };
    },
  },
  buttons: {
    daily: takeDaily,
    store: (i, x) => { const card = store(i, x); return card ? x.answer(i, card) : x.reply(i, "empty"); },
    want(i, x) {
      const item = x.q("SELECT * FROM shop WHERE guild_id = ? AND role_id = ?").get(i.guildId, i.values?.[0] ?? "");
      if (!item) return x.reply(i, "gone");
      return i.update(x.card(`🛍️ ${plain(i.guild.roles.cache.get(item.role_id)?.name ?? "?")}`, `<%${item.role_id}>`, [row(button(`buy:${item.role_id}:${item.price}`, x.say(i, "buy", { price: `${item.price} 🪙` }), ButtonStyle.Primary, "🛒"), button("store-back", x.say(i, "back"), ButtonStyle.Secondary, "↩️"))], { parts: [`🪙 **${have(x, i.guildId, i.user.id)}**`] }));
    },
    "store-back": (i, x) => { const card = store(i, x); return card ? i.update(card) : x.reply(i, "gone"); },
    buy: (i, x, roleId, price) => buy(i, x, roleId ?? "", price),
    give: (i, x, toId) => (!isId(toId ?? "") ? x.reply(i, "gone") : i.isModalSubmit() ? give(i, x, toId, numberOf(i.fields.getTextInputValue("coins"))) : giveForm(i, x, toId)),
  },
  commands: {
    daily: {
      desc: L("Take today's gift", "خذ هدية اليوم", "Das Geschenk von heute holen", "Prendre le cadeau du jour", "Recoger el regalo de hoy", "Взять сегодняшний подарок", "领取今日礼物"),
      run: takeDaily,
    },
    work: { desc: L("Earn a few coins every hour", "اكسب بعض العملات كل ساعة", "Jede Stunde ein paar Münzen verdienen", "Gagner quelques pièces chaque heure", "Gana unas monedas cada hora", "Зарабатывать монеты каждый час", "每小时赚取一些金币"), run: work },
    "coins-set": {
      desc: L("Set how many coins a member has", "تحديد عدد عملات عضو", "Festlegen, wie viele Münzen jemand hat", "Définir les pièces d’un membre", "Fijar las monedas de un miembro", "Задать число монет участника", "设置成员的金币数"), permission: "ManageGuild",
      options: [o.user("member", L("Who", "من", "Wer", "Qui", "Quién", "Кто", "谁"), { required: true }), o.integer("coins", L("How many", "العدد", "Wie viele", "Combien", "Cuántas", "Сколько", "数量"), { required: true, min: 0, max: 1_000_000 })],
      run(i, x) {
        const user = i.options.getUser("member", true);
        if (user.bot) return x.reply(i, "person");
        x.q("INSERT INTO wallets (guild_id, user_id, coins) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET coins = excluded.coins").run(i.guildId, user.id, i.options.getInteger("coins", true));
        return x.reply(i, "done");
      },
    },
    "coins-add": {
      desc: L("Give a member coins, or take some with a minus", "منح عضو عملات، أو سحبها بعلامة ناقص", "Jemandem Münzen geben, oder mit Minus wegnehmen", "Donner des pièces à un membre, ou en retirer avec un moins", "Dar monedas a un miembro, o quitarlas con un menos", "Дать участнику монеты или забрать со знаком минус", "给成员金币，负数则扣除"), permission: "ManageGuild",
      options: [o.user("member", L("Who", "من", "Wer", "Qui", "Quién", "Кто", "谁"), { required: true }), o.integer("coins", L("How many", "العدد", "Wie viele", "Combien", "Cuántas", "Сколько", "数量"), { required: true, min: -1_000_000, max: 1_000_000 })],
      run(i, x) {
        const user = i.options.getUser("member", true), coins = i.options.getInteger("coins", true);
        if (user.bot) return x.reply(i, "person");
        x.q("INSERT INTO wallets (guild_id, user_id, coins) VALUES (?1, ?2, MAX(0, ?3)) ON CONFLICT DO UPDATE SET coins = MAX(0, coins + ?3)").run(i.guildId, user.id, coins);
        return x.answer(i, x.card("", `<@${user.id}> · **${have(x, i.guildId, user.id)}** 🪙`));
      },
    },
    balance: {
      desc: L("How many coins you have, or somebody", "كم لديك من العملات، أو لدى غيرك", "Wie viele Münzen du oder jemand hat", "Tes pièces ou celles de quelqu’un", "Tus monedas o las de alguien", "Сколько монет у вас или другого", "查看你或他人的金币"),
      options: [o.user("member", L("Whose", "من", "Von wem", "De qui", "De quién", "Чьи", "谁"))],
      run: (i, x) => x.answer(i, wallet(i, x, (i.options.getUser("member") ?? i.user).id)),
    },
    gift: {
      desc: L("Give coins to somebody", "إهداء عملات لشخص", "Jemandem Münzen schenken", "Offrir des pièces à quelqu’un", "Regalar monedas a alguien", "Подарить монеты", "赠送金币"),
      options: [o.user("member", L("To whom", "لمن", "Wem", "À qui", "A quién", "Кому", "给谁"), { required: true }), o.integer("coins", L("How many", "العدد", "Wie viele", "Combien", "Cuántas", "Сколько", "数量"), { required: true, min: 1, max: 1_000_000 })],
      run: (i, x) => give(i, x, i.options.getUser("member", true).id, i.options.getInteger("coins", true)),
    },
    richest: {
      desc: L("Who has the most coins", "من لديه أكثر العملات", "Wer die meisten Münzen hat", "Qui a le plus de pièces", "Quién tiene más monedas", "У кого больше монет", "谁的金币最多"),
      run: (i, x) => x.list(i, "rich"),
    },
    shop: {
      desc: L("Buy a role with coins", "شراء رتبة بالعملات", "Eine Rolle mit Münzen kaufen", "Acheter un rôle avec des pièces", "Comprar un rol con monedas", "Купить роль за монеты", "用金币购买角色"),
      subs: {
        show: {
          desc: L("What there is", "المعروضات", "Was es gibt", "Ce qu’il y a", "Qué hay", "Что есть", "查看商品"),
          run(i, x) { const card = store(i, x); return card ? x.answer(i, card) : x.reply(i, "empty"); },
        },
        buy: {
          desc: L("Buy a role", "شراء رتبة", "Eine Rolle kaufen", "Acheter un rôle", "Comprar un rol", "Купить роль", "购买角色"), options: [role(true)],
          run: (i, x) => buy(i, x, i.options.getRole("role", true).id),
        },
      },
    },
    "shop-edit": {
      desc: L("Fill the shop", "إدارة المتجر", "Den Laden füllen", "Remplir la boutique", "Llenar la tienda", "Наполнить магазин", "管理商店"), permission: "ManageGuild",
      subs: {
        add: {
          desc: L("Sell a role for coins", "بيع رتبة مقابل عملات", "Eine Rolle für Münzen anbieten", "Vendre un rôle contre des pièces", "Vender un rol por monedas", "Продавать роль за монеты", "以金币出售角色"),
          options: [role(true), o.integer("price", L("The price in coins", "السعر بالعملات", "Der Preis in Münzen", "Le prix en pièces", "El precio en monedas", "Цена в монетах", "金币价格"), { required: true, min: 1, max: MOST })],
          run(i, x) {
            const id = i.options.getRole("role", true).id;
            const price = i.options.getInteger("price", true);
            if (!x.canGive(i.guild, id, i.member)) return x.reply(i, "roleNotGivable");
            if (!Number.isInteger(price) || price < 1 || price > MOST) return x.reply(i, "wentWrong");
            for (const s of x.q("SELECT role_id FROM shop WHERE guild_id = ?").all(i.guildId)) // roles that are not there any more
              if (!i.guild.roles.cache.has(s.role_id)) x.q("DELETE FROM shop WHERE guild_id = ? AND role_id = ?").run(i.guildId, s.role_id);
            if (x.q("SELECT COUNT(*) AS n FROM shop WHERE guild_id = ? AND role_id <> ?").get(i.guildId, id).n >= MAX_ITEMS) return x.reply(i, "tooMany", { max: MAX_ITEMS });
            x.q("INSERT INTO shop VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET price = excluded.price").run(i.guildId, id, price);
            return x.reply(i, "done");
          },
        },
        remove: { desc: L("Take a role out of the shop", "إزالة رتبة من المتجر", "Eine Rolle aus dem Laden nehmen", "Retirer un rôle de la boutique", "Quitar un rol de la tienda", "Убрать роль из магазина", "从商店移除角色"), options: [role(true)], run: (i, x) => x.reply(i, x.q("DELETE FROM shop WHERE guild_id = ? AND role_id = ?").run(i.guildId, i.options.getRole("role", true).id).changes ? "done" : "empty") },
      },
    },
  },
  hourly(x) {
    for (const [key, at] of x.waits ?? []) if (Date.now() - at > DAY) x.waits.delete(key);
  },
};
