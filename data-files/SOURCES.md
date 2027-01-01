# Sources of the data

- **Quran** (`quran.*.json`): the Arabic text and all translations come from The Noble Qur'an Encyclopedia,
  <https://quranenc.com>, which allows republishing when nothing is changed and the source and version are named.
  Texts and footnotes are kept exactly as they come. `node tools/quran.mjs` fetches them again.

  | Language | Translation | Key and version |
  |---|---|---|
  | English | Saheeh International (Noor International Center) | `english_saheeh` 1.1.2 |
  | German | Frank Bubenheim | `german_bubenheim` 1.1.6 |
  | French | Rachid Maach | `french_rashid` 1.0.6 |
  | Spanish | Isa Garcia | `spanish_garcia` 1.0.3 |
  | Russian | Rowwad Translation Center | `russian_rwwad` 1.0.1 |
  | Chinese | Muhammad Makeen | `chinese_makin` 1.0.2 |

  If you change the data, or find a mistake in it, please tell the encyclopedia rather than correcting it here.
- **Names of the surahs in Latin letters**: from the npm package `quran-json` 3.1.2 by Risan Bagja Pradana (CC BY-SA 4.0).
- **Cities**: npm package `city-timezones` (MIT). **Prayer times**: npm package `adhan` (MIT).
