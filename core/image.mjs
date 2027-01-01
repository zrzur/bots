// The pictures the bots draw, 300 pixels wide and enlarged. core/pixel.mjs has the parts they are made of.
import { drawable } from "./draw.mjs";
import { Picture, avatarData, moving, wrap } from "./pixel.mjs";
import { shape } from "./sprites.mjs";

export { avatarData, drawable };
const W = 300, M = 7, IN = W - 2 * M, GAP = 4;
const hop = (t, high = 2) => -Math.round(Math.abs(Math.sin(t * Math.PI)) * high);
const put = (p, name, x, y, size, options) => p.sign(shape(name), name, x, y, size, options);

/** 1204210 → 1.2M, so that it fits */
export const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e5 ? `${Math.floor(n / 1e3)}K` : String(n));

/** About one person: { name, avatar, title, big, bigLabel, stats: [[label, value] × 3], ratio, note, rtl }. `party` makes it move. */
export function personCard({ name, avatar, title, big, bigLabel = "", stats = [], ratio = 0, note = "", rtl, party = false }) {
  const [place, points, time] = stats;
  const draw = (t) => {
    const p = new Picture(W, 142, { rtl });
    p.panel(M, M, IN, 78, { pink: true, flow: "M 160 7 C 158 18 222 6 222 34 C 222 62 162 66 154 85" }).face(name, avatar, 17, 18, 56);
    p.big(drawable(name), 84, 46, { size: 26, room: 132, least: 15 }).text(drawable(title), 85, 64, { room: 110 });
    if (place) p.label(place[1], 30, 74, { dark: true });
    p.big(big, 256, 71, { size: 36, align: "middle", room: 66 }).label(bigLabel, 256, 23 + (party ? hop(t) : 0), { room: 60 });
    if (party) put(p, "star", 214, 22 + hop(t + 0.5, 3), 15, { outline: 2 });
    p.panel(M, M + 78 + GAP, IN, 46).bar(17, 97, 266, 8, ratio).text(note, 17, 120, { color: "soft", room: 158 });
    if (time) p.text(time[1], 283, 120, { align: "end", room: 40 });
    if (points) p.text(`${points[1]} ${points[0]}`, 240, 120, { align: "end", room: 62 });
    return p;
  };
  return party ? moving(draw) : draw(0).png();
}

/** A greeting that moves: { id, sign, name, avatar, line, under, rtl } */
export function banner({ id, sign: what = id, name, avatar, line, under = "", rtl }) {
  return moving((t) => {
    const p = new Picture(W, 142, { rtl });
    p.panel(M, M, IN, 96, { pink: true, flow: "M 232 7 C 232 20 222 24 222 40 C 224 88 140 84 84 92 C 60 95 50 100 46 103" }).face(name, avatar, 19, 24, 60);
    const words = wrap(line, 128, 2);
    words.forEach((l, n) => p.text(l, 92, (words.length > 1 ? 20 : 33) + n * 14, { room: 130 }));
    p.big(drawable(name), 91, words.length > 1 ? 79 : 74, { size: words.length > 1 ? 30 : 34, room: 124, least: 17 });
    put(p, what, 255, 56 + hop(t, 3), 48, { outline: 4 });
    return p.panel(M, M + 96 + GAP, IN, 28, { flow: "M 42 107 C 30 114 23 122 23 135" }).text(under, W / 2, 121, { align: "middle", room: 200 });
  });
}

/** A leaderboard: rows [{ name, value, avatar }] */
export function board({ title, rows, rtl }) {
  const rest = rows.slice(3), lines = Math.ceil(rest.length / 2), p = new Picture(W, 129 + lines * 27 + 3, { rtl });
  p.panel(M, M, IN, 32, { pink: true, flow: "M 236 7 C 236 24 270 20 274 39" }); put(p, "trophy", 23, 23, 18, { on: "pink" }); p.big(title, 38, 29, { size: 17, room: 210, least: 12 });
  rows.slice(0, 3).forEach((r, n) => {
    const x = M + n * 96, w = n === 2 ? 94 : 92, mid = x + w / 2;
    p.panel(x, 43, w, 82, { pink: n === 0 }).face(r.name, r.avatar, mid - 18, 49, 36, { pink: n === 0 }).label(`#${n + 1}`, mid + 24, 80, { dark: n === 0 });
    p.big(drawable(r.name), mid, 103, { size: 16, align: "middle", room: w - 10, least: 12 }).text(r.value, mid, 117, { color: n ? "soft" : "white", align: "middle", room: w - 12 });
  });
  rest.forEach((r, n) => { const x = M + (n % 2) * 145, y = 129 + Math.floor(n / 2) * 27; p.panel(x, y, 141, 23).text(String(n + 4), x + 8, y + 12, { color: "pink" }).text(drawable(r.name), x + 24, y + 12, { room: 62 }).text(r.value, x + 133, y + 12, { color: "soft", align: "end", room: 44 }); });
  return p.png();
}

/** The prayer times of a day: { city, date, label, next: { name, time }, times: [{ key, name, time, past, now }], rtl } */
export function prayerBoard({ city, date, times, next, label, rtl }) {
  const signs = { fajr: "night", sunrise: "dawn", dhuhr: "sun", asr: "day", maghrib: "evening", isha: "moon" }, p = new Picture(W, 166, { rtl });
  p.panel(M, M, IN, 44, { pink: true, flow: "M 224 7 C 224 32 272 22 276 51" }); put(p, "mosque", 31, 29, 28, { on: "pink" });
  p.big(city, 52, 29, { size: 18, room: 190, least: 12 }).text(date, 52, 42, { room: 190 });
  p.panel(M, 55, 96, 104).text(label, 15, 69, { color: "soft", room: 80 }).big(next.name, 15, 99, { size: 20, room: 80, least: 12 }).big(next.time, 14, 138, { size: 30, color: "pink", room: 84 });
  times.forEach((t, n) => {
    const x = 107 + (n % 3) * 63, y = 55 + Math.floor(n / 3) * 54, w = n % 3 === 2 ? 60 : 59, mid = x + w / 2, dim = t.past && !t.now;
    p.panel(x, y, w, 50, { pink: t.now }); put(p, signs[t.key] ?? "moon", mid, y + 11, 14, { on: t.now ? "pink" : "dark" });
    p.text(t.name, mid, y + 25, { color: t.now ? "white" : dim ? "grey" : "soft", align: "middle", room: w - 6 }).text(t.time, mid, y + 41, { color: dim ? "grey" : "white", align: "middle", room: w - 6 });
  });
  return p.png();
}

/** Who won, in motion: { line, prize, people: [{ name, avatar }], rtl } */
export function winners({ line, prize, people, rtl }) {
  const shown = people.slice(0, 4), wide = Math.floor((IN - (shown.length - 1) * GAP) / shown.length);
  return moving((t) => {
    const p = new Picture(W, 146, { rtl });
    p.panel(M, M, IN, 70, { pink: true, flow: "M 130 7 C 130 24 222 10 222 34 C 222 66 196 70 186 77" }).text(line, 19, 28, { room: 190 }).big(drawable(prize, 60), 18, 57, { size: 22, room: 196, least: 13 });
    put(p, "giveaways", 255, 43 + hop(t, 3), 42, { outline: 4 });
    shown.forEach((one, n) => {
      const x = M + n * (wide + GAP), w = n === shown.length - 1 ? W - M - x : wide;
      p.panel(x, 81, w, 58);
      if (shown.length === 1) { p.face(one.name, one.avatar, x + 10, 90, 40, { pink: false }).big(drawable(one.name), x + 60, 118, { size: 24, room: 160, least: 13 }); put(p, "trophy", 264, 110 + hop(t + 0.5), 26); } else p.face(one.name, one.avatar, x + Math.round((w - 30) / 2), 87, 30, { pink: false }).text(drawable(one.name), x + w / 2, 128, { align: "middle", room: w - 8 });
    });
    return p;
  });
}

/** How a poll ended: { title, line, rows: [{ name, count, share, best }], rtl } */
export function chart({ title, line, rows, rtl }) {
  const lines = wrap(drawable(title, 120), 220, 2), top = 30 + lines.length * 15, p = new Picture(W, M + top + GAP + rows.length * 29 + 3, { rtl });
  p.panel(M, M, IN, top, { pink: true, flow: `M 252 7 C 252 32 276 20 284 ${M + top}` });
  put(p, "polls", 270, 24, 18, { on: "pink" });
  lines.forEach((l, n) => p.text(l, 17, 21 + n * 15, {})); p.text(line, 17, 21 + lines.length * 15, { room: 220 });
  rows.forEach((r, n) => { const y = M + top + GAP + n * 29; p.panel(M, y, IN, 25, { pink: r.best }); p.text(r.name, 17, y + 13, { room: 130 }).bar(155, y + 9, 76, 7, r.best ? 0 : r.share).text(`${Math.round(r.share * 100)}%`, 283, y + 13, { align: "end", color: r.best ? "white" : "soft" }); if (r.best) p.c.rect(p.at(155, 76), y + 9, 76, 7, [168, 15, 69]).rect(p.at(155, Math.round(76 * r.share)), y + 9, Math.round(76 * r.share), 7, [255, 255, 255]); });
  return p.png();
}
