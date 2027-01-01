// Real pixel art. Every picture is a small canvas of whole pixels, enlarged at the very end: one pixel size everywhere,
// only the colours of COLOR, no blur. Forms come as vectors from core/draw.mjs, and each pixel takes the colour that
// covers most of it. Small text stands on the grid of the pixel font Handjet.
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { COLOR, arabic, drawable, esc, fonts, glyphSvg, measure, rare, tag } from "./draw.mjs";

const rgb = (hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
const INK = Object.fromEntries(Object.entries({ ...COLOR, dotPink: "#ea4c82", dotDark: "#1c1e2c", shine: "#ef6f9a" }).map(([name, hex]) => [name, rgb(hex)]));
const PALETTE = ["pink", "back", "panel", "white", "flow", "grey", "line", "slot", "soft"].map((name) => INK[name]);

export class Canvas {
  constructor(w, h) { this.w = w; this.h = h; this.data = new Uint8ClampedArray(w * h * 4); }
  set(x, y, c) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const n = (y * this.w + x) * 4; this.data[n] = c[0]; this.data[n + 1] = c[1]; this.data[n + 2] = c[2]; this.data[n + 3] = 255; }
  is(x, y, c) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false; const n = (y * this.w + x) * 4, d = this.data; return d[n + 3] > 0 && d[n] === c[0] && d[n + 1] === c[1] && d[n + 2] === c[2]; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  /** A box whose corners are cut in steps, as in games */
  box(x, y, w, h, c, r = 3) {
    for (let j = 0; j < h; j++) { const d = Math.min(j, h - 1 - j), cut = d < r ? Math.round(r - Math.sqrt(r * r - (r - d - 0.5) ** 2)) : 0; this.rect(x + cut, y + j, w - 2 * cut, 1, c); }
    return this;
  }
  paste(o, x, y, color) { for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) { const n = (j * o.w + i) * 4; if (o.data[n + 3]) this.set(x + i, y + j, color ?? [o.data[n], o.data[n + 1], o.data[n + 2]]); } return this; }
  scaled(by) {
    const out = Buffer.alloc(this.w * this.h * by * by * 4), from = new Uint32Array(this.data.buffer), to = new Uint32Array(out.buffer, out.byteOffset, out.length / 4), wide = this.w * by;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < wide; x++) to[y * by * wide + x] = from[y * this.w + ((x / by) | 0)];
      for (let k = 1; k < by; k++) to.copyWithin((y * by + k) * wide, y * by * wide, (y * by + 1) * wide);
    }
    return out;
  }
}

// --- vectors to pixels

const FINE = 5;
const near = (r, g, b) => { let best = 0, least = 1e9; PALETTE.forEach((p, n) => { const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < least) { least = d; best = n; } }); return best; };
/** SVG parts in a field of w × h pixels. Thin lines in the colour `flow` win early, so that they don't break. */
function raster(parts, w, h, words = "") {
  const shot = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts}</svg>`, { font: fonts(words), fitTo: { mode: "width", value: w * FINE } }).render(), d = shot.pixels, wide = w * FINE, c = new Canvas(w, h), known = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const votes = new Uint8Array(PALETTE.length + 1);
    for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
      const n = ((y * FINE + j) * wide + x * FINE + i) * 4;
      if (d[n + 3] < 128) { votes[PALETTE.length]++; continue; }
      const key = (d[n] << 16) | (d[n + 1] << 8) | d[n + 2];
      if (!known.has(key)) known.set(key, near(d[n], d[n + 1], d[n + 2]));
      votes[known.get(key)]++;
    }
    let best = 0;
    for (let k = 1; k < votes.length; k++) if (votes[k] > votes[best]) best = k;
    if (votes[4] >= 8) best = 4;
    if (best < PALETTE.length) c.set(x, y, PALETTE[best]);
  }
  return c;
}
const made = new Map();
/** The same drawing is needed for every moment of a moving picture: it is made once */
function once(key, make) {
  if (!made.has(key)) { if (made.size > 500) made.clear(); made.set(key, make()); }
  return made.get(key);
}
/** A soft edge under white and pink forms, where the light does not reach */
function under(c, below) {
  const add = [];
  for (let y = 0; y < c.h - 1; y++) for (let x = 0; x < c.w; x++) if (c.is(x, y + 1, below)) { if (c.is(x, y, INK.white)) add.push([x, y, INK.under]); else if (c.is(x, y, INK.pink)) add.push([x, y, INK.deep]); }
  for (const [x, y, color] of add) c.set(x, y, color);
  return c;
}
/** A sign as pixels. With an outline it is a sticker. */
export const signOn = (shape, name, size, { on = "dark", outline = 0 } = {}) => once(`sign|${name}|${size}|${on}|${outline}`, () => {
  const w = Math.ceil((size + outline * 2 + 4) / 2) * 2, c = raster(glyphSvg(shape, w / 2, w / 2, size, { on, outline }), w, w, "0");
  return outline ? under(c, INK.back) : c;
});

// --- text

const SMALL = 17; // the letters of Handjet stand on a grid of 17 to the em: here every dot is exactly one pixel, at 34 four
const smallFont = () => ({ ...fonts(""), defaultFontFamily: "Handjet Medium" });
/** A line of small text as white pixels. `top` is how far its first row is above the baseline. */
const mask = (text, size) => once(`text|${size}|${text}`, () => {
  const w = Math.ceil(Array.from(text).length * size + 16), h = size * 2 + 4, base = Math.round(size * 1.35);
  const px = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="${8 + (size / 17) * 0.15}" y="${base}" font-kerning="none" font-family="Handjet Medium, Noto Sans CJK SC, Noto Sans SC, sans-serif" font-size="${size}">${esc(text)}</text></svg>`, { font: { ...smallFont(), loadSystemFonts: rare(text) } }).render().pixels;
  let [x0, x1, y0, y1] = [w, 0, h, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 150) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const out = new Canvas(Math.max(1, x1 - x0 + 1), Math.max(1, y1 - y0 + 1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (px[(y * w + x) * 4 + 3] > 150) out.set(x - x0, y - y0, INK.white);
  out.top = base - y0;
  return out;
});
/** Shortens a text until `width(text)` fits */
function fitted(text, room, width) {
  let letters = Array.from(text), wide = width(text);
  while (wide > room && letters.length > 1) { letters = letters.slice(0, Math.max(1, Math.min(letters.length - 1, Math.floor((letters.length * room) / wide)))); text = `${letters.join("").trim()}…`; wide = width(text); }
  return text;
}
export const wrap = (text, room, most = 3) => {
  const lines = [];
  for (const word of String(text).split(" ")) { const longer = lines.length ? `${lines.at(-1)} ${word}` : word; if (lines.length && mask(longer, SMALL).w <= room) lines[lines.length - 1] = longer; else lines.push(word); }
  if (lines.length > most) lines[most - 1] = `${lines[most - 1]}…`;
  return lines.slice(0, most);
};

/**
 * A picture in the making. Places are pixels; with `rtl` everything is turned around, so x always counts from the side
 * where reading begins, and "start" is that side.
 */
export class Picture {
  constructor(w, h, { rtl = false, back = "back" } = {}) { this.c = new Canvas(w, h).rect(0, 0, w, h, INK[back]); this.w = w; this.h = h; this.rtl = rtl; this.lines = []; }
  at(x, w = 0) { return this.rtl ? this.w - x - w : x; }
  /** A panel with fine dots. `flow` is the part of the long line that runs through it, as SVG path. */
  panel(x, y, w, h, { pink = false, flow, r = 5 } = {}) {
    const field = once(`panel|${w}|${h}|${pink}|${r}|${flow}|${x}|${y}|${this.rtl}`, () => {
      const c = new Canvas(w, h).box(0, 0, w, h, pink ? INK.pink : INK.panel, r);
      if (flow) { const line = raster(`<g transform="${this.rtl ? `translate(${this.w - this.at(x, w)} ${-y}) scale(-1 1)` : `translate(${-x} ${-y})`}"><path d="${flow}" fill="none" stroke="${COLOR.flow}" stroke-width="1.15"/></g>`, w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (line.is(i, j, INK.flow) && c.data[(j * w + i) * 4 + 3]) c.set(i, j, pink ? INK.flow : INK.pink); }
      for (let j = 3; j < h; j += 6) for (let i = 3; i < w; i += 6) if (c.is(i, j, INK.pink) && pink) c.set(i, j, INK.dotPink); else if (c.is(i, j, INK.panel)) c.set(i, j, INK.dotDark);
      return c;
    });
    this.c.paste(field, this.at(x, w), y);
    return this;
  }
  /** Heavy letters; y is their baseline. They get smaller down to `least`, then they are shortened. */
  big(text, x, y, { size = 26, color = "white", align = "start", room = 1e9, least = Math.round(size * 0.6) } = {}) {
    text = String(text);
    if (!text) return this;
    while (size > least && measure(text, size) > room) size--;
    text = fitted(text, room, (t) => measure(t, size));
    const w = Math.ceil(measure(text, size)) + 6, h = Math.ceil(size * 1.9), base = Math.round(size * 1.25);
    const letters = once(`big|${size}|${text}`, () => raster(tag(text, w / 2, base, size, 700, COLOR.white, "middle"), w, h, text));
    const left = align === "middle" ? this.at(x) - w / 2 : (align === "start") !== this.rtl ? this.at(x) - 3 : this.at(x) - w + 3;
    this.c.paste(letters, Math.round(left), y - base, INK[color]);
    return this;
  }
  /** Small letters; y is their middle */
  text(text, x, y, { color = "white", align = "start", room = 1e9, size = SMALL } = {}) {
    text = String(text);
    if (!text) return this;
    const m = mask(fitted(text, room, (t) => mask(t, size).w), size), top = arabic(text) ? Math.round(y - m.h / 2) : y + Math.round(size * 0.32) - m.top;
    const left = align === "middle" ? this.at(x) - m.w / 2 : (align === "start") !== this.rtl ? this.at(x) : this.at(x) - m.w;
    this.c.paste(m, Math.round(left), top, INK[color]);
    return this;
  }
  /** A label like a sticker, with its middle at x, y */
  label(text, x, y, { dark = false, room = 90 } = {}) {
    text = fitted(drawable(text, 30), room, (t) => mask(t, SMALL).w);
    const w = mask(text, SMALL).w + 13, h = 21, left = Math.round(this.at(x) - w / 2), top = Math.round(y - h / 2), [fill, edge] = dark ? [INK.back, INK.white] : [INK.white, INK.back];
    this.c.box(left, top, w, h, edge, 4).box(left + 2, top + 2, w - 4, h - 4, fill, 2);
    if (!dark) this.c.rect(left + 4, top + h - 3, w - 8, 1, INK.under);
    return this.text(text, this.rtl ? this.w - (left + w / 2) : left + w / 2, Math.round(y), { color: dark ? "white" : "back", align: "middle" });
  }
  sign(shape, name, x, y, size, options) { const s = signOn(shape, name, size, options); this.c.paste(s, Math.round(this.at(x) - s.w / 2), Math.round(y - s.h / 2)); return this; }
  bar(x, y, w, h, ratio) {
    const full = Math.round(w * Math.min(1, Math.max(0, ratio)));
    this.c.rect(this.at(x, w), y, w, h, INK.line);
    if (full) { const left = this.at(x, full); this.c.rect(left, y, full, h, INK.pink).rect(left, y, full, 1, INK.shine).rect(left, y + h - 1, full, 1, INK.deep); }
    return this;
  }
  /** A person: the avatar, or the first letter of the name */
  face(name, avatar, x, y, size, { pink = true } = {}) {
    const left = this.at(x, size), edge = size > 36 ? 3 : 2, r = Math.round(size * 0.24), inner = size - 2 * edge;
    this.c.box(left, y, size, size, pink ? INK.back : INK.line, r).box(left + edge, y + edge, inner, inner, pink ? INK.white : INK.pink, r - edge + 1);
    if (!avatar) return this.big(Array.from(drawable(name))[0]?.toUpperCase() ?? "?", x + size / 2, Math.round(y + size * (arabic(name) ? 0.62 : 0.68)), { size: Math.round(size * 0.52), color: pink ? "back" : "white", align: "middle" });
    const shape = new Canvas(inner, inner).box(0, 0, inner, inner, INK.white, r - edge + 1), by = avatar.size / inner;
    for (let j = 0; j < inner; j++) for (let i = 0; i < inner; i++) {
      if (!shape.data[(j * inner + i) * 4 + 3]) continue;
      const sum = [0, 0, 0]; let n = 0;
      for (let v = Math.floor(j * by); v < (j + 1) * by; v += 2) for (let u = Math.floor(i * by); u < (i + 1) * by; u += 2) { const k = (Math.min(avatar.size - 1, v) * avatar.size + Math.min(avatar.size - 1, u)) * 3; for (let q = 0; q < 3; q++) sum[q] += avatar.data[k + q]; n++; }
      this.c.set(left + edge + i, y + edge + j, sum.map((v) => Math.min(255, Math.round(v / n / 20) * 20)));
    }
    return this;
  }
  png(by = 4) { return sharp(this.c.scaled(by), { raw: { width: this.w * by, height: this.h * by, channels: 4 } }).png({ palette: true, colours: 256, dither: 0 }).toBuffer(); }
}
/** A GIF. draw(t) gets the moment from 0 to 1 and returns a Picture. The bot can answer others in between. */
export async function moving(draw, { by = 3, frames = 8, delay = 120 } = {}) {
  const shots = [];
  for (let n = 0; n < frames; n++) { shots.push(draw(n / frames)); await new Promise(setImmediate); }
  const { w, h } = shots[0];
  return sharp(Buffer.concat(shots.map((s) => s.c.scaled(by))), { raw: { width: w * by, height: h * by * frames, channels: 4, pageHeight: h * by } }).gif({ loop: 0, delay: shots.map(() => delay), colours: 255, dither: 0, effort: 3 }).toBuffer();
}

// --- avatars

const avatars = new Map(); // address → picture, for a few minutes
/** An avatar as { size, data }, or null. Only from Zrzur's own file server. */
export async function avatarData(client, user, size = 192) {
  const address = user?.avatarURL?.();
  if (!address || !client.cdnUrl || !address.startsWith(`${client.cdnUrl}/avatars/`)) return null;
  const known = avatars.get(address);
  if (known && Date.now() - known.at < 10 * 60_000) return known.data;
  let data = null;
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(2_500), redirect: "error" });
    if (response.ok && Number(response.headers.get("content-length") ?? 0) < 4_000_000) {
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length < 4_000_000) data = await avatarFrom(bytes, size);
    }
  } catch {} // then the first letter is drawn instead
  if (avatars.size > 200) avatars.clear();
  avatars.set(address, { at: Date.now(), data });
  return data;
}
export const avatarFrom = async (bytes, size = 192) => ({ size, data: await sharp(bytes, { limitInputPixels: 40_000_000 }).resize(size, size, { fit: "cover" }).flatten({ background: COLOR.panel }).removeAlpha().raw().toBuffer() });
