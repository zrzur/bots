import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla } from "adhan";
import { randomInt } from "node:crypto";
import { Progress } from "@zrzur/sdk/bot";
import { ButtonStyle, L, button, cut, languageOf, o, row } from "../../core/index.mjs";
import { drawable, prayerBoard } from "../../core/image.mjs";
import { dayKey, momentIn, partsIn, stamp } from "../../core/time.mjs";
import { ARABIC_CITIES, DHIKR, DUAS, VERSES } from "./content.mjs";

const { cityMapping } = createRequire(import.meta.url)("city-timezones");
const files = new Map();
const SOURCES = JSON.parse(readFileSync(new URL("../../data-files/quran.sources.json", import.meta.url), "utf8"));
function quran(language) {
  if (!files.has(language)) files.set(language, JSON.parse(readFileSync(new URL(`../../data-files/quran.${language}.json`, import.meta.url), "utf8")));
  return files.get(language);
}

// --- cities

const simple = (text) => text.normalize("NFD").replace(/[\u0300-\u036f\u064b-\u0655'’-]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().trim();
const keyOf = (c) => `${c.city_ascii.slice(0, 60)}|${c.iso2}|${c.lat.toFixed(2)}`;
const cities = new Map();
for (const c of [...cityMapping].sort((a, b) => b.pop - a.pop)) if (!cities.has(keyOf(c))) cities.set(keyOf(c), c);
const arabic = Object.entries(ARABIC_CITIES).map(([name, [city, iso]]) => [simple(name), name, [...cities.values()].find((c) => c.city_ascii === city && c.iso2 === iso)]).filter(([, , c]) => c);
const arabicName = new Map(arabic.map(([, name, c]) => [keyOf(c), name]));
export function cityName(c, language) {
  const name = (language === "ar" && arabicName.get(keyOf(c))) || c.city;
  if (c.city_ascii === "Jerusalem") return name;
  return `${name}, ${/^[A-Z]{2}$/.test(c.iso2) ? new Intl.DisplayNames([language], { type: "region" }).of(c.iso2) : c.country}`; // a few places have no code
}
export function findCities(typed) {
  const words = simple(typed);
  const found = new Map();
  for (const [name, , c] of arabic) if (!words || name.startsWith(words) || name.replace(/^ال/, "").startsWith(words)) found.set(keyOf(c), c);
  if (words) for (const [key, c] of cities) { if (found.size >= 25) break; if (simple(c.city_ascii).startsWith(words)) found.set(key, c); }
  return [...found.values()].slice(0, 25);
}
const suggest = (typed, i) => findCities(typed).map((c) => ({ name: cityName(c, languageOf(i.locale)).slice(0, 100), value: keyOf(c) }));
const parseCity = (value) => cities.has(value) ? value : findCities(value)[0] && keyOf(findCities(value)[0]);

// --- prayer times

const METHODS = {
  auto: L("By country", "حسب الدولة", "Nach Land", "Selon le pays", "Según el país", "По стране", "按国家"),
  MuslimWorldLeague: "Muslim World League", UmmAlQura: "Umm al-Qura", Egyptian: "Egyptian Authority", Karachi: "Karachi", Dubai: "Dubai",
  Kuwait: "Kuwait", Qatar: "Qatar", Turkey: "Diyanet (Turkey)", NorthAmerica: "ISNA (North America)", Singapore: "Singapore", MoonsightingCommittee: "Moonsighting Committee", Tehran: "Tehran",
};
const BY_COUNTRY = { SA: "UmmAlQura", EG: "Egyptian", SD: "Egyptian", LY: "Egyptian", SY: "Egyptian", LB: "Egyptian", AE: "Dubai", KW: "Kuwait", QA: "Qatar", TR: "Turkey", US: "NorthAmerica", CA: "NorthAmerica", PK: "Karachi", IN: "Karachi", BD: "Karachi", AF: "Karachi", SG: "Singapore", MY: "Singapore", ID: "Singapore", IR: "Tehran" };
const PRAYERS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
const EMOJI = { fajr: "🌌", sunrise: "🌅", dhuhr: "☀️", asr: "🌤️", maghrib: "🌇", isha: "🌙" };

export function timesFor(city, ms, settings = {}) {
  const wanted = settings.method && settings.method !== "auto" ? settings.method : BY_COUNTRY[city.iso2] ?? "MuslimWorldLeague";
  const p = partsIn(city.timezone, ms);
  const at = (lat, day) => {
    const params = CalculationMethod[wanted](), place = new Coordinates(lat, city.lng);
    params.madhab = settings.hanafi ? Madhab.Hanafi : Madhab.Shafi;
    params.highLatitudeRule = HighLatitudeRule.recommended(place);
    if (wanted === "UmmAlQura" && hijriParts(ms, city.timezone).month === 9) params.adjustments.isha = 30; // two hours after Maghrib in Ramadan
    const times = new PrayerTimes(place, new Date(p.year, p.month - 1, day), params);
    return PRAYERS.map((name) => times[name].getTime());
  };
  const inOrder = (list) => list.every((t, n) => Number.isFinite(t) && (!n || t > list[n - 1]));
  const estimated = !inOrder(at(city.lat, p.day)); // no sunrise or sunset today: as at 60 degrees
  const lat = estimated ? Math.sign(city.lat) * Math.min(60, Math.abs(city.lat)) : city.lat;
  let list = at(lat, p.day);
  const noon = partsIn(city.timezone, list[2]); // near the date line the library can be a day off
  const off = Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(noon.year, noon.month - 1, noon.day)) / 86_400_000);
  if (off) list = at(lat, p.day + off);
  const times = Object.fromEntries(PRAYERS.map((name, n) => [name, list[n]]));
  return Object.defineProperty(times, "estimated", { value: estimated });
}
const clock = (ms, city, language) => new Intl.DateTimeFormat(language === "ar" ? "ar-u-nu-latn" : language, { timeZone: city.timezone, hour: "2-digit", minute: "2-digit" }).format(ms);
const hijri = (ms, zone, language) => new Intl.DateTimeFormat(`${language}-u-ca-islamic-umalqura-nu-latn`, { timeZone: zone, day: "numeric", month: "long", year: "numeric" }).format(ms);

// --- Quran

/** A verse with its buttons. `title` is given where the bot chose the verse itself. */
function verseCard(x, language, surah, ayah, { title, buttons } = {}) {
  const chapter = quran("ar")[surah - 1];
  const [translated = "", notes = ""] = language === "ar" ? [] : quran(language)[surah - 1][ayah - 1];
  // The footnotes belong to the translation. Long ones can be read whole at the source.
  const source = language === "ar" ? "QuranEnc.com" : `[QuranEnc.com](https://quranenc.com/en/browse/${SOURCES[language].key}/${surah}/${ayah}) · ${SOURCES[language].by}`;
  const name = language === "ar" ? `سورة ${chapter.name}` : `${chapter.latin} · ${chapter.name}`;
  return x.card(title ?? `📖 ${name}`, `## ﴿ ${chapter.verses[ayah - 1]} ﴾`, buttons ?? [], { parts: [translated, notes && `-# ${cut(notes.replace(/\s*\n\s*/g, " "), Math.max(200, 1500 - translated.length))}`, `-# ${name} · ${surah}:${ayah} · ${source}`] });
}
/** Leafing through a surah, and showing a verse to the channel */
function reader(i, x, surah, ayah) {
  const last = quran("ar")[surah - 1].verses.length;
  return verseCard(x, languageOf(i.locale), surah, ayah, { buttons: [row(
    button(`verse:${surah}:${Math.max(1, ayah - 1)}:b`, "◀").setDisabled(ayah === 1), button(`verse:${surah}:${ayah}:n`, `${ayah} / ${last}`).setDisabled(true),
    button(`verse:${surah}:${Math.min(last, ayah + 1)}:f`, "▶").setDisabled(ayah === last), ...share(i, x, `v:${surah}:${ayah}`))] });
}
const share = (i, x, what) => (i.guild ? [button(`share:${what}`, x.say(i, "share"), ButtonStyle.Primary, "📤")] : []);
const isVerse = (surah, ayah) => !!quran("ar")[surah - 1]?.verses[ayah - 1];
function chosen(i, x, kind) {
  const again = button(`another:${kind}`, x.say(i, "another"), ButtonStyle.Primary, "🔄");
  const n = randomInt((kind === "dua" ? DUAS : DHIKR).length);
  if (kind === "dua") return verseCard(x, languageOf(i.locale), ...DUAS[n], { title: `🤲 ${x.say(i, "dua")}`, buttons: [row(again, ...share(i, x, `u:${n}`))] });
  return dhikrCard(x, `📿 ${x.say(i, "dhikr")}`, n, [row(again, ...share(i, x, `d:${n}`))]);
}
function surahFrom(value) {
  const all = quran("ar");
  if (/^\d{1,3}$/.test(value)) return all[Number(value) - 1] ? Number(value) : null;
  const words = simple(value);
  const n = all.findIndex((s) => simple(s.name) === words || simple(s.latin) === words);
  return n < 0 ? null : n + 1;
}
const findSurah = (typed) => {
  const words = simple(typed);
  return quran("ar").map((s, n) => ({ name: `${n + 1}. ${s.name} · ${s.latin}`, value: String(n + 1), match: `${n + 1} ${simple(s.name)} ${simple(s.name).replace(/^ال/, "")} ${simple(s.latin)} ${simple(s.latin).replace(/^a[a-z]{1,2}/, "")}` }))
    .filter((s) => s.match.includes(words)).slice(0, 25).map(({ name, value }) => ({ name, value }));
};
const any = (list) => list[randomInt(list.length)];
const dhikrCard = (x, title, n = randomInt(DHIKR.length), buttons = []) => x.card(title, `## ${DHIKR[n][0]}`, buttons, { parts: [`-# ${DHIKR[n][1]}`] });

/** Day, month and year of a moment in the Umm al-Qura calendar */
const hijriParts = (ms, zone) => Object.fromEntries(new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { timeZone: zone, day: "numeric", month: "numeric", year: "numeric" }).formatToParts(ms).map((p) => [p.type, Number.parseInt(p.value, 10)]));
/** Days until the next time a day of the Hijri year comes */
export function daysUntil(month, day, now, zone) {
  const today = partsIn(zone, now), ms = momentIn(zone, today.year, today.month, today.day, 12, 0); // noon: no change of the clocks moves it to another day
  for (let n = 0; n < 385; n++) { const p = hijriParts(ms + n * 86_400_000, zone); if (p.month === month && p.day === day) return n; }
  return null;
}
const cityOption = o.string("city", L("The city", "المدينة", "Die Stadt", "La ville", "La ciudad", "Город", "城市"), { max: 100, find: suggest });
/** The city from the option, else the server's */
const cityFor = (i, x) => {
  const typed = i.options.getString("city");
  const key = typed ? parseCity(typed) : i.guild && x.settings(i.guildId).city;
  return key ? cities.get(key) : null;
};

/** Remembers what was posted. True only the first time for a key. */
const first = (x, guildId, kind, key) => x.q("INSERT INTO posted VALUES (?1, ?2, ?3) ON CONFLICT DO UPDATE SET key = excluded.key WHERE key <> excluded.key").run(guildId, kind, key).changes > 0;

export default {
  id: "noor",
  name: L("Noor", "نور", "Noor", "Noor", "Noor", "Нур", "Noor"),
  color: 0xe0195f,
  about: L("Prayer times, Quran verses, duas and dhikr", "مواقيت الصلاة وآيات القرآن والأدعية والأذكار", "Gebetszeiten, Koranverse, Bittgebete und Dhikr", "Heures de prière, versets du Coran, invocations et dhikr", "Horas de oración, versículos del Corán, súplicas y dhikr", "Время намаза, аяты Корана, дуа и зикр", "礼拜时间、古兰经经文、祈祷词和赞念"),
  stores: L("Nothing about you. Only the settings of a server. A city that you type is used once and not kept.", "لا شيء عنك. فقط إعدادات السيرفر. المدينة التي تكتبها تُستخدم مرة واحدة ولا تُحفظ.", "Nichts über dich. Nur die Einstellungen eines Servers. Eine Stadt, die du eingibst, wird einmal benutzt und nicht gespeichert.", "Rien sur toi. Seulement les réglages d’un serveur. La ville que tu tapes sert une fois et n’est pas conservée.", "Nada sobre ti. Solo los ajustes del servidor. La ciudad que escribes se usa una vez y no se guarda.", "О вас — ничего. Только настройки сервера. Введённый город используется один раз и не сохраняется.", "不保存你的任何信息。仅保存服务器设置。你输入的城市只使用一次，不会保存。"),
  intents: ["Guilds"],
  permissions: ["ViewChannel", "SendMessages", "EmbedLinks", "AttachFiles"],
  schema: "CREATE TABLE IF NOT EXISTS posted (guild_id TEXT, kind TEXT, key TEXT, PRIMARY KEY (guild_id, kind));",
  settings: {
    channel: { type: "channel", desc: L("Where the bot posts by itself", "القناة التي ينشر فيها البوت تلقائيًا", "Wo der Bot von selbst postet", "Où le bot publie de lui-même", "Dónde publica el bot por sí solo", "Где бот публикует сам", "机器人自动发布的频道") },
    city: { type: "string", max: 100, find: suggest, parse: parseCity, show: (v) => cities.get(v)?.city ?? "?", desc: L("City for the prayer times", "مدينة مواقيت الصلاة", "Stadt für die Gebetszeiten", "Ville des heures de prière", "Ciudad para las horas de oración", "Город для времени намаза", "礼拜时间所用城市") },
    prayers: { type: "boolean", default: true, desc: L("Post when a prayer time begins", "التنبيه عند دخول وقت الصلاة", "Posten, wenn eine Gebetszeit beginnt", "Publier au début de chaque prière", "Avisar cuando empieza una oración", "Сообщать о начале намаза", "礼拜时间到时发布提醒") },
    verse_hour: { type: "integer", min: 0, max: 23, desc: L("Hour of the daily verse (0 to 23)", "ساعة الآية اليومية (0 إلى 23)", "Stunde des täglichen Verses (0 bis 23)", "Heure du verset du jour (0 à 23)", "Hora del versículo diario (0 a 23)", "Час ежедневного аята (0–23)", "每日经文的时间（0 到 23 点）") },
    dhikr_hours: { type: "integer", choices: { 3: "3 h", 6: "6 h", 12: "12 h", 24: "24 h" }, desc: L("A dhikr every so many hours", "ذكر كل عدد من الساعات", "Alle so viele Stunden ein Dhikr", "Un dhikr toutes les X heures", "Un dhikr cada tantas horas", "Зикр каждые несколько часов", "每隔几小时发布赞念") },
    kahf: { type: "boolean", default: false, desc: L("Remind of Surah Al-Kahf on Fridays", "التذكير بسورة الكهف يوم الجمعة", "Freitags an Sure Al-Kahf erinnern", "Rappeler la sourate Al-Kahf le vendredi", "Recordar la sura Al-Kahf los viernes", "Напоминать о суре Аль-Кахф по пятницам", "主麻日提醒诵读山洞章") },
    method: { type: "string", default: "auto", choices: METHODS, desc: L("How the times are calculated", "طريقة حساب المواقيت", "Wie die Zeiten berechnet werden", "Méthode de calcul", "Cómo se calculan las horas", "Метод расчёта", "计算方法") },
    hanafi: { type: "boolean", default: false, desc: L("Asr by the Hanafi school", "العصر على المذهب الحنفي", "Asr nach hanafitischer Schule", "Asr selon l’école hanafite", "Asr según la escuela hanafí", "Аср по ханафитскому мазхабу", "晡礼按哈乃斐学派计算") },
  },
  texts: {
    fajr: L("Fajr", "الفجر", "Fadschr", "Fajr", "Fayr", "Фаджр", "晨礼"),
    nextPrayer: L("Next prayer", "الصلاة القادمة", "Nächstes Gebet", "Prochaine prière", "Próxima oración", "Следующий намаз", "下次礼拜"),
    share: L("Show in the channel", "انشرها في القناة", "Im Kanal zeigen", "Montrer dans le salon", "Mostrar en el canal", "Показать в канале", "在频道中展示"),
    another: L("Another one", "غيرها", "Ein anderes", "Une autre", "Otra", "Ещё", "换一个"),
    kahf: L("Friday: Surah Al-Kahf", "الجمعة: سورة الكهف", "Freitag: Sure Al-Kahf", "Vendredi : sourate Al-Kahf", "Viernes: sura Al-Kahf", "Пятница: сура Аль-Кахф", "主麻日：山洞章"),
    read: L("Read", "اقرأ", "Lesen", "Lire", "Leer", "Читать", "阅读"),
    until: L("Until {prayer}", "المتبقي على {prayer}", "Bis {prayer}", "Avant {prayer}", "Hasta {prayer}", "До намаза: {prayer}", "距{prayer}"),
    tomorrow: L("Tomorrow", "غدًا", "Morgen", "Demain", "Mañana", "Завтра", "明天"),
    today: L("Today", "اليوم", "Heute", "Aujourd’hui", "Hoy", "Сегодня", "今天"),
    hijri: L("Hijri calendar", "التقويم الهجري", "Hidschri-Kalender", "Calendrier hégirien", "Calendario hégira", "Календарь хиджры", "伊斯兰历"),
    ramadan: L("Ramadan", "رمضان", "Ramadan", "Ramadan", "Ramadán", "Рамадан", "斋月"),
    fitr: L("Eid al-Fitr", "عيد الفطر", "Fest des Fastenbrechens", "Aïd el-Fitr", "Eid al-Fitr", "Ид аль-Фитр", "开斋节"),
    adha: L("Eid al-Adha", "عيد الأضحى", "Opferfest", "Aïd el-Adha", "Eid al-Adha", "Ид аль-Адха", "宰牲节"),
    days: L("**{event}**: {count} days", "**{event}**: الأيام المتبقية {count}", "**{event}**: in {count} Tagen", "**{event}** : dans {count} jours", "**{event}**: en {count} días", "**{event}**: дней осталось — {count}", "**{event}**：{count} 天后"),
    moon: L("Umm al-Qura calendar. The sighting of the moon can change a date by a day.", "تقويم أم القرى. قد تغيّر رؤية الهلال الموعد يومًا.", "Umm-al-Qura-Kalender. Die Mondsichtung kann ein Datum um einen Tag verschieben.", "Calendrier Umm al-Qura. L’observation de la lune peut décaler d’un jour.", "Calendario Umm al-Qura. El avistamiento de la luna puede cambiarlo un día.", "Календарь Умм аль-Кура. Наблюдение луны может сдвинуть дату на день.", "乌姆·古拉历。观月可能使日期相差一天。"),
    sunrise: L("Sunrise", "الشروق", "Sonnenaufgang", "Lever du soleil", "Amanecer", "Восход", "日出"),
    dhuhr: L("Dhuhr", "الظهر", "Zuhr", "Dhohr", "Duhr", "Зухр", "晌礼"),
    asr: L("Asr", "العصر", "Asr", "Asr", "Asr", "Аср", "晡礼"),
    maghrib: L("Maghrib", "المغرب", "Maghrib", "Maghrib", "Magrib", "Магриб", "昏礼"),
    isha: L("Isha", "العشاء", "Ischa", "Isha", "Isha", "Иша", "宵礼"),
    now: L("It is time for {prayer}", "حان الآن وقت صلاة {prayer}", "Es ist Zeit für {prayer}", "C’est l’heure de {prayer}", "Es la hora de {prayer}", "Наступило время: {prayer}", "{prayer}时间到了"),
    times: L("Prayer times · {city}", "مواقيت الصلاة · {city}", "Gebetszeiten · {city}", "Heures de prière · {city}", "Horas de oración · {city}", "Время намаза · {city}", "礼拜时间 · {city}"),
    estimated: L("The sun does not rise or set there today, so these times are estimated as for 60° of latitude.", "لا تشرق الشمس أو لا تغرب هناك اليوم، لذلك قُدّرت المواقيت على أساس خط العرض 60°.", "Die Sonne geht dort heute nicht auf oder nicht unter. Die Zeiten sind deshalb wie für 60° Breite geschätzt.", "Le soleil ne se lève ou ne se couche pas là-bas aujourd’hui : ces heures sont estimées comme à 60° de latitude.", "Hoy el sol no sale o no se pone allí, por eso las horas se estiman como para 60° de latitud.", "Сегодня солнце там не восходит или не заходит, поэтому время рассчитано как для 60° широты.", "当地今天没有日出或日落，因此时间按纬度 60° 估算。"),
    calculated: L("Calculated times. Your local mosque decides.", "مواقيت محسوبة فلكيًا، والمعتمد هو مسجدكم المحلي.", "Berechnete Zeiten. Maßgeblich ist deine Moschee vor Ort.", "Heures calculées. Ta mosquée locale fait foi.", "Horas calculadas. Manda tu mezquita local.", "Время рассчитано. Ориентируйтесь на местную мечеть.", "时间由计算得出，请以当地清真寺为准。"),
    noCity: L("Choose a city from the list.", "اختر مدينة من القائمة.", "Wähle eine Stadt aus der Liste.", "Choisis une ville dans la liste.", "Elige una ciudad de la lista.", "Выберите город из списка.", "请从列表中选择城市。"),
    noVerse: L("There is no such verse.", "لا توجد آية كهذه.", "Diesen Vers gibt es nicht.", "Ce verset n’existe pas.", "Ese versículo no existe.", "Такого аята нет.", "没有这节经文。"),
    daily: L("Verse of the day", "آية اليوم", "Vers des Tages", "Verset du jour", "Versículo del día", "Аят дня", "每日经文"),
    dua: L("Dua from the Quran", "دعاء من القرآن", "Bittgebet aus dem Koran", "Invocation du Coran", "Súplica del Corán", "Дуа из Корана", "古兰经中的祈祷"),
    dhikr: L("Dhikr", "ذكر", "Dhikr", "Dhikr", "Dhikr", "Зикр", "赞念"),
    qibla: L("Qibla · {city}", "القبلة · {city}", "Qibla · {city}", "Qibla · {city}", "Alquibla · {city}", "Кибла · {city}", "朝向 · {city}"),
    degrees: L("**{degrees}°** from north, clockwise", "**{degrees}°** من الشمال باتجاه عقارب الساعة", "**{degrees}°** von Norden im Uhrzeigersinn", "**{degrees}°** depuis le nord, sens horaire", "**{degrees}°** desde el norte, en sentido horario", "**{degrees}°** от севера по часовой стрелке", "从正北顺时针 **{degrees}°**"),
    tasbih: L("Tasbih", "المسبحة", "Tasbih", "Tasbih", "Tasbih", "Тасбих", "赞珠"),
    again: L("Start again", "من جديد", "Von vorn", "Recommencer", "Empezar de nuevo", "Сначала", "重新开始"),
  },
  commands: {
    prayer: {
      desc: L("Prayer times of today", "مواقيت الصلاة اليوم", "Gebetszeiten von heute", "Heures de prière du jour", "Horas de oración de hoy", "Время намаза на сегодня", "今日礼拜时间"), dm: true, options: [cityOption],
      run(i, x) { const city = cityFor(i, x); return city ? x.answer(i, prayerCard(i, x, city, 0)) : x.reply(i, "noCity"); },
    },
    hijri: {
      desc: L("The Hijri date, and the days until Ramadan and Eid", "التاريخ الهجري والأيام حتى رمضان والعيد", "Das Hidschri-Datum und die Tage bis Ramadan und Id", "La date hégirienne et les jours avant le Ramadan et l’Aïd", "La fecha hégira y los días hasta Ramadán y el Eid", "Дата по хиджре и дни до Рамадана и праздников", "伊斯兰历日期及距斋月和节日的天数"), dm: true,
      run(i, x) {
        const zone = (i.guild && cities.get(x.settings(i.guildId).city)?.timezone) || "Asia/Riyadh";
        const now = Date.now();
        const lines = [["ramadan", 9, 1, "🌙"], ["fitr", 10, 1, "🎉"], ["adha", 12, 10, "🕋"]].map(([key, month, day, sign]) => [sign, key, daysUntil(month, day, now, zone)]).sort((a, b) => a[2] - b[2])
          .map(([sign, key, count]) => `${sign} ${count ? x.say(i, "days", { event: x.say(i, key), count }) : `**${x.say(i, key)}**: ${x.say(i, "today")}`}`);
        return x.answer(i, x.card(`🗓️ ${x.say(i, "hijri")}`, `## ${hijri(now, zone, languageOf(i.locale))}`, [], { parts: [lines.join("\n"), `-# ${x.say(i, "moon")}`] }));
      },
    },
    qibla: {
      desc: L("Direction of the Qibla", "اتجاه القبلة", "Richtung der Qibla", "Direction de la Qibla", "Dirección de la alquibla", "Направление киблы", "朝向方向"), dm: true, options: [cityOption],
      run(i, x) {
        const city = cityFor(i, x);
        if (!city) return x.reply(i, "noCity");
        return x.answer(i, x.card(x.say(i, "qibla", { city: cityName(city, languageOf(i.locale)) }), x.say(i, "degrees", { degrees: Qibla(new Coordinates(city.lat, city.lng)).toFixed(1) })));
      },
    },
    verse: {
      desc: L("A verse of the Quran", "آية من القرآن الكريم", "Ein Vers des Korans", "Un verset du Coran", "Un versículo del Corán", "Аят Корана", "一节古兰经经文"), dm: true,
      options: [
        o.string("surah", L("The surah", "السورة", "Die Sure", "La sourate", "La sura", "Сура", "章"), { max: 50, find: findSurah }),
        o.integer("number", L("Number of the verse", "رقم الآية", "Nummer des Verses", "Numéro du verset", "Número del versículo", "Номер аята", "节数"), { min: 1, max: 286 }),
      ],
      run(i, x) {
        const typed = i.options.getString("surah");
        if (!typed) return x.answer(i, reader(i, x, ...any(VERSES)));
        const surah = surahFrom(typed);
        const ayah = i.options.getInteger("number") ?? 1;
        if (!surah || ayah < 1 || ayah > quran("ar")[surah - 1].verses.length) return x.reply(i, "noVerse");
        return x.answer(i, reader(i, x, surah, ayah));
      },
    },
    dua: { desc: L("A dua from the Quran", "دعاء من القرآن الكريم", "Ein Bittgebet aus dem Koran", "Une invocation du Coran", "Una súplica del Corán", "Дуа из Корана", "古兰经中的祈祷"), dm: true, run: (i, x) => x.answer(i, chosen(i, x, "dua")) },
    dhikr: { desc: L("A dhikr with its source", "ذكر مع مصدره", "Ein Dhikr mit Quelle", "Un dhikr avec sa source", "Un dhikr con su fuente", "Зикр с источником", "附出处的赞念"), dm: true, run: (i, x) => x.answer(i, chosen(i, x, "dhikr")) },
    tasbih: {
      desc: L("Count with a button", "التسبيح بزر", "Mit einem Knopf zählen", "Compter avec un bouton", "Contar con un botón", "Счёт кнопкой", "用按钮计数"), dm: true,
      run: (i, x) => x.answer(i, tasbih(i, x, 0)),
    },
  },
  buttons: {
    verse: { dm: true, run: (i, x, surah, ayah) => (isVerse(Number(surah), Number(ayah)) ? i.update(reader(i, x, Number(surah), Number(ayah))) : x.reply(i, "gone")) },
    read: { dm: true, run: (i, x, surah) => (isVerse(Number(surah), 1) ? x.answer(i, reader(i, x, Number(surah), 1)) : x.reply(i, "gone")) },
    another: { dm: true, run: (i, x, kind) => (["dua", "dhikr"].includes(kind) ? i.update(chosen(i, x, kind)) : x.reply(i, "gone")) },
    "prayer-day": { dm: true, run: (i, x, day, ...key) => (cities.has(key.join(":")) ? i.update({ embeds: [], ...prayerCard(i, x, cities.get(key.join(":")), day === "1" ? 1 : 0) }) : x.reply(i, "gone")) },
    async "prayer-show"(i, x, ...key) {
      const city = cities.get(key.join(":"));
      if (!city) return x.reply(i, "gone");
      return (await x.picture(i, () => prayerPicture(x, i.guildId, city))) || x.reply(i, "botNeeds", { name: "EmbedLinks, AttachFiles" });
    },
    /** The same text, for everybody and in the server's language */
    share(i, x, kind, a, b) {
      const language = x.settings(i.guildId).language;
      if (kind === "v" && isVerse(Number(a), Number(b))) return x.publish(i, verseCard(x, language, Number(a), Number(b)));
      if (kind === "u" && DUAS[a]) return x.publish(i, verseCard(x, language, ...DUAS[a], { title: `🤲 ${x.pub(i.guildId, "dua")}` }));
      if (kind === "d" && DHIKR[a]) return x.publish(i, dhikrCard(x, `📿 ${x.pub(i.guildId, "dhikr")}`, Number(a)));
      return x.reply(i, "gone");
    },
    tasbih: { dm: true, run: (i, x, count) => i.update({ components: tasbih(i, x, /^\d{1,6}$/.test(count) ? Number(count) : 0).components }) },
  },
  async tick(x) {
    const now = Date.now();
    for (const guild of x.configured()) {
      const s = x.settings(guild.id);
      if (!s.channel) continue;
      const city = cities.get(s.city);
      try {
        if (city && s.prayers) {
          // in the far north, Isha of yesterday can come after midnight
          const due = (day) => PRAYERS.filter((p) => p !== "sunrise").map((p) => [p, timesFor(city, day, s)[p]]).find(([, at]) => now >= at && now < at + 10 * 60_000);
          const [prayer, at] = due(now) ?? due(now - 86_400_000) ?? [];
          if (prayer && first(x, guild.id, "prayer", `${dayKey(city.timezone, at)} ${prayer}`))
            await x.send(s.channel, x.card(`${EMOJI[prayer]} ${x.pub(guild.id, "now", { prayer: x.pub(guild.id, prayer) })}`, `${cityName(city, s.language)} · ${clock(at, city, s.language)}`));
        }
        const zone = city?.timezone ?? "Asia/Riyadh";
        if (s.verse_hour !== undefined && partsIn(zone, now).hour === s.verse_hour && first(x, guild.id, "verse", dayKey(zone, now)))
          await x.send(s.channel, verseCard(x, s.language, ...any(VERSES), { title: `📖 ${x.pub(guild.id, "daily")}` }));
        const p = partsIn(zone, now);
        if (s.kahf && p.hour === 9 && new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay() === 5 && first(x, guild.id, "kahf", dayKey(zone, now)))
          await x.send(s.channel, verseCard(x, s.language, 18, 1, { title: `🕌 ${x.pub(guild.id, "kahf")}`, buttons: [row(button("read:18", x.pub(guild.id, "read"), ButtonStyle.Primary, "📖"))] }));
        if (s.dhikr_hours && first(x, guild.id, "dhikr", String(Math.floor(now / (s.dhikr_hours * 3_600_000)))))
          await x.send(s.channel, dhikrCard(x, `📿 ${x.pub(guild.id, "dhikr")}`));
      } catch (error) {
        x.log(error);
      }
    }
  },
};
/** The times of a day, with a live bar until the next prayer */
function prayerCard(i, x, city, day) {
  const language = languageOf(i.locale);
  const now = Date.now();
  const settings = i.guild ? x.settings(i.guildId) : {};
  const times = timesFor(city, now + day * 86_400_000, settings);
  const next = day ? null : PRAYERS.find((p) => p !== "sunrise" && times[p] > now);
  const lines = PRAYERS.map((p) => `${EMOJI[p]} ${p === next ? `**${x.say(i, p)} · ${clock(times[p], city, language)}** ◀ ${stamp(times[p])}` : `${x.say(i, p)} · ${clock(times[p], city, language)}`}`);
  const message = x.card(`🕌 ${x.say(i, "times", { city: cityName(city, language) })}`, hijri(now + day * 86_400_000, city.timezone, language), [row(
    button(`prayer-day:${day ? 0 : 1}:${keyOf(city)}`, x.say(i, day ? "today" : "tomorrow"), ButtonStyle.Secondary, "🗓️"), ...(i.guild ? [button(`prayer-show:${keyOf(city)}`, x.say(i, "share"), ButtonStyle.Primary, "🖼️")] : []))], { parts: [lines.join("\n"), `-# ${times.estimated ? `${x.say(i, "estimated")} ` : ""}${x.say(i, "calculated")}`] });
  if (next) {
    const before = Math.max(...PRAYERS.map((p) => times[p]).filter((t) => t <= now), timesFor(city, now - 86_400_000, settings).isha);
    message.embeds = [{ title: x.say(i, "until", { prayer: x.say(i, next) }), colour: "#E0195F", progress: new Progress(before, times[next] - before).toJSON() }];
  }
  return message;
}
/** The times of today as a picture, in the server's language */
function prayerPicture(x, guildId, city) {
  const settings = x.settings(guildId), language = settings.language, now = Date.now();
  const say = (key) => x.pub(guildId, key);
  const times = timesFor(city, now, settings);
  const upcoming = PRAYERS.find((p) => p !== "sunrise" && times[p] > now);
  const at = upcoming ? times[upcoming] : timesFor(city, now + 86_400_000, settings).fajr; // after Isha, Fajr of tomorrow is next
  return prayerBoard({
    id: x.bot.id, color: x.bot.color, rtl: language === "ar", city: drawable(cityName(city, language), 34), date: hijri(now, city.timezone, language), label: say("nextPrayer"),
    next: { name: say(upcoming ?? "fajr"), time: clock(at, city, language) }, highlight: !!upcoming,
    times: PRAYERS.map((p) => ({ key: p, name: say(p), time: clock(times[p], city, language), past: times[p] <= now, now: p === upcoming })),
  });
}
/** The count lives in the button, so nothing is stored */
function tasbih(i, x, count) {
  return x.card(x.say(i, "tasbih"), `# ${count}`, [row(button(`tasbih:${count + 1}`, "سُبْحَانَ اللَّهِ", ButtonStyle.Primary, "📿"), button("tasbih:0", x.say(i, "again")))]);
}
