// Texts that every bot needs.
import { L } from "./text.mjs";

export const common = {
  serverOnly: L("This works only in a server.", "يعمل هذا داخل السيرفرات فقط.", "Das geht nur auf einem Server.", "Cela ne fonctionne que dans un serveur.", "Esto solo funciona en un servidor.", "Это работает только на сервере.", "此功能只能在服务器中使用。"),
  needPermission: L("You need this permission: {name}", "تحتاج إلى هذه الصلاحية: {name}", "Dafür brauchst du diese Berechtigung: {name}", "Il te faut cette permission : {name}", "Necesitas este permiso: {name}", "Нужно это право: {name}", "你需要此权限：{name}"),
  botNeeds: L("I need this permission here: {name}", "أحتاج هنا إلى هذه الصلاحية: {name}", "Ich brauche hier diese Berechtigung: {name}", "Il me faut ici cette permission : {name}", "Aquí necesito este permiso: {name}", "Мне нужно здесь это право: {name}", "我在这里需要此权限：{name}"),
  wentWrong: L("Something went wrong. Please try again.", "حدث خطأ ما. يُرجى المحاولة مرة أخرى.", "Etwas ist schiefgegangen. Bitte versuch es noch einmal.", "Une erreur est survenue. Réessaie.", "Algo salió mal. Inténtalo de nuevo.", "Что-то пошло не так. Попробуйте ещё раз.", "出了点问题，请重试。"),
  gone: L("This is no longer available.", "لم يعد هذا متاحًا.", "Das gibt es nicht mehr.", "Ceci n’est plus disponible.", "Esto ya no está disponible.", "Это больше недоступно.", "此内容已不可用。"),
  notYours: L("This is not for you.", "هذا ليس لك.", "Das ist nicht für dich.", "Ceci n’est pas pour toi.", "Esto no es para ti.", "Это не для вас.", "这不是给你的。"),
  badValue: L("This value does not fit: {name}", "هذه القيمة غير مناسبة: {name}", "Dieser Wert passt nicht: {name}", "Cette valeur ne convient pas : {name}", "Este valor no es válido: {name}", "Неподходящее значение: {name}", "此值无效：{name}"),
  done: L("Done.", "تم.", "Erledigt.", "C’est fait.", "Listo.", "Готово.", "完成。"),
  empty: L("There is nothing here yet.", "لا يوجد شيء هنا بعد.", "Hier ist noch nichts.", "Il n’y a encore rien ici.", "Aquí todavía no hay nada.", "Здесь пока ничего нет.", "这里还没有内容。"),
  tooMany: L("The limit is reached: {max}", "بلغت الحد الأقصى: {max}", "Die Grenze ist erreicht: {max}", "La limite est atteinte : {max}", "Se ha alcanzado el límite: {max}", "Достигнут предел: {max}", "已达到上限：{max}"),
  setupFirst: L("This is not set up yet. A person with Manage Server can do it with `/settings`.", "لم يُعَدّ هذا بعد. يستطيع من لديه صلاحية إدارة السيرفر إعداده عبر `/settings`.", "Das ist noch nicht eingerichtet. Wer den Server verwalten darf, macht das mit `/settings`.", "Ce n’est pas encore configuré. Une personne qui gère le serveur peut le faire avec `/settings`.", "Aún no está configurado. Quien gestiona el servidor puede hacerlo con `/settings`.", "Это ещё не настроено. Управляющий сервером может сделать это командой `/settings`.", "尚未设置。拥有“管理服务器”权限的人可以使用 `/settings` 进行设置。"),
  aboveMe: L("I can't change your roles: the owner and people with a role above mine are out of my reach.", "لا أستطيع تغيير رتبك: مالك السيرفر ومن رتبته أعلى من رتبتي خارج صلاحيتي.", "Deine Rollen kann ich nicht ändern: Besitzer und Leute mit einer Rolle über meiner sind für mich tabu.", "Je ne peux pas modifier tes rôles : le propriétaire et les rôles au-dessus du mien sont hors de ma portée.", "No puedo cambiar tus roles: el propietario y quien tiene un rol por encima del mío están fuera de mi alcance.", "Я не могу менять ваши роли: владелец и люди с ролью выше моей мне недоступны.", "我无法更改你的角色：服务器所有者以及角色高于我的人不在我的权限范围内。"),
  roleNotGivable: L("I can't give this role. It has to be below my role and below yours, give no moderation rights, and not belong to a bot.", "لا أستطيع منح هذه الرتبة. يجب أن تكون أدنى من رتبتي ومن رتبتك، وألا تمنح صلاحيات إشراف، وألا تكون رتبة بوت.", "Diese Rolle kann ich nicht vergeben. Sie muss unter meiner und deiner Rolle stehen, darf keine Moderationsrechte geben und keinem Bot gehören.", "Je ne peux pas donner ce rôle. Il doit être sous le mien et sous le vôtre, sans droits de modération, et ne pas appartenir à un bot.", "No puedo dar este rol. Debe estar por debajo del mío y del tuyo, no dar permisos de moderación ni pertenecer a un bot.", "Я не могу выдать эту роль. Она должна быть ниже моей и вашей, не давать прав модерации и не принадлежать боту.", "我无法授予此角色。它必须低于我和你的角色，不含管理权限，也不能属于机器人。"),
  help: L("Commands", "الأوامر", "Befehle", "Commandes", "Comandos", "Команды", "命令"),
  language: L("Language", "اللغة", "Sprache", "Langue", "Idioma", "Язык", "语言"),
  settingsTitle: L("Settings", "الإعدادات", "Einstellungen", "Réglages", "Ajustes", "Настройки", "设置"),
  forTeam: L("For the team", "للفريق", "Für das Team", "Pour l’équipe", "Para el equipo", "Для команды", "团队使用"),
  appsMenu: L("In the Apps menu of a person or message", "في قائمة التطبيقات عند شخص أو رسالة", "Im Apps-Menü einer Person oder Nachricht", "Dans le menu Apps d’une personne ou d’un message", "En el menú Apps de una persona o mensaje", "В меню «Приложения» человека или сообщения", "在用户或消息的应用菜单中"),
  addMe: L("Add to a server", "أضفه إلى سيرفر", "Zu einem Server hinzufügen", "Ajouter à un serveur", "Añadir a un servidor", "Добавить на сервер", "添加到服务器"),
  choose: L("What do you want to change?", "ماذا تريد أن تغيّر؟", "Was möchtest du ändern?", "Que veux-tu modifier ?", "¿Qué quieres cambiar?", "Что изменить?", "你想更改什么？"),
  pick: L("Choose", "اختر", "Auswählen", "Choisir", "Elegir", "Выберите", "选择"),
  back: L("Back", "رجوع", "Zurück", "Retour", "Volver", "Назад", "返回"),
  turnOff: L("Switch off", "إيقاف", "Ausschalten", "Désactiver", "Desactivar", "Выключить", "关闭"),
  saved: L("✅ Saved", "✅ تم الحفظ", "✅ Gespeichert", "✅ Enregistré", "✅ Guardado", "✅ Сохранено", "✅ 已保存"),
  off: L("off", "غير مفعّل", "aus", "désactivé", "desactivado", "выключено", "关闭"),
  yes: L("yes", "نعم", "ja", "oui", "sí", "да", "是"),
  no: L("no", "لا", "nein", "non", "no", "нет", "否"),
  dataTitle: L("What I keep", "ما أحفظه", "Was ich speichere", "Ce que je conserve", "Lo que guardo", "Что я храню", "我保存的内容"),
  dataCount: L("Entries about you: {count}", "السجلات عنك: {count}", "Einträge über dich: {count}", "Entrées à ton sujet : {count}", "Entradas sobre ti: {count}", "Записей о вас: {count}", "关于你的记录：{count}"),
  dataButton: L("Delete my data everywhere", "احذف بياناتي في كل السيرفرات", "Meine Daten überall löschen", "Supprimer mes données partout", "Borrar mis datos en todas partes", "Удалить мои данные везде", "删除我在所有服务器的数据"),
  dataDone: L("Your data is deleted.", "حُذفت بياناتك.", "Deine Daten sind gelöscht.", "Tes données sont supprimées.", "Tus datos se han borrado.", "Ваши данные удалены.", "你的数据已删除。"),
};

export const commonCommands = {
  help: L("What this bot can do", "ما يستطيع هذا البوت فعله", "Was dieser Bot kann", "Ce que ce bot sait faire", "Qué puede hacer este bot", "Что умеет этот бот", "这个机器人能做什么"),
  myData: L("See and delete what this bot keeps about you", "عرض ما يحفظه هذا البوت عنك وحذفه", "Sehen und löschen, was dieser Bot über dich speichert", "Voir et supprimer ce que ce bot conserve sur toi", "Ver y borrar lo que este bot guarda sobre ti", "Посмотреть и удалить ваши данные у этого бота", "查看并删除此机器人保存的有关你的数据"),
  settings: L("Settings of this bot", "إعدادات هذا البوت", "Einstellungen dieses Bots", "Réglages de ce bot", "Ajustes de este bot", "Настройки этого бота", "此机器人的设置"),
  language: L("Language of public messages", "لغة الرسائل العامة", "Sprache der öffentlichen Nachrichten", "Langue des messages publics", "Idioma de los mensajes públicos", "Язык общих сообщений", "公开消息的语言"),
};

/** Permissions by the names that the app shows, so that people find them there */
export const permissionNames = {
  ManageGuild: L("Manage server", "إدارة السيرفر", "Server verwalten", "Gérer le serveur", "Gestionar servidor", "Управление сервером", "管理服务器"),
  ManageMessages: L("Manage messages", "إدارة الرسائل", "Nachrichten verwalten", "Gérer les messages", "Gestionar mensajes", "Управление сообщениями", "管理消息"),
  ManageChannels: L("Manage channels", "إدارة القنوات", "Kanäle verwalten", "Gérer les salons", "Gestionar canales", "Управление каналами", "管理频道"),
  ManagePermissions: L("Manage permissions", "إدارة الصلاحيات", "Berechtigungen verwalten", "Gérer les permissions", "Gestionar permisos", "Управление разрешениями", "管理权限"),
  ManageRoles: L("Manage roles", "إدارة الأدوار", "Rollen verwalten", "Gérer les rôles", "Gestionar roles", "Управление ролями", "管理角色"),
  AssignRoles: L("Assign roles", "منح الأدوار", "Rollen zuweisen", "Attribuer des rôles", "Asignar roles", "Назначать роли", "分配角色"),
  ManageEvents: L("Manage events", "إدارة الفعاليات", "Events verwalten", "Gérer les événements", "Gestionar eventos", "Управлять событиями", "管理活动"),
  ModerateMembers: L("Timeout members", "إيقاف الأعضاء مؤقتًا", "Mitglieder Timeouten", "Exclure temporairement des membres", "Aislar temporalmente a miembros", "Выдавать тайм-аут участникам", "禁言成员"),
  KickMembers: L("Kick members", "طرد الأعضاء", "Mitglieder kicken", "Expulser des membres", "Expulsar miembros", "Выгонять участников", "踢出成员"),
  BanMembers: L("Ban members", "حظر الأعضاء", "Mitglieder sperren", "Bannir des membres", "Banear miembros", "Банить участников", "封禁成员"),
  ViewChannel: L("View channel", "عرض القناة", "Kanal ansehen", "Voir le salon", "Ver canal", "Просматривать канал", "查看频道"),
  SendMessages: L("Send messages", "إرسال الرسائل", "Nachrichten senden", "Envoyer des messages", "Enviar mensajes", "Отправлять сообщения", "发送消息"),
  ReadMessageHistory: L("Read message history", "قراءة سجل الرسائل", "Nachrichtenverlauf lesen", "Lire l’historique des messages", "Leer el historial de mensajes", "Читать историю сообщений", "读取消息历史"),
  EmbedLinks: L("Send embeds", "إرسال محتوى مضمّن", "Einbettungen senden", "Envoyer des intégrations", "Enviar contenido incrustado", "Отправлять встраиваемый контент", "发送嵌入内容"),
  AttachFiles: L("Upload files", "رفع الملفات", "Dateien hochladen", "Téléverser des fichiers", "Subir archivos", "Загрузить файлы", "上传文件"),
  CreatePublicThreads: L("Create public threads", "إنشاء مواضيع عامة", "Öffentliche Threads erstellen", "Créer des fils publics", "Crear hilos públicos", "Создавать публичные ветки", "创建公开子区"),
};
