import { ButtonStyle, L, RoleSelectMenuBuilder, button, clean, freshMember, isGone, menu, o, oneByOne, oneLine, plain, row, rows } from "../../core/index.mjs";

const MAX_MENUS = 20;
const MAX_ROLES = 20;
const number = o.integer("number", L("Its number", "رقمها", "Seine Nummer", "Son numéro", "Su número", "Его номер", "编号"), { required: true, min: 1 });
const styles = {
  buttons: L("Buttons", "أزرار", "Knöpfe", "Boutons", "Botones", "Кнопки", "按钮"),
  list: L("Drop-down list", "قائمة منسدلة", "Auswahlliste", "Liste déroulante", "Lista desplegable", "Список", "下拉列表"),
};

/** The public message of a menu */
function view(x, guild, m) {
  const ids = JSON.parse(m.roles).filter((id) => guild.roles.cache.has(id));
  const name = (id) => guild.roles.cache.get(id).name;
  const hint = x.pub(guild.id, m.one ? "pickOne" : m.style === "list" ? "pickList" : "pick");
  const control = m.style === "list"
    ? [row(menu(`roles:${m.id}`, x.pub(guild.id, "placeholder"), ids.map((id) => ({ label: name(id), value: id })), { min: 0, max: m.one ? 1 : ids.length }))]
    : rows(ids.map((id) => button(`role:${m.id}:${id}`, name(id))));
  return x.card(plain(m.title), [m.text, ids.map((id) => `<%${id}>`).join(" ")].filter(Boolean).join("\n\n"), control, { thumb: guild.iconURL?.() ?? undefined, parts: [`-# ${hint}`] });
}
/** The private message in which a manager chooses the roles */
const chooser = (i, x, m) => x.card(`🎭 ${plain(m.title)}`, x.say(i, "chooseRoles", { max: MAX_ROLES }), [
  row(new RoleSelectMenuBuilder().setCustomId(`roles-chosen:${m.id}`).setPlaceholder(x.say(i, "pickSome")).setMinValues(1).setMaxValues(MAX_ROLES).setDefaultRoles(...JSON.parse(m.roles).filter((id) => i.guild.roles.cache.has(id)))),
]);
const mine = (i, x, id) => x.q("SELECT * FROM menus WHERE id = ? AND guild_id = ?").get(Number(id), i.guildId);

/** Gives exactly the wanted roles out of a menu, and leaves all others alone */
const apply = (i, x, m, change) => oneByOne(`roles:${i.guildId}:${i.user.id}`, async () => {
  const ids = JSON.parse(m.roles);
  const member = await freshMember(i.guild, i.user.id);
  if (!member.manageable) return x.reply(i, "aboveMe");
  const now = new Set(member.raw.roles ?? []);
  const had = ids.filter((id) => now.has(id));
  const wanted = change(had);
  if (wanted.some((id) => !had.includes(id) && !x.canGive(i.guild, id))) return x.reply(i, "roleNotGivable");
  ids.forEach((id) => now.delete(id));
  wanted.forEach((id) => now.add(id));
  const added = wanted.filter((id) => !had.includes(id)), removed = had.filter((id) => !wanted.includes(id));
  if (added.length || removed.length) await member.roles.set([...now], "Role menu");
  const list = (key, all) => (all.length ? x.say(i, key, { role: all.map((id) => `<%${id}>`).join(" ") }) : "");
  return x.reply(i, "changed", { text: [list("got", added), list("gave", removed)].filter(Boolean).join("\n") || x.say(i, "same") });
});

export default {
  id: "roles",
  name: L("Role Menus", "قوائم الرتب", "Rollen-Menüs", "Menus de rôles", "Menús de roles", "Меню ролей", "角色菜单"),
  color: 0xe0195f,
  about: L("Members pick their own roles with buttons", "يختار الأعضاء رتبهم بأنفسهم عبر الأزرار", "Mitglieder wählen ihre Rollen selbst per Knopf", "Les membres choisissent leurs rôles avec des boutons", "Los miembros eligen sus roles con botones", "Участники сами выбирают роли кнопками", "成员通过按钮自行选择角色"),
  stores: L("Nothing about you. Only the menus of a server: title, channel and roles.", "لا شيء عنك. فقط قوائم السيرفر: العنوان والقناة والرتب.", "Nichts über dich. Nur die Menüs eines Servers: Titel, Kanal und Rollen.", "Rien sur toi. Seulement les menus d’un serveur : titre, salon et rôles.", "Nada sobre ti. Solo los menús del servidor: título, canal y roles.", "О вас — ничего. Только меню сервера: название, канал и роли.", "不保存你的任何信息。仅保存服务器的菜单：标题、频道和角色。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "AssignRoles"],
  schema: "CREATE TABLE IF NOT EXISTS menus (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, channel_id TEXT, message_id TEXT, title TEXT, text TEXT, roles TEXT, one INTEGER, style TEXT);",
  texts: {
    pick: L("Press a button to get a role, and again to give it back.", "اضغط زرًا للحصول على رتبة، واضغطه مجددًا لإزالتها.", "Drück einen Knopf für eine Rolle, und noch einmal, um sie abzugeben.", "Appuie sur un bouton pour avoir un rôle, et encore pour le rendre.", "Pulsa un botón para tener un rol y otra vez para quitarlo.", "Нажмите кнопку, чтобы получить роль, и ещё раз, чтобы снять.", "按下按钮获得角色，再按一次移除。"),
    pickOne: L("Choose one. A new choice replaces the old one.", "اختر واحدة. الاختيار الجديد يحل محل القديم.", "Wähle eine. Eine neue Wahl ersetzt die alte.", "Choisis-en un. Un nouveau choix remplace l’ancien.", "Elige uno. La nueva elección sustituye a la anterior.", "Выберите одну. Новый выбор заменит прежний.", "选择一个。新的选择会替换旧的。"),
    pickList: L("Choose as many as you like. What you leave out is taken away.", "اختر ما تشاء. ما لا تختاره يُزال.", "Wähle so viele du willst. Was du weglässt, wird entfernt.", "Choisis-en autant que tu veux. Le reste est retiré.", "Elige los que quieras. Lo que dejes fuera se quita.", "Выберите сколько угодно. Невыбранное снимается.", "可多选。未选择的将被移除。"),
    placeholder: L("Choose your roles", "اختر رتبك", "Wähle deine Rollen", "Choisis tes rôles", "Elige tus roles", "Выберите роли", "选择你的角色"),
    chooseRoles: L("Now choose the roles (up to {max}). The menu is posted right after.", "اختر الآن الرتب (حتى {max}). تُنشر القائمة بعد ذلك مباشرة.", "Wähle jetzt die Rollen (bis zu {max}). Das Menü wird gleich danach gepostet.", "Choisis maintenant les rôles (jusqu’à {max}). Le menu est publié juste après.", "Elige ahora los roles (hasta {max}). El menú se publica justo después.", "Выберите роли (до {max}). Меню появится сразу после.", "现在选择角色（最多 {max} 个）。随后立即发布菜单。"),
    pickSome: L("Choose roles", "اختر الرتب", "Rollen wählen", "Choisir des rôles", "Elegir roles", "Выбрать роли", "选择角色"),
    changed: L("{text}", "{text}", "{text}", "{text}", "{text}", "{text}", "{text}"),
    same: L("Nothing changed.", "لم يتغير شيء.", "Nichts hat sich geändert.", "Rien n’a changé.", "No ha cambiado nada.", "Ничего не изменилось.", "没有变化。"),
    got: L("✅ Yours now: {role}", "✅ أصبحت لك: {role}", "✅ Jetzt deine: {role}", "✅ À toi maintenant : {role}", "✅ Ahora tuyo: {role}", "✅ Теперь ваше: {role}", "✅ 已获得：{role}"),
    gave: L("➖ Removed: {role}", "➖ أُزيلت: {role}", "➖ Entfernt: {role}", "➖ Retiré : {role}", "➖ Quitado: {role}", "➖ Снято: {role}", "➖ 已移除：{role}"),
    menus: L("Role menus", "قوائم الرتب", "Rollen-Menüs", "Menus de rôles", "Menús de roles", "Меню ролей", "角色菜单"),
  },
  commands: {
    "role-menu": {
      desc: L("Menus from which members pick roles", "قوائم يختار منها الأعضاء الرتب", "Menüs, aus denen Mitglieder Rollen wählen", "Menus où les membres choisissent des rôles", "Menús para que los miembros elijan roles", "Меню для выбора ролей", "供成员选择角色的菜单"),
      permission: "ManageRoles",
      subs: {
        create: {
          desc: L("Post a new menu", "نشر قائمة جديدة", "Ein neues Menü posten", "Publier un nouveau menu", "Publicar un menú nuevo", "Разместить новое меню", "发布新菜单"),
          options: [
            o.channel("channel", L("Where", "أين", "Wo", "Où", "Dónde", "Где", "位置"), { required: true }),
            o.string("title", L("The title", "العنوان", "Der Titel", "Le titre", "El título", "Название", "标题"), { required: true, min: 1, max: 100 }),
            o.string("text", L("A line under the title", "سطر تحت العنوان", "Eine Zeile unter dem Titel", "Une ligne sous le titre", "Una línea bajo el título", "Строка под названием", "标题下的说明"), { max: 500 }),
            o.string("style", L("How it looks", "شكلها", "Wie es aussieht", "Son apparence", "Cómo se ve", "Как выглядит", "样式"), { choices: styles }),
            o.boolean("only-one", L("Only one role at a time", "رتبة واحدة فقط في كل مرة", "Nur eine Rolle auf einmal", "Un seul rôle à la fois", "Solo un rol a la vez", "Только одна роль сразу", "一次只能选一个")),
          ],
          async run(i, x) {
            const channel = i.options.getChannel("channel", true);
            const problem = x.channelProblem(i, channel.id);
            if (problem) return x.reply(i, ...problem);
            if (x.q("SELECT COUNT(*) AS n FROM menus WHERE guild_id = ? AND message_id IS NOT NULL").get(i.guildId).n >= MAX_MENUS) return x.reply(i, "tooMany", { max: MAX_MENUS });
            const style = i.options.getString("style") ?? "buttons";
            const m = x.q("INSERT INTO menus (guild_id, channel_id, title, text, roles, one, style) VALUES (?, ?, ?, ?, '[]', ?, ?) RETURNING *")
              .get(i.guildId, channel.id, oneLine(i.options.getString("title", true)), clean(i.options.getString("text") ?? ""), i.options.getBoolean("only-one") ? 1 : 0, Object.hasOwn(styles, style) ? style : "buttons");
            return x.answer(i, chooser(i, x, m));
          },
        },
        change: {
          desc: L("Change a menu: its roles, title and text", "تغيير قائمة: رتبها وعنوانها ونصها", "Ein Menü ändern: Rollen, Titel und Text", "Modifier un menu : rôles, titre et texte", "Cambiar un menú: roles, título y texto", "Изменить меню: роли, название и текст", "更改菜单：角色、标题和说明"),
          options: [
            number,
            o.string("title", L("A new title", "عنوان جديد", "Ein neuer Titel", "Un nouveau titre", "Un título nuevo", "Новое название", "新标题"), { max: 100 }),
            o.string("text", L("A new line below the title", "سطر جديد تحت العنوان", "Eine neue Zeile unter dem Titel", "Une nouvelle ligne sous le titre", "Una línea nueva bajo el título", "Новая строка под названием", "标题下的新说明"), { max: 500 }),
          ],
          run(i, x) {
            const m = mine(i, x, i.options.getInteger("number", true));
            if (!m) return x.reply(i, "empty");
            const title = oneLine(i.options.getString("title") ?? "") || m.title, text = clean(i.options.getString("text") ?? "") || m.text;
            return x.answer(i, chooser(i, x, x.q("UPDATE menus SET title = ?, text = ? WHERE id = ? RETURNING *").get(title, text, m.id)));
          },
        },
        list: {
          desc: L("Show the menus and their numbers", "عرض القوائم وأرقامها", "Die Menüs und ihre Nummern zeigen", "Afficher les menus et leurs numéros", "Mostrar los menús y sus números", "Показать меню и их номера", "显示菜单及编号"),
          run: (i, x) => x.list(i, "menus"),
        },
        delete: {
          desc: L("Delete a menu. Members keep their roles.", "حذف قائمة. يحتفظ الأعضاء برتبهم.", "Ein Menü löschen. Mitglieder behalten ihre Rollen.", "Supprimer un menu. Les membres gardent leurs rôles.", "Borrar un menú. Los miembros conservan sus roles.", "Удалить меню. Роли у участников останутся.", "删除菜单。成员保留其角色。"),
          options: [number],
          async run(i, x) {
            const menu = x.q("DELETE FROM menus WHERE guild_id = ? AND id = ? RETURNING *").get(i.guildId, i.options.getInteger("number", true));
            if (!menu) return x.reply(i, "empty");
            await x.defer(i);
            if (menu.message_id) await x.client.messages.delete(menu.channel_id, menu.message_id).catch((error) => isGone(error) || x.log(error));
            return x.reply(i, "done");
          },
        },
      },
    },
  },
  lists: {
    menus: (i, x) => ({ title: `🎭 ${x.say(i, "menus")}`, lines: x.q("SELECT * FROM menus WHERE guild_id = ? AND message_id IS NOT NULL").all(i.guildId).map((m) => `**${m.id}** · ${plain(m.title)} · <#${m.channel_id}>\n-# ${JSON.parse(m.roles).map((id) => `<%${id}>`).join(" ")}`) }),
  },
  buttons: {
    "roles-chosen": {
      permission: "ManageRoles",
      async run(i, x, id) {
        const m = mine(i, x, id);
        if (!m || !i.values?.length) return x.reply(i, "gone");
        const before = JSON.parse(m.roles);
        if (!i.values.every((role) => before.includes(role) || x.canGive(i.guild, role, i.member))) return x.reply(i, "roleNotGivable");
        m.roles = JSON.stringify(i.values.slice(0, MAX_ROLES));
        await i.deferUpdate();
        if (!x.client.channels.cache.has(m.channel_id)) return x.reply(i, "gone");
        // A message that somebody deleted is posted again
        const there = m.message_id && (await x.client.channels.cache.get(m.channel_id).messages.edit(m.message_id, view(x, i.guild, m)).catch((error) => { if (isGone(error)) return null; throw error; }));
        if (!there) {
          const message = await x.send(m.channel_id, view(x, i.guild, m));
          if (!message) return x.reply(i, "gone");
          m.message_id = message.id;
        }
        x.q("UPDATE menus SET roles = ?, message_id = ? WHERE id = ?").run(m.roles, m.message_id, m.id);
        return x.reply(i, "done");
      },
    },
    async role(i, x, id, roleId) {
      const m = mine(i, x, id);
      if (!m || !JSON.parse(m.roles).includes(roleId)) return x.reply(i, "gone");
      await x.defer(i);
      return apply(i, x, m, (had) => (had.includes(roleId) ? had.filter((r) => r !== roleId) : m.one ? [roleId] : [...had, roleId]));
    },
    async roles(i, x, id) {
      const m = mine(i, x, id);
      const ids = m ? JSON.parse(m.roles) : [];
      if (!m || !(i.values ?? []).every((v) => ids.includes(v)) || (m.one && i.values.length > 1)) return x.reply(i, "gone");
      await x.defer(i);
      return apply(i, x, m, () => i.values ?? []);
    },
  },
  hourly: (x) => x.q("DELETE FROM menus WHERE message_id IS NULL").run(),
};
