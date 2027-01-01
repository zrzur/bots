# Taking part

Thank you for helping. Issues, pull requests and comments in the code are in English, so that everybody can follow.

## Before you start

- For a small fix, open a pull request right away. For a new bot or a big change, open an issue first, so that nobody works for nothing.
- [docs/BUILD.md](docs/BUILD.md) explains how a bot is made.
- `npm install`, then `npm test`. Everything has to pass, and a new feature comes with a test that uses it like a person would.

## Rules for every bot

- Only the functions that `@zrzur/sdk` really has.
- Every text in all seven languages (`L(en, ar, de, fr, es, ru, zh)`), Arabic as Modern Standard Arabic. If you don't speak one, leave it out and say so in the pull request: somebody will help.
- Ask for as few permissions as possible, never for Administrator. Check in the bot who may do something, each time.
- Text from people goes through `clean`, `oneLine` or `plain` before the bot repeats it. Database values go in as parameters.
- Keep as little as possible about people. Say in `stores` what is kept and for how long. A column `user_id` is emptied by `/my-data`.
- No real money, no gambling, no messages nobody asked for.
- Never put a token in code, in a test, in a log or in an issue.

## Translations

They are written with care, but native speakers know better. Corrections are very welcome: change the text in the bot's file, run
`npm run docs` and open a pull request.

By taking part you agree that your contribution is published under the MIT licence of this project.
