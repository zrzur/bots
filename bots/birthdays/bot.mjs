import { L, P, freshMember, isGone, languageOf, o } from "../../core/index.mjs";
import { avatarData, banner } from "../../core/image.mjs";
import { dayKey, findZones, isZone, partsIn } from "../../core/time.mjs";

const LENGTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const months = Object.fromEntries(LENGTH.map((_, m) => {
  const name = (language) => new Intl.DateTimeFormat(language, { month: "long", timeZone: "UTC" }).format(Date.UTC(2024, m, 1));
  return [m + 1, L(name("en"), name("ar"), name("de"), name("fr"), name("es"), name("ru"), name("zh"))];
}));
const show = (day, month, language) => new Intl.DateTimeFormat(language === "ar" ? "ar-u-nu-latn" : language, { day: "numeric", month: "long", timeZone: "UTC" }).format(Date.UTC(2024, month - 1, day));

export default {
  id: "birthdays",
  name: L("Birthdays", "أعياد الميلاد", "Geburtstage", "Anniversaires", "Cumpleaños", "Дни рождения", "生日"),
  color: 0xe0195f,
  about: L("Congratulates members who told it their day", "يهنئ الأعضاء الذين أخبروه بيومهم", "Gratuliert Mitgliedern, die ihren Tag verraten haben", "Félicite les membres qui ont donné leur jour", "Felicita a quienes le dijeron su día", "Поздравляет тех, кто указал свой день", "祝贺告诉它生日的成员"),
  stores: L("For each server: your user id, and the day and month you gave. Never the year.", "لكل سيرفر: معرّفك واليوم والشهر اللذان أدخلتهما، ولا تُحفظ السنة أبدًا.", "Pro Server: deine Nutzer-ID und Tag und Monat, die du angegeben hast. Nie das Jahr.", "Par serveur : ton identifiant, le jour et le mois donnés. Jamais l’année.", "Por servidor: tu identificador y el día y mes que diste. Nunca el año.", "Для каждого сервера: идентификатор, указанные день и месяц. Год — никогда.", "每个服务器：你的用户 ID 以及你提供的日和月。绝不保存年份。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "AttachFiles", "AssignRoles"],
  schema: `
    CREATE TABLE IF NOT EXISTS birthdays (guild_id TEXT, user_id TEXT, day INTEGER, month INTEGER, PRIMARY KEY (guild_id, user_id));
    CREATE TABLE IF NOT EXISTS posted (guild_id TEXT PRIMARY KEY, day TEXT);
    CREATE TABLE IF NOT EXISTS crowned (guild_id TEXT, user_id TEXT, role_id TEXT, until INTEGER, PRIMARY KEY (guild_id, user_id));`,
  settings: {
    channel: { type: "channel", desc: L("Where the bot congratulates", "مكان التهنئة", "Wo der Bot gratuliert", "Où féliciter", "Dónde se felicita", "Где поздравлять", "祝贺的频道") },
    role: { type: "role", give: true, desc: L("A role for this day", "رتبة لهذا اليوم", "Eine Rolle für diesen Tag", "Un rôle pour ce jour", "Un rol para ese día", "Роль на этот день", "当天的角色") },
    picture: { type: "boolean", default: true, desc: L("With a picture", "مع صورة", "Mit einem Bild", "Avec une image", "Con una imagen", "С картинкой", "附带图片") },
    hour: { type: "integer", min: 0, max: 23, default: 9, desc: L("The hour (0 to 23)", "الساعة (0 إلى 23)", "Die Stunde (0 bis 23)", "L’heure (0 à 23)", "La hora (0 a 23)", "Час (0–23)", "时间（0 到 23 点）") },
    timezone: { type: "string", default: "UTC", max: 60, find: findZones, parse: (v) => (isZone(v) ? v : null), desc: L("Time zone", "المنطقة الزمنية", "Zeitzone", "Fuseau horaire", "Zona horaria", "Часовой пояс", "时区") },
  },
  texts: {
    happy: L("🎂 Happy birthday, {users}!", "🎂 كل عام وأنت بخير، {users}!", "🎂 Alles Gute zum Geburtstag, {users}!", "🎂 Joyeux anniversaire, {users} !", "🎂 ¡Feliz cumpleaños, {users}!", "🎂 С днём рождения, {users}!", "🎂 生日快乐，{users}！"),
    title: L("Happy birthday!", "كل عام وأنت بخير!", "Alles Gute zum Geburtstag!", "Joyeux anniversaire !", "¡Feliz cumpleaños!", "С днём рождения!", "生日快乐！"),
    today: L("Today!", "اليوم!", "Heute!", "Aujourd’hui !", "¡Hoy!", "Сегодня!", "今天！"),
    saved: L("Saved: {date}. Everybody in this server can see it. `/birthday remove` deletes it.", "حُفظ: {date}. يستطيع كل من في هذا السيرفر رؤيته. يحذفه `/birthday remove`.", "Gespeichert: {date}. Alle auf diesem Server können es sehen. `/birthday remove` löscht es.", "Enregistré : {date}. Tous les membres peuvent le voir. `/birthday remove` le supprime.", "Guardado: {date}. Todos en el servidor pueden verlo. `/birthday remove` lo borra.", "Сохранено: {date}. Видно всем на сервере. Удалить: `/birthday remove`.", "已保存：{date}。此服务器的所有人都能看到。用 `/birthday remove` 删除。"),
    badDate: L("There is no such day.", "لا يوجد يوم كهذا.", "Diesen Tag gibt es nicht.", "Ce jour n’existe pas.", "Ese día no existe.", "Такого дня нет.", "没有这一天。"),
    next: L("Next birthdays", "أعياد الميلاد القادمة", "Die nächsten Geburtstage", "Prochains anniversaires", "Próximos cumpleaños", "Ближайшие дни рождения", "即将到来的生日"),
  },
  commands: {
    birthday: {
      desc: L("Birthdays in this server", "أعياد الميلاد في هذا السيرفر", "Geburtstage auf diesem Server", "Anniversaires de ce serveur", "Cumpleaños de este servidor", "Дни рождения на сервере", "此服务器的生日"),
      subs: {
        set: {
          desc: L("Tell the bot your day", "أخبر البوت بيومك", "Dem Bot deinen Tag nennen", "Donner ton jour au bot", "Dile tu día al bot", "Указать свой день", "告诉机器人你的生日"),
          options: [
            o.integer("day", L("The day", "اليوم", "Der Tag", "Le jour", "El día", "День", "日"), { required: true, min: 1, max: 31 }),
            o.integer("month", L("The month", "الشهر", "Der Monat", "Le mois", "El mes", "Месяц", "月"), { required: true, choices: months }),
          ],
          run(i, x) {
            const [day, month] = [i.options.getInteger("day", true), i.options.getInteger("month", true)];
            if (!(month >= 1 && month <= 12 && day >= 1 && day <= LENGTH[month - 1])) return x.reply(i, "badDate");
            x.q("INSERT INTO birthdays VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET day = excluded.day, month = excluded.month").run(i.guildId, i.user.id, day, month);
            return x.reply(i, "saved", { date: show(day, month, languageOf(i.locale)) });
          },
        },
        remove: { desc: L("Delete your day", "حذف يومك", "Deinen Tag löschen", "Supprimer ton jour", "Borrar tu día", "Удалить свой день", "删除你的生日"), run: (i, x) => x.reply(i, x.q("DELETE FROM birthdays WHERE guild_id = ? AND user_id = ?").run(i.guildId, i.user.id).changes ? "done" : "empty") },
        next: {
          desc: L("The next birthdays", "أعياد الميلاد القادمة", "Die nächsten Geburtstage", "Les prochains anniversaires", "Los próximos cumpleaños", "Ближайшие дни рождения", "即将到来的生日"),
          run: (i, x) => x.list(i, "next"),
        },
      },
    },
  },
  lists: {
    next(i, x) {
      const p = partsIn(x.settings(i.guildId).timezone, Date.now());
      const list = x.q("SELECT * FROM birthdays WHERE guild_id = ?1 ORDER BY (month * 100 + day < ?2), month, day LIMIT 366").all(i.guildId, p.month * 100 + p.day);
      return { title: `🎂 ${x.say(i, "next")}`, lines: list.map((b) => `**${b.day === p.day && b.month === p.month ? `🎉 ${x.say(i, "today")}` : show(b.day, b.month, languageOf(i.locale))}** · <@${b.user_id}>`) };
    },
  },
  events: {
    // comes only with the GuildMembers intent; without it, people are checked before the message
    GuildMemberRemove: (x, member) => x.q("DELETE FROM birthdays WHERE guild_id = ? AND user_id = ?").run(member.guild.id, member.id),
  },
  // The role of the day is taken back first, then its note goes too
  keep: ["crowned"],
  forget: (x, userId) => x.q("UPDATE crowned SET until = MIN(until, ?) WHERE user_id = ?").run(Date.now(), userId),
  async tick(x) {
    for (const c of x.q("SELECT * FROM crowned WHERE until <= ?").all(Date.now())) {
      try {
        const member = await freshMember(x.client.guilds.cache.get(c.guild_id), c.user_id);
        if (member?.raw.roles?.includes(c.role_id)) await member.roles.remove(c.role_id, "Birthday is over");
      } catch (error) {
        // tried again next time, for a week
        if (!isGone(error) && error?.code !== "MissingPermission" && Date.now() - c.until < 7 * 86_400_000) { x.log(error); continue; }
      }
      x.q("DELETE FROM crowned WHERE guild_id = ? AND user_id = ?").run(c.guild_id, c.user_id);
    }
    for (const guild of x.configured()) {
      const s = x.settings(guild.id);
      const p = partsIn(s.timezone, Date.now());
      if (!s.channel || p.hour < s.hour) continue; // later is fine: the clocks change, a computer is switched off
      const today = dayKey(s.timezone, Date.now());
      if (!x.q("INSERT INTO posted VALUES (?, ?) ON CONFLICT DO UPDATE SET day = excluded.day WHERE day <> excluded.day").run(guild.id, today).changes) continue;
      const also = p.month === 2 && p.day === 28 && !leap(p.year) ? 29 : p.day; // 29 February in other years
      const people = [];
      for (const { user_id: id } of x.q("SELECT user_id FROM birthdays WHERE guild_id = ? AND month = ? AND day IN (?, ?) LIMIT 40").all(guild.id, p.month, p.day, also)) {
        try {
          people.push(await freshMember(guild, id));
        } catch (error) {
          if (error?.code === "NotFound") x.q("DELETE FROM birthdays WHERE guild_id = ? AND user_id = ?").run(guild.id, id);
        }
      }
      if (!people.length) continue;
      if (s.role && x.canGive(guild, s.role)) for (const member of people) {
        if (member.raw.roles?.includes(s.role)) continue; // had it anyway: it is not taken away later
        await member.roles.add(s.role, "Birthday").then(() => x.q("INSERT OR REPLACE INTO crowned VALUES (?, ?, ?, ?)").run(guild.id, member.id, s.role, Date.now() + 86_400_000)).catch(x.log);
      }
      const text = x.pub(guild.id, "happy", { users: people.map((m) => `<@${m.id}>`).join(", ") });
      const canShow = s.picture && people.length === 1 && x.client.channels.cache.get(s.channel)?.permissionsFor?.(guild.members.me)?.has(P.AttachFiles);
      const draw = async () => banner({ id: x.bot.id, rtl: s.language === "ar", name: people[0].displayName, avatar: await avatarData(x.client, people[0].user), color: x.bot.color, line: x.pub(guild.id, "title"), under: show(p.day, p.month, s.language) });
      await (canShow ? x.sendWithPicture(s.channel, text, draw, "birthday.gif") : x.send(s.channel, text)).catch(x.log);
    }
  },
};
