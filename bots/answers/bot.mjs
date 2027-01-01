import { L, clean, cut, form, menu, o, oneLine, plain, row } from "../../core/index.mjs";

const MAX = 100;
const keyOf = (name) => oneLine(name).toLowerCase().replaceAll(":", " ").trim();
const find = (typed, i, x) => (i.guild ? x.q("SELECT name FROM answers WHERE guild_id = ? AND instr(name, ?) ORDER BY uses DESC LIMIT 25").all(i.guildId, keyOf(typed)).map((a) => ({ name: a.name, value: a.name })) : []);
const name = (extra) => o.string("name", L("The question or keyword", "السؤال أو الكلمة المفتاحية", "Die Frage oder das Stichwort", "La question ou le mot-clé", "La pregunta o palabra clave", "Вопрос или ключевое слово", "问题或关键词"), { required: true, min: 1, max: 60, ...extra });

const byUse = (x, guildId, limit) => x.q("SELECT * FROM answers WHERE guild_id = ? ORDER BY uses DESC, name LIMIT ?").all(guildId, limit);
/** A name for the custom id of a form. 60 letters can be up to 240 bytes, so the form finds its name here. */
const editor = (i, x, key, text) => {
  const { lastInsertRowid } = x.q("INSERT INTO drafts (guild_id, name, at) VALUES (?, ?, ?)").run(i.guildId, key, Date.now());
  return i.showModal(form(`write:${lastInsertRowid}`, x.say(i, "form"), [
    { id: "name", label: x.say(i, "name"), max: 60, value: key || undefined }, { id: "text", label: x.say(i, "form"), long: true, max: 1800, value: text }]));
};
function panel(x, guildId) {
  const list = byUse(x, guildId, 25);
  return x.card(`❓ ${x.pub(guildId, "panel")}`, x.pub(guildId, "panelText"), [row(menu("faq", x.pub(guildId, "pickOne"), list.map((a) => ({ label: a.name, value: a.name, description: cut(oneLine(a.text), 90) }))))]);
}

/** The posted menu follows every change. Without answers it goes away: an empty menu can't be shown. */
async function renew(x, guildId) {
  const old = x.q("SELECT * FROM panels WHERE guild_id = ?").get(guildId);
  if (!old) return;
  if (byUse(x, guildId, 1).length) await x.client.channels.cache.get(old.channel_id)?.messages.edit(old.message_id, panel(x, guildId)).catch((error) => isGone(error) || x.log(error));
  else {
    x.q("DELETE FROM panels WHERE guild_id = ?").run(guildId);
    await x.client.messages.delete(old.channel_id, old.message_id).catch((error) => isGone(error) || x.log(error));
  }
}

export default {
  id: "answers",
  name: L("Answers", "الأجوبة", "Antworten", "Réponses", "Respuestas", "Ответы", "问答"),
  color: 0xe0195f,
  about: L("Ready answers to questions that come again and again", "أجوبة جاهزة للأسئلة المتكررة", "Fertige Antworten auf Fragen, die immer wieder kommen", "Réponses prêtes aux questions fréquentes", "Respuestas listas para preguntas frecuentes", "Готовые ответы на частые вопросы", "常见问题的现成答案"),
  stores: L("Nothing about you. Only the answers of a server and how often each was used.", "لا شيء عنك. فقط أجوبة السيرفر وعدد مرات استخدامها.", "Nichts über dich. Nur die Antworten eines Servers und wie oft sie benutzt wurden.", "Rien sur toi. Seulement les réponses d’un serveur et leur nombre d’utilisations.", "Nada sobre ti. Solo las respuestas del servidor y cuántas veces se usaron.", "О вас — ничего. Только ответы сервера и частота их использования.", "不保存你的任何信息。仅保存服务器的答案及使用次数。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages"],
  schema: "CREATE TABLE IF NOT EXISTS answers (guild_id TEXT, name TEXT, text TEXT, uses INTEGER DEFAULT 0, PRIMARY KEY (guild_id, name)); CREATE TABLE IF NOT EXISTS drafts (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, name TEXT, at INTEGER); CREATE TABLE IF NOT EXISTS panels (guild_id TEXT PRIMARY KEY, channel_id TEXT, message_id TEXT);",
  texts: {
    taken: L("There is already an answer called “{name}”. Change it with `/answer-edit write`, or choose another name.", "يوجد جواب باسم «{name}». عدّله عبر `/answer-edit write` أو اختر اسمًا آخر.", "Es gibt schon eine Antwort „{name}“. Ändere sie mit `/answer-edit write` oder nimm einen anderen Namen.", "Il y a déjà une réponse « {name} ». Modifie-la avec `/answer-edit write` ou choisis un autre nom.", "Ya hay una respuesta «{name}». Cámbiala con `/answer-edit write` o elige otro nombre.", "Ответ «{name}» уже есть. Измените его через `/answer-edit write` или выберите другое название.", "已有名为“{name}”的答案。请用 `/answer-edit write` 修改，或换个名称。"),
    form: L("The answer", "الجواب", "Die Antwort", "La réponse", "La respuesta", "Ответ", "答案"),
    name: L("The question", "السؤال", "Die Frage", "La question", "La pregunta", "Вопрос", "问题"),
    panel: L("Questions and answers", "أسئلة وأجوبة", "Fragen und Antworten", "Questions et réponses", "Preguntas y respuestas", "Вопросы и ответы", "常见问答"),
    panelText: L("Choose a question. Only you see the answer.", "اختر سؤالًا. لا يرى الجواب سواك.", "Wähle eine Frage. Nur du siehst die Antwort.", "Choisis une question. Toi seul vois la réponse.", "Elige una pregunta. Solo tú ves la respuesta.", "Выберите вопрос. Ответ увидите только вы.", "选择一个问题。答案仅你可见。"),
    pickOne: L("Choose a question", "اختر سؤالًا", "Frage wählen", "Choisir une question", "Elegir una pregunta", "Выбрать вопрос", "选择问题"),
    noText: L("I can't read the text of this message. Use `/answer-edit write` instead.", "لا أستطيع قراءة نص هذه الرسالة. استخدم `/answer-edit write` بدلًا من ذلك.", "Den Text dieser Nachricht kann ich nicht lesen. Nimm `/answer-edit write`.", "Je ne peux pas lire ce message. Utilise `/answer-edit write`.", "No puedo leer este mensaje. Usa `/answer-edit write`.", "Я не могу прочитать это сообщение. Используйте `/answer-edit write`.", "我无法读取此消息的文字，请改用 `/answer-edit write`。"),
    list: L("Answers", "الأجوبة", "Antworten", "Réponses", "Respuestas", "Ответы", "答案"),
  },
  commands: {
    answer: {
      desc: L("Post a ready answer", "نشر جواب جاهز", "Eine fertige Antwort posten", "Publier une réponse prête", "Publicar una respuesta lista", "Отправить готовый ответ", "发送现成答案"),
      options: [name({ find }), o.user("for", L("For whom", "لمن", "Für wen", "Pour qui", "Para quién", "Для кого", "给谁")), o.boolean("private", L("Only you see it", "تراه أنت وحدك", "Nur du siehst es", "Toi seul le vois", "Solo tú lo ves", "Видно только вам", "仅你可见"))],
      run(i, x) {
        const a = x.q("UPDATE answers SET uses = uses + 1 WHERE guild_id = ? AND name = ? RETURNING *").get(i.guildId, keyOf(i.options.getString("name", true)));
        if (!a) return x.reply(i, "empty");
        const person = i.options.getUser("for");
        const card = x.card(plain(a.name), a.text);
        return i.options.getBoolean("private") ? x.answer(i, card) : x.publish(i, person ? { ...card, content: `<@${person.id}>` } : card);
      },
    },
    "answer-list": {
      desc: L("All answers of this server", "كل أجوبة هذا السيرفر", "Alle Antworten dieses Servers", "Toutes les réponses de ce serveur", "Todas las respuestas del servidor", "Все ответы сервера", "此服务器的所有答案"),
      run: (i, x) => x.list(i, "all"),
    },
    "answer-edit": {
      desc: L("Write and delete answers", "كتابة الأجوبة وحذفها", "Antworten schreiben und löschen", "Écrire et supprimer des réponses", "Escribir y borrar respuestas", "Писать и удалять ответы", "编写和删除答案"), permission: "ManageMessages",
      subs: {
        write: {
          desc: L("Write or change an answer", "كتابة جواب أو تعديله", "Eine Antwort schreiben oder ändern", "Écrire ou modifier une réponse", "Escribir o cambiar una respuesta", "Написать или изменить ответ", "编写或修改答案"), options: [name({ find })],
          async run(i, x) {
            const key = cut(keyOf(i.options.getString("name", true)), 60);
            if (!key) return x.reply(i, "wentWrong");
            const now = x.q("SELECT text FROM answers WHERE guild_id = ? AND name = ?").get(i.guildId, key);
            if (!now && x.q("SELECT COUNT(*) AS n FROM answers WHERE guild_id = ?").get(i.guildId).n >= MAX) return x.reply(i, "tooMany", { max: MAX });
            await editor(i, x, key, now?.text);
          },
        },
        panel: {
          desc: L("Post a menu with the 25 most used questions", "نشر قائمة بأكثر 25 سؤالًا استخدامًا", "Ein Menü mit den 25 häufigsten Fragen posten", "Publier un menu des 25 questions les plus utilisées", "Publicar un menú con las 25 preguntas más usadas", "Разместить меню с 25 частыми вопросами", "发布包含 25 个常用问题的菜单"),
          async run(i, x) {
            const problem = x.channelProblem(i, i.channelId);
            if (problem) return x.reply(i, ...problem);
            if (!byUse(x, i.guildId, 1).length) return x.reply(i, "empty");
            await x.defer(i);
            const old = x.q("SELECT * FROM panels WHERE guild_id = ?").get(i.guildId);
            const message = await x.send(i.channelId, panel(x, i.guildId));
            x.q("INSERT OR REPLACE INTO panels VALUES (?, ?, ?)").run(i.guildId, i.channelId, message.id);
            if (old) await x.client.messages.delete(old.channel_id, old.message_id).catch(() => {});
            return x.reply(i, "done");
          },
        },
        delete: { desc: L("Delete an answer", "حذف جواب", "Eine Antwort löschen", "Supprimer une réponse", "Borrar una respuesta", "Удалить ответ", "删除答案"), options: [name({ find })], 
          async run(i, x) {
            if (!x.q("DELETE FROM answers WHERE guild_id = ? AND name = ?").run(i.guildId, keyOf(i.options.getString("name", true))).changes) return x.reply(i, "empty");
            await x.reply(i, "done");
            await renew(x, i.guildId);
          } },
      },
    },
  },
  menus: [{
    type: "Message", permission: "ManageMessages", name: L("Save as answer", "حفظ كجواب", "Als Antwort speichern", "Enregistrer comme réponse", "Guardar como respuesta", "Сохранить как ответ", "保存为答案"),
    run(i, x) { const text = clean(i.targetMessage?.content ?? ""); return text ? editor(i, x, "", text) : x.reply(i, "noText"); },
  }],
  lists: {
    all: (i, x) => ({ title: `❓ ${x.say(i, "list")}`, size: 12, lines: x.q("SELECT * FROM answers WHERE guild_id = ? ORDER BY name").all(i.guildId).map((a) => `**${plain(a.name)}**\n-# ${cut(oneLine(a.text), 90)}`) }),
  },
  buttons: {
    faq(i, x) {
      const a = x.q("UPDATE answers SET uses = uses + 1 WHERE guild_id = ? AND name = ? RETURNING *").get(i.guildId, i.values?.[0] ?? "");
      return a ? x.answer(i, x.card(`❓ ${plain(a.name)}`, a.text)) : x.reply(i, "gone");
    },
    write: {
      permission: "ManageMessages",
      async run(i, x, id) {
        if (!i.isModalSubmit()) return;
        const draft = x.q("DELETE FROM drafts WHERE id = ? AND guild_id = ? RETURNING *").get(Number(id), i.guildId);
        const key = cut(keyOf(i.fields.getTextInputValue("name")), 60);
        const text = clean(i.fields.getTextInputValue("text"));
        if (!draft || !key || !text) return x.reply(i, "wentWrong");
        const there = x.q("SELECT 1 FROM answers WHERE guild_id = ? AND name = ?").get(i.guildId, key);
        if (there && key !== draft.name) return x.reply(i, "taken", { name: plain(key) });
        if (!there && !draft.name && x.q("SELECT COUNT(*) AS n FROM answers WHERE guild_id = ?").get(i.guildId).n >= MAX) return x.reply(i, "tooMany", { max: MAX });
        x.atomic(() => {
          if (draft.name && draft.name !== key) x.q("DELETE FROM answers WHERE guild_id = ? AND name = ?").run(i.guildId, draft.name); // it was renamed
          x.q("INSERT INTO answers (guild_id, name, text) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET text = excluded.text").run(i.guildId, key, cut(text, 2000));
        });
        await x.answer(i, x.card(`✅ ${plain(key)}`, text));
        await renew(x, i.guildId);
      },
    },
  },
  hourly: (x) => x.q("DELETE FROM drafts WHERE at < ?").run(Date.now() - 3_600_000),
};
