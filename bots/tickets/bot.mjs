// Ticket Desk was the first bot of the collection and keeps its own files.
import { fileURLToPath } from "node:url";
import { Client, Events, GatewayIntentBits } from "@zrzur/sdk/bot";
import { inviteOf, serverAddress } from "../../core/address.mjs";
import { L } from "../../core/text.mjs";
import { commands } from "./commands.mjs";
import { openStore } from "./store.mjs";
import { installTickets } from "./tickets.mjs";

export const commandsJSON = () => commands.map((command) => command.toJSON());

export async function start() {
  const token = process.env.ZRZUR_BOT_TOKEN;
  if (!token) throw new Error("ZRZUR_BOT_TOKEN is empty");
  const store = openStore(fileURLToPath(new URL("../../data/tickets.db", import.meta.url)));
  const client = new Client({ ...serverAddress(), intents: [GatewayIntentBits.Guilds], onError: (error) => console.error("[tickets]", error.message) });
  const stopTickets = installTickets(client, store);
  client.once(Events.ClientReady, (ready) =>
    console.log(`[tickets] ready as ${ready.user.tag} in ${ready.guilds.cache.size} servers. Add it: ${inviteOf(ready)}`));
  const stop = () => { stopTickets(); client.destroy(); process.exit(0); };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  await client.login(token);
}

/** What the documents say about this bot */
export const about = {
  id: "tickets",
  name: L("Ticket Desk", "مكتب التذاكر", "Ticket Desk", "Ticket Desk", "Ticket Desk", "Ticket Desk", "工单台"),
  color: 0xe0195f,
  about: L("Private support tickets with a form, for your support team", "تذاكر دعم خاصة مع نموذج لفريق الدعم", "Private Support-Tickets mit Formular für dein Support-Team", "Tickets de support privés avec formulaire", "Tickets de soporte privados con formulario", "Личные обращения в поддержку с формой", "带表单的私密支持工单"),
  stores: L("Your user id, the ids of the server and the ticket channel, the ticket's state, who claimed it and the times. Never the text. A closed ticket is deleted after 14 days, or 1 to 90 if the server chose so.", "معرّفك ومعرّفا السيرفر وقناة التذكرة وحالتها ومن تولّاها والأوقات، ولا يُحفظ النص أبدًا. تُحذف التذكرة المغلقة بعد 14 يومًا، أو من 1 إلى 90 يومًا إذا اختار السيرفر ذلك.", "Deine Nutzer-ID, die IDs von Server und Ticket-Kanal, der Zustand, wer es übernommen hat und die Zeiten. Nie den Text. Ein geschlossenes Ticket wird nach 14 Tagen gelöscht, oder nach 1 bis 90, wenn der Server das so gewählt hat.", "Ton identifiant, ceux du serveur et du salon du ticket, son état, qui s’en occupe et les dates. Jamais le texte. Un ticket fermé est supprimé après 14 jours, ou de 1 à 90 si le serveur l’a choisi.", "Tu identificador, los del servidor y del canal del ticket, su estado, quién se ocupa y las fechas. Nunca el texto. Un ticket cerrado se borra a los 14 días, o entre 1 y 90 si el servidor lo eligió.", "Ваш идентификатор, идентификаторы сервера и канала обращения, его состояние, кто им занимается и время. Никогда не текст. Закрытое обращение удаляется через 14 дней или через 1–90, если так выбрал сервер.", "你的用户 ID、服务器和工单频道的 ID、工单状态、处理人和时间，绝不保存文字。已关闭的工单在 14 天后删除，服务器也可设为 1 至 90 天。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "ReadMessageHistory", "ManageChannels", "ManagePermissions"],
};
