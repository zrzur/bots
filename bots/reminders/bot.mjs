import { ButtonStyle, L, P, button, clean, cut, freshMember, isGone, isId, link, menu, o, row } from "../../core/index.mjs";
import { findMoments, findZones, isZone, momentIn, momentOf, partsIn, stamp } from "../../core/time.mjs";

const MAX = 25;
const MINUTE = 60_000;
const LATER = { 10: "10 min", 60: "1 h", 180: "3 h", 1440: "1 d", 10080: "7 d" };
const REPEAT = { no: L("Once", "مرة واحدة", "Einmal", "Une fois", "Una vez", "Один раз", "一次"), day: L("Every day", "كل يوم", "Jeden Tag", "Chaque jour", "Cada día", "Каждый день", "每天"), week: L("Every week", "كل أسبوع", "Jede Woche", "Chaque semaine", "Cada semana", "Каждую неделю", "每周"), month: L("Every month", "كل شهر", "Jeden Monat", "Chaque mois", "Cada mes", "Каждый месяц", "每月") };
const zoneOf = (x, guildId) => x.settings(guildId).timezone;

/**
 * The next time after `after`, counted from the first one: the same clock time also when the clocks change, and the
 * 31st again after a shorter month.
 */
export function nextTime(first, every, zone, after = first) {
  const p = partsIn(zone, first), days = { day: 1, week: 7, month: 31 }[every];
  for (let k = Math.max(1, Math.floor((after - first) / (days * 86_400_000)) - 1); ; k++) {
    const last = new Date(Date.UTC(p.year, p.month + k, 0)).getUTCDate();
    const d = new Date(every === "month" ? Date.UTC(p.year, p.month - 1 + k, Math.min(p.day, last)) : Date.UTC(p.year, p.month - 1, p.day + k * days));
    const at = momentIn(zone, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), p.hour, p.minute);
    if (at > after) return at;
  }
}
function save(i, x, at, text, every, url = null) {
  const problem = x.channelProblem(i, i.channelId);
  if (problem) return x.reply(i, ...problem);
  if (x.q("SELECT COUNT(*) AS n FROM reminders WHERE user_id = ? AND at IS NOT NULL").get(i.user.id).n >= MAX) return x.reply(i, "tooMany", { max: MAX });
  const r = x.q("INSERT INTO reminders (guild_id, channel_id, user_id, text, at, first, every, url) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *").get(i.guildId, i.channelId, i.user.id, text, at, at, every, url);
  return x.answer(i, x.card(`🔔 ${x.say(i, "saved_", { when: stamp(at) })}`, `${text}\n\n⏰ ${stamp(at, "f")}${every === "no" ? "" : ` · ${x.words(i, REPEAT[every])}`}`, [row(button(`drop:${r.id}`, x.say(i, "remove"), ButtonStyle.Danger, "🗑️"), button("page:mine:0", x.say(i, "list"), ButtonStyle.Secondary, "🔔"))]));
}
function ring(x, r) {
  const pub = (key) => x.pub(r.guild_id, key);
  return { ...x.card(`🔔 ${pub("reminder")}`, r.text, [row(...(r.url ? [link(pub("see"), r.url, "🔗")] : []), ...["10", "60", "1440"].map((m) => button(`again:${r.id}:${m}`, `+ ${LATER[m]}`, ButtonStyle.Secondary, m === "10" ? "⏰" : undefined)), button(`drop:${r.id}`, pub("ok"), ButtonStyle.Primary, "✅"))]), content: `<@${r.user_id}>` };
}
const own = (i, x, id) => { const r = x.q("SELECT * FROM reminders WHERE id = ?").get(Number(id)); return !r ? "gone" : r.user_id !== i.user.id ? "notYours" : r; };

export default {
  id: "reminders",
  name: L("Reminders", "التذكيرات", "Erinnerungen", "Rappels", "Recordatorios", "Напоминания", "提醒"),
  color: 0xe0195f,
  about: L("Reminds you of things and messages, once or again and again", "يذكّرك بالأشياء والرسائل مرة واحدة أو بشكل متكرر", "Erinnert dich an Dinge und Nachrichten, einmal oder regelmäßig", "Te rappelle des choses et des messages, une fois ou souvent", "Te recuerda cosas y mensajes, una vez o con regularidad", "Напоминает о делах и сообщениях, один раз или регулярно", "提醒事项和消息，可一次或重复"),
  stores: L("Your reminders: the text, the time, the channel and your user id. A reminder is deleted two days after it rang.", "تذكيراتك: النص والوقت والقناة ومعرّفك. يُحذف التذكير بعد يومين من وصوله.", "Deine Erinnerungen: Text, Zeit, Kanal und deine Nutzer-ID. Gelöscht zwei Tage nach dem Erinnern.", "Tes rappels : le texte, l’heure, le salon et ton identifiant. Supprimés deux jours après l’envoi.", "Tus recordatorios: el texto, la hora, el canal y tu identificador. Se borran dos días después de sonar.", "Ваши напоминания: текст, время, канал и идентификатор. Удаляются через два дня после срабатывания.", "你的提醒：文字、时间、频道和用户 ID。提醒发出两天后删除。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "ReadMessageHistory"],
  schema: "CREATE TABLE IF NOT EXISTS reminders (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT, user_id TEXT, text TEXT, at INTEGER, every TEXT, url TEXT, rang INTEGER);",
  columns: { reminders: { first: "INTEGER" } },
  settings: { timezone: { type: "string", default: "UTC", find: findZones, parse: (v) => (isZone(v) ? v : null), max: 60, desc: L("Time zone of this server", "المنطقة الزمنية لهذا السيرفر", "Zeitzone dieses Servers", "Fuseau horaire de ce serveur", "Zona horaria de este servidor", "Часовой пояс сервера", "此服务器的时区") } },
  texts: {
    saved_: L("I will remind you {when}", "سأذكّرك {when}", "Ich erinnere dich {when}", "Je te le rappelle {when}", "Te lo recordaré {when}", "Напомню {when}", "我会在 {when} 提醒你"),
    reminder: L("Reminder", "تذكير", "Erinnerung", "Rappel", "Recordatorio", "Напоминание", "提醒"),
    list: L("Your reminders", "تذكيراتك", "Deine Erinnerungen", "Tes rappels", "Tus recordatorios", "Ваши напоминания", "你的提醒"),
    remove: L("Delete", "حذف", "Löschen", "Supprimer", "Borrar", "Удалить", "删除"),
    which: L("Delete one", "احذف واحدًا", "Eine löschen", "En supprimer un", "Borrar uno", "Удалить одно", "删除一个"),
    ok: L("Done", "تم", "Erledigt", "C’est fait", "Hecho", "Готово", "完成"),
    see: L("See message", "عرض الرسالة", "Nachricht ansehen", "Voir le message", "Ver mensaje", "К сообщению", "查看消息"),
    message: L("A message you wanted to see again", "رسالة أردت العودة إليها", "Eine Nachricht, die du wiedersehen wolltest", "Un message que tu voulais revoir", "Un mensaje que querías volver a ver", "Сообщение, к которому вы хотели вернуться", "你想再看的消息"),
    whenAsk: L("When should I remind you?", "متى أذكّرك؟", "Wann soll ich dich erinnern?", "Quand dois-je te le rappeler ?", "¿Cuándo te lo recuerdo?", "Когда напомнить?", "什么时候提醒你？"),
    unread: L("I can't read this time. Examples: `45m`, `1d 12h`, `18:30`, `24.12. 18:30`, `2027-12-24 18:30`", "لا أستطيع قراءة هذا الوقت. أمثلة: `45m` أو `1d 12h` أو `18:30` أو `24.12. 18:30`", "Diese Zeit kann ich nicht lesen. Beispiele: `45m`, `1d 12h`, `18:30`, `24.12. 18:30`", "Je ne comprends pas cette heure. Exemples : `45m`, `1d 12h`, `18:30`, `24.12. 18:30`", "No entiendo esta hora. Ejemplos: `45m`, `1d 12h`, `18:30`, `24.12. 18:30`", "Не понимаю это время. Примеры: `45m`, `1d 12h`, `18:30`, `24.12. 18:30`", "无法识别此时间。例如：`45m`、`1d 12h`、`18:30`、`24.12. 18:30`"),
  },
  menus: [{ type: "Message", name: L("Remind me", "ذكّرني", "Erinnere mich", "Me le rappeler", "Recuérdamelo", "Напомнить мне", "提醒我"), run: (i, x) => x.answer(i, x.card(`🔔 ${x.say(i, "whenAsk")}`, "", [row(...Object.entries(LATER).map(([m, name]) => button(`about:${i.targetId}:${m}`, name)))])) }],
  commands: {
    remind: {
      desc: L("Remind me of something", "ذكّرني بشيء", "Erinnere mich an etwas", "Me rappeler quelque chose", "Recordarme algo", "Напомнить о чём-то", "提醒我某事"),
      options: [
        o.string("when", L("45m, 1d 12h, 18:30 or 24.12. 18:30", "45m أو 1d 12h أو 18:30 أو 24.12. 18:30", "45m, 1d 12h, 18:30 oder 24.12. 18:30", "45m, 1d 12h, 18:30 ou 24.12. 18:30", "45m, 1d 12h, 18:30 o 24.12. 18:30", "45m, 1d 12h, 18:30 или 24.12. 18:30", "45m、1d 12h、18:30 或 24.12. 18:30"), { required: true, max: 40, find: (typed, i, x) => findMoments(zoneOf(x, i.guildId))(typed) }),
        o.string("what", L("Of what", "بماذا", "Woran", "De quoi", "De qué", "О чём", "提醒内容"), { required: true, min: 1, max: 500 }),
        o.string("repeat", L("Again and again", "التكرار", "Wiederholen", "Répéter", "Repetir", "Повторять", "重复"), { choices: REPEAT }),
      ],
      run(i, x) {
        const at = momentOf(i.options.getString("when", true), zoneOf(x, i.guildId)), every = i.options.getString("repeat") ?? "no", text = clean(i.options.getString("what", true));
        if (!at) return x.reply(i, "unread");
        return !text || !Object.hasOwn(REPEAT, every) ? x.reply(i, "wentWrong") : save(i, x, at, text, every);
      },
    },
    reminders: { desc: L("See and delete your reminders", "عرض تذكيراتك وحذفها", "Deine Erinnerungen sehen und löschen", "Voir et supprimer tes rappels", "Ver y borrar tus recordatorios", "Посмотреть и удалить напоминания", "查看并删除你的提醒"), run: (i, x) => x.list(i, "mine") },
  },
  lists: {
    mine(i, x) {
      const list = x.q("SELECT * FROM reminders WHERE guild_id = ? AND user_id = ? AND at IS NOT NULL ORDER BY at").all(i.guildId, i.user.id);
      return { title: `🔔 ${x.say(i, "list")}`, lines: list.map((r) => `⏰ ${stamp(r.at, "f")} · <#${r.channel_id}>${r.every === "no" ? "" : ` · 🔁 ${x.words(i, REPEAT[r.every])}`}\n${cut(r.text.replace(/\n/g, " "), 120)}`), size: 8,
        buttons: list.length ? [row(menu("drop", x.say(i, "which"), list.slice(0, 25).map((r) => ({ value: String(r.id), label: r.text, emoji: "🗑️" }))))] : [] };
    },
  },
  buttons: {
    async about(i, x, messageId, minutes) {
      if (!isId(messageId ?? "") || !Object.hasOwn(LATER, minutes ?? "")) return x.reply(i, "gone");
      const message = await i.channel.messages.fetch(messageId);
      return save(i, x, Date.now() + Number(minutes) * MINUTE, x.say(i, "message"), "no", message.url);
    },
    drop(i, x, id) {
      const r = own(i, x, id ?? i.values?.[0]);
      if (typeof r === "string") return x.reply(i, r);
      if (r.at && r.rang && r.every !== "no" && id) return i.update(x.card("✅", r.text)); // a repeated one goes on
      x.q("DELETE FROM reminders WHERE id = ?").run(r.id);
      return i.update({ content: "", ...x.card("✅", r.text) });
    },
    again(i, x, id, minutes) {
      const r = own(i, x, id);
      if (typeof r === "string") return x.reply(i, r);
      if (!Object.hasOwn(LATER, minutes ?? "")) return x.reply(i, "gone");
      const at = Date.now() + Number(minutes) * MINUTE;
      if (r.every === "no") x.q("UPDATE reminders SET at = ? WHERE id = ?").run(at, r.id);
      else x.q("INSERT INTO reminders (guild_id, channel_id, user_id, text, at, every, url) VALUES (?, ?, ?, ?, ?, 'no', ?)").run(r.guild_id, r.channel_id, r.user_id, r.text, at, r.url);
      return i.update({ content: "", ...x.card(`🔔 ${x.say(i, "saved_", { when: stamp(at) })}`, r.text) });
    },
  },
  async tick(x) {
    for (const r of x.q("SELECT * FROM reminders WHERE at <= ? ORDER BY at LIMIT 40").all(Date.now())) {
      const guild = x.client.guilds.cache.get(r.guild_id);
      const member = await freshMember(guild, r.user_id).catch((error) => (isGone(error) ? null : undefined));
      if (member === null) { // left the server: nobody could stop these any more
        x.q("DELETE FROM reminders WHERE guild_id = ? AND user_id = ?").run(r.guild_id, r.user_id);
        continue;
      }
      const next = r.every === "no" ? null : nextTime(r.first ?? r.at, r.every, zoneOf(x, r.guild_id), Date.now());
      x.q("UPDATE reminders SET at = ?, rang = ? WHERE id = ?").run(next, Date.now(), r.id); // first noted, then sent: never twice
      // who may not write in the channel any more does not write there through the bot either
      const channel = x.client.channels.cache.get(r.channel_id);
      if (member && channel && !channel.permissionsFor(member)?.has(P.SendMessages)) continue;
      try {
        if (!(await x.send(r.channel_id, ring(x, r)))) x.q("DELETE FROM reminders WHERE id = ?").run(r.id);
      } catch (error) {
        if (isGone(error)) x.q("DELETE FROM reminders WHERE id = ?").run(r.id); else x.log(error);
      }
    }
  },
  hourly: (x) => x.q("DELETE FROM reminders WHERE at IS NULL AND rang < ?").run(Date.now() - 2 * 86_400_000),
};
