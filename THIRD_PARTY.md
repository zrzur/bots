# What comes from others

The code, the signs, icons, covers and pictures of this project are under the MIT licence, see `LICENSE`. These parts have
licences of their own, and they keep them when you pass the project on:

| Part | Where | Licence |
|---|---|---|
| Quran text and translations | `data-files/quran.*.json` | from <https://quranenc.com>: free to republish when nothing is changed and source and version are named, details in `data-files/SOURCES.md` |
| Names of the surahs in Latin letters | `data-files/` | CC BY-SA 4.0, from the package `quran-json` by Risan Bagja Pradana |
| IBM Plex Sans, IBM Plex Sans Arabic | `assets/fonts/IBMPlexSans*` | SIL OFL 1.1, `assets/fonts/OFL-IBM-Plex.txt` |
| Handjet | `assets/fonts/Handjet_500Medium.ttf` | SIL OFL 1.1, `assets/fonts/OFL-Handjet.txt` |
| The fake Zrzur for the tests | `test/fake.mjs` | MIT, from <https://github.com/zrzur/sdk-js> |

`npm install` fetches these packages. They are not part of this repository:

| Package | Licence |
|---|---|
| `@zrzur/sdk` | MIT |
| `@resvg/resvg-js` | MPL-2.0 |
| `sharp` | Apache-2.0; its image library libvips is LGPL-3.0-or-later |
| `adhan` | MIT |
| `city-timezones` | MIT |

The name Zrzur and its logo belong to their owner and are not covered by any licence here. This project does not use the logo.
If you publish a bot made from this project, give it a name of its own and don't present it as an official Zrzur bot.
