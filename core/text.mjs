// Languages, and text typed by strangers made harmless.
export const LANGUAGES = {
  en: "English", ar: "العربية", de: "Deutsch", fr: "Français", es: "Español", ru: "Русский", "zh-Hans": "简体中文",
};

/** One text in all languages, in the order of LANGUAGES */
export const L = (en, ar, de, fr, es, ru, zh) => ({ en, ar, de, fr, es, ru, "zh-Hans": zh });

/** `de-AT` → `de`, `zh-CN` → `zh-Hans`, anything unknown → `en` */
export function languageOf(locale) {
  const [language, ...rest] = String(locale ?? "en").replaceAll("_", "-").split("-");
  const short = language.toLowerCase();
  if (short === "zh") return rest.some((part) => /^(hant|tw|hk|mo)$/i.test(part)) ? "en" : "zh-Hans";
  return Object.hasOwn(LANGUAGES, short) ? short : "en";
}

export function fill(text, language, values = {}) {
  const words = text[language] ?? text.en;
  return words.replace(/\{(\w+)\}/g, (whole, name) => (Object.hasOwn(values, name) ? String(values[name]) : whole));
}

const ZERO_WIDTH = "\u200b";
export function clean(text) {
  return String(text)
    .replace(/\r\n?/g, "\n")
    // control characters, and characters that turn the reading direction around
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/@(?=everyone|online|here)/gi, `@${ZERO_WIDTH}`)
    .replace(/<(?=[@%#/:])/g, `<${ZERO_WIDTH}`) // mentions
    .replace(/\](?=\()/g, `]${ZERO_WIDTH}`) // [harmless words](another address)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
/** Words that the team of a server wrote for its own bot: like clean(), but links to channels work */
export const ownWords = (text) => clean(text).replace(new RegExp(`<${ZERO_WIDTH}(?=#[0-9A-Z]{26}>)`, "g"), "<");
export const oneLine = (text) => clean(text).replace(/\s+/g, " ");
/** A name or title inside the bot's own sentence: no formatting either */
export const plain = (text) => oneLine(text).replace(/([\\*_~`|>#[\]])/g, "\\$1");
export function cut(text, max) {
  const letters = Array.from(text);
  return letters.length <= max ? text : `${letters.slice(0, max - 1).join("")}…`;
}
/** ٥٠ → 50 */
export const latinDigits = (text) => String(text).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
export const isId = (text) => /^[0-9A-Z]{26}$/.test(text);
