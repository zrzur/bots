import { randomInt } from "node:crypto";
import { Progress } from "@zrzur/sdk/bot";
import { ButtonStyle, L, P, button, clean, freshMember, isGone, o, oneLine, plain, row } from "../../core/index.mjs";
import { avatarData, winners as winnersPicture } from "../../core/image.mjs";
import { stamp } from "../../core/time.mjs";

const TIMES = { 10: "10 min", 60: "1 h", 360: "6 h", 720: "12 h", 1440: "1 d", 4320: "3 d", 10080: "7 d", 20160: "14 d" };
const MAX_RUNNING = 10;
const KEEP_DAYS = 30;
const number = o.integer("number", L("Its number", "رقمه", "Seine Nummer", "Son numéro", "Su número", "Его номер", "编号"), { required: true, min: 1 });
const changed = new Set(); // giveaways whose number of entries on the message is old

const drawing = new Set(); // giveaways that get a new winner right now

const entries = (x, id) => x.q("SELECT COUNT(*) AS n FROM entries WHERE giveaway_id = ?").get(id).n;
function running(x, g) {
  const p = (key, values) => x.pub(g.guild_id, key, values);
  const role = [g.role_id && p("needsRole", { role: `<%${g.role_id}>` }), g.days && p("needsDays", { days: g.days }), g.bonus_role && `⭐ ${p("bonus", { role: `<%${g.bonus_role}>` })}`].filter(Boolean).map((line) => `\n${line}`).join("");
  const message = x.card(`🎁 ${plain(g.prize)}`, `${g.text ? `${g.text}\n\n` : ""}⏳ ${p("ends", { when: stamp(g.ends_at) })} · ${stamp(g.ends_at, "f")}\n🏆 ${p("winners", { count: g.winners })}${role}`, [
    row(button(`enter:${g.id}`, `${p("enter")} · ${entries(x, g.id)}`, ButtonStyle.Primary, "🎉"), button(`page:people:0:${g.id}`, p("people"), ButtonStyle.Secondary, "👥")),
  ], { parts: [`-# ${p("free")} · #${g.id}${g.host_id ? ` · <@${g.host_id}>` : ""}`] });
  // Zrzur's live bar: sent once, every app moves it by itself. It can last a day at most.
  const length = g.ends_at - g.started_at;
  const channel = x.client.channels.cache.get(g.channel_id);
  const canEmbed = channel?.permissionsFor?.(channel.guild.members.me)?.has(P.EmbedLinks);
  if (canEmbed && length <= 86_400_000) message.embeds = [{ title: p("remaining"), colour: "#E0195F", progress: new Progress(g.started_at, length).toJSON() }];
  return message;
}
const over = (x, g, ids) => ({ embeds: [], ...x.card(`🎁 ${plain(g.prize)}`, `${x.pub(g.guild_id, "ended", { when: stamp(g.ends_at) })}\n${ids.length ? ids.map((id) => `<@${id}>`).join(" ") : x.pub(g.guild_id, "nobody")}`, [row(button(`page:people:0:${g.id}`, `${x.pub(g.guild_id, "people")} · ${entries(x, g.id)}`, ButtonStyle.Secondary, "👥"))], { parts: [`-# ${g.id}`], color: 0x6d718c }) });

/** Draws people who still are members and still have the role that is needed */
async function draw(x, g, count, not = []) {
  const guild = x.client.guilds.cache.get(g.guild_id);
  // somebody with a double chance is in the pool twice, and leaves it completely when drawn
  let pool = x.q("SELECT user_id, weight FROM entries WHERE giveaway_id = ?").all(g.id).filter((r) => !not.includes(r.user_id)).flatMap((r) => Array(r.weight).fill(r.user_id));
  const winners = [];
  while (guild && pool.length && winners.length < count) {
    const id = pool[randomInt(pool.length)];
    pool = pool.filter((other) => other !== id);
    const member = await freshMember(guild, id).catch((error) => { if (isGone(error)) return null; throw error; });
    if (member && (!g.role_id || member.raw.roles?.includes(g.role_id))) winners.push(id);
  }
  return winners;
}
async function finish(x, g) {
  const winners = await draw(x, g, g.winners);
  if (!x.q("UPDATE giveaways SET status = 'ended', ends_at = MIN(ends_at, ?), won = ? WHERE id = ? AND status = 'running'").run(Date.now(), JSON.stringify(winners), g.id).changes) return;
  const now = x.q("SELECT * FROM giveaways WHERE id = ?").get(g.id);
  await x.client.channels.cache.get(g.channel_id)?.messages.edit(g.message_id, over(x, now, winners)).catch((error) => isGone(error) || x.log(error));
  if (winners.length) await announce(x, g, winners);
  else await x.send(g.channel_id, x.pub(g.guild_id, "nobody"));
}
/** The news for the channel, with a picture where files are allowed */
async function announce(x, g, ids) {
  const text = x.pub(g.guild_id, "won", { users: ids.map((id) => `<@${id}>`).join(" "), prize: plain(g.prize) });
  const channel = x.client.channels.cache.get(g.channel_id);
  if (!channel?.permissionsFor?.(channel.guild.members.me)?.has(P.AttachFiles)) return x.send(g.channel_id, text);
  return x.sendWithPicture(g.channel_id, text, async () => {
    const people = await Promise.all(ids.slice(0, 4).map(async (id) => {
      const member = channel.guild.members.cache.get(id);
      return { name: member?.displayName ?? "?", avatar: await avatarData(x.client, member?.user) };
    }));
    return winnersPicture({ id: x.bot.id, color: x.bot.color, line: x.pub(g.guild_id, "congratulations"), prize: g.prize, people, rtl: x.settings(g.guild_id).language === "ar" });
  }, "winners.gif");
}
const find = (i, x, status) => x.q("SELECT * FROM giveaways WHERE guild_id = ? AND id = ? AND status = ?").get(i.guildId, i.options.getInteger("number", true), status);

export default {
  id: "giveaways",
  name: L("Giveaways", "السحوبات", "Verlosungen", "Tirages au sort", "Sorteos", "Розыгрыши", "抽奖"),
  color: 0xe0195f,
  about: L("Free giveaways with one button and a fair draw", "سحوبات مجانية بزر واحد واختيار عادل", "Kostenlose Verlosungen mit einem Knopf und fairer Ziehung", "Tirages gratuits avec un bouton et un choix équitable", "Sorteos gratis con un botón y una elección justa", "Бесплатные розыгрыши с одной кнопкой и честным выбором", "一键参与的免费公平抽奖"),
  stores: L("Your user id for each giveaway you entered or started. It is deleted 30 days after the end.", "معرّفك في كل سحب شاركت فيه أو بدأته. يُحذف بعد 30 يومًا من انتهائه.", "Deine Nutzer-ID bei jeder Verlosung, an der du teilnimmst oder die du startest. Gelöscht 30 Tage nach dem Ende.", "Ton identifiant pour chaque tirage auquel tu participes ou que tu lances. Supprimé 30 jours après la fin.", "Tu identificador en cada sorteo en el que participas o que empiezas. Se borra 30 días después del final.", "Ваш идентификатор в розыгрышах, где вы участвуете или которые начали. Удаляется через 30 дней после конца.", "你参与或发起的每次抽奖中的用户 ID。结束 30 天后删除。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "ReadMessageHistory", "EmbedLinks", "AttachFiles"],
  schema: `
    CREATE TABLE IF NOT EXISTS giveaways (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT, message_id TEXT, prize TEXT, text TEXT, host_id TEXT, started_at INTEGER, winners INTEGER, role_id TEXT, ends_at INTEGER, status TEXT, won TEXT);
    CREATE TABLE IF NOT EXISTS entries (giveaway_id INTEGER, guild_id TEXT, user_id TEXT, PRIMARY KEY (giveaway_id, user_id));`,
  columns: { giveaways: { bonus_role: "TEXT", days: "INTEGER" }, entries: { weight: "INTEGER NOT NULL DEFAULT 1" } },
  texts: {
    needsDays: L("Only for members for {days} days or longer", "فقط لمن مضى على عضويته {days} يومًا أو أكثر", "Nur für Mitglieder seit mindestens {days} Tagen", "Réservé aux membres depuis au moins {days} jours", "Solo para miembros desde hace {days} días o más", "Только для участников от {days} дн.", "仅限加入满 {days} 天的成员"),
    bonus: L("Double chance with {role}", "فرصة مضاعفة مع {role}", "Doppelte Chance mit {role}", "Double chance avec {role}", "Doble oportunidad con {role}", "Двойной шанс с {role}", "拥有 {role} 机会加倍"),
    enter: L("Enter", "شارك", "Teilnehmen", "Participer", "Participar", "Участвовать", "参与"),
    ends: L("Ends {when}", "ينتهي {when}", "Endet {when}", "Se termine {when}", "Termina {when}", "Заканчивается {when}", "{when} 结束"),
    ended: L("Ended {when}", "انتهى {when}", "Beendet {when}", "Terminé {when}", "Terminó {when}", "Завершён {when}", "已于 {when} 结束"),
    winners: L("Winners: **{count}**", "عدد الفائزين: **{count}**", "Gewinner: **{count}**", "Gagnants : **{count}**", "Ganadores: **{count}**", "Победителей: **{count}**", "获奖人数：**{count}**"),
    needsRole: L("Only with the role {role}", "فقط لمن لديه الرتبة {role}", "Nur mit der Rolle {role}", "Seulement avec le rôle {role}", "Solo con el rol {role}", "Только с ролью {role}", "仅限拥有角色 {role} 的成员"),
    free: L("Taking part is free", "المشاركة مجانية", "Die Teilnahme ist kostenlos", "La participation est gratuite", "Participar es gratis", "Участие бесплатное", "免费参与"),
    people: L("Participants", "المشاركون", "Teilnehmer", "Participants", "Participantes", "Участники", "参与者"),
    remaining: L("Until the draw", "حتى السحب", "Bis zur Ziehung", "Jusqu’au tirage", "Hasta el sorteo", "До розыгрыша", "距离开奖"),
    cancelled: L("This giveaway was cancelled.", "أُلغي هذا السحب.", "Diese Verlosung wurde abgesagt.", "Ce tirage a été annulé.", "Este sorteo se ha cancelado.", "Розыгрыш отменён.", "此抽奖已取消。"),
    nobody: L("Nobody could win.", "لم يفز أحد.", "Niemand konnte gewinnen.", "Personne n’a pu gagner.", "Nadie pudo ganar.", "Победителей нет.", "无人获奖。"),
    congratulations: L("Congratulations!", "مبروك!", "Glückwunsch!", "Félicitations !", "¡Enhorabuena!", "Поздравляем!", "恭喜！"),
    won: L("🎉 {users} won **{prize}**!", "🎉 فاز {users} بجائزة **{prize}**!", "🎉 **{prize}** geht an {users}!", "🎉 **{prize}** revient à {users} !", "🎉 **{prize}** es para {users}.", "🎉 Приз **{prize}** получает: {users}", "🎉 {users} 赢得了 **{prize}**！"),
    inside: L("You are in. Press again to leave.", "شاركت في السحب. اضغط مجددًا للانسحاب.", "Du bist dabei. Drück noch einmal, um auszusteigen.", "Tu participes. Appuie encore pour te retirer.", "Estás dentro. Pulsa otra vez para salir.", "Вы участвуете. Нажмите ещё раз, чтобы выйти.", "你已参与。再按一次即可退出。"),
    outside: L("You left the giveaway.", "انسحبت من السحب.", "Du bist ausgestiegen.", "Tu ne participes plus.", "Has salido del sorteo.", "Вы вышли из розыгрыша.", "你已退出抽奖。"),
    wait: L("A new winner is being drawn right now.", "يجري اختيار فائز جديد الآن.", "Gerade wird schon neu gezogen.", "Un nouveau tirage est déjà en cours.", "Ya se está sacando un nuevo ganador.", "Новый победитель уже выбирается.", "正在重新抽取，请稍候。"),
    list: L("Running giveaways", "السحوبات الجارية", "Laufende Verlosungen", "Tirages en cours", "Sorteos en marcha", "Текущие розыгрыши", "进行中的抽奖"),
  },
  commands: {
    giveaway: {
      desc: L("Giveaways", "السحوبات", "Verlosungen", "Tirages au sort", "Sorteos", "Розыгрыши", "抽奖"), permission: "ManageGuild",
      subs: {
        start: {
          desc: L("Start one in this channel", "بدء سحب في هذه القناة", "Eine in diesem Kanal starten", "En lancer un dans ce salon", "Empezar uno en este canal", "Начать в этом канале", "在此频道开始抽奖"),
          options: [
            o.string("prize", L("What people win", "الجائزة", "Was man gewinnt", "Ce qu’on gagne", "Qué se gana", "Приз", "奖品"), { required: true, min: 2, max: 150 }),
            o.integer("time", L("How long it runs", "مدته", "Wie lange sie läuft", "Combien de temps", "Cuánto dura", "Сколько длится", "持续时间"), { required: true, choices: TIMES }),
            o.string("text", L("More about it", "المزيد عنه", "Mehr dazu", "En savoir plus", "Más detalles", "Подробнее", "更多说明"), { max: 600 }),
            o.integer("winners", L("How many people win (1 to 20)", "عدد الفائزين (1 إلى 20)", "Wie viele gewinnen (1 bis 20)", "Combien de gagnants (1 à 20)", "Cuántos ganan (1 a 20)", "Сколько победителей (1–20)", "获奖人数（1 到 20）"), { min: 1, max: 20 }),
            o.role("role", L("Only for people with this role", "لمن لديهم هذه الرتبة فقط", "Nur für Leute mit dieser Rolle", "Seulement pour ce rôle", "Solo para este rol", "Только для этой роли", "仅限此角色")),
            o.role("bonus-role", L("People with this role have a double chance", "فرصة مضاعفة لمن لديهم هذه الرتبة", "Doppelte Chance mit dieser Rolle", "Double chance avec ce rôle", "Doble oportunidad con este rol", "Двойной шанс с этой ролью", "拥有此角色机会加倍")),
            o.integer("days", L("Only for members for this many days", "لمن مضى على عضويته هذا العدد من الأيام", "Nur für Mitglieder seit so vielen Tagen", "Seulement pour les membres depuis tant de jours", "Solo para miembros desde hace tantos días", "Только для тех, кто здесь столько дней", "仅限加入满此天数的成员"), { min: 1, max: 365 }),
          ],
          async run(i, x) {
            const problem = x.channelProblem(i, i.channelId);
            if (problem) return x.reply(i, ...problem);
            const minutes = i.options.getInteger("time", true);
            if (!Object.hasOwn(TIMES, minutes)) return x.reply(i, "wentWrong");
            if (x.q("SELECT COUNT(*) AS n FROM giveaways WHERE guild_id = ? AND status = 'running'").get(i.guildId).n >= MAX_RUNNING) return x.reply(i, "tooMany", { max: MAX_RUNNING });
            await x.defer(i);
            const winners = Math.min(20, Math.max(1, i.options.getInteger("winners") ?? 1));
            const now = Date.now();
            const g = x.q("INSERT INTO giveaways (guild_id, channel_id, prize, text, host_id, started_at, winners, role_id, ends_at, bonus_role, days, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'running') RETURNING *")
              .get(i.guildId, i.channelId, oneLine(i.options.getString("prize", true)), clean(i.options.getString("text") ?? "") || null, i.user.id, now, winners, i.options.getRole("role")?.id ?? null, now + minutes * 60_000, i.options.getRole("bonus-role")?.id ?? null, i.options.getInteger("days") ?? null);
            try {
              const message = await x.send(i.channelId, running(x, g));
              x.q("UPDATE giveaways SET message_id = ? WHERE id = ?").run(message.id, g.id);
            } catch (error) {
              x.q("DELETE FROM giveaways WHERE id = ?").run(g.id);
              throw error;
            }
            return x.reply(i, "done");
          },
        },
        end: {
          desc: L("End one now and draw", "إنهاء سحب الآن واختيار الفائزين", "Eine jetzt beenden und ziehen", "En terminer un et tirer au sort", "Terminar uno ya y sortear", "Завершить сейчас и выбрать", "立即结束并抽取"), options: [number],
          async run(i, x) {
            const g = find(i, x, "running");
            if (!g) return x.reply(i, "empty");
            await x.defer(i);
            await finish(x, g);
            return x.reply(i, "done");
          },
        },
        cancel: {
          desc: L("Cancel one without a winner", "إلغاء سحب بلا فائز", "Eine ohne Gewinner absagen", "En annuler un sans gagnant", "Cancelar uno sin ganador", "Отменить без победителя", "取消抽奖，不产生获奖者"), options: [number],
          async run(i, x) {
            const g = find(i, x, "running");
            if (!g) return x.reply(i, "empty");
            await x.defer(i);
            x.q("DELETE FROM entries WHERE giveaway_id = ?").run(g.id);
            x.q("DELETE FROM giveaways WHERE id = ?").run(g.id);
            await x.client.channels.cache.get(g.channel_id)?.messages.edit(g.message_id, { embeds: [], ...x.card(`🎁 ${plain(g.prize)}`, x.pub(g.guild_id, "cancelled"), [], { color: 0x6d718c }) }).catch((error) => isGone(error) || x.log(error));
            return x.reply(i, "done");
          },
        },
        reroll: {
          desc: L("Draw one new winner", "اختيار فائز جديد", "Einen neuen Gewinner ziehen", "Tirer un nouveau gagnant", "Sacar un nuevo ganador", "Выбрать нового победителя", "重新抽取一名获奖者"), options: [number],
          async run(i, x) {
            const g = find(i, x, "ended");
            if (!g) return x.reply(i, "empty");
            if (drawing.has(g.id)) return x.reply(i, "wait");
            drawing.add(g.id);
            try {
              await x.defer(i);
              const won = JSON.parse(g.won ?? "[]");
              const [id] = await draw(x, g, 1, won);
              if (!id) return await x.reply(i, "nobody");
              x.q("UPDATE giveaways SET won = ? WHERE id = ?").run(JSON.stringify([...won, id]), g.id);
              await x.client.channels.cache.get(g.channel_id)?.messages.edit(g.message_id, over(x, g, [...won, id])).catch((error) => isGone(error) || x.log(error));
              await announce(x, g, [id]);
              return await x.reply(i, "done");
            } finally {
              drawing.delete(g.id);
            }
          },
        },
        list: {
          desc: L("Show running giveaways", "عرض السحوبات الجارية", "Laufende Verlosungen zeigen", "Afficher les tirages en cours", "Mostrar los sorteos en marcha", "Показать текущие розыгрыши", "显示进行中的抽奖"),
          run: (i, x) => x.list(i, "running"),
        },
      },
    },
  },
  lists: {
    running: (i, x) => ({ title: `🎁 ${x.say(i, "list")}`, lines: x.q("SELECT * FROM giveaways WHERE guild_id = ? AND status = 'running' ORDER BY ends_at").all(i.guildId).map((g) => `**${g.id}** · ${plain(g.prize)}\n-# <#${g.channel_id}> · ${stamp(g.ends_at)} · 👥 ${entries(x, g.id)}`) }),
    people: (i, x, id) => ({ title: `👥 ${x.say(i, "people")}`, size: 15, lines: x.q("SELECT user_id FROM entries WHERE giveaway_id = ? AND guild_id = ? LIMIT 1500").all(Number(id) || 0, i.guildId).map((e) => `<@${e.user_id}>`) }),
  },
  buttons: {
    enter(i, x, id) {
      const g = x.q("SELECT * FROM giveaways WHERE id = ? AND guild_id = ? AND status = 'running'").get(Number(id), i.guildId);
      if (!g || g.ends_at <= Date.now()) return x.reply(i, "gone");
      changed.add(g.id);
      if (x.q("DELETE FROM entries WHERE giveaway_id = ? AND user_id = ?").run(g.id, i.user.id).changes) return x.reply(i, "outside");
      if (g.role_id && !i.member.raw.roles?.includes(g.role_id)) return x.reply(i, "needsRole", { role: `<%${g.role_id}>` });
      if (g.days && !(Date.parse(i.member.raw.joined_at) <= Date.now() - g.days * 86_400_000)) return x.reply(i, "needsDays", { days: g.days });
      x.q("INSERT INTO entries (giveaway_id, guild_id, user_id, weight) VALUES (?, ?, ?, ?)").run(g.id, i.guildId, i.user.id, g.bonus_role && i.member.raw.roles?.includes(g.bonus_role) ? 2 : 1);
      return x.reply(i, "inside");
    },
  },
  /** What is kept in columns with other names than user_id */
  count: (x, userId) => x.q("SELECT COUNT(*) AS n FROM giveaways WHERE host_id = ? OR won LIKE ?").get(userId, `%${userId}%`).n,
  forget(x, userId) {
    for (const e of x.q("SELECT giveaway_id AS id FROM entries WHERE user_id = ?").all(userId)) changed.add(e.id);
    x.q("UPDATE giveaways SET host_id = NULL WHERE host_id = ?").run(userId);
    // entries go by themselves, the lists of winners do not
    for (const g of x.q("SELECT id, won FROM giveaways WHERE won LIKE ?").all(`%${userId}%`))
      x.q("UPDATE giveaways SET won = ? WHERE id = ?").run(JSON.stringify(JSON.parse(g.won).filter((id) => id !== userId)), g.id);
  },
  async tick(x) {
    for (const g of x.q("SELECT * FROM giveaways WHERE status = 'running' AND ends_at <= ? AND message_id IS NOT NULL").all(Date.now())) {
      changed.delete(g.id);
      await finish(x, g).catch(x.log);
    }
    for (const id of [...changed].slice(0, 10)) { // one edit for many clicks
      changed.delete(id);
      const g = x.q("SELECT * FROM giveaways WHERE id = ? AND status = 'running'").get(id);
      if (g) await x.client.channels.cache.get(g.channel_id)?.messages.edit(g.message_id, running(x, g)).catch((error) => isGone(error) || x.log(error));
    }
  },
  hourly(x) {
    const old = Date.now() - KEEP_DAYS * 86_400_000;
    x.q("DELETE FROM entries WHERE giveaway_id IN (SELECT id FROM giveaways WHERE status = 'ended' AND ends_at < ?)").run(old);
    x.q("DELETE FROM giveaways WHERE (status = 'ended' AND ends_at < ?) OR (message_id IS NULL AND ends_at < ?)").run(old, Date.now());
  },
};
