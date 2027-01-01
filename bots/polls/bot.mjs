import { ButtonStyle, L, P, button, clean, cut, form, isGone, o, oneLine, plain, rows } from "../../core/index.mjs";
import { chart } from "../../core/image.mjs";
import { stamp } from "../../core/time.mjs";

const TIMES = { 10: "10 min", 60: "1 h", 360: "6 h", 1440: "1 d", 4320: "3 d", 10080: "7 d", 20160: "14 d" };
const MAX_RUNNING = 20;
const KEEP_DAYS = 90;
const changed = new Set(); // polls whose numbers on the message are old
const number = o.integer("number", L("Its number", "رقمه", "Seine Nummer", "Son numéro", "Su número", "Его номер", "编号"), { required: true, min: 1 });

/** Votes per answer, and how many people voted */
function count(x, poll) {
  const options = JSON.parse(poll.options), votes = options.map(() => 0);
  for (const r of x.q("SELECT choice, COUNT(*) AS n FROM ballots WHERE poll_id = ? GROUP BY choice").all(poll.id)) if (r.choice in votes) votes[r.choice] = r.n;
  const people = x.q("SELECT COUNT(DISTINCT user_id) AS n FROM ballots WHERE poll_id = ?").get(poll.id).n;
  return { options, votes, people, most: Math.max(...votes) };
}
function view(x, poll, over = poll.status === "ended") {
  const pub = (key, values) => x.pub(poll.guild_id, key, values), { options, votes, people, most } = count(x, poll);
  const lines = options.map((raw, n) => {
    const text = plain(raw);
    if (poll.secret && !over) return `**${n + 1}.** ${text}`;
    const share = people ? votes[n] / people : 0, full = Math.round(share * 8);
    return `${over && most && votes[n] === most ? "🏆 " : ""}**${n + 1}.** ${text}\n${"🟩".repeat(full)}${"⬜".repeat(8 - full)} ${Math.round(share * 100)} % · ${votes[n]}`;
  });
  const about = [pub("people", { count: people }), poll.multi ? pub("several") : pub("single"), poll.secret && !over ? pub("secret") : ""].filter(Boolean).join(" · ");
  return x.card(`📊 ${plain(poll.question)}`, lines.join("\n"), over ? [] : rows(options.map((text, n) => button(`vote:${poll.id}:${n}`, `${n + 1}. ${text}`))), {
    parts: [`⏰ ${pub(over ? "ended" : "ends", { when: stamp(poll.ends_at) })}\n-# ${about} · #${poll.id}`], color: over ? 0x6d718c : undefined,
  });
}
async function finish(x, poll) {
  if (!x.q("UPDATE polls SET status = 'ended', ends_at = MIN(ends_at, ?) WHERE id = ? AND status = 'running'").run(Date.now(), poll.id).changes) return;
  const now = x.q("SELECT * FROM polls WHERE id = ?").get(poll.id), channel = x.client.channels.cache.get(now.channel_id), { options, votes, people, most } = count(x, now);
  await channel?.messages.edit(now.message_id, view(x, now)).catch((error) => isGone(error) || x.log(error));
  if (!people) return x.send(now.channel_id, x.pub(now.guild_id, "nobody", { question: plain(now.question) }));
  const best = options.filter((_, n) => votes[n] === most).map(plain).join(" · "), text = x.pub(now.guild_id, "result", { question: plain(now.question), best });
  if (!channel?.permissionsFor?.(channel.guild.members.me)?.has(P.AttachFiles)) return x.send(now.channel_id, text);
  return x.sendWithPicture(now.channel_id, text, () => chart({ title: now.question, line: x.pub(now.guild_id, "people", { count: people }), rtl: x.settings(now.guild_id).language === "ar", rows: options.map((name, n) => ({ name, share: votes[n] / people, best: votes[n] === most })) }), "poll.png");
}
const mine = (i, x) => {
  const poll = x.q("SELECT * FROM polls WHERE id = ? AND guild_id = ? AND status = 'running'").get(i.options.getInteger("number", true), i.guildId);
  return poll && (poll.user_id === i.user.id || i.memberPermissions.has(P.ManageMessages)) ? poll : null;
};

export default {
  id: "polls",
  name: L("Polls", "الاستطلاعات", "Umfragen", "Sondages", "Encuestas", "Опросы", "投票"),
  color: 0xe0195f,
  about: L("Polls with up to ten answers, live results and a picture at the end", "استطلاعات بعشر إجابات ونتائج حية وصورة في النهاية", "Umfragen mit bis zu zehn Antworten, Live-Ergebnis und Bild am Ende", "Sondages avec dix réponses, résultats en direct et image finale", "Encuestas con diez respuestas, resultados en vivo e imagen final", "Опросы до десяти ответов, живой результат и картинка в конце", "最多十个选项、实时结果和结果图"),
  stores: L("Your polls and how you voted, with your user id. Nobody is shown who voted for what. It is deleted 90 days after the end.", "استطلاعاتك وكيف صوّتّ مع معرّفك. لا يُعرض لأحد من صوّت لماذا. يُحذف ذلك بعد 90 يومًا من الانتهاء.", "Deine Umfragen und wie du abgestimmt hast, mit deiner Nutzer-ID. Niemand sieht, wer wofür gestimmt hat. Gelöscht 90 Tage nach dem Ende.", "Tes sondages et tes votes, avec ton identifiant. Personne ne voit qui a voté quoi. Supprimé 90 jours après la fin.", "Tus encuestas y tus votos, con tu identificador. Nadie ve quién votó qué. Se borra 90 días después del final.", "Ваши опросы и голоса с вашим идентификатором. Никто не видит, кто как голосовал. Удаляется через 90 дней после конца.", "你发起的投票和你的选择（附用户 ID）。没有人能看到谁投了什么。结束 90 天后删除。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "ReadMessageHistory", "AttachFiles"],
  schema: `
    CREATE TABLE IF NOT EXISTS polls (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT, message_id TEXT, user_id TEXT, question TEXT, options TEXT, multi INTEGER, secret INTEGER, ends_at INTEGER, status TEXT DEFAULT 'running');
    CREATE TABLE IF NOT EXISTS ballots (poll_id INTEGER, guild_id TEXT, user_id TEXT, choice INTEGER, PRIMARY KEY (poll_id, user_id, choice));`,
  settings: { everyone: { type: "boolean", default: false, desc: L("Every member may start polls", "يستطيع كل عضو بدء استطلاع", "Alle Mitglieder dürfen Umfragen starten", "Chaque membre peut lancer un sondage", "Cualquier miembro puede crear encuestas", "Опросы может создавать каждый", "所有成员都可以发起投票") } },
  texts: {
    question: L("The question", "السؤال", "Die Frage", "La question", "La pregunta", "Вопрос", "问题"),
    answers: L("The answers, one per line", "الإجابات، واحدة في كل سطر", "Die Antworten, eine pro Zeile", "Les réponses, une par ligne", "Las respuestas, una por línea", "Ответы, каждый с новой строки", "选项，每行一个"),
    ten: L("2 to 10 answers", "من 2 إلى 10 إجابات", "2 bis 10 Antworten", "2 à 10 réponses", "De 2 a 10 respuestas", "От 2 до 10 ответов", "2 到 10 个选项"),
    newPoll: L("New poll", "استطلاع جديد", "Neue Umfrage", "Nouveau sondage", "Nueva encuesta", "Новый опрос", "新投票"),
    people: L("Voters: {count}", "المصوّتون: {count}", "Teilnehmer: {count}", "Votants : {count}", "Votantes: {count}", "Проголосовали: {count}", "投票人数：{count}"),
    several: L("several answers", "عدة إجابات", "mehrere Antworten", "plusieurs réponses", "varias respuestas", "несколько ответов", "可多选"),
    single: L("one answer", "إجابة واحدة", "eine Antwort", "une réponse", "una respuesta", "один ответ", "单选"),
    secret: L("results at the end", "النتائج في النهاية", "Ergebnis am Ende", "résultats à la fin", "resultados al final", "результат в конце", "结束后公布结果"),
    ends: L("Ends {when}", "ينتهي {when}", "Endet {when}", "Se termine {when}", "Termina {when}", "Заканчивается {when}", "{when} 结束"),
    ended: L("Ended {when}", "انتهى {when}", "Beendet {when}", "Terminé {when}", "Terminó {when}", "Завершён {when}", "已于 {when} 结束"),
    nobody: L("📊 {question}: nobody voted.", "📊 {question}: لم يصوّت أحد.", "📊 {question}: Niemand hat abgestimmt.", "📊 {question} : personne n’a voté.", "📊 {question}: nadie ha votado.", "📊 {question}: никто не голосовал.", "📊 {question}：无人投票。"),
    result: L("📊 **{question}**\n🏆 {best}", "📊 **{question}**\n🏆 {best}", "📊 **{question}**\n🏆 {best}", "📊 **{question}**\n🏆 {best}", "📊 **{question}**\n🏆 {best}", "📊 **{question}**\n🏆 {best}", "📊 **{question}**\n🏆 {best}"),
    yours: L("You chose: {answers}", "اخترت: {answers}", "Deine Wahl: {answers}", "Ton choix : {answers}", "Has elegido: {answers}", "Ваш выбор: {answers}", "你的选择：{answers}"),
    none: L("You have no vote in this poll now.", "ليس لك صوت في هذا الاستطلاع الآن.", "Du hast jetzt keine Stimme in dieser Umfrage.", "Tu n’as plus de vote dans ce sondage.", "Ahora no tienes ningún voto en esta encuesta.", "Сейчас у вас нет голоса в этом опросе.", "你目前在此投票中没有选择。"),
    list: L("Running polls", "الاستطلاعات الجارية", "Laufende Umfragen", "Sondages en cours", "Encuestas en marcha", "Текущие опросы", "进行中的投票"),
  },
  commands: {
    poll: {
      desc: L("Polls", "الاستطلاعات", "Umfragen", "Sondages", "Encuestas", "Опросы", "投票"),
      subs: {
        create: {
          desc: L("Start a poll in this channel", "بدء استطلاع في هذه القناة", "Eine Umfrage in diesem Kanal starten", "Lancer un sondage dans ce salon", "Crear una encuesta en este canal", "Начать опрос в этом канале", "在此频道发起投票"),
          options: [
            o.integer("time", L("How long it runs", "مدته", "Wie lange sie läuft", "Combien de temps", "Cuánto dura", "Сколько длится", "持续时间"), { required: true, choices: TIMES }),
            o.boolean("several", L("People may choose several answers", "يمكن اختيار عدة إجابات", "Mehrere Antworten sind erlaubt", "Plusieurs réponses possibles", "Se pueden elegir varias respuestas", "Можно выбрать несколько ответов", "允许多选")),
            o.boolean("secret", L("Show the results only at the end", "عرض النتائج في النهاية فقط", "Ergebnis erst am Ende zeigen", "Montrer les résultats à la fin seulement", "Mostrar los resultados solo al final", "Показать результат только в конце", "仅在结束后显示结果")),
          ],
          run(i, x) {
            if (!x.settings(i.guildId).everyone && !i.memberPermissions.has(P.ManageMessages)) return x.reply(i, "needPermission", { name: "ManageMessages" });
            const time = i.options.getInteger("time", true), problem = x.channelProblem(i, i.channelId);
            if (!Object.hasOwn(TIMES, time)) return x.reply(i, "wentWrong");
            if (problem) return x.reply(i, ...problem);
            return i.showModal(form(`new:${time}:${i.options.getBoolean("several") ? 1 : 0}:${i.options.getBoolean("secret") ? 1 : 0}`, x.say(i, "newPoll"), [
              { id: "question", label: x.say(i, "question"), min: 3, max: 200 }, { id: "answers", label: x.say(i, "answers"), hint: x.say(i, "ten"), long: true, min: 3, max: 900 }]));
          },
        },
        end: {
          desc: L("End a poll now", "إنهاء استطلاع الآن", "Eine Umfrage jetzt beenden", "Terminer un sondage maintenant", "Terminar una encuesta ya", "Завершить опрос сейчас", "立即结束投票"), options: [number],
          async run(i, x) { const poll = mine(i, x); if (!poll) return x.reply(i, "empty"); await x.defer(i); await finish(x, poll); return x.reply(i, "done"); },
        },
        list: { desc: L("Show running polls", "عرض الاستطلاعات الجارية", "Laufende Umfragen zeigen", "Afficher les sondages en cours", "Mostrar las encuestas en marcha", "Показать текущие опросы", "显示进行中的投票"), run: (i, x) => x.list(i, "running") },
      },
    },
  },
  lists: {
    running: (i, x) => ({ title: `📊 ${x.say(i, "list")}`, lines: x.q("SELECT * FROM polls WHERE guild_id = ? AND status = 'running' AND message_id IS NOT NULL ORDER BY ends_at").all(i.guildId).filter((p) => i.guild.channels.cache.get(p.channel_id)?.permissionsFor(i.member)?.has(P.ViewChannel)).map((p) => `**${p.id}** · ${plain(p.question)}\n-# <#${p.channel_id}> · ${stamp(p.ends_at)}`) }),
  },
  buttons: {
    async new(i, x, time, several, secret) {
      if (!i.isModalSubmit() || !Object.hasOwn(TIMES, time ?? "")) return x.reply(i, "gone");
      if (!x.settings(i.guildId).everyone && !i.memberPermissions.has(P.ManageMessages)) return x.reply(i, "needPermission", { name: "ManageMessages" });
      const options = [...new Set(clean(i.fields.getTextInputValue("answers")).split("\n").map((line) => cut(oneLine(line), 70)).filter(Boolean))], question = oneLine(i.fields.getTextInputValue("question"));
      if (options.length < 2 || options.length > 10 || !question) return x.reply(i, "badValue", { name: x.say(i, "ten") });
      if (x.q("SELECT COUNT(*) AS n FROM polls WHERE guild_id = ? AND status = 'running'").get(i.guildId).n >= MAX_RUNNING) return x.reply(i, "tooMany", { max: MAX_RUNNING });
      await x.defer(i);
      const poll = x.q("INSERT INTO polls (guild_id, channel_id, user_id, question, options, multi, secret, ends_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *").get(i.guildId, i.channelId, i.user.id, question, JSON.stringify(options), Number(several === "1"), Number(secret === "1"), Date.now() + Number(time) * 60_000);
      try {
        const message = await x.send(i.channelId, view(x, poll));
        x.q("UPDATE polls SET message_id = ? WHERE id = ?").run(message.id, poll.id);
      } catch (error) {
        x.q("DELETE FROM polls WHERE id = ?").run(poll.id);
        throw error;
      }
      return x.reply(i, "done");
    },
    async vote(i, x, id, choice) {
      const poll = x.q("SELECT * FROM polls WHERE id = ? AND guild_id = ? AND status = 'running'").get(Number(id), i.guildId);
      if (!poll || poll.ends_at <= Date.now() || !/^\d$/.test(choice ?? "") || Number(choice) >= JSON.parse(poll.options).length) return x.reply(i, "gone");
      x.atomic(() => { // the same answer again takes the vote back
        if (x.q("DELETE FROM ballots WHERE poll_id = ? AND user_id = ? AND choice = ?").run(poll.id, i.user.id, Number(choice)).changes) return;
        if (!poll.multi) x.q("DELETE FROM ballots WHERE poll_id = ? AND user_id = ?").run(poll.id, i.user.id);
        x.q("INSERT INTO ballots VALUES (?, ?, ?, ?)").run(poll.id, i.guildId, i.user.id, Number(choice));
      });
      changed.delete(poll.id);
      await i.update({ components: view(x, poll).components });
      if (!poll.secret) return;
      // the message shows no numbers yet, so the person is told what counts
      const options = JSON.parse(poll.options), answers = x.q("SELECT choice FROM ballots WHERE poll_id = ? AND user_id = ? ORDER BY choice").all(poll.id, i.user.id).map((r) => `**${plain(options[r.choice])}**`).join(" · ");
      await i.followUp({ content: answers ? x.say(i, "yours", { answers }) : x.say(i, "none"), ephemeral: true });
    },
  },
  forget(x, userId) {
    for (const poll of x.q("SELECT DISTINCT poll_id AS id FROM ballots WHERE user_id = ?").all(userId)) changed.add(poll.id);
    x.q("UPDATE polls SET user_id = NULL WHERE user_id = ?").run(userId); // the poll belongs to the server too
  },
  async tick(x) {
    for (const poll of x.q("SELECT * FROM polls WHERE status = 'running' AND ends_at <= ? AND message_id IS NOT NULL").all(Date.now())) await finish(x, poll).catch(x.log);
    for (const id of [...changed].slice(0, 10)) {
      changed.delete(id);
      const poll = x.q("SELECT * FROM polls WHERE id = ? AND status = 'running'").get(id);
      if (poll) await x.client.channels.cache.get(poll.channel_id)?.messages.edit(poll.message_id, view(x, poll)).catch((error) => isGone(error) || x.log(error));
    }
  },
  hourly(x) {
    const old = Date.now() - KEEP_DAYS * 86_400_000;
    x.q("DELETE FROM ballots WHERE poll_id IN (SELECT id FROM polls WHERE status = 'ended' AND ends_at < ?)").run(old);
    x.q("DELETE FROM polls WHERE (status = 'ended' AND ends_at < ?) OR (message_id IS NULL AND ends_at < ?)").run(old, Date.now());
  },
};
