// Every text of the bot in seven languages. {words} in braces are filled in.
export const LANGUAGES = {
  en: "English",
  ar: "العربية",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
  ru: "Русский",
  "zh-Hans": "简体中文",
};

/** `de-AT` → `de`, `zh-CN` → `zh-Hans`, anything unknown → `en` */
export function languageOf(locale) {
  const [language, ...rest] = String(locale ?? "en").replaceAll("_", "-").split("-");
  const short = language.toLowerCase();
  if (short === "zh") return rest.some((part) => /^(hant|tw|hk|mo)$/i.test(part)) ? "en" : "zh-Hans";
  return Object.hasOwn(LANGUAGES, short) ? short : "en";
}

export function t(language, key, values = {}) {
  const text = texts[key][language] ?? texts[key].en;
  return text.replace(/\{(\w+)\}/g, (whole, name) => (name in values ? String(values[name]) : whole));
}

/** The same order as LANGUAGES */
const all = (en, ar, de, fr, es, ru, zh) => ({ en, ar, de, fr, es, ru, "zh-Hans": zh });

/** Descriptions of the commands: at most 100 characters */
export const commandTexts = {
  help: all("What this bot can do", "ما يستطيع هذا البوت فعله", "Was dieser Bot kann", "Ce que ce bot sait faire", "Qué puede hacer este bot", "Что умеет этот бот", "这个机器人能做什么"),
  ticket: all("Private help from the support team", "مساعدة خاصة من فريق الدعم", "Private Hilfe vom Support-Team", "Aide privée de l’équipe de support", "Ayuda privada del equipo de soporte", "Личная помощь от команды поддержки", "支持团队的私密帮助"),
  ticketOpen: all("Open a ticket", "فتح تذكرة", "Ein Ticket öffnen", "Ouvrir un ticket", "Abrir un ticket", "Открыть обращение", "提交工单"),
  ticketClose: all("Close the ticket of this channel", "إغلاق تذكرة هذه القناة", "Das Ticket dieses Kanals schließen", "Fermer le ticket de ce salon", "Cerrar el ticket de este canal", "Закрыть обращение этого канала", "关闭此频道的工单"),
  myData: all("See and delete what this bot keeps about you", "عرض ما يحفظه هذا البوت عنك وحذفه", "Sehen und löschen, was dieser Bot über dich speichert", "Voir et supprimer ce que ce bot conserve sur toi", "Ver y borrar lo que este bot guarda sobre ti", "Посмотреть и удалить ваши данные у этого бота", "查看并删除此机器人保存的有关你的数据"),
  settings: all("Set up the tickets of this server", "إعداد تذاكر هذا السيرفر", "Die Tickets dieses Servers einrichten", "Configurer les tickets de ce serveur", "Configurar los tickets de este servidor", "Настроить обращения на этом сервере", "设置此服务器的工单"),
  settingsSetup: all("Post the ticket button and choose the support role", "نشر زر التذاكر واختيار رتبة الدعم", "Den Ticket-Knopf posten und die Support-Rolle wählen", "Publier le bouton et choisir le rôle de support", "Publicar el botón y elegir el rol de soporte", "Разместить кнопку и выбрать роль поддержки", "发布工单按钮并选择支持角色"),
  settingsShow: all("Show the settings and check them", "عرض الإعدادات والتحقق منها", "Die Einstellungen zeigen und prüfen", "Afficher et vérifier les réglages", "Mostrar y comprobar los ajustes", "Показать и проверить настройки", "显示并检查设置"),
  optionChannel: all("Where the button is posted", "مكان نشر الزر", "Wo der Knopf gepostet wird", "Où publier le bouton", "Dónde se publica el botón", "Где разместить кнопку", "按钮发布的位置"),
  optionRole: all("Who answers the tickets", "من يجيب عن التذاكر", "Wer die Tickets beantwortet", "Qui répond aux tickets", "Quién responde a los tickets", "Кто отвечает на обращения", "谁来回复工单"),
  optionLanguage: all("Language of the bot's public messages", "لغة رسائل البوت العامة", "Sprache der öffentlichen Nachrichten des Bots", "Langue des messages publics du bot", "Idioma de los mensajes públicos del bot", "Язык общих сообщений бота", "机器人公开消息的语言"),
  optionDays: all("Days until a closed ticket is deleted (1 to 90, else 14)", "الأيام قبل حذف التذكرة المغلقة (من 1 إلى 90، وإلا 14)", "Tage, bis ein geschlossenes Ticket gelöscht wird (1 bis 90, sonst 14)", "Jours avant la suppression d’un ticket fermé (1 à 90, sinon 14)", "Días hasta borrar un ticket cerrado (1 a 90; si no, 14)", "Через сколько дней удалять закрытое обращение (1–90, иначе 14)", "关闭的工单在几天后删除（1 到 90，默认 14）"),
};

const texts = {
  help: all(
    "**Private help, in a channel of your own**\n`/ticket open` asks the support team something\n`/ticket close` closes the ticket you are in\n`/my-data` shows and deletes what I keep about you",
    "**مساعدة خاصة في قناة لك وحدك**\n`/ticket open` لطرح سؤال على فريق الدعم\n`/ticket close` لإغلاق التذكرة التي أنت فيها\n`/my-data` لعرض ما أحفظه عنك وحذفه",
    "**Private Hilfe in einem eigenen Kanal**\n`/ticket open` fragt das Support-Team\n`/ticket close` schließt das Ticket, in dem du bist\n`/my-data` zeigt und löscht, was ich über dich speichere",
    "**Une aide privée, dans un salon à toi**\n`/ticket open` pose une question à l’équipe de support\n`/ticket close` ferme le ticket où tu es\n`/my-data` montre et supprime ce que je conserve sur toi",
    "**Ayuda privada en un canal propio**\n`/ticket open` pregunta al equipo de soporte\n`/ticket close` cierra el ticket en el que estás\n`/my-data` muestra y borra lo que guardo sobre ti",
    "**Личная помощь в отдельном канале**\n`/ticket open` — задать вопрос команде поддержки\n`/ticket close` — закрыть текущее обращение\n`/my-data` — посмотреть и удалить ваши данные",
    "**在你的专属频道中获得私密帮助**\n`/ticket open` 向支持团队提问\n`/ticket close` 关闭当前工单\n`/my-data` 查看并删除我保存的有关你的数据"),
  helpStaff: all(
    "**Support team:** use the buttons in a ticket to claim, close, reopen or delete it.",
    "**فريق الدعم:** استخدموا الأزرار داخل التذكرة لتولّيها أو إغلاقها أو إعادة فتحها أو حذفها.",
    "**Support-Team:** Mit den Knöpfen im Ticket könnt ihr es übernehmen, schließen, wieder öffnen oder löschen.",
    "**Équipe de support :** les boutons d’un ticket servent à le prendre en charge, le fermer, le rouvrir ou le supprimer.",
    "**Equipo de soporte:** con los botones del ticket podéis asumirlo, cerrarlo, reabrirlo o borrarlo.",
    "**Команда поддержки:** кнопками в обращении можно взять его, закрыть, открыть снова или удалить.",
    "**支持团队：**使用工单中的按钮可以认领、关闭、重新打开或删除工单。"),
  helpManager: all(
    "**Server managers:** `/ticket-settings setup` and `/ticket-settings show`",
    "**مديرو السيرفر:** `/ticket-settings setup` و`/ticket-settings show`",
    "**Serververwaltung:** `/ticket-settings setup` und `/ticket-settings show`",
    "**Gestion du serveur :** `/ticket-settings setup` et `/ticket-settings show`",
    "**Gestión del servidor:** `/ticket-settings setup` y `/ticket-settings show`",
    "**Управление сервером:** `/ticket-settings setup` и `/ticket-settings show`",
    "**服务器管理者：**`/ticket-settings setup` 和 `/ticket-settings show`"),
  serverOnly: all("This works only in a server.", "يعمل هذا داخل السيرفرات فقط.", "Das geht nur auf einem Server.", "Cela ne fonctionne que dans un serveur.", "Esto solo funciona en un servidor.", "Это работает только на сервере.", "此功能只能在服务器中使用。"),
  managerOnly: all("You need the Manage Server permission.", "تحتاج إلى صلاحية إدارة السيرفر.", "Dafür brauchst du die Berechtigung „Server verwalten“.", "Il te faut la permission de gérer le serveur.", "Necesitas el permiso para gestionar el servidor.", "Нужно право управлять сервером.", "你需要“管理服务器”权限。"),
  staffOnly: all("Only the support team can do this.", "هذا متاح لفريق الدعم فقط.", "Das kann nur das Support-Team.", "Seule l’équipe de support peut faire cela.", "Solo el equipo de soporte puede hacer esto.", "Это может только команда поддержки.", "只有支持团队可以执行此操作。"),
  notAllowed: all("Only the person who opened the ticket and the support team can close it.", "لا يستطيع إغلاق التذكرة إلا من فتحها وفريق الدعم.", "Nur wer das Ticket geöffnet hat und das Support-Team können es schließen.", "Seuls l’auteur du ticket et l’équipe de support peuvent le fermer.", "Solo quien abrió el ticket y el equipo de soporte pueden cerrarlo.", "Закрыть обращение может только его автор или команда поддержки.", "只有工单提交者和支持团队可以关闭工单。"),
  wentWrong: all("Something went wrong. Please try again.", "حدث خطأ ما. يُرجى المحاولة مرة أخرى.", "Etwas ist schiefgegangen. Bitte versuch es noch einmal.", "Une erreur est survenue. Réessaie.", "Algo salió mal. Inténtalo de nuevo.", "Что-то пошло не так. Попробуйте ещё раз.", "出了点问题，请重试。"),

  notSetUp: all("Tickets are not set up in this server yet.", "لم تُعَدّ التذاكر في هذا السيرفر بعد.", "Auf diesem Server sind noch keine Tickets eingerichtet.", "Les tickets ne sont pas encore configurés sur ce serveur.", "Los tickets aún no están configurados en este servidor.", "Обращения на этом сервере ещё не настроены.", "此服务器尚未设置工单。"),
  needsRepair: all("Tickets can't be opened right now. Please tell the people who run this server: `/ticket-settings show` says why.", "لا يمكن فتح التذاكر الآن. يُرجى إبلاغ مديري السيرفر: يوضح `/ticket-settings show` السبب.", "Gerade können keine Tickets geöffnet werden. Sag bitte der Serverleitung Bescheid: `/ticket-settings show` nennt den Grund.", "Impossible d’ouvrir un ticket pour le moment. Préviens les responsables du serveur : `/ticket-settings show` indique pourquoi.", "Ahora no se pueden abrir tickets. Avisa a quienes gestionan el servidor: `/ticket-settings show` explica el motivo.", "Сейчас нельзя открыть обращение. Сообщите руководству сервера: причину покажет `/ticket-settings show`.", "目前无法提交工单。请告知服务器管理者：`/ticket-settings show` 会说明原因。"),
  alreadyOpen: all("You already have an open ticket: {channel}", "لديك تذكرة مفتوحة بالفعل: {channel}", "Du hast schon ein offenes Ticket: {channel}", "Tu as déjà un ticket ouvert : {channel}", "Ya tienes un ticket abierto: {channel}", "У вас уже есть открытое обращение: {channel}", "你已有一个未关闭的工单：{channel}"),
  beingMade: all("Your ticket is being made. One moment.", "يجري إنشاء تذكرتك. لحظة من فضلك.", "Dein Ticket wird gerade erstellt. Einen Moment.", "Ton ticket est en cours de création. Un instant.", "Tu ticket se está creando. Un momento.", "Ваше обращение создаётся. Одну минуту.", "正在创建你的工单，请稍候。"),
  serverFull: all("There are too many tickets in this server right now. Please try again later.", "يوجد عدد كبير من التذاكر في هذا السيرفر الآن. يُرجى المحاولة لاحقًا.", "Auf diesem Server gibt es gerade zu viele Tickets. Bitte versuch es später.", "Il y a trop de tickets sur ce serveur pour le moment. Réessaie plus tard.", "Ahora hay demasiados tickets en este servidor. Inténtalo más tarde.", "Сейчас на этом сервере слишком много обращений. Попробуйте позже.", "此服务器目前的工单过多，请稍后再试。"),
  tooMany: all("You have opened 3 tickets in the last 24 hours. Please try again later.", "لقد فتحت 3 تذاكر خلال آخر 24 ساعة. يُرجى المحاولة لاحقًا.", "Du hast in den letzten 24 Stunden 3 Tickets geöffnet. Bitte versuch es später.", "Tu as ouvert 3 tickets ces dernières 24 heures. Réessaie plus tard.", "Has abierto 3 tickets en las últimas 24 horas. Inténtalo más tarde.", "За последние 24 часа вы открыли 3 обращения. Попробуйте позже.", "你在过去 24 小时内已提交 3 个工单，请稍后再试。"),
  tooShort: all("Please write a little more, so that the team can help.", "يُرجى كتابة المزيد قليلًا كي يتمكن الفريق من مساعدتك.", "Bitte schreib etwas mehr, damit das Team helfen kann.", "Écris un peu plus, pour que l’équipe puisse t’aider.", "Escribe un poco más para que el equipo pueda ayudarte.", "Напишите чуть подробнее, чтобы команда могла помочь.", "请再多写一些，以便团队为你提供帮助。"),
  opened: all("Your ticket is open: {channel}", "فُتحت تذكرتك: {channel}", "Dein Ticket ist offen: {channel}", "Ton ticket est ouvert : {channel}", "Tu ticket está abierto: {channel}", "Ваше обращение открыто: {channel}", "你的工单已创建：{channel}"),

  formTitle: all("Open a ticket", "فتح تذكرة", "Ticket öffnen", "Ouvrir un ticket", "Abrir un ticket", "Новое обращение", "提交工单"),
  formSubject: all("What is it about?", "ما الموضوع؟", "Worum geht es?", "De quoi s’agit-il ?", "¿De qué se trata?", "О чём речь?", "关于什么？"),
  formDetails: all("What happened?", "ماذا حدث؟", "Was ist passiert?", "Que s’est-il passé ?", "¿Qué ha pasado?", "Что случилось?", "发生了什么？"),
  formWarning: all("The support team and administrators can read this. Never write a password.", "يستطيع فريق الدعم والمشرفون قراءة هذا. لا تكتب كلمة مرور أبدًا.", "Support-Team und Administratoren können das lesen. Schreib nie ein Passwort.", "Lu par l’équipe de support et les administrateurs. N’écris jamais de mot de passe.", "Lo leen el equipo de soporte y los administradores. Nunca escribas una contraseña.", "Это прочтут команда поддержки и администраторы. Никогда не пишите пароль.", "支持团队和管理员可以看到这些内容。切勿填写密码。"),

  panel: all("**Need help?**\nOpen a ticket. You get a channel that only you, the support team and the administrators can read.", "**هل تحتاج إلى مساعدة؟**\nافتح تذكرة، وستحصل على قناة لا يقرؤها إلا أنت وفريق الدعم والمشرفون.", "**Brauchst du Hilfe?**\nÖffne ein Ticket. Du bekommst einen Kanal, den nur du, das Support-Team und die Administratoren lesen können.", "**Besoin d’aide ?**\nOuvre un ticket. Tu obtiens un salon que seuls toi, l’équipe de support et les administrateurs peuvent lire.", "**¿Necesitas ayuda?**\nAbre un ticket. Tendrás un canal que solo podéis leer tú, el equipo de soporte y los administradores.", "**Нужна помощь?**\nОткройте обращение. Вы получите канал, который видят только вы, команда поддержки и администраторы.", "**需要帮助？**\n提交工单后，你会获得一个只有你、支持团队和管理员可以看到的频道。"),
  openButton: all("Open a ticket", "فتح تذكرة", "Ticket öffnen", "Ouvrir un ticket", "Abrir un ticket", "Открыть обращение", "提交工单"),
  welcome: all("Hello {user}, the support team will answer here. Add pictures or details if they help.", "مرحبًا {user}، سيجيبك فريق الدعم هنا. أضف صورًا أو تفاصيل إن كانت مفيدة.", "Hallo {user}, das Support-Team antwortet dir hier. Ergänze gern Bilder oder Details.", "Bonjour {user}, l’équipe de support te répondra ici. Ajoute des images ou des détails si c’est utile.", "Hola, {user}. El equipo de soporte te responderá aquí. Añade imágenes o detalles si ayudan.", "Здравствуйте, {user}! Команда поддержки ответит здесь. Добавьте снимки или подробности, если нужно.", "你好 {user}，支持团队会在这里回复你。如有帮助，请补充图片或细节。"),
  subject: all("Subject:", "الموضوع:", "Thema:", "Sujet :", "Asunto:", "Тема:", "主题："),
  claimButton: all("Claim", "تولّي التذكرة", "Übernehmen", "Prendre en charge", "Asumir", "Взять", "认领"),
  closeButton: all("Close", "إغلاق", "Schließen", "Fermer", "Cerrar", "Закрыть", "关闭"),
  reopenButton: all("Reopen", "إعادة الفتح", "Wieder öffnen", "Rouvrir", "Reabrir", "Открыть снова", "重新打开"),
  deleteButton: all("Delete", "حذف", "Löschen", "Supprimer", "Borrar", "Удалить", "删除"),

  addButton: all("Add person", "أضف شخصًا", "Person hinzufügen", "Ajouter quelqu’un", "Añadir persona", "Добавить человека", "添加成员"),
  addAsk: all("Who else may read and write in this ticket?", "من يستطيع أيضًا القراءة والكتابة في هذه التذكرة؟", "Wer darf in diesem Ticket noch lesen und schreiben?", "Qui d’autre peut lire et écrire dans ce ticket ?", "¿Quién más puede leer y escribir en este ticket?", "Кто ещё может читать и писать в этом обращении?", "还有谁可以在此工单中查看和发言？"),
  addNot: all("This person can't be added.", "لا يمكن إضافة هذا الشخص.", "Diese Person kann nicht hinzugefügt werden.", "Cette personne ne peut pas être ajoutée.", "No se puede añadir a esta persona.", "Этого человека нельзя добавить.", "无法添加此人。"),
  addDone: all("Added.", "تمت الإضافة.", "Hinzugefügt.", "Ajouté.", "Añadido.", "Добавлено.", "已添加。"),
  added: all("{user} can read and write here now.", "يستطيع {user} الآن القراءة والكتابة هنا.", "{user} kann hier jetzt lesen und schreiben.", "{user} peut maintenant lire et écrire ici.", "{user} ya puede leer y escribir aquí.", "{user} теперь может читать и писать здесь.", "{user} 现在可以在此查看和发言。"),
  notATicket: all("There is no ticket here that I know.", "لا توجد هنا تذكرة أعرفها.", "Hier ist kein Ticket, das ich kenne.", "Il n’y a ici aucun ticket que je connaisse.", "Aquí no hay ningún ticket que yo conozca.", "Здесь нет известного мне обращения.", "这里没有我所知的工单。"),
  claimed: all("{user} is taking care of this ticket.", "يتولى {user} هذه التذكرة.", "{user} kümmert sich um dieses Ticket.", "{user} s’occupe de ce ticket.", "{user} se ocupa de este ticket.", "Этим обращением занимается {user}.", "{user} 正在处理此工单。"),
  released: all("{user} gave this ticket back. Somebody else can claim it now.", "ترك {user} هذه التذكرة. يستطيع شخص آخر تولّيها الآن.", "{user} hat dieses Ticket abgegeben. Jetzt kann es jemand anders übernehmen.", "{user} a rendu ce ticket. Quelqu’un d’autre peut le prendre.", "{user} ha dejado este ticket. Ahora lo puede asumir otra persona.", "{user} больше не занимается этим обращением. Его может взять кто-то другой.", "{user} 已放弃此工单，现在其他人可以认领。"),
  alreadyClaimed: all("This ticket is closed, or somebody has already claimed it.", "هذه التذكرة مغلقة، أو تولّاها شخص آخر.", "Dieses Ticket ist geschlossen oder schon übernommen.", "Ce ticket est fermé ou déjà pris en charge.", "Este ticket está cerrado o alguien ya lo ha asumido.", "Обращение закрыто или его уже кто-то взял.", "此工单已关闭或已被认领。"),
  closeAsk: all("Close this ticket?", "هل تريد إغلاق هذه التذكرة؟", "Dieses Ticket schließen?", "Fermer ce ticket ?", "¿Cerrar este ticket?", "Закрыть это обращение?", "要关闭此工单吗？"),
  closeYes: all("Yes, close it", "نعم، أغلقها", "Ja, schließen", "Oui, le fermer", "Sí, cerrarlo", "Да, закрыть", "是，关闭"),
  closed: all("{user} closed this ticket. It is deleted {when}.", "أغلق {user} هذه التذكرة. ستُحذف {when}.", "{user} hat dieses Ticket geschlossen. Es wird {when} gelöscht.", "{user} a fermé ce ticket. Il sera supprimé {when}.", "{user} ha cerrado este ticket. Se borrará {when}.", "Обращение закрыто: {user}. Оно будет удалено {when}.", "{user} 已关闭此工单。它将在 {when} 删除。"),
  closeDone: all("The ticket is closed.", "أُغلقت التذكرة.", "Das Ticket ist geschlossen.", "Le ticket est fermé.", "El ticket está cerrado.", "Обращение закрыто.", "工单已关闭。"),
  alreadyClosed: all("This ticket is already closed.", "هذه التذكرة مغلقة بالفعل.", "Dieses Ticket ist schon geschlossen.", "Ce ticket est déjà fermé.", "Este ticket ya está cerrado.", "Это обращение уже закрыто.", "此工单已经关闭。"),
  reopened: all("{user} reopened this ticket.", "أعاد {user} فتح هذه التذكرة.", "{user} hat dieses Ticket wieder geöffnet.", "{user} a rouvert ce ticket.", "{user} ha reabierto este ticket.", "Обращение снова открыто: {user}.", "{user} 重新打开了此工单。"),
  isOpen: all("The ticket is open.", "التذكرة مفتوحة.", "Das Ticket ist offen.", "Le ticket est ouvert.", "El ticket está abierto.", "Обращение открыто.", "工单处于打开状态。"),
  hasAnother: all("This person has another open ticket. Close that one first.", "لدى هذا الشخص تذكرة أخرى مفتوحة. أغلقها أولًا.", "Diese Person hat ein anderes offenes Ticket. Schließ zuerst jenes.", "Cette personne a un autre ticket ouvert. Ferme-le d’abord.", "Esta persona tiene otro ticket abierto. Ciérralo primero.", "У этого человека есть другое открытое обращение. Сначала закройте его.", "此人还有另一个未关闭的工单，请先关闭那个工单。"),
  closeFirst: all("Close the ticket first.", "أغلق التذكرة أولًا.", "Schließ das Ticket zuerst.", "Ferme d’abord le ticket.", "Cierra primero el ticket.", "Сначала закройте обращение.", "请先关闭工单。"),
  deleteAsk: all("Delete this channel and all its messages? This can't be undone.", "هل تريد حذف هذه القناة وكل رسائلها؟ لا يمكن التراجع عن ذلك.", "Diesen Kanal mit allen Nachrichten löschen? Das lässt sich nicht rückgängig machen.", "Supprimer ce salon et tous ses messages ? C’est irréversible.", "¿Borrar este canal y todos sus mensajes? No se puede deshacer.", "Удалить этот канал и все его сообщения? Отменить это нельзя.", "要删除此频道及其所有消息吗？此操作无法撤销。"),
  deleteYes: all("Yes, delete it", "نعم، احذفها", "Ja, löschen", "Oui, le supprimer", "Sí, borrarlo", "Да, удалить", "是，删除"),
  deleting: all("The ticket is being deleted.", "يجري حذف التذكرة.", "Das Ticket wird gelöscht.", "Le ticket est en cours de suppression.", "El ticket se está borrando.", "Обращение удаляется.", "正在删除工单。"),

  missingPermissions: all("I need these permissions on the server: {list}", "أحتاج إلى هذه الصلاحيات في السيرفر: {list}", "Ich brauche auf dem Server diese Berechtigungen: {list}", "Il me faut ces permissions sur le serveur : {list}", "Necesito estos permisos en el servidor: {list}", "Мне нужны эти права на сервере: {list}", "我需要以下服务器权限：{list}"),
  roleMissing: all("Choose an existing role, and not everyone.", "اختر رتبة موجودة، لا الجميع.", "Wähle eine vorhandene Rolle, nicht alle.", "Choisis un rôle existant, pas tout le monde.", "Elige un rol existente, no a todos.", "Выберите существующую роль, но не всех участников.", "请选择一个现有的角色，不能是所有人。"),
  roleTooHigh: all("The support role has to be below my own role. Please move my role up.", "يجب أن تكون رتبة الدعم أدنى من رتبتي. يُرجى رفع رتبتي.", "Die Support-Rolle muss unter meiner eigenen stehen. Bitte schieb meine Rolle nach oben.", "Le rôle de support doit être sous le mien. Remonte mon rôle.", "El rol de soporte debe estar por debajo del mío. Sube mi rol.", "Роль поддержки должна быть ниже моей. Поднимите мою роль.", "支持角色必须低于我的角色，请将我的角色上移。"),
  roleSeesAll: all("These roles could read every ticket, because View Channel is allowed in the role itself: {list}. Take it away there, or move the role below the support role.", "تستطيع هذه الرتب قراءة كل التذاكر لأن صلاحية عرض القناة مسموحة في الرتبة نفسها: {list}. أزل الصلاحية منها، أو انقل الرتبة إلى ما دون رتبة الدعم.", "Diese Rollen könnten jedes Ticket lesen, weil „Kanal ansehen“ in der Rolle selbst erlaubt ist: {list}. Nimm es dort weg oder schieb die Rolle unter die Support-Rolle.", "Ces rôles pourraient lire tous les tickets, car « Voir le salon » est autorisé dans le rôle lui-même : {list}. Retire-le, ou place le rôle sous celui du support.", "Estos roles podrían leer todos los tickets, porque el propio rol permite ver canales: {list}. Quítaselo o coloca el rol por debajo del de soporte.", "Эти роли могли бы читать все обращения, потому что просмотр каналов разрешён в самой роли: {list}. Уберите это право или поместите роль ниже роли поддержки.", "这些角色可以看到所有工单，因为角色本身允许查看频道：{list}。请取消该权限，或将其移到支持角色之下。"),
  wrongChannel: all("Choose a text channel that I can see.", "اختر قناة نصية أستطيع رؤيتها.", "Wähle einen Textkanal, den ich sehen kann.", "Choisis un salon textuel que je peux voir.", "Elige un canal de texto que yo pueda ver.", "Выберите текстовый канал, который я вижу.", "请选择一个我能看到的文字频道。"),
  youCantPost: all("You can't write in that channel yourself.", "لا تستطيع أنت الكتابة في تلك القناة.", "Du darfst in diesem Kanal selbst nicht schreiben.", "Tu ne peux pas écrire toi-même dans ce salon.", "Tú no puedes escribir en ese canal.", "Вы сами не можете писать в этом канале.", "你自己无法在该频道发言。"),
  botCantPost: all("I can't write in that channel. I need View Channel and Send Messages there.", "لا أستطيع الكتابة في تلك القناة. أحتاج فيها إلى عرض القناة وإرسال الرسائل.", "Ich kann dort nicht schreiben. Ich muss den Kanal sehen und Nachrichten senden dürfen.", "Je ne peux pas écrire dans ce salon. Je dois pouvoir le voir et y envoyer des messages.", "No puedo escribir en ese canal. Necesito verlo y enviar mensajes.", "Я не могу писать в этом канале. Мне нужны просмотр канала и отправка сообщений.", "我无法在该频道发言，需要“查看频道”和“发送消息”权限。"),
  setupDone: all("Done. The button is in {channel}, and {role} answers the tickets.", "تم. الزر في {channel}، وتجيب رتبة {role} عن التذاكر.", "Fertig. Der Knopf ist in {channel}, und {role} beantwortet die Tickets.", "C’est fait. Le bouton est dans {channel} et {role} répond aux tickets.", "Listo. El botón está en {channel} y {role} responde a los tickets.", "Готово. Кнопка в {channel}, на обращения отвечает {role}.", "完成。按钮已发布在 {channel}，由 {role} 回复工单。"),
  settings: all(
    "**Ticket settings**\nButton: {channel}\nSupport role: {role}\nLanguage: {language}\nClosed tickets are deleted after (days): {days}\nOpen: {open} · Closed: {closed}",
    "**إعدادات التذاكر**\nالزر: {channel}\nرتبة الدعم: {role}\nاللغة: {language}\nتُحذف التذاكر المغلقة بعد (بالأيام): {days}\nالمفتوحة: {open} · المغلقة: {closed}",
    "**Ticket-Einstellungen**\nKnopf: {channel}\nSupport-Rolle: {role}\nSprache: {language}\nGeschlossene Tickets werden gelöscht nach (Tagen): {days}\nOffen: {open} · Geschlossen: {closed}",
    "**Réglages des tickets**\nBouton : {channel}\nRôle de support : {role}\nLangue : {language}\nSuppression des tickets fermés après (jours) : {days}\nOuverts : {open} · Fermés : {closed}",
    "**Ajustes de los tickets**\nBotón: {channel}\nRol de soporte: {role}\nIdioma: {language}\nLos tickets cerrados se borran tras (días): {days}\nAbiertos: {open} · Cerrados: {closed}",
    "**Настройки обращений**\nКнопка: {channel}\nРоль поддержки: {role}\nЯзык: {language}\nЗакрытые обращения удаляются через (дней): {days}\nОткрыто: {open} · Закрыто: {closed}",
    "**工单设置**\n按钮：{channel}\n支持角色：{role}\n语言：{language}\n关闭的工单删除期限（天）：{days}\n未关闭：{open} · 已关闭：{closed}"),
  allGood: all("Everything is set up correctly.", "كل الإعدادات صحيحة.", "Alles ist richtig eingerichtet.", "Tout est bien configuré.", "Todo está bien configurado.", "Всё настроено правильно.", "一切设置正确。"),

  data: all(
    "**What I keep about you**\nTickets you opened: {count}. For each one: your user id, its channel, its state and the times. Also your user id on tickets you claimed. The text is only in the ticket's channel.\n\nThe button deletes all of it in every server, **with the channels of your tickets and their messages**. This can't be undone.",
    "**ما أحفظه عنك**\nعدد التذاكر التي فتحتها: {count}. ولكل تذكرة: معرّفك وقناتها وحالتها وأوقاتها، وكذلك معرّفك في التذاكر التي تولّيتها. أما النص فموجود في قناة التذكرة فقط.\n\nيحذف الزر كل ذلك في جميع السيرفرات، **مع قنوات تذاكرك ورسائلها**. لا يمكن التراجع عن ذلك.",
    "**Was ich über dich speichere**\nVon dir geöffnete Tickets: {count}. Zu jedem: deine Nutzer-ID, der Kanal, der Zustand und die Zeiten. Dazu deine Nutzer-ID bei Tickets, die du übernommen hast. Der Text steht nur im Kanal des Tickets.\n\nDer Knopf löscht alles davon auf allen Servern, **samt den Kanälen deiner Tickets und ihren Nachrichten**. Das lässt sich nicht rückgängig machen.",
    "**Ce que je conserve sur toi**\nTickets que tu as ouverts : {count}. Pour chacun : ton identifiant, son salon, son état et les dates. Et ton identifiant sur les tickets que tu as pris en charge. Le texte ne se trouve que dans le salon du ticket.\n\nLe bouton supprime tout cela sur tous les serveurs, **avec les salons de tes tickets et leurs messages**. C’est irréversible.",
    "**Lo que guardo sobre ti**\nTickets que has abierto: {count}. De cada uno: tu identificador, su canal, su estado y las fechas. También tu identificador en los tickets que has asumido. El texto está solo en el canal del ticket.\n\nEl botón borra todo eso en todos los servidores, **con los canales de tus tickets y sus mensajes**. No se puede deshacer.",
    "**Что я храню о вас**\nОткрытых вами обращений: {count}. Для каждого: ваш идентификатор, канал, состояние и время. А также ваш идентификатор в обращениях, которые вы взяли. Текст есть только в канале обращения.\n\nКнопка удаляет всё это на всех серверах **вместе с каналами ваших обращений и их сообщениями**. Отменить это нельзя.",
    "**我保存的有关你的数据**\n你提交的工单：{count}。每个工单包括：你的用户 ID、频道、状态和时间。还有你认领的工单上的用户 ID。文字内容只在工单频道中。\n\n该按钮会删除所有服务器中的这些数据，**包括你的工单频道及其消息**。此操作无法撤销。"),
  dataButton: all("Delete all of it", "حذف كل ذلك", "Alles löschen", "Tout supprimer", "Borrar todo", "Удалить всё", "全部删除"),
  dataDone: all("Done. All of it is deleted.", "تم. حُذف كل ذلك.", "Erledigt. Alles davon ist gelöscht.", "C’est fait. Tout est supprimé.", "Listo. Todo está borrado.", "Готово. Всё это удалено.", "完成。以上数据已全部删除。"),
  dataPartly: all("Some tickets could not be deleted. Please try again later, or ask the support team.", "تعذّر حذف بعض التذاكر. يُرجى المحاولة لاحقًا أو سؤال فريق الدعم.", "Einige Tickets konnten nicht gelöscht werden. Versuch es später oder frag das Support-Team.", "Certains tickets n’ont pas pu être supprimés. Réessaie plus tard ou demande à l’équipe de support.", "No se pudieron borrar algunos tickets. Inténtalo más tarde o pregunta al equipo de soporte.", "Некоторые обращения не удалось удалить. Попробуйте позже или обратитесь в поддержку.", "部分工单无法删除。请稍后再试，或联系支持团队。"),
};

/** For checks: every text by key */
export const allTexts = texts;
