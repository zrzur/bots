import { randomInt } from "node:crypto";
import { ButtonStyle, L, P, button, fill, freshMember, isGone, ownWords, plain, row } from "../../core/index.mjs";
import { stamp } from "../../core/time.mjs";
import { avatarData, banner, drawable } from "../../core/image.mjs";

const PER_MINUTE = 10; // when many people come at once, the channel is not flooded
const recent = new Map();
const changed = new Map(); // messages whose button shows an old number
function tooFast(guildId) {
  const times = (recent.get(guildId) ?? []).filter((t) => t > Date.now() - 60_000);
  if (times.length >= PER_MINUTE) return true;
  recent.set(guildId, [...times, Date.now()]);
  return false;
}
/** Greets somebody. When the picture fails, the words go out without it. */
async function greet(x, guild, user, channelId) {
  try {
    return await x.send(channelId, await welcome(x, guild, user, channelId));
  } catch (error) {
    if (isGone(error) || !error?.status) throw error;
    x.log(error);
    return x.send(channelId, await welcome(x, guild, user, channelId, false));
  }
}
async function welcome(x, guild, user, channelId, picture = x.settings(guild.id).picture) {
  const settings = x.settings(guild.id);
  const values = { user: `<@${user.id}>`, server: plain(guild.name), count: guild.memberCount };
  const text = settings.text ? fill({ en: ownWords(settings.text) }, "en", values) : x.pub(guild.id, "hello", values);
  const rules = settings.rules ? `📜 ${x.pub(guild.id, "rules", { channel: `<#${settings.rules}>` })}` : "";
  const files = [];
  if (picture && x.client.channels.cache.get(channelId)?.permissionsFor?.(guild.members.me)?.has(P.AttachFiles)) {
    const title = x.pub(guild.id, "title", { server: drawable(guild.name, 26) });
    const drawn = await banner({ id: x.bot.id, rtl: settings.language === "ar", name: user.displayName ?? user.username, avatar: await avatarData(x.client, user), color: x.bot.color, line: title, under: x.pub(guild.id, "number", { count: guild.memberCount }) }).catch((error) => { x.log(error); return null; });
    if (drawn) files.push(x.file(drawn, "welcome.gif"));
  }
  const wave = button(`wave:${user.id}`, x.pub(guild.id, "wave"), ButtonStyle.Secondary, "👋");
  return { ...x.card(x.pub(guild.id, "title", values), text, [row(wave)], { image: files.length ? "attachment://welcome.gif" : undefined, thumb: files.length ? undefined : user.displayAvatarURL(), parts: [rules] }), content: `<@${user.id}>`, ...(files.length ? { files } : {}) };
}

// --- the check: one easy question that a script can't answer

const PICTURES = ["🌙", "⭐", "🔥", "🎁", "🔑", "🔔", "💎", "👑", "🛒", "🎂", "📣", "✂️"];
const checks = new Map(); // "server:person" → { right, wrong, until }
function askPicture(i, x) {
  const key = `${i.guildId}:${i.user.id}`, before = checks.get(key), { verified } = x.settings(i.guildId);
  if (!verified) return x.reply(i, "setupFirst");
  if (i.member.raw.roles?.includes(verified)) return x.reply(i, "already");
  if (before?.until > Date.now()) return x.reply(i, "pause", { when: stamp(before.until) });
  const pool = [...PICTURES], five = Array.from({ length: 5 }, () => pool.splice(randomInt(pool.length), 1)[0]), right = randomInt(5);
  if (checks.size > 5000) checks.clear();
  checks.set(key, { right, wrong: before?.until ? 0 : before?.wrong ?? 0 });
  const card = x.card(x.say(i, "press", { picture: five[right] }), "", [row(...five.map((emoji, n) => button(`check:${n}`, "", ButtonStyle.Secondary, emoji)))]);
  return i.isMessageComponent() && i.customId.startsWith("check:") ? i.update(card) : x.answer(i, card);
}
async function answerPicture(i, x, n) {
  const key = `${i.guildId}:${i.user.id}`, check = checks.get(key), { verified } = x.settings(i.guildId);
  if (!verified || !check || check.until) return x.reply(i, "gone");
  if (Number(n) !== check.right) {
    check.wrong++;
    if (check.wrong < 3) return askPicture(i, x);
    check.until = Date.now() + 5 * 60_000;
    return i.update(x.card("✖️", x.say(i, "pause", { when: stamp(check.until) })));
  }
  if (!x.canGive(i.guild, verified)) return x.reply(i, "roleNotGivable");
  checks.delete(key);
  await i.deferUpdate();
  const member = await freshMember(i.guild, i.user.id);
  if (!member.manageable) return x.reply(i, "aboveMe");
  await member.roles.add(verified, "Check passed");
  return i.editReply(x.card("✅", x.say(i, "passed", { server: plain(i.guild.name) })));
}

export default {
  id: "welcome",
  name: L("Welcome", "الترحيب", "Willkommen", "Bienvenue", "Bienvenida", "Приветствие", "欢迎"),
  color: 0xe0195f,
  about: L("Greets new members with a picture, keeps bots out and gives a first role", "يرحب بالأعضاء الجدد بصورة ويمنع البوتات ويمنح رتبة أولى", "Begrüßt neue Mitglieder mit Bild, hält Bots fern und gibt eine erste Rolle", "Accueille les nouveaux avec une image, écarte les bots et donne un premier rôle", "Da la bienvenida con una imagen, frena a los bots y da un primer rol", "Встречает новичков картинкой, не пускает ботов и выдаёт первую роль", "用图片欢迎新成员，挡住机器人，并授予初始角色"),
  stores: L("Your user id when you wave at a new member, for 7 days. And the settings of a server.", "معرّفك عندما تلوّح لعضو جديد، لمدة 7 أيام، وإعدادات السيرفر.", "Deine Nutzer-ID, wenn du einem neuen Mitglied zuwinkst, für 7 Tage. Und die Einstellungen eines Servers.", "Ton identifiant quand tu salues un nouveau membre, pendant 7 jours. Et les réglages d’un serveur.", "Tu identificador cuando saludas a alguien nuevo, durante 7 días. Y los ajustes del servidor.", "Ваш идентификатор, когда вы машете новичку, на 7 дней. И настройки сервера.", "你向新成员挥手时的用户 ID，保留 7 天；以及服务器设置。"),
  intents: ["Guilds", "GuildMembers"],
  permissions: ["ViewChannel", "SendMessages", "AttachFiles", "AssignRoles"],
  schema: "CREATE TABLE IF NOT EXISTS waves (guild_id TEXT, newcomer_id TEXT, user_id TEXT, at INTEGER, PRIMARY KEY (guild_id, newcomer_id, user_id));",
  settings: {
    channel: { type: "channel", desc: L("Where new members are greeted", "مكان الترحيب بالأعضاء الجدد", "Wo neue Mitglieder begrüßt werden", "Où accueillir les nouveaux membres", "Dónde se da la bienvenida", "Где приветствовать новичков", "欢迎新成员的频道") },
    text: { type: "string", min: 1, max: 600, desc: L("Your own text. {user}, {server} and {count} are filled in", "نصك الخاص. تُستبدل {user} و{server} و{count}", "Dein eigener Text. {user}, {server} und {count} werden ersetzt", "Ton texte. {user}, {server} et {count} sont remplacés", "Tu propio texto. Se sustituyen {user}, {server} y {count}", "Свой текст. {user}, {server} и {count} подставятся", "自定义文字。{user}、{server} 和 {count} 会被替换") },
    picture: { type: "boolean", default: true, desc: L("With a picture", "مع صورة ترحيب", "Mit einem Bild", "Avec une image", "Con una imagen", "С картинкой", "附带图片") },
    rules: { type: "channel", needs: ["ViewChannel"], desc: L("The channel with the rules", "قناة القواعد", "Der Kanal mit den Regeln", "Le salon des règles", "El canal de las normas", "Канал с правилами", "规则频道") },
    role: { type: "role", give: true, desc: L("A role for every new member", "رتبة لكل عضو جديد", "Eine Rolle für jedes neue Mitglied", "Un rôle pour chaque nouveau membre", "Un rol para cada miembro nuevo", "Роль каждому новичку", "授予每位新成员的角色") },
    verified: { type: "role", give: true, desc: L("The role after the check (post it with /welcome-check)", "الرتبة بعد التحقق (انشره عبر /welcome-check)", "Die Rolle nach der Prüfung (posten mit /welcome-check)", "Le rôle après la vérification (/welcome-check)", "El rol tras la verificación (/welcome-check)", "Роль после проверки (/welcome-check)", "通过验证后的角色（/welcome-check）") },
    goodbye: { type: "channel", desc: L("Where the bot says goodbye", "مكان توديع المغادرين", "Wo der Bot sich verabschiedet", "Où dire au revoir", "Dónde se despide el bot", "Где прощаться", "告别的频道") },
  },
  texts: {
    checkTitle: L("One moment", "لحظة واحدة", "Einen Moment", "Un instant", "Un momento", "Минутку", "请稍等"),
    checkText: L("Press the button and answer one easy question. Then the whole server opens for you.", "اضغط الزر وأجب عن سؤال سهل واحد، ثم يُفتح لك السيرفر كله.", "Drück den Knopf und beantworte eine leichte Frage. Dann öffnet sich dir der ganze Server.", "Appuie sur le bouton et réponds à une question facile. Tout le serveur s’ouvre ensuite.", "Pulsa el botón y responde una pregunta fácil. Después se te abre todo el servidor.", "Нажмите кнопку и ответьте на один простой вопрос. После этого откроется весь сервер.", "按下按钮并回答一个简单的问题，随后整个服务器将向你开放。"),
    checkButton: L("I am not a bot", "لست بوتًا", "Ich bin kein Bot", "Je ne suis pas un bot", "No soy un bot", "Я не бот", "我不是机器人"),
    press: L("Press this picture: {picture}", "اضغط على هذه الصورة: {picture}", "Drück auf dieses Bild: {picture}", "Appuie sur cette image : {picture}", "Pulsa esta imagen: {picture}", "Нажмите на эту картинку: {picture}", "请点击此图：{picture}"),
    passed: L("Thank you. Welcome to {server}!", "شكرًا لك. أهلًا بك في {server}!", "Danke. Willkommen auf {server}!", "Merci. Bienvenue sur {server} !", "Gracias. ¡Te damos la bienvenida a {server}!", "Спасибо. Добро пожаловать на {server}!", "谢谢。欢迎来到 {server}！"),
    already: L("You have already done this.", "أتممت هذا من قبل.", "Das hast du schon gemacht.", "Tu l’as déjà fait.", "Ya lo has hecho.", "Вы это уже сделали.", "你已完成验证。"),
    pause: L("That was not right. Please try again {when}.", "لم تكن الإجابة صحيحة. يُرجى المحاولة {when}.", "Das war nicht richtig. Bitte versuch es {when} noch einmal.", "Ce n’était pas ça. Réessaie {when}.", "No era correcto. Inténtalo de nuevo {when}.", "Неверно. Попробуйте снова {when}.", "不正确，请在 {when} 重试。"),
    title: L("Welcome to {server}!", "أهلًا بك في {server}!", "Willkommen auf {server}!", "Bienvenue sur {server} !", "¡Te damos la bienvenida a {server}!", "Добро пожаловать на {server}!", "欢迎来到 {server}！"),
    hello: L("Hello {user}, good to have you here. You are member number {count}.", "مرحبًا {user}، سعداء بوجودك. أنت العضو رقم {count}.", "Hallo {user}, schön, dass du da bist. Du bist Mitglied Nummer {count}.", "Bonjour {user}, content de te voir. Tu es le membre numéro {count}.", "Hola, {user}, nos alegra verte. Eres el miembro número {count}.", "Здравствуйте, {user}! Рады видеть вас. Вы участник номер {count}.", "你好 {user}，很高兴见到你。你是第 {count} 位成员。"),
    rules: L("Please read {channel}.", "يُرجى قراءة {channel}.", "Lies bitte {channel}.", "Merci de lire {channel}.", "Lee {channel}, por favor.", "Пожалуйста, прочитайте {channel}.", "请阅读 {channel}。"),
    number: L("Member number {count}", "العضو رقم {count}", "Mitglied Nummer {count}", "Membre numéro {count}", "Miembro número {count}", "Участник номер {count}", "第 {count} 位成员"),
    wave: L("Wave", "لوّح له", "Zuwinken", "Saluer", "Saludar", "Помахать", "挥手"),
    waved: L("👋 You waved at {user}.", "👋 لوّحت إلى {user}.", "👋 Du hast {user} zugewinkt.", "👋 Tu as salué {user}.", "👋 Has saludado a {user}.", "👋 Вы помахали {user}.", "👋 你向 {user} 挥了手。"),
    yourself: L("👋 Hello! Write something, people are friendly here.", "👋 أهلًا بك! اكتب شيئًا، فالناس هنا ودودون.", "👋 Hallo! Schreib etwas, hier sind alle nett.", "👋 Bonjour ! Écrivez quelque chose, tout le monde est sympa.", "👋 ¡Hola! Escribe algo, aquí la gente es amable.", "👋 Привет! Напишите что-нибудь, здесь все дружелюбны.", "👋 你好！说点什么吧，这里的人都很友好。"),
    bye: L("👋 {name} has left the server.", "👋 غادر {name} السيرفر.", "👋 {name} hat den Server verlassen.", "👋 {name} a quitté le serveur.", "👋 {name} ha dejado el servidor.", "👋 {name} больше не на сервере.", "👋 {name} 离开了服务器。"),
  },
  commands: {
    "welcome-check": {
      desc: L("Post a button that keeps bots out", "نشر زر يمنع دخول البوتات", "Einen Knopf posten, der Bots fernhält", "Publier un bouton qui écarte les bots", "Publicar un botón que frena a los bots", "Разместить кнопку против ботов", "发布防机器人的按钮"), permission: "ManageGuild",
      async run(i, x) {
        const { verified } = x.settings(i.guildId), problem = x.channelProblem(i, i.channelId);
        if (!verified) return x.reply(i, "setupFirst");
        if (problem) return x.reply(i, ...problem);
        if (!x.canGive(i.guild, verified, i.member)) return x.reply(i, "roleNotGivable");
        await x.defer(i);
        await x.send(i.channelId, x.card(`🔒 ${x.pub(i.guildId, "checkTitle")}`, x.pub(i.guildId, "checkText"), [row(button("check", x.pub(i.guildId, "checkButton"), ButtonStyle.Primary, "✅"))]));
        return x.reply(i, "done");
      },
    },
    "welcome-test": {
      desc: L("Post a greeting for yourself, to see it", "نشر ترحيب تجريبي بك لتراه", "Eine Begrüßung für dich posten, um sie zu sehen", "Publier un accueil pour toi, pour voir", "Publicar una bienvenida para ti, para verla", "Отправить приветствие для вас, чтобы увидеть", "为你自己发送一条欢迎消息以供查看"), permission: "ManageGuild",
      async run(i, x) {
        const { channel } = x.settings(i.guildId);
        if (!channel) return x.reply(i, "setupFirst");
        await x.defer(i);
        await greet(x, i.guild, i.user, channel);
        return x.reply(i, "done");
      },
    },
  },
  buttons: {
    check: (i, x, n) => (n === undefined ? askPicture(i, x) : answerPicture(i, x, n)),
    async wave(i, x, newcomer) {
      if (newcomer === i.user.id) return x.reply(i, "yourself");
      x.q("INSERT OR IGNORE INTO waves VALUES (?, ?, ?, ?)").run(i.guildId, newcomer, i.user.id, Date.now());
      const count = x.q("SELECT COUNT(*) AS n FROM waves WHERE guild_id = ? AND newcomer_id = ?").get(i.guildId, newcomer).n;
      await x.reply(i, "waved", { user: `<@${newcomer}>` });
      changed.set(i.messageId, { channel: i.channelId, guild: i.guild, newcomer, count });
    },
  },
  /** The number on the button, once for many presses */
  async tick(x) {
    for (const [messageId, { channel, guild, newcomer, count }] of [...changed].slice(0, 5)) {
      changed.delete(messageId);
      const message = await x.client.channels.cache.get(channel)?.messages.fetch(messageId).catch(() => null);
      if (!message?.raw.components) continue;
      const label = `${x.pub(guild.id, "wave")} · ${count}`;
      const walk = (part) => { if (Array.isArray(part)) return part.map(walk); if (!part || typeof part !== "object") return part; const copy = Object.fromEntries(Object.entries(part).map(([k, v]) => [k, walk(v)])); if (copy.custom_id === `wave:${newcomer}`) copy.label = label; return copy; };
      await message.edit({ components: walk(message.raw.components) }).catch(x.log);
    }
  },
  hourly: (x) => x.q("DELETE FROM waves WHERE at < ?").run(Date.now() - 7 * 86_400_000),
  events: {
    async GuildMemberAdd(x, member) {
      if (member.user.bot) return;
      const settings = x.settings(member.guild.id);
      if (settings.role && x.canGive(member.guild, settings.role)) await member.roles.add(settings.role, "Welcome").catch(x.log);
      if (settings.channel && !tooFast(member.guild.id)) await greet(x, member.guild, member.user, settings.channel);
    },
    async GuildMemberRemove(x, member) {
      const settings = x.settings(member.guild.id);
      if (!settings.goodbye || member.id === x.client.user.id || member.user.bot) return;
      const user = member.user.username ? member.user : await x.client.users.fetch(member.id).catch(() => null);
      if (!user || user.bot || tooFast(member.guild.id)) return;
      await x.send(settings.goodbye, x.pub(member.guild.id, "bye", { name: `**${plain(user.displayName ?? user.username)}**` }));
    },
  },
};
