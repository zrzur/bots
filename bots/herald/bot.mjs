import { ButtonStyle, L, button, clean, cut, form, link, menu, o, oneLine, plain, row } from "../../core/index.mjs";
import { dayKey, findZones, isZone, momentIn, stamp } from "../../core/time.mjs";

const MAX_JOBS = 25;
const DAY = 86_400_000;
const REPEAT = {
  once: L("Once", "مرة واحدة", "Einmal", "Une fois", "Una vez", "Один раз", "一次"),
  daily: L("Every day", "كل يوم", "Jeden Tag", "Chaque jour", "Cada día", "Каждый день", "每天"),
  weekly: L("Every week", "كل أسبوع", "Jede Woche", "Chaque semaine", "Cada semana", "Каждую неделю", "每周"),
};
const dayNumber = (key) => Date.parse(`${key}T00:00:00Z`) / DAY;
/** The next moment after `after` for a job { date, time, repeat }, or null */
export function nextTime(job, zone, after) {
  const [hour, minute] = job.time.split(":").map(Number);
  const from = Math.max(dayNumber(job.date), job.repeat === "once" ? 0 : dayNumber(dayKey(zone, after)));
  for (let n = from; n <= from + 7; n++) {
    if (job.repeat === "weekly" && (n - dayNumber(job.date)) % 7) continue;
    const d = new Date(n * DAY);
    const at = momentIn(zone, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), hour, minute);
    if (at > after) return at;
    if (job.repeat === "once") return null;
  }
  return null;
}
const isDate = (text) => /^20\d\d-\d\d-\d\d$/.test(text) && new Date(`${text}T00:00:00Z`).toJSON()?.startsWith(text) === true;

/** What the channel sees: plain text, or a card when there is a title or a button */
function message(x, j) {
  const buttons = j.url ? [row(link(j.label || new URL(j.url).hostname, j.url, "🔗"))] : [];
  return j.title || j.url ? x.card(j.title ? `📣 ${plain(j.title)}` : "", j.text, buttons) : j.text;
}
/** Only https, without a name or password inside */
function address(text) {
  try {
    const url = new URL(text.trim());
    return url.protocol === "https:" && !url.username && !url.password && url.href.length <= 500 ? url.href : null;
  } catch { return null; }
}
const writing = (i, x, id, j = {}) => i.showModal(form(`job:${id}`, x.say(i, "form"), [
  { id: "title", label: x.say(i, "title"), max: 100, optional: true, value: j.title },
  { id: "text", label: x.say(i, "field"), long: true, min: 1, max: 1800, value: j.text },
  { id: "url", label: x.say(i, "url"), hint: x.say(i, "urlHint"), max: 400, optional: true, value: j.url, placeholder: "https://" },
  { id: "label", label: x.say(i, "label"), max: 60, optional: true, value: j.label },
]));
const mine = (i, x, id) => x.q("SELECT * FROM jobs WHERE id = ? AND guild_id = ? AND text IS NOT NULL").get(Number(id), i.guildId);
function panel(i, x, j, note) {
  const b = (action, key, style, emoji) => button(`do:${j.id}:${action}`, x.say(i, key), style, emoji);
  return x.card(`📣 ${j.id} · ${j.title ? plain(j.title) : cut(oneLine(j.text), 60)}`, `${cut(j.text, 600)}${j.url ? `\n🔗 ${j.url}` : ""}`, [
    row(b("send", "sendNow", ButtonStyle.Primary, "📤"), b("edit", "edit", ButtonStyle.Primary, "✏️"), b("pause", j.paused ? "goOn" : "pause", ButtonStyle.Secondary, j.paused ? "▶️" : "⏸️"), b("delete", "remove", ButtonStyle.Danger, "🗑️")),
  ], { parts: [`<#${j.channel_id}> · ${x.say(i, j.repeat)} · ${j.time}\n${j.paused ? `⏸️ ${x.say(i, "paused")}` : `⏰ ${stamp(j.next_at, "f")} · ${stamp(j.next_at)}`}`, note] });
}

export default {
  id: "herald",
  name: L("Herald", "المذيع", "Herold", "Héraut", "Heraldo", "Глашатай", "传令官"),
  color: 0xe0195f,
  about: L("Announcements at a set time: once, daily or weekly", "إعلانات في وقت محدد: مرة أو يوميًا أو أسبوعيًا", "Ankündigungen zur festen Zeit: einmal, täglich oder wöchentlich", "Annonces à heure fixe : une fois, chaque jour ou chaque semaine", "Anuncios a una hora fija: una vez, a diario o cada semana", "Объявления по расписанию: один раз, ежедневно или еженедельно", "定时公告：一次、每天或每周"),
  stores: L("Nothing about you. Only the announcements of a server: text, channel and time.", "لا شيء عنك. فقط إعلانات السيرفر: النص والقناة والوقت.", "Nichts über dich. Nur die Ankündigungen eines Servers: Text, Kanal und Zeit.", "Rien sur toi. Seulement les annonces d’un serveur : texte, salon et heure.", "Nada sobre ti. Solo los anuncios del servidor: texto, canal y hora.", "О вас — ничего. Только объявления сервера: текст, канал и время.", "不保存你的任何信息。仅保存服务器的公告：文字、频道和时间。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages"],
  schema: "CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT, title TEXT, text TEXT, url TEXT, label TEXT, paused INTEGER NOT NULL DEFAULT 0, date TEXT, time TEXT, repeat TEXT, next_at INTEGER, made_at INTEGER);",
  settings: { timezone: { type: "string", default: "UTC", max: 60, find: findZones, parse: (v) => (isZone(v) ? v : null), desc: L("Time zone", "المنطقة الزمنية", "Zeitzone", "Fuseau horaire", "Zona horaria", "Часовой пояс", "时区") } },
  texts: {
    ...REPEAT,
    form: L("The announcement", "الإعلان", "Die Ankündigung", "L’annonce", "El anuncio", "Объявление", "公告"),
    field: L("The text", "النص", "Der Text", "Le texte", "El texto", "Текст", "文字"),
    badTime: L("Write the time like 18:30 and the date like 2027-03-15, in the future.", "اكتب الوقت مثل 18:30 والتاريخ مثل 2027-03-15، في المستقبل.", "Schreib die Zeit wie 18:30 und das Datum wie 2027-03-15, in der Zukunft.", "Écrivez l’heure comme 18:30 et la date comme 2027-03-15, dans le futur.", "Escribe la hora como 18:30 y la fecha como 2027-03-15, en el futuro.", "Пишите время как 18:30, а дату как 2027-03-15, в будущем.", "时间写成 18:30，日期写成 2027-03-15，且须在将来。"),
    next: L("Next time: {when} ({zone})", "المرة القادمة: {when} ({zone})", "Nächstes Mal: {when} ({zone})", "Prochaine fois : {when} ({zone})", "Próxima vez: {when} ({zone})", "В следующий раз: {when} ({zone})", "下次：{when}（{zone}）"),
    title: L("Title (may stay empty)", "العنوان (اختياري)", "Titel (kann leer bleiben)", "Titre (facultatif)", "Título (opcional)", "Заголовок (необязательно)", "标题（可留空）"),
    url: L("Button: address (may stay empty)", "الزر: الرابط (اختياري)", "Knopf: Adresse (kann leer bleiben)", "Bouton : adresse (facultatif)", "Botón: dirección (opcional)", "Кнопка: адрес (необязательно)", "按钮：网址（可留空）"),
    urlHint: L("Only addresses that begin with https://", "الروابط التي تبدأ بـ https:// فقط", "Nur Adressen, die mit https:// beginnen", "Seulement les adresses en https://", "Solo direcciones que empiecen por https://", "Только адреса с https://", "仅限以 https:// 开头的网址"),
    label: L("Button: words on it", "الزر: النص عليه", "Knopf: Beschriftung", "Bouton : texte", "Botón: texto", "Кнопка: надпись", "按钮：文字"),
    badUrl: L("This address can't be used. It has to begin with https://", "لا يمكن استخدام هذا الرابط. يجب أن يبدأ بـ https://", "Diese Adresse geht nicht. Sie muss mit https:// beginnen", "Cette adresse ne convient pas. Elle doit commencer par https://", "Esta dirección no sirve. Debe empezar por https://", "Этот адрес не подходит. Он должен начинаться с https://", "此网址无法使用，必须以 https:// 开头"),
    open: L("Open one", "افتح إعلانًا", "Eine öffnen", "En ouvrir une", "Abrir uno", "Открыть", "打开一条"),
    sendNow: L("Send now", "أرسل الآن", "Jetzt senden", "Envoyer", "Enviar ya", "Отправить", "立即发送"),
    edit: L("Edit", "تعديل", "Bearbeiten", "Modifier", "Editar", "Изменить", "编辑"),
    pause: L("Pause", "إيقاف مؤقت", "Pause", "Pause", "Pausar", "Пауза", "暂停"),
    goOn: L("Go on", "استئناف", "Weiter", "Reprendre", "Seguir", "Продолжить", "继续"),
    remove: L("Delete", "حذف", "Löschen", "Supprimer", "Borrar", "Удалить", "删除"),
    paused: L("Paused", "متوقف مؤقتًا", "Pausiert", "En pause", "En pausa", "На паузе", "已暂停"),
    sent: L("Sent", "أُرسل", "Gesendet", "Envoyé", "Enviado", "Отправлено", "已发送"),
    list: L("Announcements", "الإعلانات", "Ankündigungen", "Annonces", "Anuncios", "Объявления", "公告"),
  },
  commands: {
    announce: {
      desc: L("Announcements of this server", "إعلانات هذا السيرفر", "Ankündigungen dieses Servers", "Annonces de ce serveur", "Anuncios de este servidor", "Объявления сервера", "此服务器的公告"), permission: "ManageGuild",
      subs: {
        add: {
          desc: L("Plan an announcement", "جدولة إعلان", "Eine Ankündigung planen", "Planifier une annonce", "Programar un anuncio", "Запланировать объявление", "安排公告"),
          options: [
            o.channel("channel", L("Where", "أين", "Wo", "Où", "Dónde", "Где", "位置"), { required: true }),
            o.string("time", L("The time, like 18:30", "الوقت، مثل 18:30", "Die Uhrzeit, wie 18:30", "L’heure, comme 18:30", "La hora, como 18:30", "Время, например 18:30", "时间，如 18:30"), { required: true, min: 4, max: 5 }),
            o.string("repeat", L("How often", "كم مرة", "Wie oft", "À quelle fréquence", "Con qué frecuencia", "Как часто", "频率"), { required: true, choices: REPEAT }),
            o.string("date", L("The first day, like 2027-03-15. Empty: as soon as possible", "اليوم الأول، مثل 2027-03-15. فارغ: في أقرب وقت", "Der erste Tag, wie 2027-03-15. Leer: so bald wie möglich", "Le premier jour, comme 2027-03-15. Vide : dès que possible", "El primer día, como 2027-03-15. Vacío: lo antes posible", "Первый день, например 2027-03-15. Пусто: как можно раньше", "首日，如 2027-03-15。留空则尽快"), { min: 10, max: 10 }),
          ],
          async run(i, x) {
            const channel = i.options.getChannel("channel", true);
            const problem = x.channelProblem(i, channel.id);
            if (problem) return x.reply(i, ...problem);
            const repeat = i.options.getString("repeat", true);
            const time = i.options.getString("time", true).padStart(5, "0");
            const zone = x.settings(i.guildId).timezone;
            const now = Date.now();
            let date = i.options.getString("date");
            if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || (date && !isDate(date)) || !Object.hasOwn(REPEAT, repeat)) return x.reply(i, "badTime");
            if (!date) date = [now, now + DAY, now + 2 * DAY].map((ms) => dayKey(zone, ms)).find((d) => nextTime({ date: d, time, repeat: "once" }, zone, now));
            if (!nextTime({ date, time, repeat }, zone, now)) return x.reply(i, "badTime");
            if (x.q("SELECT COUNT(*) AS n FROM jobs WHERE guild_id = ? AND text IS NOT NULL").get(i.guildId).n >= MAX_JOBS) return x.reply(i, "tooMany", { max: MAX_JOBS });
            const id = x.q("INSERT INTO jobs (guild_id, channel_id, date, time, repeat, made_at) VALUES (?, ?, ?, ?, ?, ?)").run(i.guildId, channel.id, date, time, repeat, now).lastInsertRowid;
            await writing(i, x, Number(id));
          },
        },
        list: {
          desc: L("See, change, pause and delete them", "عرضها وتعديلها وإيقافها وحذفها", "Ansehen, ändern, pausieren und löschen", "Les voir, modifier, suspendre et supprimer", "Verlos, cambiarlos, pausarlos y borrarlos", "Смотреть, менять, ставить на паузу и удалять", "查看、修改、暂停和删除"),
          run: (i, x) => x.list(i, "jobs"),
        },
      },
    },
  },
  lists: {
    jobs(i, x) {
      if (!i.memberPermissions.has("ManageGuild")) return { title: "", lines: [x.say(i, "needPermission", { name: "ManageGuild" })] };
      const list = x.q("SELECT * FROM jobs WHERE guild_id = ? AND text IS NOT NULL ORDER BY paused, next_at").all(i.guildId);
      return {
        title: `📣 ${x.say(i, "list")}`, size: 25,
        lines: list.map((j) => `${j.paused ? "⏸️" : "⏰"} **${j.id}** · ${j.title ? plain(j.title) : cut(oneLine(j.text), 60)}\n-# <#${j.channel_id}> · ${x.say(i, j.repeat)} · ${j.paused ? x.say(i, "paused") : stamp(j.next_at, "f")}`),
        buttons: list.length ? [row(menu("open", x.say(i, "open"), list.map((j) => ({ value: String(j.id), label: `${j.id} · ${j.title || cut(oneLine(j.text), 70)}` }))))] : [],
      };
    },
  },
  buttons: {
    open: { permission: "ManageGuild", run(i, x) { const j = mine(i, x, i.values?.[0]); return j ? i.update(panel(i, x, j)) : x.reply(i, "gone"); } },
    do: {
      permission: "ManageGuild",
      async run(i, x, id, action) {
        const j = mine(i, x, id);
        if (!j) return x.reply(i, "gone");
        if (action === "edit") return writing(i, x, j.id, j);
        if (action === "delete") {
          x.q("DELETE FROM jobs WHERE id = ?").run(j.id);
          return i.update(x.card(`🗑️ ${x.say(i, "done")}`));
        }
        if (action === "pause") {
          const next = j.paused ? nextTime(j, x.settings(i.guildId).timezone, Date.now()) : j.next_at;
          if (!next) return x.reply(i, "badTime");
          return i.update(panel(i, x, x.q("UPDATE jobs SET paused = ?, next_at = ? WHERE id = ? RETURNING *").get(j.paused ? 0 : 1, next, j.id)));
        }
        if (action !== "send") return x.reply(i, "gone");
        const problem = x.channelProblem(i, j.channel_id);
        if (problem) return x.reply(i, ...problem);
        await i.deferUpdate();
        await x.send(j.channel_id, message(x, j));
        return i.editReply(panel(i, x, j, `✅ ${x.say(i, "sent")}`));
      },
    },
    job: {
      permission: "ManageGuild",
      run(i, x, id) {
        if (!i.isModalSubmit()) return;
        const job = x.q("SELECT * FROM jobs WHERE id = ? AND guild_id = ?").get(Number(id), i.guildId);
        const zone = x.settings(i.guildId).timezone;
        const next = job && nextTime(job, zone, Date.now());
        const read = (name) => i.fields.getTextInputValue(name);
        const text = clean(read("text"));
        const url = read("url") ? address(read("url")) : null;
        if (!next || !text) return x.reply(i, job ? "badTime" : "gone");
        if (read("url") && !url) return x.reply(i, "badUrl");
        const now = x.q("UPDATE jobs SET title = ?, text = ?, url = ?, label = ?, next_at = ? WHERE id = ? RETURNING *")
          .get(oneLine(read("title")) || null, cut(text, 1950), url, oneLine(read("label")) || null, next, job.id);
        return x.answer(i, panel(i, x, now, `✅ ${x.say(i, "next", { when: stamp(next, "f"), zone })}`));
      },
    },
  },
  /** After a new time zone, 18:30 still means 18:30 */
  changed(x, guildId, key) {
    if (key !== "timezone") return;
    const zone = x.settings(guildId).timezone;
    for (const job of x.q("SELECT * FROM jobs WHERE guild_id = ? AND next_at IS NOT NULL").all(guildId)) {
      const next = nextTime(job, zone, Date.now());
      if (next) x.q("UPDATE jobs SET next_at = ? WHERE id = ?").run(next, job.id);
    }
  },
  async tick(x) {
    const now = Date.now();
    for (const job of x.q("SELECT * FROM jobs WHERE next_at <= ? AND paused = 0 LIMIT 50").all(now)) {
      // First the next time, then the message: after a crash nothing is posted twice.
      const next = job.repeat === "once" ? null : nextTime(job, x.settings(job.guild_id).timezone, now);
      if (next) x.q("UPDATE jobs SET next_at = ? WHERE id = ?").run(next, job.id);
      else x.q("UPDATE jobs SET paused = 1 WHERE id = ?").run(job.id);
      const sent = now - job.next_at < 60 * 60_000 && (await x.send(job.channel_id, message(x, job)).catch((error) => { x.log(error); return null; })); // too late is not posted
      // One that could not be posted stays in the list as paused, with its text
      if (!next && sent) x.q("DELETE FROM jobs WHERE id = ?").run(job.id);
    }
  },
  hourly: (x) => x.q("DELETE FROM jobs WHERE text IS NULL AND made_at < ?").run(Date.now() - 60 * 60_000),
};
