// The icons and covers of the bots, all built the same way from the signs in core/sprites.mjs.
import { Picture } from "../core/pixel.mjs";
import { DRAW, shape } from "../core/sprites.mjs";

/** A new bot without a sign of its own borrows the star until it has one */
const signFor = (id) => (Object.hasOwn(DRAW, id) ? id : "stars");

/** 64 × 64 pixels, enlarged sixteen times. Nothing important is near the corners, so it can also be shown round. */
export const icon = (id) => new Picture(64, 64, { back: "pink" }).panel(0, 0, 64, 64, { pink: true, r: 0, flow: "M 7 0 C 9 16 2 26 16 32 C 37 41 59 37 55 64" }).sign(shape(signFor(id)), signFor(id), 32, 32, 34, { outline: 3 }).png(16);

/** 375 × 125 pixels, enlarged four times. The lower left corner stays free: there an app puts the icon. */
export function cover(id, bot, commands) {
  const [one, two] = commands.filter((command) => command.length < 12), p = new Picture(375, 125, { back: "pink" }), sign = signFor(id);
  p.panel(0, 0, 375, 125, { pink: true, r: 0, flow: "M 22 0 C 22 30 45 30 42 52 C 40 82 140 62 152 78 C 160 90 214 84 222 125" });
  p.sign(shape(sign), sign, 118, 58, 60, { outline: 4 });
  if (one) p.label(`/${one}`, 44, 22);
  if (two) p.label(`/${two}`, 166, 106, { dark: true });
  return p.big(bot.name.en, 353, 72, { size: 40, align: "end", room: 190, least: 22 }).text("for Zrzur", 352, 96, { size: 20, align: "end", room: 180 }).png(4);
}

/** The picture of the whole collection: every bot's sign, and the name */
export function collection(ids, { width = 375, height = 125, by = 4, columns = 6, size = 24, gap = 30 } = {}) {
  const p = new Picture(width, height, { back: "pink" }), middle = height / 2;
  const left = width - 24 - (columns - 1) * gap, top = middle - (gap * (Math.ceil(ids.length / columns) - 1)) / 2;
  const edge = left - size / 2 - 3;
  p.panel(0, 0, width, height, { pink: true, r: 0, flow: `M 0 ${height * 0.86} C ${edge * 0.5} ${height * 0.95} ${edge} ${height * 0.9} ${edge} ${middle} C ${edge} ${height * 0.08} ${width * 0.8} ${height * 0.06} ${width} ${height * 0.1}` });
  ids.forEach((id, n) => p.sign(shape(signFor(id)), signFor(id), left + (n % columns) * gap, Math.round(top + Math.floor(n / columns) * gap), size, { outline: 2 }));
  const room = edge - 28;
  return p.big("Bots for Zrzur", 22, Math.round(middle) + 2, { size: 30, room, least: 16 }).text("Take one, build on it", 23, Math.round(middle) + 20, { room }).png(by);
}
