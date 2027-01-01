import { ButtonStyle, L, P, button, clean, cut, form, isGone, menu, o, oneLine, row } from "../../core/index.mjs";

const STATES = { open: "💡", planned: "🛠️", approved: "✅", declined: "❌" };
const PER_DAY = 5;
const state = {
  planned: L("Planned", "مخطط لها", "Geplant", "Prévue", "Planeada", "Запланировано", "计划中"),
  approved: L("Approved", "مقبولة", "Angenommen", "Acceptée", "Aprobada", "Принято", "已采纳"),
  declined: L("Declined", "مرفوضة", "Abgelehnt", "Refusée", "Rechazada", "Отклонено", "未采纳"),
};

function view(x, s) {
  const votes = (v) => x.q("SELECT COUNT(*) AS n FROM votes WHERE idea_id = ? AND vote = ?").get(s.id, v).n;
  const pub = (key, values) => x.pub(s.guild_id, key, values);
  const [up, down] = [votes(1), votes(-1)];
  const share = up + down ? Math.round((up / (up + down)) * 10) : 0;
  const bar = up + down ? `${"🟩".repeat(share)}${"🟥".repeat(10 - share)} ${Math.round((up / (up + down)) * 100)} %` : `-# ${pub("noVotes")}`;
  const closed = s.state === "approved" || s.state === "declined";
  return x.card(`${STATES[s.state]} ${pub("idea", { number: s.number })}`, `${s.text}\n\n${bar}`, [row(
    button(`vote:${s.id}:1`, String(up), ButtonStyle.Primary, "👍").setDisabled(closed), button(`vote:${s.id}:-1`, String(down), ButtonStyle.Danger, "👎").setDisabled(closed),
    button(`talk:${s.id}`, pub("talk"), ButtonStyle.Secondary, "💬"), button(`manage:${s.id}`, pub("manage"), ButtonStyle.Secondary, "⚙️"),
  )], {
    thumb: x.client.users.cache.get(s.user_id)?.displayAvatarURL(), color: { approved: 0xe0195f, declined: 0x6d718c, planned: 0xe0195f }[s.state],
    parts: [s.state === "open" ? "" : `**${pub(s.state)}**${s.answer ? `: ${s.answer}` : ""}`, `-# ${pub("from", { user: `<@${s.user_id}>` })}`],
  });
}
async function decide(i, x, s, decision, words) {
  const now = x.q("UPDATE ideas SET state = ?, answer = ? WHERE id = ? RETURNING *").get(decision, oneLine(words ?? "") || null, s.id);
  await x.client.channels.cache.get(now.channel_id)?.messages.edit(now.message_id, view(x, now)).catch((error) => { if (!isGone(error)) throw error; });
  return x.reply(i, "done");
}

const making = new Set(); // ideas whose thread is being made right now

export default {
  id: "ideas",
  name: L("Ideas", "الاقتراحات", "Ideen", "Idées", "Ideas", "Идеи", "建议箱"),
  color: 0xe0195f,
  about: L("Members suggest, everybody votes, the team decides", "يقترح الأعضاء ويصوّت الجميع ويقرر الفريق", "Mitglieder schlagen vor, alle stimmen ab, das Team entscheidet", "Les membres proposent, tous votent, l’équipe décide", "Los miembros proponen, todos votan y el equipo decide", "Участники предлагают, все голосуют, команда решает", "成员提议，大家投票，团队决定"),
  stores: L("Your ideas with your user id, and how you voted. Deleting removes your ideas from the channel too.", "اقتراحاتك مع معرّفك، وكيف صوّتّ. الحذف يزيل اقتراحاتك من القناة أيضًا.", "Deine Ideen mit deiner Nutzer-ID und wie du abgestimmt hast. Beim Löschen verschwinden deine Ideen auch aus dem Kanal.", "Tes idées avec ton identifiant, et tes votes. La suppression retire aussi tes idées du salon.", "Tus ideas con tu identificador y cómo has votado. Al borrar, tus ideas también desaparecen del canal.", "Ваши идеи с идентификатором и ваши голоса. При удалении идеи исчезнут и из канала.", "你的建议（含用户 ID）以及你的投票。删除时也会从频道移除你的建议。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "ReadMessageHistory", "CreatePublicThreads"],
  schema: `
    CREATE TABLE IF NOT EXISTS ideas (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, number INTEGER, channel_id TEXT, message_id TEXT, thread_id TEXT, user_id TEXT, text TEXT, state TEXT DEFAULT 'open', answer TEXT, at INTEGER);
    CREATE TABLE IF NOT EXISTS votes (idea_id INTEGER, guild_id TEXT, user_id TEXT, vote INTEGER, PRIMARY KEY (idea_id, user_id));`,
  settings: { channel: { type: "channel", desc: L("Where ideas are posted", "مكان نشر الاقتراحات", "Wo Ideen gepostet werden", "Où publier les idées", "Dónde se publican las ideas", "Где публиковать идеи", "发布建议的频道") } },
  texts: {
    ...state,
    idea: L("Idea {number}", "الاقتراح {number}", "Idee {number}", "Idée {number}", "Idea {number}", "Идея {number}", "建议 {number}"),
    from: L("from {user}", "من {user}", "von {user}", "de {user}", "de {user}", "от {user}", "来自 {user}"),
    noVotes: L("No votes yet", "لا أصوات بعد", "Noch keine Stimmen", "Pas encore de votes", "Aún sin votos", "Голосов пока нет", "暂无投票"),
    talk: L("Discuss", "ناقش", "Diskutieren", "Discuter", "Debatir", "Обсудить", "讨论"),
    manage: L("Decide", "القرار", "Entscheiden", "Décider", "Decidir", "Решение", "处理"),
    words: L("A few words about it", "بضع كلمات عنه", "Ein paar Worte dazu", "Quelques mots", "Unas palabras", "Несколько слов", "简短说明"),
    thread: L("The discussion is here: {channel}", "النقاش هنا: {channel}", "Hier wird diskutiert: {channel}", "La discussion est ici : {channel}", "El debate está aquí: {channel}", "Обсуждение здесь: {channel}", "讨论在此：{channel}"),
    form: L("Your idea", "اقتراحك", "Deine Idee", "Ton idée", "Tu idea", "Ваша идея", "你的建议"),
    field: L("What should change, and why?", "ماذا يجب أن يتغير ولماذا؟", "Was soll sich ändern, und warum?", "Que faut-il changer, et pourquoi ?", "¿Qué debería cambiar y por qué?", "Что изменить и почему?", "应该改变什么，为什么？"),
    hint: L("It is posted with your name.", "يُنشر مع اسمك.", "Sie wird mit deinem Namen gepostet.", "Elle est publiée avec ton nom.", "Se publica con tu nombre.", "Публикуется с вашим именем.", "将连同你的名字一起发布。"),
    thanks: L("Thank you. Your idea is in {channel}.", "شكرًا لك. اقتراحك في {channel}.", "Danke. Deine Idee ist in {channel}.", "Merci. Ton idée est dans {channel}.", "Gracias. Tu idea está en {channel}.", "Спасибо. Ваша идея в {channel}.", "谢谢。你的建议已发布在 {channel}。"),
    slow: L("You can send 5 ideas a day.", "يمكنك إرسال 5 اقتراحات يوميًا.", "Du kannst 5 Ideen am Tag senden.", "Tu peux envoyer 5 idées par jour.", "Puedes enviar 5 ideas al día.", "Можно отправить 5 идей в день.", "每天最多提交 5 条建议。"),
  },
  commands: {
    suggest: {
      desc: L("Suggest something for this server", "اقترح شيئًا لهذا السيرفر", "Etwas für diesen Server vorschlagen", "Proposer quelque chose pour ce serveur", "Proponer algo para este servidor", "Предложить что-то для сервера", "为此服务器提建议"),
      async run(i, x) {
        if (!x.settings(i.guildId).channel) return x.reply(i, "setupFirst");
        await i.showModal(form("idea", x.say(i, "form"), [{ id: "text", label: x.say(i, "field"), hint: x.say(i, "hint"), long: true, min: 10, max: 1500 }]));
      },
    },
    ideas: {
      desc: L("The best ideas so far", "أفضل الاقتراحات حتى الآن", "Die besten Ideen bisher", "Les meilleures idées", "Las mejores ideas", "Лучшие идеи", "目前最好的建议"),
      run: (i, x) => x.list(i, "best"),
    },
    "idea-answer": {
      desc: L("Decide about an idea", "البتّ في اقتراح", "Über eine Idee entscheiden", "Décider d’une idée", "Decidir sobre una idea", "Решить по идее", "对建议作出决定"), permission: "ManageMessages",
      options: [
        o.integer("number", L("The idea's number", "رقم الاقتراح", "Die Nummer der Idee", "Le numéro de l’idée", "El número de la idea", "Номер идеи", "建议编号"), { required: true, min: 1 }),
        o.string("decision", L("The decision", "القرار", "Die Entscheidung", "La décision", "La decisión", "Решение", "决定"), { required: true, choices: state }),
        o.string("answer", L("A few words about it", "بضع كلمات عنه", "Ein paar Worte dazu", "Quelques mots", "Unas palabras", "Несколько слов", "简短说明"), { max: 300 }),
      ],
      async run(i, x) {
        const decision = i.options.getString("decision", true);
        const s = x.q("SELECT * FROM ideas WHERE guild_id = ? AND number = ?").get(i.guildId, i.options.getInteger("number", true));
        if (!s || !Object.hasOwn(state, decision)) return x.reply(i, "empty");
        await x.defer(i);
        return decide(i, x, s, decision, i.options.getString("answer"));
      },
    },
  },
  lists: {
    best: (i, x) => ({
      title: `💡 ${x.words(i, x.bot.name)}`, size: 6,
      lines: x.q("SELECT s.*, (SELECT COALESCE(SUM(vote), 0) FROM votes WHERE idea_id = s.id) AS score FROM ideas s WHERE guild_id = ? AND message_id IS NOT NULL ORDER BY score DESC, id DESC LIMIT 100").all(i.guildId)
        .map((s) => `${STATES[s.state]} **${s.number}** · ${s.score > 0 ? "+" : ""}${s.score} · ${cut(oneLine(s.text), 110)}`),
    }),
  },
  buttons: {
    /** One thread per idea, made by the first person who wants to talk */
    async talk(i, x, id) {
      const s = x.q("SELECT * FROM ideas WHERE id = ? AND guild_id = ?").get(Number(id), i.guildId);
      if (!s) return x.reply(i, "gone");
      if (s.thread_id) return x.reply(i, "thread", { channel: `<#${s.thread_id}>` });
      if (!i.channel.permissionsFor(i.guild.members.me)?.has(P.CreatePublicThreads)) return x.reply(i, "botNeeds", { name: "CreatePublicThreads" });
      if (making.has(s.id)) return x.reply(i, "gone");
      making.add(s.id);
      try {
        await x.defer(i);
        const thread = await i.channel.threads.create({ name: cut(`${s.number}: ${oneLine(s.text)}`, 90), startMessage: s.message_id });
        x.q("UPDATE ideas SET thread_id = ? WHERE id = ?").run(thread.id, s.id);
        return await x.reply(i, "thread", { channel: `<#${thread.id}>` });
      } finally {
        making.delete(s.id);
      }
    },
    manage: { permission: "ManageMessages", run: (i, x, id) => x.answer(i, x.card(`⚙️ ${x.say(i, "manage")}`, "", [row(menu(`decide:${Number(id)}`, x.say(i, "pick"), Object.entries(state).map(([value, name]) => ({ value, label: x.words(i, name), emoji: STATES[value] }))))])) },
    decide: {
      permission: "ManageMessages", run: (i, x, id) => (Object.hasOwn(state, i.values?.[0] ?? "")
        ? i.showModal(form(`decided:${Number(id)}:${i.values[0]}`, x.words(i, state[i.values[0]]), [{ id: "words", label: x.say(i, "words"), long: true, max: 300, optional: true }])) : x.reply(i, "gone")),
    },
    decided: {
      permission: "ManageMessages", async run(i, x, id, decision) {
        const s = x.q("SELECT * FROM ideas WHERE id = ? AND guild_id = ?").get(Number(id), i.guildId);
        if (!s || !i.isModalSubmit() || !Object.hasOwn(state, decision ?? "")) return x.reply(i, "gone");
        await x.defer(i);
        return decide(i, x, s, decision, i.fields.getTextInputValue("words"));
      },
    },
    async idea(i, x) {
      if (!i.isModalSubmit()) return;
      const { channel } = x.settings(i.guildId);
      if (!channel) return x.reply(i, "setupFirst");
      const text = cut(clean(i.fields.getTextInputValue("text")), 1600);
      const since = Date.now() - 86_400_000;
      if (x.q("SELECT COUNT(*) AS n FROM ideas WHERE guild_id = ? AND user_id = ? AND at > ?").get(i.guildId, i.user.id, since).n >= PER_DAY) return x.reply(i, "slow");
      const s = x.q(`INSERT INTO ideas (guild_id, number, channel_id, user_id, text, at)
        VALUES (?1, (SELECT COALESCE(MAX(number), 0) + 1 FROM ideas WHERE guild_id = ?1), ?2, ?3, ?4, ?5) RETURNING *`).get(i.guildId, channel, i.user.id, text, Date.now());
      try {
        await x.defer(i);
        const message = await x.send(channel, view(x, s));
        if (!message) throw new Error("the channel for ideas is gone");
        x.q("UPDATE ideas SET message_id = ? WHERE id = ?").run(message.id, s.id);
      } catch (error) {
        x.q("DELETE FROM ideas WHERE id = ?").run(s.id);
        throw error;
      }
      return x.reply(i, "thanks", { channel: `<#${channel}>` });
    },
    async vote(i, x, id, vote) {
      const s = x.q("SELECT * FROM ideas WHERE id = ? AND guild_id = ?").get(Number(id), i.guildId);
      if (!s || !["1", "-1"].includes(vote)) return x.reply(i, "gone");
      if (s.state === "approved" || s.state === "declined") return x.reply(i, s.state);
      // the same button again takes the vote back
      if (!x.q("DELETE FROM votes WHERE idea_id = ? AND user_id = ? AND vote = ?").run(s.id, i.user.id, Number(vote)).changes)
        x.q("INSERT INTO votes VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET vote = excluded.vote").run(s.id, i.guildId, i.user.id, Number(vote));
      const { components } = view(x, s);
      return i.update({ components });
    },
  },
  events: {
    ThreadDelete: (x, thread) => x.q("UPDATE ideas SET thread_id = NULL WHERE thread_id = ?").run(thread.id),
    ChannelDelete: (x, channel) => x.q("UPDATE ideas SET thread_id = NULL WHERE thread_id = ?").run(channel.id),
  },
  async forget(x, userId) {
    for (const s of x.q("SELECT * FROM ideas WHERE user_id = ?").all(userId)) {
      if (s.thread_id) await x.client.channels.cache.get(s.thread_id)?.setName(String(s.number)).catch(x.log); // its name held words of the idea
      // A channel that is closed for the bot must not stop the deleting everywhere else
      if (s.message_id) await x.client.messages.delete(s.channel_id, s.message_id).catch((error) => isGone(error) || x.log(error));
      x.q("DELETE FROM votes WHERE idea_id = ?").run(s.id);
    }
  },
};
