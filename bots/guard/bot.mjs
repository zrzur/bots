import { ButtonStyle, L, P, button, clean, cut, form, freshMember, isGone, isId, link, o, oneLine, row } from "../../core/index.mjs";
import { stamp } from "../../core/time.mjs";

const KEEP_DAYS = 365;
const REPORTS_PER_HOUR = 5;
const NEEDS = { timeout: "ModerateMembers", kick: "KickMembers", ban: "BanMembers" };
const CAN = { timeout: "moderatable", kick: "kickable", ban: "bannable" };
const TIMES = { 5: "5 min", 30: "30 min", 60: "1 h", 360: "6 h", 1440: "1 d", 4320: "3 d", 10080: "7 d", 40320: "28 d" };
const who = o.user("member", L("Who", "من", "Wer", "Qui", "Quién", "Кто", "谁"), { required: true });
const why = o.string("reason", L("Why", "السبب", "Warum", "Pourquoi", "Por qué", "Почему", "原因"), { required: true, min: 3, max: 300 });

/** Why this person may not act on that member: a text key, or null */
function refusal(i, member, userId, action) {
  if (userId === i.user.id) return "self";
  if (userId === i.client.user.id || userId === i.guild.ownerId) return "protected";
  if (!member) return action === "ban" ? null : "notHere";
  if (i.user.id !== i.guild.ownerId && i.member.roles.highest.comparePositionTo(member.roles.highest) <= 0) return "above";
  if (action !== "warn" && !member[CAN[action]]) return "botBelow";
  return null;
}
function record(x, i, userId, action, reason, minutes = null) {
  const number = (x.q("SELECT MAX(number) AS n FROM cases WHERE guild_id = ?").get(i.guildId).n ?? 0) + 1;
  x.q("INSERT INTO cases VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(i.guildId, number, userId, i.user.id, action, reason, minutes, Date.now());
  return number;
}
async function log(x, i, number, userId, action, reason, minutes) {
  const channel = x.settings(i.guildId).log;
  if (!channel) return;
  const title = x.pub(i.guildId, "case", { number, action: x.pub(i.guildId, action) });
  const time = minutes ? ` · ${TIMES[minutes]}` : "";
  await x.send(channel, x.card(title, `<@${userId}>${time}\n${x.pub(i.guildId, "reason")}: ${reason}\n${x.pub(i.guildId, "by")}: <@${i.user.id}>`)).catch(x.log);
}

/** Asks the moderator once more. Nothing happens before the press. */
function ask(i, x, action, userId, member, reason, minutes = null) {
  const no = refusal(i, member, userId, action);
  if (no) return x.reply(i, no);
  const { lastInsertRowid } = x.q("INSERT INTO pending (guild_id, target_id, moderator_id, action, reason, minutes, at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(i.guildId, userId, i.user.id, action, reason, minutes, Date.now());
  const before = x.q("SELECT COUNT(*) AS n FROM cases WHERE guild_id = ? AND target_id = ? AND action NOT IN ('unban', 'untimeout', 'note')").get(i.guildId, userId).n;
  const text = `<@${userId}>${minutes ? ` · **${TIMES[minutes]}**` : ""}\n${x.say(i, "reason")}: ${reason}`;
  return x.answer(i, x.card(`${ICON[action]} ${x.say(i, "sure", { action: x.say(i, action) })}`, text, [row(
    button(`do:${lastInsertRowid}`, x.say(i, action), ButtonStyle.Danger), button(`history:${userId}`, `${x.say(i, "history")} (${before})`))], { thumb: picture(x, userId) }));
}
const askFromCommand = (i, x, action, minutes) => ask(i, x, action, i.options.getUser("member", true).id, i.options.getMember("member"), oneLine(i.options.getString("reason", true)), minutes);
const FLOOD_TIME = 8_000;
const reporters = new Map(); // person → times of the last reports: also after they deleted their data
const talk = new Map(); // "server:person" → times of the last messages
const asBot = (x, guild) => ({ guildId: guild.id, guild, user: x.client.user }); // the bot itself is the one who acts
const ICON = { note: "📄", warn: "⚠️", timeout: "🔇", kick: "👢", ban: "🔨", unban: "🕊️", untimeout: "🕊️" };
const picture = (x, userId) => x.client.users.cache.get(userId)?.displayAvatarURL();

/** Warns in public, writes the case and, after too many warnings, silences for an hour */
async function warn(i, x, userId, member, reason, channelId = null) {
  const no = refusal(i, member, userId, "warn");
  if (no) return x.reply(i, no);
  const words = { ...x.card("", x.pub(i.guildId, "warned", { user: `<@${userId}>`, reason }), [], { color: 0xe0195f }), content: `<@${userId}>` };
  if (channelId && channelId !== i.channelId) { // from a report: the person reads it where it happened, not in the log
    await x.defer(i);
    if (!(await x.send(channelId, words))) return x.reply(i, "gone");
    await x.reply(i, "done");
  } else await x.publish(i, words);
  await log(x, i, record(x, i, userId, "warn", reason), userId, "warn", reason);
  const limit = x.settings(i.guildId).warnings;
  const count = x.q("SELECT COUNT(*) AS n FROM cases WHERE guild_id = ? AND target_id = ? AND action = 'warn' AND at > ?").get(i.guildId, userId, Date.now() - 30 * 86_400_000).n;
  if (!limit || count < limit || count % limit || !member.moderatable) return;
  if (Date.parse(member.raw.timeout ?? 0) > Date.now() + 60 * 60_000) return; // silenced for longer already
  const text = x.pub(i.guildId, "tooManyWarnings", { count });
  await member.timeout(60 * 60_000, text);
  await log(x, i, record(x, i, userId, "timeout", text, 60), userId, "timeout", text, 60);
}
const reasonForm = (i, x, id) => i.showModal(form(id, x.say(i, "reason"), [{ id: "reason", label: x.say(i, "reason"), hint: x.say(i, "team"), long: true, min: 3, max: 300 }]));
const reasonOf = (i) => oneLine(i.fields.getTextInputValue("reason"));
const fetchMember = (i, id) => freshMember(i.guild, id).catch((error) => { if (isGone(error)) return null; throw error; });

function reportCard(x, rep, done) {
  const p = (key, values) => x.pub(rep.guild_id, key, values);
  const b = (action, key, style, emoji) => button(`report:${rep.id}:${action}`, p(key), style, emoji);
  return x.card(`🚩 ${p("report")} ${rep.id}`, `${p("about")}: <@${rep.target_id}> · <#${rep.channel_id}>\n${p("reason")}: ${rep.reason}\n${p("by")}: <@${rep.user_id}>`, done ? [] : [
    row(link(p("see"), rep.url, "🔗"), b("delete", "deleteMessage", ButtonStyle.Danger, "🗑️"), b("dismiss", "dismiss", ButtonStyle.Secondary, "✖️")),
    row(b("warn", "warn", ButtonStyle.Primary, "⚠️"), b("timeout", "timeout", ButtonStyle.Primary, "🔇"), b("ban", "ban", ButtonStyle.Danger, "🔨"), button(`history:${rep.target_id}`, p("history"))),
  ], { thumb: picture(x, rep.target_id), parts: [done] });
}

export default {
  id: "guard",
  name: L("Guard", "الحارس", "Wächter", "Gardien", "Guardián", "Страж", "守卫"),
  color: 0xe0195f,
  about: L("Warnings, timeouts and bans with a history, reports from members, and a stop for floods", "تحذير وإسكات وحظر مع سجل، وبلاغات من الأعضاء، وإيقاف الرسائل المزعجة", "Verwarnungen, Timeouts und Banns mit Verlauf, Meldungen von Mitgliedern und ein Stopp für Nachrichtenfluten", "Avertissements, exclusions et bannissements avec historique, signalements des membres et arrêt du flood", "Advertencias, silencios y baneos con historial, denuncias de los miembros y freno a las avalanchas", "Предупреждения, тайм-ауты и баны с историей, жалобы участников и защита от флуда", "带记录的警告、禁言和封禁，成员举报，以及防刷屏"),
  stores: L("For each case: the user ids of the person and the moderator, the action, the reason and the time. Cases are kept for 365 days so that a server can protect itself. That is why you can't delete them here: ask the server's managers, who can remove a case. Reports that you sent are kept for 90 days, and you can delete them.", "لكل حالة: معرّفا الشخص والمشرف والإجراء والسبب والوقت. تُحفظ الحالات 365 يومًا كي يحمي السيرفر نفسه، لذلك لا يمكنك حذفها هنا: اطلب ذلك من مديري السيرفر. تُحفظ بلاغاتك 90 يومًا ويمكنك حذفها.", "Pro Fall: die Nutzer-IDs der Person und des Moderators, Maßnahme, Grund und Zeit. Fälle bleiben 365 Tage, damit sich ein Server schützen kann. Darum kannst du sie hier nicht löschen: Frag die Serverleitung, sie kann einen Fall entfernen. Deine Meldungen bleiben 90 Tage, und du kannst sie löschen.", "Par dossier : les identifiants de la personne et du modérateur, l’action, le motif et la date. Conservés 365 jours pour protéger le serveur. Tu ne peux donc pas les supprimer ici : demande aux responsables du serveur. Tes signalements sont gardés 90 jours et tu peux les supprimer.", "Por caso: los identificadores de la persona y del moderador, la acción, el motivo y la fecha. Se guardan 365 días para que el servidor pueda protegerse. Por eso no puedes borrarlos aquí: pídelo a quienes gestionan el servidor. Tus denuncias se guardan 90 días y puedes borrarlas.", "Для каждого случая: идентификаторы человека и модератора, мера, причина и время. Хранится 365 дней для защиты сервера, поэтому удалить здесь нельзя: обратитесь к руководству сервера. Ваши жалобы хранятся 90 дней, их можно удалить.", "每条记录：当事人和管理员的用户 ID、操作、原因和时间。为保护服务器保留 365 天，因此无法在此删除：请联系服务器管理者。你提交的举报保留 90 天，可自行删除。"),
  intents: ["Guilds", "GuildMessages"],
  permissions: ["ViewChannel", "SendMessages", "ReadMessageHistory", "ManageMessages", "ModerateMembers", "KickMembers", "BanMembers"],
  optional: { ManageChannels: "/slowmode, /lock", ManagePermissions: "/lock" },
  schema: `
    CREATE TABLE IF NOT EXISTS cases (guild_id TEXT, number INTEGER, target_id TEXT, moderator_id TEXT, action TEXT, reason TEXT, minutes INTEGER, at INTEGER, PRIMARY KEY (guild_id, number));
    CREATE TABLE IF NOT EXISTS locks (guild_id TEXT, channel_id TEXT, allowed INTEGER, PRIMARY KEY (guild_id, channel_id));
    CREATE TABLE IF NOT EXISTS bans (guild_id TEXT, target_id TEXT, until INTEGER, PRIMARY KEY (guild_id, target_id));
    CREATE TABLE IF NOT EXISTS pending (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, target_id TEXT, moderator_id TEXT, action TEXT, reason TEXT, minutes INTEGER, at INTEGER);
    CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT, message_id TEXT, target_id TEXT, user_id TEXT, reason TEXT, url TEXT, at INTEGER);`,
  settings: { log: { type: "channel", desc: L("Where cases are logged", "مكان تسجيل الحالات", "Wo Fälle protokolliert werden", "Où noter les dossiers", "Dónde se registran los casos", "Где вести журнал", "记录处理情况的频道") },
    warnings: { type: "integer", min: 2, max: 20, desc: L("Warnings in 30 days until an hour of timeout", "عدد التحذيرات خلال 30 يومًا حتى الإسكات ساعة", "Verwarnungen in 30 Tagen bis zu einer Stunde Timeout", "Avertissements en 30 jours avant une heure d’exclusion", "Advertencias en 30 días hasta una hora de silencio", "Предупреждений за 30 дней до тайм-аута на час", "30 天内警告几次后禁言一小时") },
    flood: { type: "integer", min: 4, max: 30, desc: L("Messages within 8 seconds until 5 minutes of timeout", "عدد الرسائل خلال 8 ثوانٍ حتى الإسكات 5 دقائق", "Nachrichten in 8 Sekunden bis zu 5 Minuten Timeout", "Messages en 8 secondes avant 5 minutes d’exclusion", "Mensajes en 8 segundos hasta 5 minutos de silencio", "Сообщений за 8 секунд до тайм-аута на 5 минут", "8 秒内发送几条消息后禁言 5 分钟") },
  },
  texts: {
    warn: L("Warning", "تحذير", "Verwarnung", "Avertissement", "Advertencia", "Предупреждение", "警告"),
    note: L("Note", "ملاحظة", "Notiz", "Note", "Nota", "Заметка", "备注"),
    flooded: L("Too many messages in a short time", "رسائل كثيرة في وقت قصير", "Zu viele Nachrichten in kurzer Zeit", "Trop de messages en peu de temps", "Demasiados mensajes en poco tiempo", "Слишком много сообщений за короткое время", "短时间内消息过多"),
    banOver: L("The time of the ban is over", "انتهت مدة الحظر", "Die Zeit des Banns ist vorbei", "La durée du bannissement est écoulée", "Ha terminado el tiempo del baneo", "Срок бана истёк", "封禁期已满"),
    timeout: L("Timeout", "إسكات مؤقت", "Timeout", "Exclusion temporaire", "Silencio temporal", "Тайм-аут", "禁言"),
    kick: L("Kick", "طرد", "Kick", "Expulsion", "Expulsión", "Кик", "踢出"),
    ban: L("Ban", "حظر", "Bann", "Bannissement", "Baneo", "Бан", "封禁"),
    unban: L("Unban", "رفع الحظر", "Entbannung", "Débannissement", "Desbaneo", "Разбан", "解除封禁"),
    sure: L("{action}: are you sure?", "{action}: هل أنت متأكد؟", "{action}: Bist du sicher?", "{action} : c’est bien sûr ?", "{action}: ¿seguro?", "{action}: вы уверены?", "{action}：确定吗？"),
    case: L("Case {number} · {action}", "الحالة {number} · {action}", "Fall {number} · {action}", "Dossier {number} · {action}", "Caso {number} · {action}", "Случай {number} · {action}", "记录 {number} · {action}"),
    reason: L("Reason", "السبب", "Grund", "Motif", "Motivo", "Причина", "原因"),
    by: L("By", "بواسطة", "Von", "Par", "Por", "Кем", "操作者"),
    warned: L("⚠️ {user}, this is a warning: {reason}", "⚠️ {user}، هذا تحذير: {reason}", "⚠️ {user}, das ist eine Verwarnung: {reason}", "⚠️ {user}, ceci est un avertissement : {reason}", "⚠️ {user}, esto es una advertencia: {reason}", "⚠️ {user}, это предупреждение: {reason}", "⚠️ {user}，这是一次警告：{reason}"),
    self: L("You can't do that to yourself.", "لا يمكنك فعل ذلك بنفسك.", "Das geht nicht bei dir selbst.", "Tu ne peux pas te faire cela.", "No puedes hacerte eso a ti.", "С собой так нельзя.", "不能对自己执行此操作。"),
    protected: L("This person is protected.", "هذا الشخص محمي.", "Diese Person ist geschützt.", "Cette personne est protégée.", "Esta persona está protegida.", "Этот человек защищён.", "此人受保护。"),
    notHere: L("This person is not in the server.", "هذا الشخص ليس في السيرفر.", "Diese Person ist nicht auf dem Server.", "Cette personne n’est pas sur le serveur.", "Esta persona no está en el servidor.", "Этого человека нет на сервере.", "此人不在服务器中。"),
    above: L("You can act only on members below your highest role.", "يمكنك اتخاذ إجراء فقط بحق من هم أدنى من أعلى رتبة لديك.", "Das geht nur bei Mitgliedern unter deiner höchsten Rolle.", "Seulement pour les membres sous ton rôle le plus haut.", "Solo con miembros por debajo de tu rol más alto.", "Можно только с участниками ниже вашей высшей роли.", "只能处理低于你最高角色的成员。"),
    botBelow: L("I can't do that. Is my role above theirs, and do I have the permission?", "لا أستطيع ذلك. هل رتبتي أعلى من رتبته ولديّ الصلاحية؟", "Das kann ich nicht. Steht meine Rolle darüber, und habe ich die Berechtigung?", "Je ne peux pas. Mon rôle est-il au-dessus et ai-je la permission ?", "No puedo. ¿Está mi rol por encima y tengo el permiso?", "Не могу. Моя роль выше и есть ли у меня право?", "我无法执行。我的角色是否更高，是否有权限？"),
    notBanned: L("This id is not banned here.", "هذا المعرّف غير محظور هنا.", "Diese ID ist hier nicht gebannt.", "Cet identifiant n’est pas banni ici.", "Este identificador no está baneado aquí.", "Этот идентификатор здесь не забанен.", "此 ID 未被封禁。"),
    purged: L("Messages deleted: {count}. Messages older than 7 days stay.", "الرسائل المحذوفة: {count}. تبقى الرسائل الأقدم من 7 أيام.", "Gelöschte Nachrichten: {count}. Ältere als 7 Tage bleiben.", "Messages supprimés : {count}. Ceux de plus de 7 jours restent.", "Mensajes borrados: {count}. Los de más de 7 días se quedan.", "Удалено сообщений: {count}. Старше 7 дней остаются.", "已删除消息：{count}。超过 7 天的消息会保留。"),
    tooManyWarnings: L("{count} warnings in 30 days", "{count} تحذيرات خلال 30 يومًا", "{count} Verwarnungen in 30 Tagen", "{count} avertissements en 30 jours", "{count} advertencias en 30 días", "Предупреждений за 30 дней: {count}", "30 天内 {count} 次警告"),
    locked: L("🔒 {user} closed this channel for now.", "🔒 أغلق {user} هذه القناة مؤقتًا.", "🔒 {user} hat diesen Kanal vorerst gesperrt.", "🔒 {user} a fermé ce salon pour l’instant.", "🔒 {user} ha cerrado este canal por ahora.", "🔒 {user}: канал временно закрыт.", "🔒 {user} 暂时关闭了此频道。"),
    closedAnyway: L("This channel was closed for members before, not by me. I leave it that way.", "كانت هذه القناة مغلقة أمام الأعضاء من قبل، ولست من أغلقها، لذلك أتركها كما هي.", "Dieser Kanal war schon vorher für Mitglieder gesperrt, nicht durch mich. Ich lasse ihn so.", "Ce salon était déjà fermé aux membres, pas par moi. Je le laisse ainsi.", "Este canal ya estaba cerrado para los miembros, no por mí. Lo dejo así.", "Этот канал был закрыт для участников и раньше, не мной. Я оставлю его так.", "此频道之前就已对成员关闭，并非由我关闭，我会保持原样。"),
    untimeout: L("End of a timeout", "إنهاء الإسكات", "Timeout aufgehoben", "Fin d’exclusion", "Fin del silencio", "Тайм-аут снят", "解除禁言"),
    notSilent: L("This person has no timeout.", "هذا الشخص ليس في إسكات مؤقت.", "Diese Person hat keinen Timeout.", "Cette personne n’est pas exclue.", "Esta persona no está silenciada.", "У этого человека нет тайм-аута.", "此人未被禁言。"),
    opened: L("🔓 {user} opened this channel again.", "🔓 أعاد {user} فتح هذه القناة.", "🔓 {user} hat diesen Kanal wieder geöffnet.", "🔓 {user} a rouvert ce salon.", "🔓 {user} ha reabierto este canal.", "🔓 {user}: канал снова открыт.", "🔓 {user} 重新开放了此频道。"),
    report: L("Report", "بلاغ", "Meldung", "Signalement", "Denuncia", "Жалоба", "举报"),
    about: L("About", "بخصوص", "Über", "À propos de", "Sobre", "О ком", "对象"),
    see: L("See message", "عرض الرسالة", "Nachricht ansehen", "Voir le message", "Ver mensaje", "К сообщению", "查看消息"),
    deleteMessage: L("Delete message", "حذف الرسالة", "Nachricht löschen", "Supprimer le message", "Borrar mensaje", "Удалить сообщение", "删除消息"),
    dismiss: L("Dismiss", "تجاهل", "Verwerfen", "Ignorer", "Descartar", "Отклонить", "忽略"),
    handledDelete: L("🗑️ Message deleted by {user}", "🗑️ حذف {user} الرسالة", "🗑️ Nachricht gelöscht von {user}", "🗑️ Message supprimé par {user}", "🗑️ Mensaje borrado por {user}", "🗑️ Сообщение удалил(а) {user}", "🗑️ {user} 已删除消息"),
    handledDismiss: L("✖️ Dismissed by {user}", "✖️ تجاهله {user}", "✖️ Verworfen von {user}", "✖️ Ignoré par {user}", "✖️ Descartado por {user}", "✖️ Отклонил(а) {user}", "✖️ 已被 {user} 忽略"),
    reported: L("Thank you. The team will look at it.", "شكرًا لك. سينظر الفريق في الأمر.", "Danke. Das Team sieht es sich an.", "Merci. L’équipe va regarder.", "Gracias. El equipo lo revisará.", "Спасибо. Команда рассмотрит.", "谢谢。团队会处理。"),
    slow: L("You have sent many reports. Please try again in an hour.", "أرسلت بلاغات كثيرة. يُرجى المحاولة بعد ساعة.", "Du hast viel gemeldet. Bitte versuch es in einer Stunde.", "Tu as envoyé beaucoup de signalements. Réessaie dans une heure.", "Has enviado muchas denuncias. Inténtalo en una hora.", "Вы отправили много жалоб. Попробуйте через час.", "你已提交多次举报，请一小时后再试。"),
    team: L("Only the team sees who wrote it.", "لا يرى كاتبه إلا الفريق.", "Nur das Team sieht, von wem es ist.", "Seule l’équipe voit l’auteur.", "Solo el equipo ve quién lo escribió.", "Автора видит только команда.", "只有团队能看到作者。"),
    history: L("History", "السجل", "Verlauf", "Historique", "Historial", "История", "历史记录"),
  },
  menus: [
    { type: "Message", name: L("Report message", "الإبلاغ عن الرسالة", "Nachricht melden", "Signaler le message", "Denunciar mensaje", "Пожаловаться", "举报消息"),
      run: (i, x) => (x.settings(i.guildId).log ? reasonForm(i, x, `report-form:${i.targetId}`) : x.reply(i, "setupFirst")) },
    { type: "User", permission: "ModerateMembers", name: L("Warn", "تحذير", "Verwarnen", "Avertir", "Advertir", "Предупредить", "警告"), run: (i, x) => reasonForm(i, x, `warn-form:${i.targetId}`) },
    { type: "User", permission: "ModerateMembers", name: L("History", "السجل", "Verlauf", "Historique", "Historial", "История", "历史记录"), run: (i, x) => x.list(i, "history", 0, i.targetId) },
  ],
  lists: {
    history(i, x, userId) {
      if (!i.memberPermissions.has(P.ModerateMembers) || !isId(userId ?? "")) return { title: "", lines: [x.say(i, "needPermission", { name: "ModerateMembers" })] };
      const list = x.q("SELECT * FROM cases WHERE guild_id = ? AND target_id = ? ORDER BY number DESC LIMIT 100").all(i.guildId, userId);
      return { size: 5, title: x.say(i, "history"), thumb: picture(x, userId), lines: list.map((c) => `${ICON[c.action]} **${x.say(i, "case", { number: c.number, action: x.say(i, c.action) })}**${c.minutes ? ` · ${TIMES[c.minutes]}` : ""} · ${stamp(c.at, "d")}\n${cut(clean(c.reason), 150)}\n-# <@${c.moderator_id}>`) };
    },
  },
  commands: {
    warn: {
      desc: L("Warn a member", "تحذير عضو", "Ein Mitglied verwarnen", "Avertir un membre", "Advertir a un miembro", "Предупредить участника", "警告成员"), permission: "ModerateMembers", options: [who, why],
      run: (i, x) => warn(i, x, i.options.getUser("member", true).id, i.options.getMember("member"), oneLine(i.options.getString("reason", true))),
    },
    timeout: {
      desc: L("Silence a member for a time", "إسكات عضو لمدة", "Ein Mitglied eine Zeit lang stummschalten", "Faire taire un membre un moment", "Silenciar a un miembro un tiempo", "Временно заглушить участника", "暂时禁言成员"), permission: "ModerateMembers",
      options: [who, o.integer("time", L("How long", "المدة", "Wie lange", "Combien de temps", "Cuánto tiempo", "Как долго", "多久"), { required: true, choices: TIMES }), why],
      run: (i, x) => {
        const minutes = i.options.getInteger("time", true);
        return Object.hasOwn(TIMES, minutes) ? askFromCommand(i, x, "timeout", minutes) : x.reply(i, "wentWrong");
      },
    },
    untimeout: {
      desc: L("End a timeout early", "إنهاء إسكات قبل موعده", "Einen Timeout vorzeitig beenden", "Mettre fin à une exclusion", "Terminar un silencio antes de tiempo", "Снять тайм-аут досрочно", "提前解除禁言"), permission: "ModerateMembers", options: [who, why],
      async run(i, x) {
        const id = i.options.getUser("member", true).id, reason = oneLine(i.options.getString("reason", true));
        await x.defer(i);
        const member = await fetchMember(i, id), no = refusal(i, member, id, "timeout");
        if (no) return x.reply(i, no);
        if (!(Date.parse(member.raw.timeout ?? 0) > Date.now())) return x.reply(i, "notSilent");
        await member.timeout(null, reason);
        await log(x, i, record(x, i, id, "untimeout", reason), id, "untimeout", reason);
        return x.reply(i, "done");
      },
    },
    kick: { desc: L("Remove a member from the server", "طرد عضو من السيرفر", "Ein Mitglied vom Server entfernen", "Retirer un membre du serveur", "Sacar a un miembro del servidor", "Убрать участника с сервера", "将成员移出服务器"), permission: "KickMembers", options: [who, why], run: (i, x) => askFromCommand(i, x, "kick") },
    ban: { desc: L("Ban a person", "حظر شخص", "Eine Person bannen", "Bannir une personne", "Banear a una persona", "Забанить человека", "封禁某人"), permission: "BanMembers", options: [who, why], run: (i, x) => askFromCommand(i, x, "ban") },
    tempban: {
      desc: L("Ban a person for a time", "حظر شخص لمدة", "Eine Person auf Zeit bannen", "Bannir une personne un moment", "Banear a una persona un tiempo", "Забанить человека на время", "临时封禁某人"), permission: "BanMembers",
      options: [who, o.integer("time", L("How long", "المدة", "Wie lange", "Combien de temps", "Cuánto tiempo", "Как долго", "多久"), { required: true, choices: TIMES }), why],
      run: (i, x) => { const minutes = i.options.getInteger("time", true); return Object.hasOwn(TIMES, minutes) ? askFromCommand(i, x, "ban", minutes) : x.reply(i, "wentWrong"); },
    },
    note: {
      desc: L("Write a note about a member that only the team sees", "كتابة ملاحظة عن عضو لا يراها إلا الفريق", "Eine Notiz zu einem Mitglied, die nur das Team sieht", "Une note sur un membre, visible par l’équipe seulement", "Una nota sobre un miembro que solo ve el equipo", "Заметка об участнике, видна только команде", "写一条仅团队可见的成员备注"), permission: "ModerateMembers", options: [who, why],
      async run(i, x) { const id = i.options.getUser("member", true).id, reason = oneLine(i.options.getString("reason", true)); await x.defer(i); await log(x, i, record(x, i, id, "note", reason), id, "note", reason); return x.reply(i, "done"); },
    },
    unban: {
      desc: L("Lift a ban", "رفع حظر", "Einen Bann aufheben", "Lever un bannissement", "Levantar un baneo", "Снять бан", "解除封禁"), permission: "BanMembers",
      options: [o.string("user-id", L("The person's user id", "معرّف الشخص", "Die Nutzer-ID der Person", "L’identifiant de la personne", "El identificador de la persona", "Идентификатор человека", "此人的用户 ID"), { required: true, min: 26, max: 26 }), why],
      async run(i, x) {
        const id = i.options.getString("user-id", true).toUpperCase();
        if (!isId(id)) return x.reply(i, "notBanned");
        const reason = oneLine(i.options.getString("reason", true));
        await x.defer(i);
        try {
          await i.guild.members.unban(id, reason);
        } catch (error) {
          if (isGone(error)) return x.reply(i, "notBanned");
          throw error;
        }
        x.q("DELETE FROM bans WHERE guild_id = ? AND target_id = ?").run(i.guildId, id);
        await log(x, i, record(x, i, id, "unban", reason), id, "unban", reason);
        return x.reply(i, "done");
      },
    },
    purge: {
      desc: L("Delete the last messages of this channel", "حذف آخر رسائل هذه القناة", "Die letzten Nachrichten dieses Kanals löschen", "Supprimer les derniers messages de ce salon", "Borrar los últimos mensajes de este canal", "Удалить последние сообщения канала", "删除此频道最近的消息"), permission: "ManageMessages",
      options: [o.integer("count", L("How many", "العدد", "Wie viele", "Combien", "Cuántos", "Сколько", "数量"), { required: true, min: 1, max: 100 })],
      async run(i, x) {
        const missing = ["ViewChannel", "ReadMessageHistory", "ManageMessages"].find((name) => !i.channel.permissionsFor(i.guild.members.me)?.has(P[name]));
        if (missing) return x.reply(i, "botNeeds", { name: missing });
        await x.defer(i);
        const deleted = await i.channel.bulkDelete(Math.min(100, Math.max(1, i.options.getInteger("count", true))), true);
        return x.reply(i, "purged", { count: deleted.size });
      },
    },
    history: {
      desc: L("The cases of a person", "حالات شخص", "Die Fälle einer Person", "Les dossiers d’une personne", "Los casos de una persona", "Случаи человека", "某人的记录"), permission: "ModerateMembers", options: [who],
      run: (i, x) => x.list(i, "history", 0, i.options.getUser("member", true).id),
    },
    lock: {
      desc: L("Close this channel for members, or open it again", "إغلاق هذه القناة أمام الأعضاء أو فتحها", "Diesen Kanal für Mitglieder sperren oder wieder öffnen", "Fermer ce salon aux membres ou le rouvrir", "Cerrar este canal a los miembros o reabrirlo", "Закрыть канал для участников или открыть", "对成员关闭或重新开放此频道"), permission: "ManageChannels",
      async run(i, x) {
        if (!i.guild.members.me.permissions.has(P.ManagePermissions)) return x.reply(i, "botNeeds", { name: "ManagePermissions" });
        const rule = i.channel.permissionOverwrites.cache.get(i.guildId), locked = rule?.deny.has(P.SendMessages);
        const note = x.q("SELECT allowed FROM locks WHERE guild_id = ? AND channel_id = ?").get(i.guildId, i.channelId);
        if (locked && !note) return x.reply(i, "closedAnyway"); // closed on purpose, like a channel for news: not for this bot to open
        await i.deferReply();
        await i.channel.permissionOverwrites.edit(i.guildId, { SendMessages: locked ? (note.allowed ? true : null) : false }, { type: 0, reason: `/lock ${i.user.id}` });
        if (locked) x.q("DELETE FROM locks WHERE guild_id = ? AND channel_id = ?").run(i.guildId, i.channelId);
        else x.q("INSERT OR REPLACE INTO locks VALUES (?, ?, ?)").run(i.guildId, i.channelId, Number(rule?.allow.has(P.SendMessages) ?? false));
        return i.editReply(x.card("", x.pub(i.guildId, locked ? "opened" : "locked", { user: `<@${i.user.id}>` })));
      },
    },
    slowmode: {
      desc: L("Seconds between two messages of a person", "الثواني بين رسالتين للشخص نفسه", "Sekunden zwischen zwei Nachrichten einer Person", "Secondes entre deux messages d’une personne", "Segundos entre dos mensajes de una persona", "Секунды между сообщениями одного человека", "同一人两条消息间隔的秒数"), permission: "ManageChannels",
      options: [o.integer("seconds", L("0 switches it off", "0 للإيقاف", "0 schaltet es aus", "0 désactive", "0 lo desactiva", "0 — выключить", "0 为关闭"), { required: true, min: 0, max: 21600 })],
      async run(i, x) {
        if (!i.channel.permissionsFor(i.guild.members.me)?.has(P.ManageChannels)) return x.reply(i, "botNeeds", { name: "ManageChannels" });
        await x.defer(i);
        await i.channel.setRateLimitPerUser(Math.min(21600, Math.max(0, i.options.getInteger("seconds", true))));
        return x.reply(i, "done");
      },
    },
    "case-delete": {
      desc: L("Remove a case for good", "حذف حالة نهائيًا", "Einen Fall endgültig entfernen", "Supprimer un dossier", "Eliminar un caso", "Удалить случай", "永久删除一条记录"), permission: "ManageGuild",
      options: [o.integer("number", L("Its number", "رقمها", "Seine Nummer", "Son numéro", "Su número", "Его номер", "编号"), { required: true, min: 1 })],
      run: (i, x) => x.reply(i, x.q("DELETE FROM cases WHERE guild_id = ? AND number = ?").run(i.guildId, i.options.getInteger("number", true)).changes ? "done" : "empty"),
    },
  },
  buttons: {
    "warn-form": { permission: "ModerateMembers", run: async (i, x, id, channelId) => (i.isModalSubmit() && isId(id) ? warn(i, x, id, await fetchMember(i, id), reasonOf(i), channelId) : x.reply(i, "gone")) },
    history: { permission: "ModerateMembers", run: (i, x, id) => (isId(id ?? "") ? x.list(i, "history", 0, id) : x.reply(i, "gone")) },
    async "report-form"(i, x, messageId) {
      const { log: channel } = x.settings(i.guildId);
      if (!i.isModalSubmit() || !channel || !isId(messageId)) return x.reply(i, "gone");
      if (x.q("SELECT COUNT(*) AS n FROM reports WHERE user_id = ? AND at > ?").get(i.user.id, Date.now() - 3_600_000).n >= REPORTS_PER_HOUR || (reporters.get(i.user.id) ?? []).filter((at) => at > Date.now() - 3_600_000).length >= REPORTS_PER_HOUR) return x.reply(i, "slow");
      await x.defer(i);
      const message = await i.channel.messages.fetch(messageId);
      const rep = x.q("INSERT INTO reports (guild_id, channel_id, message_id, target_id, user_id, reason, url, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *")
        .get(i.guildId, i.channelId, messageId, message.author.id, i.user.id, reasonOf(i), message.url, Date.now());
      if (!(await x.send(channel, reportCard(x, rep)))) { // the log channel is gone or closed for the bot
        x.q("DELETE FROM reports WHERE id = ?").run(rep.id);
        return x.reply(i, "setupFirst");
      }
      reporters.set(i.user.id, [...(reporters.get(i.user.id) ?? []), Date.now()].slice(-REPORTS_PER_HOUR));
      return x.reply(i, "reported");
    },
    async report(i, x, id, action) {
      const needed = { delete: "ManageMessages", warn: "ModerateMembers", timeout: "ModerateMembers", ban: "BanMembers", dismiss: "ModerateMembers" }[action];
      const rep = x.q("SELECT * FROM reports WHERE id = ? AND guild_id = ?").get(Number(id), i.guildId);
      if (!rep || !needed) return x.reply(i, "gone");
      // what counts for deleting is the channel of the message, not this one
      const may = action === "delete" ? i.guild.channels.cache.get(rep.channel_id)?.permissionsFor(i.member) ?? i.memberPermissions : i.memberPermissions;
      if (!may.has(P[needed])) return x.reply(i, "needPermission", { name: needed });
      if (action === "warn") return reasonForm(i, x, `warn-form:${rep.target_id}:${rep.channel_id}`);
      if (action === "timeout" || action === "ban") return ask(i, x, action, rep.target_id, await fetchMember(i, rep.target_id), rep.reason, action === "timeout" ? 60 : null);
      await i.deferUpdate();
      if (action === "delete") await x.client.messages.delete(rep.channel_id, rep.message_id).catch((error) => { if (!isGone(error)) throw error; });
      return i.editReply(reportCard(x, rep, x.pub(i.guildId, action === "delete" ? "handledDelete" : "handledDismiss", { user: `<@${i.user.id}>` })));
    },
    async do(i, x, id) {
      const p = x.q("SELECT * FROM pending WHERE id = ? AND guild_id = ?").get(Number(id), i.guildId);
      if (!p || Date.now() - p.at > 10 * 60_000) return x.reply(i, "gone");
      if (p.moderator_id !== i.user.id) return x.reply(i, "notYours");
      if (!i.memberPermissions.has(P[NEEDS[p.action]])) return x.reply(i, "needPermission", { name: NEEDS[p.action] });
      if (!x.q("DELETE FROM pending WHERE id = ?").run(p.id).changes) return x.reply(i, "gone");
      await i.deferUpdate();
      const member = await fetchMember(i, p.target_id);
      const no = refusal(i, member, p.target_id, p.action); // roles may have changed in between
      if (no) return x.reply(i, no);
      if (p.action === "ban" && !i.guild.members.me.permissions.has(P.BanMembers)) return x.reply(i, "botBelow");
      if (p.action === "timeout") await member.timeout(p.minutes * 60_000, p.reason);
      else if (p.action === "kick") await member.kick(p.reason);
      else {
        await i.guild.members.ban(p.target_id, { reason: p.reason });
        if (p.minutes) x.q("INSERT OR REPLACE INTO bans VALUES (?, ?, ?)").run(i.guildId, p.target_id, Date.now() + p.minutes * 60_000);
        else x.q("DELETE FROM bans WHERE guild_id = ? AND target_id = ?").run(i.guildId, p.target_id);
      }
      await log(x, i, record(x, i, p.target_id, p.action, p.reason, p.minutes), p.target_id, p.action, p.reason, p.minutes);
      return x.reply(i, "done");
    },
  },
  events: {
    /** Only the number of messages counts here. The bot does not read what they say. */
    async MessageCreate(x, message) {
      const { guild, author } = message, limit = guild && x.settings(guild.id).flood;
      if (!limit || message.system || author.bot || message.raw.webhook) return;
      const key = `${guild.id}:${author.id}`, now = Date.now(), times = (talk.get(key) ?? []).filter((t) => now - t < FLOOD_TIME);
      times.push(now);
      if (talk.size > 20_000) talk.clear();
      talk.set(key, times);
      if (times.length < limit) return;
      talk.delete(key);
      const member = await freshMember(guild, author.id);
      if (!member.moderatable || member.permissions.has(P.ManageMessages)) return;
      const reason = x.pub(guild.id, "flooded"), i = asBot(x, guild);
      await member.timeout(5 * 60_000, reason);
      await log(x, i, record(x, i, author.id, "timeout", reason, 5), author.id, "timeout", reason, 5);
    },
  },
  async tick(x) {
    for (const b of x.q("SELECT * FROM bans WHERE until <= ? LIMIT 20").all(Date.now())) {
      const guild = x.client.guilds.cache.get(b.guild_id);
      if (!guild) continue;
      const reason = x.pub(b.guild_id, "banOver"), i = asBot(x, guild);
      try {
        await guild.members.unban(b.target_id, reason);
      } catch (error) {
        if (!isGone(error)) { x.q("UPDATE bans SET until = ? WHERE guild_id = ? AND target_id = ?").run(Date.now() + 10 * 60_000, b.guild_id, b.target_id); x.log(error); continue; } // tried again later
      }
      x.q("DELETE FROM bans WHERE guild_id = ? AND target_id = ?").run(b.guild_id, b.target_id);
      await log(x, i, record(x, i, b.target_id, "unban", reason), b.target_id, "unban", reason);
    }
  },
  hourly(x) {
    for (const [person, times] of reporters) if (times.every((at) => at < Date.now() - 3_600_000)) reporters.delete(person);
    x.q("DELETE FROM reports WHERE at < ?").run(Date.now() - 90 * 86_400_000);
    x.q("DELETE FROM pending WHERE at < ?").run(Date.now() - 60 * 60_000);
    x.q("DELETE FROM cases WHERE at < ?").run(Date.now() - KEEP_DAYS * 86_400_000);
  },
};
