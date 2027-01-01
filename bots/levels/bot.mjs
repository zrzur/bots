import { randomInt } from "node:crypto";
import { ButtonStyle, L, P, button, fill, freshMember, languageOf, o, ownWords, row } from "../../core/index.mjs";
import { avatarData, board, drawable, personCard, short } from "../../core/image.mjs";

const COOLDOWN = 60_000;
const MAX_REWARDS = 25;
let lastMinute = 0;
/** All the XP a level needs: 155, 375, 670, 1050 … */
export const xpFor = (level) => { let sum = 0; for (let n = 1; n <= level; n++) sum += 5 * n * n + 50 * n + 100; return sum; };
export const levelOf = (xp) => { let level = 0; while (level < 1000 && xp >= xpFor(level + 1)) level++; return level; };

const weekNow = () => Math.floor((Date.now() / 86_400_000 + 3) / 7); // weeks begin on Monday
const nameOf = (x, guild, id) => guild.members.cache.get(id)?.displayName ?? x.client.users.cache.get(id)?.displayName ?? "?";
/** Names for a picture. People who are not known yet are asked for, a few at a time. */
async function learnNames(guild, ids) {
  await Promise.all(ids.filter((id) => !guild.members.cache.get(id)?.user.username).map((id) => guild.members.fetch(id).catch(() => null)));
}

// Who is in which voice room: "server" → Map(person → { channel, active })
const voice = new Map();
const inVoice = (guildId) => voice.get(guildId) ?? voice.set(guildId, new Map()).get(guildId);

/** Adds XP, and when a level is reached, the roles and the announcement */
async function gain(x, guild, userId, amount, { messages = 0, minutes = 0 }) {
  const week = weekNow();
  const before = x.q("SELECT xp FROM xp WHERE guild_id = ? AND user_id = ?").get(guild.id, userId)?.xp ?? 0;
  x.q(`INSERT INTO xp (guild_id, user_id, xp, messages, minutes, last, week, week_xp) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?3)
    ON CONFLICT DO UPDATE SET xp = xp + ?3, messages = messages + ?4, minutes = minutes + ?5, last = CASE WHEN ?4 THEN ?6 ELSE last END,
      week_xp = CASE WHEN week = ?7 THEN week_xp + ?3 ELSE ?3 END, week = ?7`).run(guild.id, userId, amount, messages, minutes, messages ? Date.now() : 0, week);
  const level = levelOf(before + amount);
  if (level <= levelOf(before)) return;
  const member = await freshMember(guild, userId); // the roles of now, or old ones would come back
  await giveRewards(x, member, level).catch(x.log);
  const settings = x.settings(guild.id);
  if (!settings.channel) return;
  const values = { user: `<@${userId}>`, level }, text = settings.text ? fill({ en: ownWords(settings.text) }, "en", values) : x.pub(guild.id, "up", values);
  const channel = x.client.channels.cache.get(settings.channel);
  if (settings.pictures && channel?.permissionsFor?.(guild.members.me)?.has([P.AttachFiles])) {
    await x.sendWithPicture(settings.channel, text, () => rankPicture(x, guild, userId, settings.language, true), "level.gif");
  } else await x.send(settings.channel, text);
}
async function rankPicture(x, guild, userId, language, party = false) {
  const mine = x.q("SELECT * FROM xp WHERE guild_id = ? AND user_id = ?").get(guild.id, userId);
  const place = x.q("SELECT COUNT(*) AS n FROM xp WHERE guild_id = ? AND xp > ?").get(guild.id, mine.xp).n + 1;
  const level = levelOf(mine.xp);
  const [from, to] = [xpFor(level), xpFor(level + 1)];
  await learnNames(guild, [userId]);
  const user = x.client.users.cache.get(userId);
  const say = (key, values) => fill(TEXTS[key], language, values);
  return personCard({
    party,
    name: nameOf(x, guild, userId), avatar: await avatarData(x.client, user), color: x.bot.color, title: drawable(guild.name, 34), big: String(level), bigLabel: say("levelWord"), rtl: language === "ar",
    stats: [[say("place"), `#${place}`], ["XP", short(mine.xp)], [say("voiceTime"), `${Math.floor(mine.minutes / 60)}:${String(mine.minutes % 60).padStart(2, "0")}`]],
    ratio: (mine.xp - from) / (to - from), note: say("left", { left: to - mine.xp, level: level + 1 }),
  });
}
const ranking = (x, guildId, week) => (week
  ? x.q("SELECT user_id, week_xp AS xp FROM xp WHERE guild_id = ? AND week = ? ORDER BY week_xp DESC LIMIT 100").all(guildId, weekNow())
  : x.q("SELECT user_id, xp FROM xp WHERE guild_id = ? ORDER BY xp DESC LIMIT 100").all(guildId));
const showRank = (user) => async (i, x) => {
  const id = user(i);
  if (!x.q("SELECT 1 FROM xp WHERE guild_id = ? AND user_id = ?").get(i.guildId, id)) return x.reply(i, "none");
  if (await x.picture(i, () => rankPicture(x, i.guild, id, languageOf(i.locale)))) return;
  return rankInWords(i, x, id);
};
function rankInWords(i, x, id) {
  const mine = x.q("SELECT xp FROM xp WHERE guild_id = ? AND user_id = ?").get(i.guildId, id);
  const place = x.q("SELECT COUNT(*) AS n FROM xp WHERE guild_id = ? AND xp > ?").get(i.guildId, mine.xp).n + 1;
  const level = levelOf(mine.xp);
  const [from, to] = [xpFor(level), xpFor(level + 1)];
  const filled = Math.floor(((mine.xp - from) / (to - from)) * 12);
  const bar = "▰".repeat(filled) + "▱".repeat(12 - filled);
  return x.answer(i, x.card(x.say(i, "rank", { level }), x.say(i, "rankBody", { user: `<@${id}>`, place, xp: mine.xp, bar, left: to - mine.xp })));
}

async function giveRewards(x, member, level) {
  if (!member.manageable) return; // the owner, or somebody above the bot
  const roles = x.q("SELECT role_id FROM rewards WHERE guild_id = ? AND level <= ?").all(member.guild.id, level)
    .map((r) => r.role_id).filter((id) => !member.raw.roles?.includes(id) && x.canGive(member.guild, id));
  if (roles.length) await member.roles.add(roles, `Level ${level}`);
}

const TEXTS = {
    up: L("🎉 {user} reached level **{level}**!", "🎉 وصل {user} إلى المستوى **{level}**!", "🎉 {user} hat Level **{level}** erreicht!", "🎉 {user} atteint le niveau **{level}** !", "🎉 ¡{user} ha llegado al nivel **{level}**!", "🎉 {user} достигает уровня **{level}**!", "🎉 {user} 升到了 **{level}** 级！"),
    rank: L("Level {level}", "المستوى {level}", "Level {level}", "Niveau {level}", "Nivel {level}", "Уровень {level}", "{level} 级"),
    rankBody: L("{user} is number **{place}** with **{xp}** XP.\n{bar} {left} XP to the next level", "{user} في المركز **{place}** برصيد **{xp}** نقطة.\n{bar} بقي {left} نقطة للمستوى التالي", "{user} ist auf Platz **{place}** mit **{xp}** XP.\n{bar} noch {left} XP bis zum nächsten Level", "{user} est numéro **{place}** avec **{xp}** XP.\n{bar} encore {left} XP avant le niveau suivant", "{user} está en el puesto **{place}** con **{xp}** XP.\n{bar} faltan {left} XP para el siguiente nivel", "{user}: место **{place}**, опыт **{xp}**.\n{bar} до следующего уровня {left}", "{user} 排名第 **{place}**，经验 **{xp}**。\n{bar} 距下一级还需 {left}"),
    none: L("No XP yet. Just write in the channels.", "لا نقاط بعد. اكتب في القنوات فحسب.", "Noch keine XP. Schreib einfach in den Kanälen.", "Pas encore d’XP. Écrivez simplement dans les salons.", "Aún no hay XP. Solo escribe en los canales.", "Опыта пока нет. Просто пишите в каналах.", "还没有经验值。在频道中发言即可获得。"),
    levelWord: L("Level", "المستوى", "Level", "Niveau", "Nivel", "Уровень", "等级"),
    place: L("Place", "المركز", "Platz", "Place", "Puesto", "Место", "排名"),
    voiceTime: L("Voice", "الصوت", "Sprachzeit", "Vocal", "Voz", "Голос", "语音"),
    left: L("{left} XP to level {level}", "بقي {left} نقطة للمستوى {level}", "Noch {left} XP bis Level {level}", "Encore {left} XP avant le niveau {level}", "Faltan {left} XP para el nivel {level}", "{left} XP до уровня {level}", "还需 {left} 经验升到 {level} 级"),
    always: L("All time", "كل الأوقات", "Insgesamt", "Depuis toujours", "Siempre", "За всё время", "总榜"),
    week: L("This week", "هذا الأسبوع", "Diese Woche", "Cette semaine", "Esta semana", "За неделю", "本周"),
    showAll: L("Show everybody", "اعرضها للجميع", "Allen zeigen", "Montrer à tous", "Mostrar a todos", "Показать всем", "展示给大家"),
    top: L("Leaderboard", "لوحة الصدارة", "Rangliste", "Classement", "Clasificación", "Таблица лидеров", "排行榜"),
    refused: L("This person is a bot or does not want to be counted.", "هذا بوت أو شخص لا يريد احتساب نقاطه.", "Das ist ein Bot oder jemand, der nicht gezählt werden möchte.", "C’est un bot ou une personne qui refuse le comptage.", "Es un bot o alguien que no quiere que le cuenten.", "Это бот или человек, отказавшийся от учёта.", "这是机器人，或此人不希望被计数。"),
    rewards: L("Rewards", "المكافآت", "Belohnungen", "Récompenses", "Recompensas", "Награды", "奖励"),
    stop: L("Your messages are no longer counted, in any server. Your XP is deleted.", "لن تُحتسب رسائلك بعد الآن في أي سيرفر، وحُذفت نقاطك.", "Deine Nachrichten zählen nirgends mehr. Deine XP sind gelöscht.", "Tes messages ne sont plus comptés, sur aucun serveur. Tes XP sont supprimés.", "Tus mensajes ya no cuentan en ningún servidor. Tu XP se ha borrado.", "Ваши сообщения больше нигде не учитываются. Опыт удалён.", "你的消息在任何服务器都不再计数，经验值已删除。"),
    go: L("Your messages are counted again.", "عادت رسائلك تُحتسب.", "Deine Nachrichten zählen wieder.", "Tes messages sont de nouveau comptés.", "Tus mensajes vuelven a contar.", "Ваши сообщения снова учитываются.", "你的消息恢复计数。"),
  };

export default {
  id: "levels",
  name: L("Levels", "المستويات", "Levels", "Niveaux", "Niveles", "Уровни", "等级"),
  color: 0xe0195f,
  about: L("XP for active members, a leaderboard and roles as rewards", "نقاط خبرة للأعضاء النشطين ولوحة صدارة ورتب مكافأة", "XP für aktive Mitglieder, Rangliste und Rollen als Belohnung", "XP pour les membres actifs, classement et rôles en récompense", "XP para miembros activos, clasificación y roles de recompensa", "Опыт за активность, таблица лидеров и роли в награду", "为活跃成员提供经验值、排行榜和奖励角色"),
  stores: L("For each server: your user id, your XP, how many of your messages and voice minutes counted and when the last message did. Never the text. `/level-stop` ends the counting.", "لكل سيرفر: معرّفك ونقاطك وعدد رسائلك ودقائقك الصوتية المحتسبة ووقت آخر رسالة، ولا يُحفظ النص أبدًا. يوقف `/level-stop` الاحتساب.", "Pro Server: deine Nutzer-ID, deine XP, wie viele Nachrichten und Sprachminuten zählten und wann die letzte Nachricht. Nie den Text. `/level-stop` beendet das Zählen.", "Par serveur : ton identifiant, tes XP, les messages et minutes vocales comptés et la date du dernier message. Jamais le texte. `/level-stop` arrête le comptage.", "Por servidor: tu identificador, tu XP, cuántos mensajes y minutos de voz contaron y cuándo fue el último mensaje. Nunca el texto. `/level-stop` detiene el conteo.", "Для каждого сервера: ваш идентификатор, опыт, число учтённых сообщений и минут в голосе и время последнего сообщения. Текст — никогда. `/level-stop` прекращает учёт.", "每个服务器：你的用户 ID、经验值、计入的消息数、语音分钟数和最后一条消息的时间。绝不保存文字。`/level-stop` 可停止计数。"),
  intents: ["Guilds", "GuildMessages", "GuildVoiceStates"],
  permissions: ["ViewChannel", "SendMessages", "EmbedLinks", "AttachFiles", "AssignRoles"],
  keep: ["stopped"],
  schema: `
    CREATE TABLE IF NOT EXISTS xp (guild_id TEXT, user_id TEXT, xp INTEGER NOT NULL, messages INTEGER NOT NULL, minutes INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0, week INTEGER, week_xp INTEGER, PRIMARY KEY (guild_id, user_id));
    CREATE INDEX IF NOT EXISTS xp_top ON xp (guild_id, xp DESC);
    CREATE TABLE IF NOT EXISTS rewards (guild_id TEXT, level INTEGER, role_id TEXT, PRIMARY KEY (guild_id, level));
    CREATE TABLE IF NOT EXISTS stopped (user_id TEXT PRIMARY KEY);`,
  settings: {
    channel: { type: "channel", desc: L("Where new levels are announced", "مكان إعلان المستويات الجديدة", "Wo neue Level angesagt werden", "Où annoncer les nouveaux niveaux", "Dónde se anuncian los niveles", "Где объявлять новые уровни", "公布升级的频道") },
    quiet: { type: "channel", desc: L("A channel without XP", "قناة بلا نقاط", "Ein Kanal ohne XP", "Un salon sans XP", "Un canal sin XP", "Канал без опыта", "不计经验的频道") },
    bonus: { type: "role", desc: L("Double XP with this role", "نقاط مضاعفة مع هذه الرتبة", "Doppelte XP mit dieser Rolle", "XP doublés avec ce rôle", "XP doble con este rol", "Двойной опыт с этой ролью", "拥有此角色经验加倍") },
    text: { type: "string", min: 1, max: 300, desc: L("Your own words for a new level. {user} and {level} are filled in", "نصك الخاص للمستوى الجديد. تُستبدل {user} و{level}", "Eigene Worte für ein neues Level. {user} und {level} werden ersetzt", "Ton texte pour un niveau. {user} et {level} sont remplacés", "Tu texto para un nivel. Se sustituyen {user} y {level}", "Свой текст для уровня. {user} и {level} подставятся", "升级时的自定义文字，{user} 和 {level} 会被替换") },
    voice: { type: "boolean", default: true, desc: L("XP for talking in voice rooms", "نقاط للمشاركة في الغرف الصوتية", "XP für Zeit in Sprachkanälen", "XP pour le temps en vocal", "XP por estar en canales de voz", "Опыт за голосовые каналы", "语音频道经验") },
    pictures: { type: "boolean", default: true, desc: L("Announce levels with a picture", "إعلان المستويات مع صورة", "Level mit einem Bild ansagen", "Annoncer les niveaux avec une image", "Anunciar los niveles con una imagen", "Объявлять уровни с картинкой", "升级公告附带图片") },
  },
  texts: TEXTS,
  menus: [{ type: "User", name: L("Show level", "عرض المستوى", "Level zeigen", "Voir le niveau", "Ver nivel", "Показать уровень", "查看等级"), run: showRank((i) => i.targetId) }],
  lists: {
    top(i, x, span) {
      const week = span === "week";
      const list = ranking(x, i.guildId, week);
      const place = list.findIndex((r) => r.user_id === i.user.id);
      return {
        title: `🏆 ${x.say(i, "top")} · ${x.say(i, week ? "week" : "always")}`,
        lines: list.length ? list.map((r, n) => `${["🥇", "🥈", "🥉"][n] ?? `**${n + 1}.**`} <@${r.user_id}> · ${week ? "" : `${x.say(i, "rank", { level: levelOf(r.xp) })} · `}${r.xp} XP`) : [x.say(i, "none")],
        buttons: [row(
          button("page:top:0:all", x.say(i, "always"), week ? ButtonStyle.Secondary : ButtonStyle.Primary), button("page:top:0:week", x.say(i, "week"), week ? ButtonStyle.Primary : ButtonStyle.Secondary),
          button(`board:${span}`, x.say(i, "showAll"), ButtonStyle.Primary, "🖼️"))],
        parts: [place >= 0 ? `<@${i.user.id}>: **#${place + 1}**` : ""],
      };
    },
  },
  buttons: {
    async board(i, x, span) {
      const list = ranking(x, i.guildId, span === "week").slice(0, 10);
      if (!list.length) return x.reply(i, "none");
      const language = x.settings(i.guildId).language;
      const title = `${fill(TEXTS.top, language)} · ${fill(TEXTS[span === "week" ? "week" : "always"], language)}`;
      const shown = await x.picture(i, async () => {
        await learnNames(i.guild, list.map((r) => r.user_id));
        const rows = await Promise.all(list.map(async (r) => ({ name: nameOf(x, i.guild, r.user_id), value: `${short(r.xp)} XP`, avatar: await avatarData(x.client, x.client.users.cache.get(r.user_id)) })));
        return board({ id: x.bot.id, color: x.bot.color, title, rtl: language === "ar", rows });
      });
      return shown || x.reply(i, "botNeeds", { name: "EmbedLinks, AttachFiles" });
    },
  },
  commands: {
    rank: {
      desc: L("Your level, or somebody's", "مستواك أو مستوى شخص آخر", "Dein Level oder das von jemandem", "Ton niveau ou celui de quelqu’un", "Tu nivel o el de alguien", "Ваш уровень или чей-то ещё", "查看你或他人的等级"),
      options: [o.user("member", L("Whose", "من", "Von wem", "De qui", "De quién", "Чей", "谁"))],
      run: showRank((i) => (i.options.getUser("member") ?? i.user).id),
    },
    top: {
      desc: L("The most active members", "الأعضاء الأكثر نشاطًا", "Die aktivsten Mitglieder", "Les membres les plus actifs", "Los miembros más activos", "Самые активные участники", "最活跃的成员"),
      run: (i, x) => x.list(i, "top", 0, "all"),
    },
    "level-stop": {
      desc: L("Stop or allow counting your messages", "إيقاف احتساب رسائلك أو السماح به", "Das Zählen deiner Nachrichten beenden oder erlauben", "Arrêter ou autoriser le comptage de tes messages", "Detener o permitir el conteo de tus mensajes", "Запретить или разрешить учёт ваших сообщений", "停止或允许统计你的消息"),
      dm: true,
      run(i, x) {
        if (x.q("DELETE FROM stopped WHERE user_id = ?").run(i.user.id).changes) return x.reply(i, "go");
        x.q("INSERT INTO stopped VALUES (?)").run(i.user.id);
        x.q("DELETE FROM xp WHERE user_id = ?").run(i.user.id);
        return x.reply(i, "stop");
      },
    },
    "level-set": {
      desc: L("Set the level of a member", "تحديد مستوى عضو", "Das Level eines Mitglieds setzen", "Définir le niveau d’un membre", "Fijar el nivel de un miembro", "Задать уровень участника", "设置成员的等级"), permission: "ManageGuild",
      options: [o.user("member", L("Who", "من", "Wer", "Qui", "Quién", "Кто", "谁"), { required: true }), o.integer("level", L("The level", "المستوى", "Das Level", "Le niveau", "El nivel", "Уровень", "等级"), { required: true, min: 0, max: 500 })],
      async run(i, x) {
        const user = i.options.getUser("member", true), level = i.options.getInteger("level", true);
        if (user.bot || x.q("SELECT 1 FROM stopped WHERE user_id = ?").get(user.id)) return x.reply(i, "refused");
        await x.defer(i);
        const member = await freshMember(i.guild, user.id);
        x.q("INSERT INTO xp (guild_id, user_id, xp, messages) VALUES (?, ?, ?, 0) ON CONFLICT DO UPDATE SET xp = excluded.xp").run(i.guildId, user.id, xpFor(level));
        await giveRewards(x, member, level);
        return x.reply(i, "done");
      },
    },
    "level-rewards": {
      desc: L("Roles for levels", "رتب مقابل المستويات", "Rollen für Level", "Rôles pour les niveaux", "Roles por nivel", "Роли за уровни", "等级对应的角色"),
      permission: "ManageGuild",
      subs: {
        add: {
          desc: L("Give a role at a level", "منح رتبة عند مستوى معيّن", "Ab einem Level eine Rolle geben", "Donner un rôle à un niveau", "Dar un rol en un nivel", "Выдавать роль на уровне", "达到等级时授予角色"),
          options: [
            o.integer("level", L("The level", "المستوى", "Das Level", "Le niveau", "El nivel", "Уровень", "等级"), { required: true, min: 1, max: 500 }),
            o.role("role", L("The role", "الرتبة", "Die Rolle", "Le rôle", "El rol", "Роль", "角色"), { required: true }),
          ],
          run(i, x) {
            const role = i.options.getRole("role", true);
            const level = i.options.getInteger("level", true);
            if (!x.canGive(i.guild, role.id, i.member)) return x.reply(i, "roleNotGivable");
            if (x.q("SELECT COUNT(*) AS n FROM rewards WHERE guild_id = ? AND level <> ?").get(i.guildId, level).n >= MAX_REWARDS) return x.reply(i, "tooMany", { max: MAX_REWARDS });
            x.q("INSERT INTO rewards VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET role_id = excluded.role_id").run(i.guildId, level, role.id);
            return x.reply(i, "done");
          },
        },
        remove: {
          desc: L("Remove the role of a level", "إزالة رتبة مستوى", "Die Rolle eines Levels entfernen", "Retirer le rôle d’un niveau", "Quitar el rol de un nivel", "Убрать роль уровня", "移除等级对应的角色"),
          options: [o.integer("level", L("The level", "المستوى", "Das Level", "Le niveau", "El nivel", "Уровень", "等级"), { required: true, min: 1, max: 500 })],
          run: (i, x) => x.reply(i, x.q("DELETE FROM rewards WHERE guild_id = ? AND level = ?").run(i.guildId, i.options.getInteger("level", true)).changes ? "done" : "empty"),
        },
        list: {
          desc: L("Show the rewards", "عرض المكافآت", "Die Belohnungen zeigen", "Afficher les récompenses", "Mostrar las recompensas", "Показать награды", "显示奖励"),
          run(i, x) {
            const list = x.q("SELECT level, role_id FROM rewards WHERE guild_id = ? ORDER BY level").all(i.guildId);
            return list.length ? x.answer(i, x.card(x.say(i, "rewards"), list.map((r) => `${x.say(i, "rank", { level: r.level })}: <%${r.role_id}>`).join("\n"))) : x.reply(i, "empty");
          },
        },
      },
    },
  },
  events: {
    async MessageCreate(x, message) {
      const { guild, author } = message;
      if (!guild || message.system || author.bot || message.raw.webhook) return;
      const settings = x.settings(guild.id);
      if (settings.quiet === message.channelId) return;
      if (x.q("SELECT 1 FROM stopped WHERE user_id = ?").get(author.id)) return;
      const now = Date.now();
      const before = x.q("SELECT xp, last FROM xp WHERE guild_id = ? AND user_id = ?").get(guild.id, author.id);
      if (before && now - before.last < COOLDOWN) return;
      await gain(x, guild, author.id, randomInt(15, 26) * (settings.bonus && message.member?.raw.roles?.includes(settings.bonus) ? 2 : 1), { messages: 1 });
    },
    // Ready says who is in voice already, later changes come one by one
    Raw(x, packet) {
      if (packet.type === "Ready") voice.clear(); // who left in the meantime is gone
      const states = packet.type === "Ready" ? packet.voice_states : packet.type === "ServerCreate" ? packet.voice_states : null;
      for (const room of states ?? []) {
        const channel = packet.channels?.find((c) => c._id === room.id);
        if (channel?.server) for (const p of room.participants) inVoice(channel.server).set(p.id, { channel: room.id, active: p.is_receiving !== false });
      }
    },
    VoiceStateUpdate(x, old, now) {
      const people = inVoice(now.guild.id);
      if (now.channelId && !x.client.users.cache.has(now.id)) x.client.users.fetch(now.id).catch(() => {}); // a person or a bot?
      if (now.channelId) people.set(now.id, { channel: now.channelId, active: !now.deaf });
      else people.delete(now.id);
    },
  },
  async tick(x) {
    if (Date.now() - lastMinute < 60_000) return;
    lastMinute = Date.now();
    for (const [guildId, people] of voice) {
      const guild = x.client.guilds.cache.get(guildId);
      const settings = guild && x.settings(guildId);
      if (!settings?.voice) continue;
      const rooms = Map.groupBy([...people].filter(([id, p]) => p.active && p.channel !== settings.quiet && x.client.users.cache.get(id)?.bot === false), ([, p]) => p.channel);
      for (const [, list] of rooms) if (list.length >= 2) for (const [id] of list) // alone in a room is not talking
        if (!x.q("SELECT 1 FROM stopped WHERE user_id = ?").get(id)) await gain(x, guild, id, 8, { minutes: 1 }).catch(x.log);
    }
  },
};
