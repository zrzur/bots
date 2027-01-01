// Forms and heavy letters as vectors, in the colours of the collection. core/pixel.mjs turns them into pixels.
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const folder = fileURLToPath(new URL("../assets/fonts/", import.meta.url));
const fontFiles = readdirSync(folder).filter((f) => f.endsWith(".ttf")).map((f) => folder + f);
export const COLOR = { pink: "#e0195f", back: "#11121c", panel: "#0b0c13", line: "#262838", white: "#ffffff", soft: "#a9adc6", flow: "#ef8caf", grey: "#6d718c", slot: "#1b1d2b", under: "#c3c7dd", deep: "#a80f45" };

// --- signs

/** Collects simple shapes on a grid of 32. Material "x" cuts out of everything drawn before. */
export class Shape {
  constructor() { this.body = ""; this.shadow = ""; this.cuts = 0; this.at = [99, 99, -99, -99]; }
  add(svg, m, [x0, y0, x1, y1], grow = 0) {
    if (m === "x") { const id = `{id}c${this.cuts++}`; this.body = `<mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="72" height="72"><rect x="-20" y="-20" width="72" height="72" fill="#fff"/><g fill="#000" stroke="#000" stroke-width="0">${svg}</g></mask><g mask="url(#${id})">${this.body}</g>`; return this; }
    this.body += `<g fill="{${m}}" stroke="{${m}}" stroke-width="${grow}" stroke-linejoin="round">${svg}</g>`;
    this.shadow += `<g stroke-width="{out}" stroke-linejoin="round" stroke-linecap="round">${svg}</g>`;
    this.at = [Math.min(this.at[0], x0), Math.min(this.at[1], y0), Math.max(this.at[2], x1), Math.max(this.at[3], y1)];
    return this;
  }
  ball(x, y, rx, m, ry = rx) { return this.add(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`, m, [x - rx, y - ry, x + rx, y + ry]); }
  box(x, y, w, h, m, r = 0) { return this.add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(Math.max(r, 1), w / 2, h / 2)}"/>`, m, [x, y, x + w, y + h]); }
  poly(points, m) { const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]); return this.add(`<path d="M${points.map((p) => p.map((v) => +v.toFixed(2)).join(" ")).join("L")}Z"/>`, m, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 1.5); }
  line(points, width, m) {
    const d = `M${points.map((p) => p.map((v) => +v.toFixed(2)).join(" ")).join("L")}`, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), h = width / 2;
    return this.stroke(d, width, m, [Math.min(...xs) - h, Math.min(...ys) - h, Math.max(...xs) + h, Math.max(...ys) + h]);
  }
  ring(x, y, r, width, m, from = 0, to = 360) {
    const c = r - width / 2, p = (a) => `${(x + Math.cos((a * Math.PI) / 180) * c).toFixed(2)} ${(y + Math.sin((a * Math.PI) / 180) * c).toFixed(2)}`, span = (((to - from) % 360) + 360) % 360;
    const d = span ? `M${p(from)}A${c} ${c} 0 ${span > 180 ? 1 : 0} 1 ${p(to)}` : `M${p(0)}A${c} ${c} 0 1 1 ${p(180)}A${c} ${c} 0 1 1 ${p(360)}Z`;
    return this.stroke(d, width, m, span && span <= 180 && from === 180 ? [x - r, y - r, x + r, y] : span && span < 100 ? [x + r * 0.6, y - r * 0.7, x + r, y + r * 0.7] : [x - r, y - r, x + r, y + r]);
  }
  stroke(d, width, m, box) {
    const svg = `<path d="${d}" fill="none" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (m === "x") return this.add(svg, m, box);
    this.body += `<g stroke="{${m}}">${svg}</g>`; this.shadow += svg.replace(`stroke-width="${width}"`, `stroke-width="{out+${width}}"`);
    this.at = [Math.min(this.at[0], box[0]), Math.min(this.at[1], box[1]), Math.max(this.at[2], box[2]), Math.max(this.at[3], box[3])];
    return this;
  }
  /** Numbers in the heavy type, around the middle x, y */
  text(text, size, m, x = 16, y = 16) {
    const svg = `<text x="${x}" y="${y + size * 0.349}" font-family="IBM Plex Sans" font-weight="700" font-size="${size}" text-anchor="middle" stroke="none">${text}</text>`;
    return m === "x" ? this.add(svg, m, []) : ((this.body += `<g fill="{${m}}">${svg}</g>`), this);
  }
}
const ON = {
  dark: { A: COLOR.white, G: COLOR.pink, K: COLOR.grey, E: COLOR.slot, N: COLOR.line, W: COLOR.white },
  pink: { A: COLOR.white, G: COLOR.back, K: COLOR.grey, E: COLOR.slot, N: COLOR.line, W: COLOR.white },
  sticker: { A: COLOR.white, G: COLOR.pink, K: COLOR.grey, E: COLOR.slot, N: COLOR.line, W: COLOR.white },
};
let count = 0;
/** outline > 0 draws the dark edge of a sticker */
export function glyphSvg(shape, x, y, size, { on = "dark", turn = 0, outline = 0 } = {}) {
  const [x0, y0, x1, y1] = shape.at, k = size / Math.max(x1 - x0, y1 - y0), id = `g${count++ % 1e6}`, out = (outline / k) * 2;
  const paint = (svg) => svg.replace(/\{(?:([A-Z])|(id)|out(?:\+([\d.]+))?)\}/g, (_, m, i, w) => (m ? ON[outline ? "sticker" : on][m] : i ? id : String(+(out + Number(w ?? 0)).toFixed(2))));
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k}) translate(${-(x0 + x1) / 2} ${-(y0 + y1) / 2})">${outline ? `<g fill="${COLOR.back}" stroke="${COLOR.back}">${paint(shape.shadow)}</g>` : ""}${paint(shape.body)}</g>`;
}

// --- text

/** Names without emojis and signs the font doesn't have */
export const drawable = (text, max = 40) => {
  const letters = Array.from(String(text).replace(/[\p{Extended_Pictographic}\p{Cc}\p{Cf}\u200b-\u206f\ufe0f]/gu, "").replace(/\s+/g, " ").trim());
  return letters.length > max ? `${letters.slice(0, max - 1).join("")}…` : letters.join("");
};
export const arabic = (text) => /[\u0590-\u08ff]/.test(text);
export const rare = (text) => /[^\u0000-\u052f\u0600-\u06ff\u2000-\u22ff\u202a-\u202e]/.test(text); // the fonts of the system are slow to read
export const esc = (text) => {
  const safe = String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return /^[^\p{L}]*[\u0590-\u08ff]/u.test(String(text)) ? `\u202b${safe}\u202c` : safe; // so that "!" and numbers stand on the right side
};
export const tag = (text, x, y, size, weight, color, anchor) => `<text x="${x}" y="${y}" font-family="${arabic(text) ? "IBM Plex Sans Arabic, IBM Plex Sans" : "IBM Plex Sans, IBM Plex Sans Arabic"}, Noto Sans CJK SC, Noto Sans SC, sans-serif" font-weight="${weight}" font-size="${size}" fill="${color}" text-anchor="${anchor}">${esc(text)}</text>`;
export const fonts = (text) => ({ fontFiles, loadSystemFonts: rare(text), defaultFontFamily: "IBM Plex Sans" });
const widths = new Map();
/** How wide a text is, in the same units as its size */
export function measure(text, size, weight = 700) {
  const key = `${weight}|${text}`;
  if (!widths.has(key)) {
    if (widths.size > 1000) widths.clear();
    const box = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="9000" height="300">${tag(text, 200, 150, 100, weight, "#000", "start")}</svg>`, { font: fonts(text) }).getBBox();
    widths.set(key, (box?.width ?? 0) / 100);
  }
  return widths.get(key) * size;
}
