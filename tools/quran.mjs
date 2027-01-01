// node tools/quran.mjs — fetches the Quran text and the translations again from The Noble Qur'an Encyclopedia.
// Its terms: nothing may be changed, and the source and the version have to be named. So texts and footnotes are kept as they come.
import { readFileSync, writeFileSync } from "node:fs";

const SITE = "https://quranenc.com/api/v1/";
const KEYS = {
  en: ["english_saheeh", "Saheeh International"], de: ["german_bubenheim", "Frank Bubenheim"], fr: ["french_rashid", "Rachid Maach"],
  es: ["spanish_garcia", "Isa Garcia"], ru: ["russian_rwwad", "Rowwad Translation Center"], "zh-Hans": ["chinese_makin", "Muhammad Makeen"],
};
const file = (name) => new URL(`../data-files/${name}.json`, import.meta.url);
const get = async (path) => {
  for (let n = 0; ; n++) {
    const answer = await fetch(SITE + path).catch(() => null);
    if (answer?.ok) return answer.json();
    if (n === 4) throw new Error(`${path}: ${answer?.status ?? "no answer"}`);
    await new Promise((done) => setTimeout(done, 1000 * (n + 1)));
  }
};

const arabic = JSON.parse(readFileSync(file("quran.ar"), "utf8")); // the names of the surahs stay
const sources = {};
for (const [language, [key, by]] of Object.entries(KEYS)) {
  const all = [];
  for (let from = 1; from <= 114; from += 6)
    all.push(...(await Promise.all(Array.from({ length: Math.min(6, 115 - from) }, (_, n) => get(`translation/sura/${key}/${from + n}`)))).map((a) => a.result));
  all.forEach((verses, n) => { if (verses.length !== arabic[n].verses.length) throw new Error(`${key}: surah ${n + 1} has ${verses.length} verses`); });
  // [text] or [text, footnotes]
  writeFileSync(file(`quran.${language}`), `${JSON.stringify(all.map((verses) => verses.map((v) => (v.footnotes ? [v.translation, v.footnotes] : [v.translation]))))}\n`);
  if (language === "en") arabic.forEach((surah, n) => { surah.verses = all[n].map((v) => v.arabic_text); });
  const version = (await (await fetch(`https://quranenc.com/en/browse/${key}`)).text()).match(/\bV(\d+\.\d+\.\d+)/)?.[1];
  if (!version) throw new Error(`${key}: no version on its page`);
  sources[language] = { key, by, version };
  console.log(language, key, version, by);
}
writeFileSync(file("quran.ar"), `${JSON.stringify(arabic)}\n`);
writeFileSync(file("quran.sources"), `${JSON.stringify(sources, null, 2)}\n`);
