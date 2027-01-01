// Every sign the bots use: their icons and the signs in messages, buttons and pictures. One language for all of them:
// bold, rounded shapes on a grid of 32, a white body (A) and one pink part (G). K is grey, "x" cuts out.
import sharp from "sharp";
import { Shape } from "./draw.mjs";
import { Canvas, signOn } from "./pixel.mjs";

const star = (x, y, r, inner = 0.45) => Array.from({ length: 10 }, (_, n) => { const a = (n * Math.PI) / 5 - Math.PI / 2, d = n % 2 ? r * inner : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; });
const turned = (way) => ([x, y]) => ({ r: [x, y], l: [32 - x, y], d: [32 - y, x], u: [y, 32 - x] })[way];
const arrow = (way) => (s) => s.poly([[4, 13], [16, 13], [16, 5], [28, 16], [16, 27], [16, 19], [4, 19]].map(turned(way)), "G");
const thumb = (up) => (s) => { const y = (v) => (up ? v : 32 - v), box = (x, t, w, h, m) => s.box(x, up ? t : 32 - t - h, w, h, m, 1); box(3, 14, 6, 14, "G"); s.poly([[11, 14], [16, 10], [17, 3], [22, 4], [22, 12], [29, 12], [29, 16], [26, 28], [11, 28]].map(([x, v]) => [x, y(v)]), "A"); };
const medal = (m, n) => (s) => s.poly([[6, 2], [13, 2], [19, 14], [12, 16]], m === "K" ? "A" : "K").poly([[26, 2], [19, 2], [13, 14], [20, 16]], m === "K" ? "A" : "K").ball(16, 20.5, 10.5, m).text(String(n), 14, "x", 16, 20.5);
const padlock = (open) => (s) => { s.ring(16, 11, 8, 3.2, "A", 180, 360).box(8, 10.5, 3.2, 6, "A"); if (!open) s.box(20.8, 10.5, 3.2, 6, "A"); s.box(5, 15, 22, 14, "G", 2).box(14.5, 19, 3, 6, "x"); };
const rays = (s, x, y, r, m = "G") => { for (let n = 0; n < 8; n++) { const a = (n * Math.PI) / 4; s.line([[x + Math.cos(a) * (r + 3.5), y + Math.sin(a) * (r + 3.5)], [x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)]], 2.6, m); } return s; };
const crescent = (s, x, y, r, m) => { // two arcs, so that the edge of a sticker follows it
  const arc = (cx, cy, d, from, to) => Array.from({ length: 41 }, (_, n) => { const a = ((from + ((to - from) * n) / 40) * Math.PI) / 180; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d]; });
  return s.poly([...arc(x, y, r, 16, 273), ...arc(x + r * 0.42, y - r * 0.3, r * 0.79, 242, 47)], m);
};
const cloud = (s, x, y) => s.ball(x, y, 5, "A").ball(x + 7, y - 3, 6, "A").ball(x + 14, y, 5, "A").box(x - 1, y, 16, 5, "A");
const bubble = (s) => s.box(2, 2, 28, 21, "A", 6).poly([[8, 21], [17, 21], [8, 29.5]], "A");
const calendar = (s, day) => { s.box(4, 6, 24, 23, "A", 2).box(4, 12, 24, 1.6, "x").box(9, 2, 3, 6, "G").box(20, 2, 3, 6, "G"); if (day === true) return s.line([[10, 20], [14.5, 24.5], [22.5, 16.5]], 3.4, "G"); for (const [x, y] of [[8, 16], [14.5, 16], [21, 16], [8, 22], [14.5, 22]]) s.box(x, y, 3.2, 3.2, "x"); s.box(20, 21, 5, 5, "G"); };
const horizon = (up) => (s) => {
  s.ball(16, 19, 8, "G").box(0, 19.4, 32, 14, "x");
  if (up) for (const a of [200, 235, 270, 305, 340]) { const [c, d] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]; s.line([[16 + c * 11.5, 19 + d * 11.5], [16 + c * 14.5, 19 + d * 14.5]], 2.6, "G"); }
  s.box(2, 21.4, 28, 3, "A", 1.5);
  return up ? s : s.box(7, 26.4, 18, 3, "A", 1.5);
};
const blank = (s) => s.box(3, 3, 26, 26, "E", 5);
const number = (digits) => (s) => s.box(1, 1, 30, 30, digits.length > 2 ? "G" : "N", 6).text(digits, { 1: 22, 2: 18, 3: 14, 4: 11 }[digits.length], digits.length > 2 ? "W" : "A");

export const DRAW = {
  // the bots
  levels: (s) => s.box(3, 19, 7.6, 10, "A", 2).box(12.2, 11, 7.6, 18, "A", 2).box(21.4, 3, 7.6, 26, "G", 2),
  guard: (s) => s.poly([[16, 2], [28, 6], [28, 16], [24, 24], [16, 30], [8, 24], [4, 16], [4, 6]], "A").line([[10.5, 15.5], [14.5, 19.5], [21.5, 11.5]], 3.6, "G"),
  roles: (s) => s.poly([[3, 7], [19, 7], [29, 16], [19, 25], [3, 25]], "A").ball(21, 16, 2.4, "x").box(7, 12, 9, 3, "G").box(7, 17, 6, 3, "G"),
  welcome: (s) => s.box(5, 3, 22, 26, "A", 1).box(9, 7, 14, 23, "x").poly([[9, 7], [18, 10], [18, 30], [9, 28.9]], "G").box(14.5, 18, 1.6, 3, "x"),
  giveaways: (s) => s.ring(11.5, 6.5, 5, 2.6, "G").ring(20.5, 6.5, 5, 2.6, "G").box(4, 17, 24, 12, "A").box(2, 10, 28, 5.6, "A").box(13.5, 10, 5, 19, "G"),
  ideas: (s) => s.box(11.5, 17, 9, 6, "A").ball(16, 12, 10.5, "A").line([[12.5, 12], [16, 15.5], [19.5, 12]], 2.4, "G").line([[16, 15.5], [16, 21.5]], 2.4, "G").box(11.5, 24.6, 9, 2.6, "G", 1.3).box(13, 28.4, 6, 2.4, "G", 1.2),
  noor: (s) => crescent(s, 14, 17, 12.5, "A").poly(star(24, 8.5, 6), "G"),
  arcade: (s) => s.box(2, 8, 28, 17, "A", 7).ball(10.4, 16.4, 3.4, "x").ball(20, 18.5, 2.2, "G").ball(24.5, 14, 2.2, "G"),
  herald: (s) => s.poly([[3, 12], [9, 12], [21, 4], [21, 26], [9, 19], [3, 19]], "A").poly([[7, 21], [12, 22.5], [14, 30], [9, 30]], "A").ring(20, 15, 9, 3, "G", 318, 42),
  birthdays: (s) => { for (const x of [7.5, 14.5, 21.5]) s.box(x, 9, 3, 7, "A").ball(x + 1.5, 5, 2, "G", 3); s.box(3, 16, 26, 13, "A", 2).box(3, 20.5, 26, 1.8, "x"); },
  answers: (s) => { bubble(s); s.text("?", 20, "G", 16, 12.4); },
  coins: (s) => s.box(2, 24, 18, 5.4, "A", 2).box(4, 17.4, 18, 5.4, "A", 2).ball(21, 10.5, 9.5, "x").ball(21, 10.5, 8.5, "G").ring(21, 10.5, 5.4, 2, "A"),
  counter: (s) => s.box(2, 5, 28, 21, "A", 5).box(7, 27.6, 18, 2.6, "A", 1.3).text("12", 17, "G", 16, 15.5),
  tickets: (s) => { s.box(2, 7, 28, 18, "A", 1).ball(2, 16, 3.2, "x").ball(30, 16, 3.2, "x"); for (const y of [9.5, 14.5, 19.5]) s.box(20.5, y, 1.8, 3, "x"); s.poly(star(12, 16.3, 5.6), "G"); },
  polls: (s) => s.box(2, 4, 28, 6.4, "A", 2).box(2, 13, 20, 6.4, "G", 2).box(2, 22, 12, 6.4, "A", 2),
  reminders: (s) => s.ball(16, 27.4, 3.6, "G").poly([[16, 4], [22, 6.4], [25, 12], [25.4, 18], [29, 23.4], [3, 23.4], [6.6, 18], [7, 12], [10, 6.4]], "A").ball(16, 3.6, 2.4, "A"),
  events: (s) => calendar(s, true),
  stars: (s) => s.poly(star(16, 16.4, 15), "A").poly(star(16, 16.8, 6.6), "G"),
  // inside the messages
  wave: (s) => s.box(4, 11, 3.6, 12, "A", 1.5).box(8.8, 7, 3.6, 14, "A", 1.5).box(13.6, 6, 3.6, 14, "A", 1.5).box(18.4, 9, 3.6, 12, "A", 1.5).box(4, 18, 18, 11, "A", 4).ring(20, 11, 11, 2.8, "G", 295, 20),
  hand: (s) => s.box(7, 9, 3.6, 12, "A", 1.5).box(11.6, 4, 3.6, 14, "A", 1.5).box(16.2, 3, 3.6, 14, "A", 1.5).box(20.8, 7, 3.6, 12, "A", 1.5).box(7, 15, 17.4, 9, "A", 3).box(7, 25.4, 17.4, 4, "G"),
  party: (s) => s.poly([[3, 29], [11, 11], [21, 21]], "A").line([[18, 11], [21, 4]], 2.8, "G").line([[22, 15], [29, 12]], 2.8, "G").box(25, 4, 3.4, 3.4, "G").box(11, 3, 3.4, 3.4, "G").box(25, 20, 3.4, 3.4, "G"),
  trophy: (s) => s.ring(8, 9, 5.5, 2.6, "A").ring(24, 9, 5.5, 2.6, "A").poly([[7, 3], [25, 3], [24, 13], [19, 19], [13, 19], [8, 13]], "G").box(14.2, 18, 3.6, 6, "G").box(9, 25, 14, 4, "A"),
  lock: padlock(false), unlock: padlock(true),
  trash: (s) => s.box(7, 11, 18, 18, "A", 1).box(4, 6, 24, 3.6, "G").box(12, 2.6, 8, 3.4, "G").box(11, 14, 2.4, 11, "x").box(18.6, 14, 2.4, 11, "x"),
  warning: (s) => s.poly([[16, 2], [30.5, 28], [1.5, 28]], "G").box(14.5, 11, 3, 8, "x").box(14.5, 21, 3, 3, "x"),
  yes: (s) => s.line([[5, 17], [13, 25], [27, 8]], 5, "G"), no: (s) => s.line([[6, 6], [26, 26]], 5, "A").line([[26, 6], [6, 26]], 5, "A"),
  memory: (s) => s.box(3, 6, 15, 21, "A", 2.5).box(13, 3.6, 17, 23.6, "x", 3).box(14.6, 5, 14.4, 21, "G", 2.5).poly(star(21.8, 15.4, 4.6), "A"),
  key: (s) => s.ring(10, 10, 8, 3.4, "G").line([[15.6, 15.6], [27, 27]], 3.6, "A").line([[22, 22], [25.4, 18.6]], 3.4, "A").line([[26, 26], [29, 23]], 3.4, "A"),
  bomb: (s) => s.ball(14, 19, 10.5, "A").line([[20, 11], [23, 7.5], [27, 8]], 2.6, "A").ball(28, 6, 2.6, "G").ball(10.5, 15.5, 2.2, "G"),
  circle: (s) => s.ring(16, 16, 12, 4.6, "G"), minus: (s) => s.box(4, 13.4, 24, 5.2, "A"),
  coin: (s) => s.ball(16, 16, 13, "G").ring(16, 16, 8.4, 2.8, "A"), equal: (s) => s.box(4, 9, 24, 5, "A").box(4, 18, 24, 5, "G"),
  gear: (s) => { for (let n = 0; n < 8; n++) { const a = (n * Math.PI) / 4; s.line([[16 + Math.cos(a) * 7, 16 + Math.sin(a) * 7], [16 + Math.cos(a) * 11.5, 16 + Math.sin(a) * 11.5]], 5, "A"); } s.ball(16, 16, 9.5, "A").ball(16, 16, 5.6, "x").ball(16, 16, 3.4, "G"); },
  people: (s) => s.ball(22, 9, 5, "G").box(15, 16, 14, 12, "G", 4).ball(12, 11, 7, "x").box(2, 17, 19, 15, "x", 4).ball(12, 11, 5.4, "A").box(4, 18.4, 15.6, 10.6, "A", 4),
  bag: (s) => s.ring(16, 10, 7, 2.8, "G", 180, 360).box(4, 10, 24, 19, "A", 1).box(10, 13.5, 2.6, 2.6, "x").box(19.4, 13.5, 2.6, 2.6, "x"),
  cart: (s) => s.line([[2, 5], [7, 5], [11, 20], [26, 20]], 2.8, "A").poly([[9, 8], [29, 8], [26, 17], [11.5, 17]], "A").ball(13, 26.5, 2.8, "G").ball(24, 26.5, 2.8, "G"),
  loop: (s) => s.ring(16, 16, 11.5, 4, "A", 200, 340).ring(16, 16, 11.5, 4, "A", 20, 160).poly([[20, 13], [31, 13], [26.5, 20]], "G").poly([[1, 19], [12, 19], [5.5, 12]], "G"),
  beads: (s) => { for (let n = 0; n < 10; n++) { const a = (n * Math.PI) / 5 + Math.PI / 10; s.ball(16 + Math.cos(a) * 10, 12.5 + Math.sin(a) * 9.5, 2.8, "A"); } s.ball(16, 22.5, 3.2, "G").box(14.6, 25, 2.8, 5, "G"); },
  rock: (s) => s.poly([[3, 23], [6, 12], [13, 5], [21, 7], [29, 15], [29, 24], [23, 28], [8, 28]], "A").line([[11, 16], [15, 11.5], [20, 13]], 2.6, "G"), paper: (s) => s.poly([[6, 3], [19, 3], [26, 10], [26, 29], [6, 29]], "A").poly([[19, 3], [26, 10], [19, 10]], "G").box(10, 14, 12, 2.2, "x").box(10, 18.5, 12, 2.2, "x").box(10, 23, 7, 2.2, "x"),
  scissors: (s) => s.line([[10, 20], [23, 3]], 3.6, "A").line([[22, 20], [9, 3]], 3.6, "A").ring(8.5, 24, 5.2, 2.8, "G").ring(23.5, 24, 5.2, 2.8, "G"),
  medal_1: medal("G", 1), medal_2: medal("A", 2), medal_3: medal("K", 3),
  link: (s) => s.line([[8, 24], [13, 19]], 10, "A").line([[19, 13], [24, 8]], 10, "G").line([[8, 24], [12.5, 19.5]], 4, "x").line([[19.5, 12.5], [24, 8]], 4, "x").line([[12, 20], [20, 12]], 3.2, "A"),
  book: (s) => s.poly([[2, 5], [15, 8], [15, 28], [2, 25]], "A").poly([[30, 5], [17, 8], [17, 28], [30, 25]], "A").poly([[21, 7], [26, 5.9], [26, 16], [23.5, 14], [21, 17]], "G"),
  question: (s) => s.line([[9, 11], [10.5, 6], [16, 4], [21.5, 6.5], [22, 12], [16.5, 16], [16, 20]], 4.6, "G").box(13.7, 24, 4.6, 4.6, "G"),
  pause: (s) => s.box(6, 4, 7, 24, "A").box(19, 4, 7, 24, "A"), play: (s) => s.poly([[7, 3], [28, 16], [7, 29]], "G"),
  back: (s) => s.line([[11, 10], [21, 10], [26, 14], [26, 19], [21, 24], [9, 24]], 4, "A").poly([[13, 1.5], [13, 18.5], [3, 10]], "G"),
  dua: (s) => s.poly([[3, 9], [8, 9], [14, 17], [14, 25], [7, 25], [3, 19]], "A").poly([[29, 9], [24, 9], [18, 17], [18, 25], [25, 25], [29, 19]], "A").box(6, 26.4, 8, 3.2, "A").box(18, 26.4, 8, 3.2, "A").poly(star(16, 7, 5.5), "G"),
  calendar, picture: (s) => s.box(3, 4, 26, 24, "A", 1).box(6, 7, 20, 18, "x").ball(20.5, 12, 2.8, "G").poly([[7, 24], [13.5, 14], [18, 20], [20, 18], [25, 24]], "A"),
  mosque: (s) => s.ball(16, 15, 7.5, "G").box(8, 15, 16, 20, "x").box(15, 4, 2, 5, "G").box(8, 16, 16, 13, "A").box(3, 9, 3.6, 20, "A").box(25.4, 9, 3.6, 20, "A").poly([[2.4, 8], [4.8, 3], [7.2, 8]], "G").poly([[24.8, 8], [27.2, 3], [29.6, 8]], "G").box(13.4, 21, 5.2, 9, "x", 2),
  hammer: (s) => s.line([[6, 27], [19, 14]], 4.4, "G").poly([[12, 7], [17, 2], [30, 14], [25, 19]], "A"),
  fire: (s) => s.poly([[17, 2], [22, 9], [26, 15], [26, 23], [21, 29], [11, 29], [6, 23], [7, 15], [11, 18], [12, 9]], "G").poly([[16, 17], [20, 22], [19, 29], [13, 29], [12, 23]], "x"),
  mute: (s) => s.poly([[3, 12], [9, 12], [17, 5], [17, 27], [9, 20], [3, 20]], "A").line([[21.5, 12], [28.5, 20]], 3.2, "G").line([[28.5, 12], [21.5, 20]], 3.2, "G"),
  send: (s) => s.poly([[2, 14], [30, 3], [22, 28], [15, 19]], "A").poly([[30, 3], [15, 19], [12, 29], [9, 17]], "G"),
  chat: (s) => { bubble(s); for (const x of [8, 14.3, 20.6]) s.box(x, 12, 3.4, 3.4, "G"); }, moon: (s) => crescent(s, 15, 17, 13, "G"),
  // pieces and switches
  red: (s) => s.ball(16, 16, 13, "A").ring(16, 16, 9, 2, "x"), yellow: (s) => s.ball(16, 16, 13, "G").ring(16, 16, 9, 2, "x"), empty: (s) => s.ring(16, 16, 9, 3, "A"), green: (s) => s.ring(16, 16, 13, 3, "G").ball(16, 16, 7, "G"),
  sq_green: (s) => s.box(3, 3, 26, 26, "G", 5), sq_red: (s) => s.box(3, 3, 26, 26, "K", 5), sq_yellow: (s) => s.box(3, 3, 26, 26, "K", 5), sq_white: (s) => s.box(3, 3, 26, 26, "N", 5), slot: blank,
  n2: number("2"), n4: number("4"), n8: number("8"), n16: number("16"), n32: number("32"), n64: number("64"), n128: number("128"), n256: number("256"), n512: number("512"), n1k: number("1024"), n2k: number("2048"),
  gem_blue: (s) => s.poly([[16, 6], [26, 16], [16, 26], [6, 16]], "G"),
  clock: (s) => s.ball(16, 16, 13.5, "A").ball(16, 16, 9.8, "x").line([[16, 10], [16, 16.5], [20.5, 18.5]], 2.8, "G"),
  hourglass: (s) => s.poly([[7, 7], [25, 7], [17.5, 16], [25, 25], [7, 25], [14.5, 16]], "A").poly([[11, 9.4], [21, 9.4], [16, 14.5]], "x").poly([[16, 18.5], [22, 25], [10, 25]], "G").box(4, 2.6, 24, 3.6, "A").box(4, 26, 24, 3.6, "A"),
  flag: (s) => s.box(6, 2, 3.4, 28, "A").poly([[11, 4], [28, 10], [11, 17]], "G"), kaaba: (s) => s.box(4, 5, 24, 24, "A").box(4, 10, 24, 3.6, "G").box(17, 17, 6, 12, "G"),
  dove: (s) => s.poly([[3, 21], [11, 17], [9, 4], [20, 12], [23, 9], [27, 9.5], [30, 12], [26, 14], [24, 21], [16, 25], [8, 25]], "A").line([[4, 28.5], [14, 28.5]], 2.6, "G"),
  scroll: (s) => s.box(6, 5, 20, 22, "A").box(3, 2.6, 26, 4.4, "G", 1).box(3, 25, 26, 4.4, "G", 1).box(10, 11, 12, 2.2, "x").box(10, 15.5, 12, 2.2, "x").box(10, 20, 7, 2.2, "x"),
  diamond: (s) => s.poly([[8, 4], [24, 4], [30, 12], [2, 12]], "G").poly([[2, 13.6], [30, 13.6], [16, 29]], "A"), boot: (s) => s.box(8, 7.6, 11, 14, "A").box(8, 17, 20, 8, "A", 2).box(7, 3, 13, 3.4, "G").box(7, 26.4, 22, 3, "G"),
  crown: (s) => s.poly([[3, 7], [10, 14], [16, 4], [22, 14], [29, 7], [27, 21], [5, 21]], "G").box(5, 23, 22, 4, "A"), up: thumb(true), down: thumb(false),
  target: (s) => s.ring(16, 16, 13.5, 3, "A").ring(16, 16, 8.6, 2.6, "A").ball(16, 16, 3.4, "G"), star: (s) => s.poly(star(16, 17, 14.5), "G"),
  day: (s) => { rays(s, 12, 11, 4.5).ball(12, 11, 5.5, "G").ball(11, 23, 6.6, "x").ball(18, 20, 7.6, "x"); return cloud(s, 11, 23); }, night: (s) => crescent(s, 14, 17, 12, "A").box(22, 6, 3.4, 3.4, "G").box(26, 13, 2.6, 2.6, "G"),
  sun: (s) => rays(s, 16, 16, 7).ball(16, 16, 7.5, "G"), dawn: horizon(true), evening: horizon(false),
  left: arrow("l"), right: arrow("r"), top: arrow("u"), bottom: arrow("d"),
  pencil: (s) => s.line([[10, 22], [22, 10]], 6.6, "A").line([[25, 7], [26.5, 5.5]], 6.6, "G").poly([[6.5, 19.5], [12.5, 25.5], [3, 29]], "G"),
  letter: (s) => s.box(2, 6, 28, 20, "A", 1).line([[4, 9], [16, 18.5], [28, 9]], 2.4, "x").ball(16, 19, 3.6, "G"),
};

const shapes = new Map();
/** The forms of a sign, put together once */
export function shape(name) { if (!shapes.has(name)) { const s = new Shape(); DRAW[name](s); shapes.set(name, s); } return shapes.get(name); }
const ALONE = /^(n\d|slot$|sq_)/; // pieces of a game fill their whole place
/** A sign on its dark tile, for messages and buttons: 32 × 32 pixels, readable on light and dark themes */
export function tile(name) {
  const c = new Canvas(32, 32), alone = ALONE.test(name), s = signOn(shape(name), name, alone ? 32 : 21);
  if (!alone) c.box(0, 0, 32, 32, [11, 12, 19], 5);
  return c.paste(s, Math.round((32 - s.w) / 2), Math.round((32 - s.h) / 2));
}
export const tileFile = (name, by = 4) => { const c = tile(name); return sharp(c.scaled(by), { raw: { width: 32 * by, height: 32 * by, channels: 4 } }).png().toBuffer(); };
