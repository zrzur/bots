import { L, P, clean, cut, isGone, link, row } from "../../core/index.mjs";
import { stamp } from "../../core/time.mjs";

const STAR = "⭐";
const KEEP_DAYS = 365;
const waiting = new Map(); // message id → channel id: many stars, one piece of work

/** Only what every member can read may be shown in another channel */
const isPublic = (channel) => !!channel?.guild && !channel.nsfw && !channel.raw?.nsfw && !!channel.permissionsFor(channel.guild.roles.everyone)?.has(P.ViewChannel);

function view(x, guildId, message, count) {
  const words = cut(clean(message.content ?? ""), 1200), files = message.raw.attachments?.length ?? 0;
  return x.card(`⭐ ${count}`, `${words}${files ? `${words ? "\n\n" : ""}🖼️ ${files}` : ""}` || x.pub(guildId, "look"), [row(link(x.pub(guildId, "see"), message.url, "🔗"))], { thumb: message.author.displayAvatarURL(), parts: [`-# <@${message.author.id}> · <#${message.channelId}> · ${stamp(message.createdTimestamp, "d")}`] });
}
async function look(x, messageId, channelId) {
  const source = x.client.channels.cache.get(channelId), guild = source?.guild;
  if (!guild) return;
  const { channel, count: needed } = x.settings(guild.id), old = x.q("SELECT * FROM starred WHERE message_id = ?").get(messageId);
  if (!channel || channelId === channel || !isPublic(source)) return;
  const message = await source.messages.fetch({ message: messageId, force: true });
  if (message.author.bot || message.raw.webhook) return;
  const count = (message.raw.reactions?.[STAR] ?? []).filter((id) => id !== message.author.id).length; // nobody stars themselves
  if (old) {
    if (old.count === count) return;
    x.q("UPDATE starred SET count = ? WHERE message_id = ?").run(count, messageId);
    return x.client.channels.cache.get(old.post_channel)?.messages.edit(old.post_id, view(x, guild.id, message, count)).catch((error) => { if (!isGone(error)) throw error; });
  }
  if (count < needed || Date.now() - message.createdTimestamp > KEEP_DAYS * 86_400_000) return; // what was on the board a year ago does not come back
  const post = await x.send(channel, view(x, guild.id, message, count));
  if (post) x.q("INSERT OR IGNORE INTO starred VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(guild.id, messageId, channelId, message.author.id, channel, post.id, count, Date.now());
}
async function remove(x, messageId) {
  const old = x.q("DELETE FROM starred WHERE message_id = ? RETURNING *").get(messageId);
  if (old) await x.client.messages.delete(old.post_channel, old.post_id).catch((error) => isGone(error) || x.log(error));
}
const noted = (x, reaction) => { if (reaction.emoji.name === STAR && reaction.message.guild) waiting.set(reaction.message.id, reaction.message.channelId); };

export default {
  id: "stars",
  name: L("Star Board", "لوحة النجوم", "Sternenwand", "Mur des étoiles", "Muro de estrellas", "Доска звёзд", "星标墙"),
  color: 0xe0195f,
  about: L("Collects the best messages: enough ⭐ and a message is shown on the board", "يجمع أفضل الرسائل: عدد كافٍ من ⭐ فتظهر الرسالة في اللوحة", "Sammelt die besten Nachrichten: genug ⭐, und sie kommt an die Wand", "Réunit les meilleurs messages : assez de ⭐ et il est affiché", "Reúne los mejores mensajes: con suficientes ⭐ salen en el muro", "Собирает лучшие сообщения: достаточно ⭐ — и оно на доске", "收集最佳消息：获得足够的 ⭐ 即可上墙"),
  stores: L("For each message on the board: its id, the user id of its author, the number of stars and the time. Not the text. Deleting removes your messages from the board.", "لكل رسالة في اللوحة: معرّفها ومعرّف كاتبها وعدد النجوم والوقت. لا يُحفظ النص. الحذف يزيل رسائلك من اللوحة.", "Für jede Nachricht an der Wand: ihre ID, die Nutzer-ID des Autors, die Zahl der Sterne und die Zeit. Nicht den Text. Löschen nimmt deine Nachrichten von der Wand.", "Pour chaque message affiché : son identifiant, celui de son auteur, le nombre d’étoiles et l’heure. Pas le texte. Supprimer retire tes messages du mur.", "De cada mensaje del muro: su identificador, el de su autor, las estrellas y la hora. No el texto. Borrar quita tus mensajes del muro.", "Для каждого сообщения на доске: его идентификатор, идентификатор автора, число звёзд и время. Не текст. Удаление убирает ваши сообщения с доски.", "墙上每条消息的 ID、作者用户 ID、星数和时间，不保存文字。删除后你的消息会从墙上移除。"),
  intents: ["Guilds", "GuildMessages", "GuildMessageReactions"],
  permissions: ["ViewChannel", "SendMessages", "ReadMessageHistory"],
  schema: "CREATE TABLE IF NOT EXISTS starred (guild_id TEXT, message_id TEXT PRIMARY KEY, channel_id TEXT, user_id TEXT, post_channel TEXT, post_id TEXT, count INTEGER, at INTEGER);",
  settings: {
    channel: { type: "channel", desc: L("The channel of the board", "قناة اللوحة", "Der Kanal der Wand", "Le salon du mur", "El canal del muro", "Канал доски", "星标墙频道") },
    count: { type: "integer", default: 3, min: 1, max: 100, desc: L("How many stars a message needs", "عدد النجوم المطلوب للرسالة", "Wie viele Sterne eine Nachricht braucht", "Combien d’étoiles il faut", "Cuántas estrellas hacen falta", "Сколько звёзд нужно", "上墙所需星数") },
  },
  texts: {
    see: L("See message", "عرض الرسالة", "Nachricht ansehen", "Voir le message", "Ver mensaje", "К сообщению", "查看消息"),
    look: L("Have a look at this message.", "ألقِ نظرة على هذه الرسالة.", "Schau dir diese Nachricht an.", "Regarde ce message.", "Mira este mensaje.", "Посмотрите это сообщение.", "看看这条消息。"),
    best: L("The best messages", "أفضل الرسائل", "Die besten Nachrichten", "Les meilleurs messages", "Los mejores mensajes", "Лучшие сообщения", "最佳消息"),
    how: L("React to a message with ⭐. {count} stars bring it to {channel}.", "تفاعل مع رسالة بـ ⭐. ‏{count} نجوم تنقلها إلى {channel}.", "Reagiere auf eine Nachricht mit ⭐. {count} Sterne bringen sie nach {channel}.", "Réagis avec ⭐. {count} étoiles l’envoient dans {channel}.", "Reacciona a un mensaje con ⭐. Con {count} estrellas va a {channel}.", "Поставьте ⭐. Звёзд для {channel}: {count}.", "用 ⭐ 回应消息。{count} 颗星即可进入 {channel}。"),
  },
  commands: {
    best: {
      desc: L("The messages with the most stars", "الرسائل ذات النجوم الأكثر", "Die Nachrichten mit den meisten Sternen", "Les messages avec le plus d’étoiles", "Los mensajes con más estrellas", "Сообщения с наибольшим числом звёзд", "星数最多的消息"),
      run(i, x) { const { channel, count } = x.settings(i.guildId); return !channel ? x.reply(i, "setupFirst") : x.q("SELECT 1 FROM starred WHERE guild_id = ?").get(i.guildId) ? x.list(i, "best") : x.reply(i, "how", { count, channel: `<#${channel}>` }); },
    },
  },
  lists: { best: (i, x) => ({ title: `⭐ ${x.say(i, "best")}`, lines: x.q("SELECT * FROM starred WHERE guild_id = ? ORDER BY count DESC, at LIMIT 100").all(i.guildId).map((s, n) => `${["🥇", "🥈", "🥉"][n] ?? `**${n + 1}.**`} ⭐ **${s.count}** · <@${s.user_id}> · <#${s.channel_id}> · ${stamp(s.at, "d")}`) }) },
  events: {
    MessageReactionAdd: noted, MessageReactionRemove: noted,
    MessageDelete: (x, message) => remove(x, message.id),
    async MessageBulkDelete(x, messages) { for (const id of messages.keys()) await remove(x, id); },
    MessageReactionRemoveAll(x, message) { if (message.guild) waiting.set(message.id, message.channelId); },
  },
  async forget(x, userId) { for (const s of x.q("SELECT message_id FROM starred WHERE user_id = ?").all(userId)) await remove(x, s.message_id); },
  async tick(x) {
    for (const [messageId, channelId] of [...waiting].slice(0, 15)) { waiting.delete(messageId); await look(x, messageId, channelId).catch((error) => isGone(error) || x.log(error)); }
  },
  hourly: (x) => x.q("DELETE FROM starred WHERE at < ?").run(Date.now() - KEEP_DAYS * 86_400_000),
};
