import { L, cut, oneLine } from "../../core/index.mjs";
import { findZones, isZone } from "../../core/time.mjs";

const EVERY = 10 * 60_000;
const last = new Map();

export default {
  id: "counter",
  name: L("Counter", "العدّاد", "Zähler", "Compteur", "Contador", "Счётчик", "计数器"),
  color: 0xe0195f,
  about: L("Live numbers in channel names: members, a goal, channels, roles, the date", "أرقام حية في أسماء القنوات: الأعضاء والهدف والقنوات والرتب والتاريخ", "Zahlen in Kanalnamen: Mitglieder, Ziel, Kanäle, Rollen und Datum", "Chiffres dans les noms de salons : membres, objectif, salons, rôles, date", "Números en los nombres de canales: miembros, meta, canales, roles y fecha", "Числа в названиях каналов: участники, цель, каналы, роли и дата", "在频道名称中显示成员、目标、频道、角色和日期"),
  stores: L("Nothing about you. Only the settings of a server.", "لا شيء عنك. فقط إعدادات السيرفر.", "Nichts über dich. Nur die Einstellungen eines Servers.", "Rien sur toi. Seulement les réglages d’un serveur.", "Nada sobre ti. Solo los ajustes del servidor.", "О вас — ничего. Только настройки сервера.", "不保存你的任何信息。仅保存服务器设置。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "ManageChannels"],
  settings: Object.fromEntries(Object.entries({
    members: L("Channel that shows the members", "قناة تعرض عدد الأعضاء", "Kanal für die Mitgliederzahl", "Salon du nombre de membres", "Canal con los miembros", "Канал с числом участников", "显示成员数的频道"),
    goal_channel: L("Channel that shows the way to the goal", "قناة تعرض التقدم نحو الهدف", "Kanal für den Weg zum Ziel", "Salon de progression vers l’objectif", "Canal con el avance hacia la meta", "Канал с прогрессом к цели", "显示目标进度的频道"),
    channels: L("Channel that shows the channels", "قناة تعرض عدد القنوات", "Kanal für die Zahl der Kanäle", "Salon du nombre de salons", "Canal con los canales", "Канал с числом каналов", "显示频道数的频道"),
    roles: L("Channel that shows the roles", "قناة تعرض عدد الرتب", "Kanal für die Zahl der Rollen", "Salon du nombre de rôles", "Canal con los roles", "Канал с числом ролей", "显示角色数的频道"),
    clock: L("Channel that shows the date", "قناة تعرض التاريخ", "Kanal für das Datum", "Salon de la date", "Canal con la fecha", "Канал с датой", "显示日期的频道"),
  }).map(([key, desc]) => [key, { type: "channel", voice: true, needs: ["ViewChannel", "ManageChannels"], desc }]).concat([
    ["goal", { type: "integer", min: 2, max: 10_000_000, desc: L("The goal: how many members", "الهدف: عدد الأعضاء", "Das Ziel: wie viele Mitglieder", "L’objectif : combien de membres", "La meta: cuántos miembros", "Цель: сколько участников", "目标：成员数量") }],
    ["name", { type: "string", min: 1, max: 24, desc: L("Your own name for the members, with {count}", "اسم خاص لعدد الأعضاء، مع {count}", "Eigener Name für die Mitglieder, mit {count}", "Ton nom pour les membres, avec {count}", "Nombre propio para los miembros, con {count}", "Своё название участников, с {count}", "自定义成员名称，包含 {count}"), parse: (v) => (oneLine(v).includes("{count}") ? oneLine(v) : null) }],
    ["timezone", { type: "string", default: "UTC", max: 60, find: findZones, parse: (v) => (isZone(v) ? v : null), desc: L("Time zone", "المنطقة الزمنية", "Zeitzone", "Fuseau horaire", "Zona horaria", "Часовой пояс", "时区") }],
  ])),
  texts: {
    channels: L("Channels: {count}", "القنوات: {count}", "Kanäle: {count}", "Salons : {count}", "Canales: {count}", "Каналы: {count}", "频道：{count}"),
    roles: L("Roles: {count}", "الرتب: {count}", "Rollen: {count}", "Rôles : {count}", "Roles: {count}", "Роли: {count}", "角色：{count}"),
    members: L("Members: {count}", "الأعضاء: {count}", "Mitglieder: {count}", "Membres : {count}", "Miembros: {count}", "Участники: {count}", "成员：{count}"),
  },
  commands: {},
  async tick(x) {
    for (const guild of x.configured()) {
      const s = x.settings(guild.id);
      const wanted = ["members", "goal_channel", "channels", "roles", "clock"].filter((key) => s[key]);
      if (!wanted.length || Date.now() - (last.get(guild.id) ?? 0) < EVERY) continue;
      last.set(guild.id, Date.now());
      try {
        const { approximate_member_count: count } = await x.client.rest.get(`/servers/${guild.id}`);
        const names = {
          members: () => Number.isInteger(count) && (s.name ? s.name.replaceAll("{count}", String(count)) : `👥 ${x.pub(guild.id, "members", { count })}`),
          goal_channel: () => Number.isInteger(count) && s.goal && `🎯 ${"▰".repeat(Math.min(8, Math.floor((count / s.goal) * 8))).padEnd(8, "▱")} ${count}/${s.goal}`,
          channels: () => `💬 ${x.pub(guild.id, "channels", { count: (guild.raw.channels ?? []).length })}`,
          roles: () => `🎭 ${x.pub(guild.id, "roles", { count: guild.roles.cache.size - 1 })}`,
          clock: () => `📅 ${new Intl.DateTimeFormat(s.language === "ar" ? "ar-u-nu-latn" : s.language, { timeZone: s.timezone, day: "numeric", month: "long" }).format(Date.now())}`,
        };
        const used = new Set();
        for (const key of wanted) {
          const channel = guild.channels.cache.get(s[key]);
          if (!channel || used.has(channel.id)) continue; // one channel, one number
          used.add(channel.id);
          const name = names[key]();
          if (name && channel.name !== cut(name, 32)) await channel.setName(cut(name, 32)).catch(x.log); // the other channels go on
        }
      } catch (error) {
        x.log(error);
      }
    }
  },
};
