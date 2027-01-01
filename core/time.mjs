// Dates in a time zone, with nothing but Intl.
const formats = new Map();
function format(zone) {
  if (!formats.has(zone))
    formats.set(zone, new Intl.DateTimeFormat("en-GB", {
      timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    }));
  return formats.get(zone);
}
export function isZone(zone) {
  try {
    format(zone);
    return true;
  } catch {
    return false;
  }
}
/** { year, month, day, hour, minute, second } of a moment in a zone */
export function partsIn(zone, ms) {
  return Object.fromEntries(format(zone).formatToParts(ms).filter((p) => p.type !== "literal").map((p) => [p.type, Number(p.value)]));
}
/** The moment when a clock in the zone shows this date and time */
export function momentIn(zone, year, month, day, hour, minute) {
  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  let ms = wanted;
  for (let n = 0; n < 2; n++) {
    const p = partsIn(zone, ms);
    ms += wanted - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  }
  return ms;
}
export const dayKey = (zone, ms) => {
  const p = partsIn(zone, ms);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};
export const zones = () => ["UTC", ...Intl.supportedValuesOf("timeZone")];
/** Autocomplete for a time zone */
export const findZones = (typed) => {
  const words = typed.toLowerCase().replaceAll(" ", "_");
  return zones().filter((z) => z.toLowerCase().includes(words)).slice(0, 25).map((z) => ({ name: z, value: z }));
};
export const stamp = (ms, style = "R") => `<t:${Math.floor(ms / 1000)}:${style}>`;

const UNITS = { m: 60_000, min: 60_000, د: 60_000, h: 3_600_000, س: 3_600_000, d: 86_400_000, t: 86_400_000, j: 86_400_000, ي: 86_400_000, w: 604_800_000, أ: 604_800_000 };
/** "45m", "1d 12h", "٣س" → milliseconds, or null */
export function spanOf(text) {
  const words = String(text).toLowerCase().replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\s+/g, "");
  if (!/^(\d{1,4}(min|[mhdwtjدسيأ]))+$/u.test(words)) return null;
  return [...words.matchAll(/(\d+)(min|[mhdwtjدسيأ])/gu)].reduce((sum, [, n, unit]) => sum + Number(n) * UNITS[unit], 0) || null;
}
/** A moment in the future from "2h", "18:30", "tomorrow"-like dates "24.12. 18:30", "2027-12-24 18:30". Null when it can't be read. */
export function momentOf(text, zone, now = Date.now()) {
  const words = String(text).trim().replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const span = spanOf(words);
  if (span) return span <= 366 * 86_400_000 ? now + span : null;
  const found = /^(?:(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})\.(\d{1,2})\.(\d{4})?),?\s+)?(\d{1,2}):(\d{2})$/.exec(words);
  if (!found) return null;
  const [, y, m, d, d2, m2, y2, hour, minute] = found.map((v) => (v === undefined ? undefined : Number(v)));
  if (hour > 23 || minute > 59) return null;
  const today = partsIn(zone, now), month = m ?? m2, day = d ?? d2;
  if (day === undefined) { // only a time: today, or else tomorrow
    const at = momentIn(zone, today.year, today.month, today.day, hour, minute);
    if (at > now) return at;
    // the next day of the calendar: a day is not always 24 hours long
    const next = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));
    return momentIn(zone, next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), hour, minute);
  }
  const check = (year) => { const date = new Date(Date.UTC(year, month - 1, day)); return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? momentIn(zone, year, month, day, hour, minute) : null; };
  const at = check(y ?? y2 ?? today.year);
  if (at !== null && at > now) return at - now <= 366 * 86_400_000 ? at : null;
  return y ?? y2 ? null : check(today.year + 1);
}
const sample = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** Autocomplete for a moment: shows what the typed text means */
export const findMoments = (zone) => (typed) => {
  const show = (text) => { const at = momentOf(text, zone); if (!at) return null; const p = partsIn(zone, at); return { name: `${text} → ${sample.format(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute))}`, value: text }; };
  const words = typed.trim().slice(0, 40);
  return (words && show(words) ? [words] : /^\d{1,3}$/.test(words) ? ["m", "h", "d", "w"].map((u) => words + u) : ["30m", "1h", "3h", "1d", "7d", "18:00"]).map(show).filter(Boolean);
};
