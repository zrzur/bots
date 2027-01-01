// The drawn signs inside messages, buttons and menus. `node run.mjs emojis SERVER_ID` uploads them once as custom emojis
// and notes their ids in data/emojis.json. Until then, and for every sign that is missing there, the usual emoji is shown.
import { existsSync, readFileSync } from "node:fs";

/** Emoji → drawing in core/sprites.mjs. The most important ones first, in case a server has room for a few only. */
export const SIGNS = {
  "✅": "yes", "🎉": "party", "🎁": "giveaways", "🏆": "trophy", "👋": "wave", "🔒": "lock", "🔓": "unlock", "🗑": "trash", "⚠": "warning", "⚙": "gear", "✖": "no", "❌": "no", "🪙": "coin", "🎂": "birthdays",
  "🥇": "medal_1", "🥈": "medal_2", "🥉": "medal_3", "👥": "people", "🔁": "loop", "🔄": "loop", "📿": "beads", "📣": "herald", "📖": "book", "🎭": "roles", "💡": "ideas", "🎫": "tickets", "🔗": "link", "↩": "back", "➖": "minus",
  "👍": "up", "👎": "down", "💬": "chat", "🛍": "bag", "🛒": "cart", "⏸": "pause", "▶️": "play", "⏰": "clock", "⏳": "hourglass", "🔥": "fire", "❓": "question", "✂": "scissors", "🪨": "rock", "📄": "paper", "🤝": "equal", "📤": "send", "✏": "pencil", "✉": "letter", "🖼": "picture", "🗓": "calendar", "📅": "calendar",
  "🕌": "mosque", "🤲": "dua", "🌌": "night", "🌅": "dawn", "☀": "sun", "🌤": "day", "🌇": "evening", "🌙": "moon", "🕋": "kaaba", "🔨": "hammer", "🛠": "hammer", "🔇": "mute", "👢": "boot", "🕊": "dove", "🚩": "flag", "🙋": "hand", "📜": "scroll", "🎯": "target",
  "🔴": "red", "🟡": "yellow", "⚪": "empty", "⭕": "circle", "🟢": "green", "🔹": "gem_blue", "🧠": "memory", "🔑": "key", "📊": "polls", "🔔": "reminders", "💣": "bomb", "▪️": "slot", "2️⃣": "n2", "4️⃣": "n4", "8️⃣": "n8", "🔶": "n16", "🟠": "n32", "🟤": "n64", "🟣": "n128", "🔵": "n256", "💚": "n512", "🟨": "n1k", "🌟": "n2k", "⭐": "star", "💎": "diamond", "👑": "crown",
  "⬅": "left", "➡": "right", "⬆": "top", "⬇": "bottom", "◀": "left", "▶": "right", "▫": "slot", "🟩": "sq_green", "🟥": "sq_red", "⬜": "sq_white",
};
export const NAMES = [...new Set(Object.values(SIGNS))];

const file = new URL("../data/emojis.json", import.meta.url);
let ids = {};
/** Takes the ids that `emojis` has noted. Tests give their own. */
export function useEmojis(known = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}) {
  ids = Object.fromEntries(Object.entries(known).filter(([, id]) => /^[0-9A-Z]{26}$/.test(id)));
}
useEmojis();

const keys = Object.keys(SIGNS).sort((a, b) => b.length - a.length);
const pattern = new RegExp(`(?:${keys.join("|")})\\uFE0F?`, "gu");
const idOf = (emoji) => ids[SIGNS[emoji] ?? SIGNS[emoji.replace(/\uFE0F$/, "")]];
/**
 * Texts with the drawn signs in place of emojis. Each sign takes 28 of the 4000 letters a message may have:
 * when that gets too much, all the texts of this message keep the usual emojis.
 */
export function withSignsAll(texts, max = 3950) {
  if (!Object.keys(ids).length) return texts;
  const changed = texts.map((text) => text.replace(pattern, (emoji) => (idOf(emoji) ? `:${idOf(emoji)}:` : emoji)));
  return changed.join("").length <= max ? changed : texts;
}
/** One plain message. Its limit is 2000 letters. */
export const withSigns = (text) => (typeof text === "string" ? withSignsAll([text], 1950)[0] : text);
/** The same for the sign on a button or in a menu */
export const signOf = (emoji) => (emoji && idOf(emoji)) || emoji;
