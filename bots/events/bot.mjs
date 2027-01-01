import { ButtonStyle, L, P, button, clean, isGone, o, plain, row } from "../../core/index.mjs";
import { findMoments, findZones, isZone, momentOf, stamp } from "../../core/time.mjs";

const MAX_OPEN = 25;
const KEEP_DAYS = 30;
const ANSWERS = ["yes", "maybe", "no"];
const changed = new Set(); // events whose lists on the message are old
const number = o.integer("number", L("Its number", "رقمها", "Seine Nummer", "Son numéro", "Su número", "Его номер", "编号"), { required: true, min: 1 });

/** Who comes, in the order they answered. With limited places the others wait and move up by themselves. */
function guests(x, e) {
  const all = x.q("SELECT user_id, answer FROM guests WHERE event_id = ? ORDER BY at, rowid").all(e.id), of = (answer) => all.filter((g) => g.answer === answer).map((g) => g.user_id), yes = of("yes");
  return { yes: e.seats ? yes.slice(0, e.seats) : yes, waiting: e.seats ? yes.slice(e.seats) : [], maybe: of("maybe"), no: of("no") };
}
const names = (ids, most = 25) => ids.slice(0, most).map((id) => `<@${id}>`).join(" ") + (ids.length > most ? ` +${ids.length - most}` : "");
function view(x, e) {
  const pub = (key, values) => x.pub(e.guild_id, key, values), g = guests(x, e), open = e.status === "open";
  return x.card(`📅 ${e.title}`, [open ? `⏰ ${stamp(e.at, "F")} · ${stamp(e.at)}` : `**${pub(e.status)}**`, e.place && `📣 ${e.place}`, e.text && `\n${e.text}`].filter(Boolean).join("\n"), open ? [row(
    button(`come:${e.id}:yes`, `${pub("yes_")} · ${g.yes.length}${e.seats ? `/${e.seats}` : ""}`, ButtonStyle.Primary, "✅"), button(`come:${e.id}:maybe`, `${pub("maybe")} · ${g.maybe.length}`, ButtonStyle.Secondary, "❓"), button(`come:${e.id}:no`, `${pub("no_")} · ${g.no.length}`, ButtonStyle.Secondary, "✖️"))] : [], {
    parts: [[g.yes.length && `✅ **${pub("yes_")}**: ${names(g.yes)}`, g.waiting.length && `⏳ **${pub("waiting")}**: ${names(g.waiting, 10)}`, g.maybe.length && `❓ **${pub("maybe")}**: ${names(g.maybe, 10)}`].filter(Boolean).join("\n"), `-# #${e.id}${e.host_id ? ` · <@${e.host_id}>` : ""}`], color: open ? undefined : 0x6d718c,
  });
}
/** Tells people something, as many as there are: 50 names fit into one message */
async function tell(x, e, key, ids, values = {}) {
  for (let n = 0; n < ids.length; n += 50) await x.send(e.channel_id, x.pub(e.guild_id, key, { title: e.title, ...values, users: names(ids.slice(n, n + 50), 50) }));
}
/** Who had been waiting and has a place now */
const movedUp = (x, e, before) => guests(x, e).yes.filter((id) => before.waiting.includes(id));
const edit = (x, e) => x.client.channels.cache.get(e.channel_id)?.messages.edit(e.message_id, view(x, e)).catch((error) => isGone(error) || x.log(error));
const BEFORE = { 0: "–", 10: "10 min", 30: "30 min", 60: "1 h", 1440: "1 d" };

export default {
  id: "events",
  name: L("Events", "الفعاليات", "Termine", "Événements", "Eventos", "События", "活动"),
  color: 0xe0195f,
  about: L("Events with sign-up, limited places, a waiting list and a reminder", "فعاليات مع تسجيل وأماكن محدودة وقائمة انتظار وتذكير", "Termine mit Anmeldung, begrenzten Plätzen, Warteliste und Erinnerung", "Événements avec inscription, places limitées, liste d’attente et rappel", "Eventos con inscripción, plazas limitadas, lista de espera y aviso", "События с записью, числом мест, очередью и напоминанием", "支持报名、名额、候补和提醒的活动"),
  stores: L("Your user id with your answer for each event, and for events you host. It is deleted 30 days after the event.", "معرّفك مع إجابتك لكل فعالية، وللفعاليات التي تنظمها. يُحذف بعد 30 يومًا من الفعالية.", "Deine Nutzer-ID mit deiner Antwort bei jedem Termin, und bei Terminen, die du machst. Gelöscht 30 Tage danach.", "Ton identifiant avec ta réponse à chaque événement, et pour ceux que tu organises. Supprimé 30 jours après.", "Tu identificador con tu respuesta en cada evento y en los que organizas. Se borra 30 días después.", "Ваш идентификатор и ответ для каждого события, а также для ваших событий. Удаляется через 30 дней после.", "你对每个活动的回复及你主办的活动（附用户 ID）。活动结束 30 天后删除。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "ReadMessageHistory"],
  schema: `
    CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT, message_id TEXT, host_id TEXT, title TEXT, text TEXT, place TEXT, at INTEGER, seats INTEGER, status TEXT DEFAULT 'open', reminded INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS guests (event_id INTEGER, guild_id TEXT, user_id TEXT, answer TEXT, at INTEGER, PRIMARY KEY (event_id, user_id));`,
  settings: {
    timezone: { type: "string", default: "UTC", find: findZones, parse: (v) => (isZone(v) ? v : null), max: 60, desc: L("Time zone of this server", "المنطقة الزمنية لهذا السيرفر", "Zeitzone dieses Servers", "Fuseau horaire de ce serveur", "Zona horaria de este servidor", "Часовой пояс сервера", "此服务器的时区") },
    before: { type: "integer", default: 30, choices: BEFORE, desc: L("Remind the guests this long before", "تذكير المشاركين قبل هذه المدة", "So lange vorher an den Termin erinnern", "Rappeler aux invités ce temps avant", "Avisar a los invitados con esta antelación", "За сколько напомнить участникам", "提前多久提醒参与者") },
  },
  texts: {
    yes_: L("Coming", "سأحضر", "Dabei", "Je viens", "Voy", "Приду", "参加"), no_: L("Not coming", "لن أحضر", "Nicht dabei", "Je ne viens pas", "No voy", "Не приду", "不参加"), maybe: L("Maybe", "ربما", "Vielleicht", "Peut-être", "Quizá", "Возможно", "也许"),
    waiting: L("Waiting list", "قائمة الانتظار", "Warteliste", "Liste d’attente", "Lista de espera", "Очередь", "候补名单"),
    full: L("All places are taken. You are on the waiting list and move up by yourself.", "اكتملت الأماكن. أنت في قائمة الانتظار وستتقدم تلقائيًا.", "Alle Plätze sind vergeben. Du stehst auf der Warteliste und rückst von selbst nach.", "Complet. Tu es sur la liste d’attente et tu avances automatiquement.", "No quedan plazas. Estás en la lista de espera y subirás automáticamente.", "Мест нет. Вы в очереди и продвинетесь автоматически.", "名额已满。你已进入候补名单，会自动递补。"),
    starts: L("🔔 **{title}** begins {when}\n{users}", "🔔 **{title}** تبدأ {when}\n{users}", "🔔 **{title}** beginnt {when}\n{users}", "🔔 **{title}** commence {when}\n{users}", "🔔 **{title}** empieza {when}\n{users}", "🔔 **{title}** начнётся {when}\n{users}", "🔔 **{title}** 将于 {when} 开始\n{users}"),
    over: L("This event is over.", "انتهت هذه الفعالية.", "Dieser Termin ist vorbei.", "Cet événement est terminé.", "Este evento ha terminado.", "Событие завершено.", "活动已结束。"),
    cancelled: L("This event was cancelled.", "أُلغيت هذه الفعالية.", "Dieser Termin wurde abgesagt.", "Cet événement est annulé.", "Este evento se ha cancelado.", "Событие отменено.", "活动已取消。"),
    off_: L("❌ **{title}** was cancelled.\n{users}", "❌ أُلغيت **{title}**.\n{users}", "❌ **{title}** wurde abgesagt.\n{users}", "❌ **{title}** est annulé.\n{users}", "❌ **{title}** se ha cancelado.\n{users}", "❌ **{title}**: отменено.\n{users}", "❌ **{title}** 已取消。\n{users}"),
    unread: L("I can't read this time. Examples: `3h`, `18:30`, `24.12. 18:30`, `2027-12-24 18:30`", "لا أستطيع قراءة هذا الوقت. أمثلة: `3h` أو `18:30` أو `24.12. 18:30`", "Diese Zeit kann ich nicht lesen. Beispiele: `3h`, `18:30`, `24.12. 18:30`", "Je ne comprends pas cette heure. Exemples : `3h`, `18:30`, `24.12. 18:30`", "No entiendo esta hora. Ejemplos: `3h`, `18:30`, `24.12. 18:30`", "Не понимаю это время. Примеры: `3h`, `18:30`, `24.12. 18:30`", "无法识别此时间。例如：`3h`、`18:30`、`24.12. 18:30`"),
    moved: L("📅 **{title}** has a new time: {when}\n{users}", "📅 تغيّر موعد **{title}**: {when}\n{users}", "📅 **{title}** hat eine neue Zeit: {when}\n{users}", "📅 **{title}** a une nouvelle heure : {when}\n{users}", "📅 **{title}** tiene una hora nueva: {when}\n{users}", "📅 **{title}**: новое время {when}\n{users}", "📅 **{title}** 的时间已更改：{when}\n{users}"),
    place_: L("🎉 A place for **{title}** is free, you are in now: {users}", "🎉 أصبح لديك مكان في **{title}**: {users}", "🎉 Ein Platz bei **{title}** ist frei geworden, du bist jetzt dabei: {users}", "🎉 Une place s’est libérée pour **{title}**, tu en es maintenant : {users}", "🎉 Ha quedado una plaza libre en **{title}**, ya estás dentro: {users}", "🎉 Освободилось место на **{title}**, теперь вы участвуете: {users}", "🎉 **{title}** 有空位了，你已成功参加：{users}"),
    list: L("Coming events", "الفعاليات القادمة", "Nächste Termine", "Prochains événements", "Próximos eventos", "Ближайшие события", "即将举行的活动"),
  },
  commands: {
    event: {
      desc: L("Plan events", "تنظيم الفعاليات", "Termine planen", "Organiser des événements", "Organizar eventos", "Планировать события", "筹办活动"), permission: "ManageEvents",
      subs: {
        create: {
          desc: L("Plan an event in this channel", "تنظيم فعالية في هذه القناة", "Einen Termin in diesem Kanal planen", "Organiser un événement dans ce salon", "Organizar un evento en este canal", "Создать событие в этом канале", "在此频道创建活动"),
          options: [
            o.string("title", L("What happens", "ماذا سيحدث", "Was passiert", "De quoi il s’agit", "Qué es", "Что будет", "活动名称"), { required: true, min: 2, max: 100 }),
            o.string("when", L("3h, 18:30, 24.12. 18:30", "3h أو 18:30 أو 24.12. 18:30", "3h, 18:30, 24.12. 18:30", "3h, 18:30, 24.12. 18:30", "3h, 18:30, 24.12. 18:30", "3h, 18:30, 24.12. 18:30", "3h、18:30、24.12. 18:30"), { required: true, max: 40, find: (typed, i, x) => findMoments(x.settings(i.guildId).timezone)(typed) }),
            o.string("text", L("More about it", "المزيد عنها", "Mehr dazu", "En savoir plus", "Más detalles", "Подробнее", "更多说明"), { max: 800 }),
            o.channel("channel", L("Where it happens, for example a voice room", "مكانها، مثل غرفة صوتية", "Wo es stattfindet, zum Beispiel ein Sprachkanal", "Où cela se passe, par exemple un salon vocal", "Dónde es, por ejemplo un canal de voz", "Где пройдёт, например голосовой канал", "地点，例如语音频道"), { voice: true }),
            o.integer("places", L("How many people can come", "عدد الأماكن", "Wie viele Plätze es gibt", "Combien de places", "Cuántas plazas hay", "Сколько мест", "名额"), { min: 1, max: 500 }),
          ],
          async run(i, x) {
            const problem = x.channelProblem(i, i.channelId), at = momentOf(i.options.getString("when", true), x.settings(i.guildId).timezone);
            if (problem) return x.reply(i, ...problem);
            if (!at) return x.reply(i, "unread");
            if (x.q("SELECT COUNT(*) AS n FROM events WHERE guild_id = ? AND status = 'open'").get(i.guildId).n >= MAX_OPEN) return x.reply(i, "tooMany", { max: MAX_OPEN });
            await x.defer(i);
            const place = i.options.getChannel("channel"), soon = at - Date.now() <= x.settings(i.guildId).before * 60_000;
            const e = x.q("INSERT INTO events (guild_id, channel_id, host_id, title, text, place, at, seats, reminded) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *").get(i.guildId, i.channelId, i.user.id, plain(i.options.getString("title", true)), clean(i.options.getString("text") ?? "") || null, place ? `<#${place.id}>` : null, at, i.options.getInteger("places") ?? null, Number(soon));
            try {
              const message = await x.send(i.channelId, view(x, e));
              x.q("UPDATE events SET message_id = ? WHERE id = ?").run(message.id, e.id);
            } catch (error) {
              x.q("DELETE FROM events WHERE id = ?").run(e.id);
              throw error;
            }
            return x.reply(i, "done");
          },
        },
        cancel: {
          desc: L("Cancel an event and tell the guests", "إلغاء فعالية وإبلاغ المشاركين", "Einen Termin absagen und die Gäste informieren", "Annuler un événement et prévenir les invités", "Cancelar un evento y avisar a los invitados", "Отменить событие и сообщить участникам", "取消活动并通知参与者"), options: [number],
          async run(i, x) {
            const e = x.q("UPDATE events SET status = 'cancelled' WHERE guild_id = ? AND id = ? AND status = 'open' RETURNING *").get(i.guildId, i.options.getInteger("number", true));
            if (!e) return x.reply(i, "empty");
            await x.defer(i);
            await edit(x, e);
            const { yes, waiting, maybe } = guests(x, e), all = [...yes, ...waiting, ...maybe];
            await tell(x, e, "off_", all);
            return x.reply(i, "done");
          },
        },
        edit: {
          desc: L("Change an event and keep everybody who signed up", "تعديل فعالية مع الاحتفاظ بالمسجّلين", "Einen Termin ändern, alle Anmeldungen bleiben", "Modifier un événement en gardant les inscrits", "Cambiar un evento sin perder las inscripciones", "Изменить событие, сохранив записавшихся", "修改活动并保留报名者"),
          options: [
            number,
            o.string("title", L("What happens", "ماذا سيحدث", "Was passiert", "De quoi il s’agit", "Qué es", "Что будет", "活动名称"), { min: 2, max: 100 }),
            o.string("when", L("3h, 18:30, 24.12. 18:30", "3h أو 18:30 أو 24.12. 18:30", "3h, 18:30, 24.12. 18:30", "3h, 18:30, 24.12. 18:30", "3h, 18:30, 24.12. 18:30", "3h, 18:30, 24.12. 18:30", "3h、18:30、24.12. 18:30"), { max: 40, find: (typed, i, x) => findMoments(x.settings(i.guildId).timezone)(typed) }),
            o.string("text", L("More about it", "المزيد عنها", "Mehr dazu", "En savoir plus", "Más detalles", "Подробнее", "更多说明"), { max: 800 }),
            o.channel("channel", L("Where it happens, for example a voice room", "مكانها، مثل غرفة صوتية", "Wo es stattfindet, zum Beispiel ein Sprachkanal", "Où cela se passe, par exemple un salon vocal", "Dónde es, por ejemplo un canal de voz", "Где пройдёт, например голосовой канал", "地点，例如语音频道"), { voice: true }),
            o.integer("places", L("How many people can come", "عدد الأماكن", "Wie viele Plätze es gibt", "Combien de places", "Cuántas plazas hay", "Сколько мест", "名额"), { min: 1, max: 500 }),
          ],
          async run(i, x) {
            const old = x.q("SELECT * FROM events WHERE guild_id = ? AND id = ? AND status = 'open'").get(i.guildId, i.options.getInteger("number", true));
            if (!old) return x.reply(i, "empty");
            const when = i.options.getString("when"), at = when ? momentOf(when, x.settings(i.guildId).timezone) : old.at;
            if (!at) return x.reply(i, "unread");
            await x.defer(i);
            const title = i.options.getString("title"), text = i.options.getString("text"), place = i.options.getChannel("channel"), before = guests(x, old);
            const reminded = at === old.at ? old.reminded : Number(at - Date.now() <= x.settings(i.guildId).before * 60_000);
            const e = x.q("UPDATE events SET title = ?, text = ?, place = ?, at = ?, seats = ?, reminded = ? WHERE id = ? RETURNING *")
              .get(title ? plain(title) : old.title, text ? clean(text) || null : old.text, place ? `<#${place.id}>` : old.place, at, i.options.getInteger("places") ?? old.seats, reminded, old.id);
            await edit(x, e);
            const { yes, waiting, maybe } = guests(x, e);
            if (at !== old.at) await tell(x, e, "moved", [...yes, ...waiting, ...maybe], { when: `${stamp(at, "F")} · ${stamp(at)}` });
            await tell(x, e, "place_", movedUp(x, e, before));
            return x.reply(i, "done");
          },
        },
      },
    },
    "events-list": { desc: L("The coming events", "الفعاليات القادمة", "Die nächsten Termine", "Les prochains événements", "Los próximos eventos", "Ближайшие события", "即将举行的活动"), run: (i, x) => x.list(i, "coming") },
  },
  lists: {
    coming: (i, x) => ({ title: `📅 ${x.say(i, "list")}`, lines: x.q("SELECT * FROM events WHERE guild_id = ? AND status = 'open' AND message_id IS NOT NULL ORDER BY at").all(i.guildId).filter((e) => i.guild.channels.cache.get(e.channel_id)?.permissionsFor(i.member)?.has(P.ViewChannel)).map((e) => `**${e.id}** · ${e.title}\n-# ${stamp(e.at, "f")} · <#${e.channel_id}> · 👥 ${guests(x, e).yes.length}${e.seats ? `/${e.seats}` : ""}`) }),
  },
  buttons: {
    async come(i, x, id, answer) {
      const e = x.q("SELECT * FROM events WHERE id = ? AND guild_id = ? AND status = 'open'").get(Number(id), i.guildId);
      if (!e || !ANSWERS.includes(answer)) return x.reply(i, "gone");
      const before = guests(x, e);
      // the same answer again takes it back; another answer goes to the end of the line
      if (!x.q("DELETE FROM guests WHERE event_id = ? AND user_id = ? AND answer = ?").run(e.id, i.user.id, answer).changes)
        x.q("INSERT INTO guests VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET answer = excluded.answer, at = excluded.at").run(e.id, i.guildId, i.user.id, answer, Date.now());
      await i.update({ components: view(x, e).components });
      if (guests(x, e).waiting.includes(i.user.id)) await i.followUp({ content: x.say(i, "full"), ephemeral: true });
      await tell(x, e, "place_", movedUp(x, e, before));
    },
  },
  /** What is kept in columns with other names than user_id */
  count: (x, userId) => x.q("SELECT COUNT(*) AS n FROM events WHERE host_id = ?").get(userId).n,
  forget(x, userId) {
    for (const g of x.q("SELECT event_id FROM guests WHERE user_id = ?").all(userId)) changed.add(g.event_id);
    for (const e of x.q("SELECT id FROM events WHERE host_id = ?").all(userId)) changed.add(e.id);
    x.q("UPDATE events SET host_id = NULL WHERE host_id = ?").run(userId);
  },
  async tick(x) {
    const now = Date.now();
    for (const e of x.q("SELECT * FROM events WHERE status = 'open' AND reminded = 0 AND at > ? AND at <= ?").all(now, now + 86_400_000)) {
      const before = x.settings(e.guild_id).before * 60_000;
      if (!before || e.at - now > before) continue;
      x.q("UPDATE events SET reminded = 1 WHERE id = ?").run(e.id);
      const { yes, maybe } = guests(x, e), all = [...yes, ...maybe];
      await tell(x, e, "starts", all, { when: stamp(e.at) }).catch(x.log);
    }
    for (const e of x.q("UPDATE events SET status = 'over' WHERE status = 'open' AND at < ? RETURNING *").all(now - 2 * 3_600_000)) await edit(x, e);
    for (const id of [...changed].slice(0, 10)) { changed.delete(id); const e = x.q("SELECT * FROM events WHERE id = ?").get(id); if (e) await edit(x, e); }
  },
  hourly(x) {
    const old = Date.now() - KEEP_DAYS * 86_400_000;
    x.q("DELETE FROM guests WHERE event_id IN (SELECT id FROM events WHERE at < ?)").run(old);
    x.q("DELETE FROM events WHERE at < ? OR (message_id IS NULL AND at < ?)").run(old, Date.now());
  },
};
