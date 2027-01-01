# Changelog

## Unreleased

- The website of the collection, [bots.zrzur.com](https://bots.zrzur.com), is made from the bots with `npm run site`.

## 2.1.0

The first version on GitHub. Every bot was tried command by command on a real Zrzur server, and everything is described in English.

For people who build
- `npm run new` makes a small bot that works at once. `docs/BUILD.md` explains the parts, `docs/HOSTING.md` how to keep bots running, with systemd or Docker.
- `npm run look` gives a bot its icon and cover.
- The bots can be used with a Zrzur server of your own: `ZRZUR_API_URL`, `ZRZUR_WS_URL` and `ZRZUR_APP_URL` in `.env`.

Better
- A bot that is added while it runs knows its permissions after a few seconds. Before, it said that they were missing.
- Roles and timeouts that were taken away are seen at once, so an old role can't come back.
- Permissions are called by the names that the app shows.
- **Guard**: `/untimeout`, a private history, and a longer timeout is never made shorter by a new one.
- **Coins**: `/coins-add`; a role that was deleted leaves the shop; two presses at once pay only once.
- **Ticket Desk**: the owner and people above the bot can open tickets too; *claim* pressed again gives a ticket free.
- **Role Menus**: title and text can be changed later, and a menu that was deleted is posted again.
- **Noor**: the Quran and its translations now come from The Noble Qur'an Encyclopedia with translator and footnotes, German included. Prayer times near the poles and at the date line are right.
- A wrong token stops a bot instead of starting it again for ever.

## 2.0.0

New bots
- **Polls**: up to ten answers, one or several, results live or only at the end, a picture with the result.
- **Reminders**: once or repeated, for your own words or for a message, with "again in 10 minutes".
- **Events**: sign-up, limited places with a waiting list, a reminder for the guests.
- **Star Board**: messages with enough ⭐ from public channels appear on a board.

New in the others
- **Welcome**: a check that keeps bots out and then gives a role.
- **Guard**: bans for a time, notes for the team, a stop for message floods.
- **Giveaways**: double chance for a role, a minimum time as a member.
- **Levels**: double XP for a role, own words for a new level, `/level-set`.
- **Coins**: `/work`, `/coins-set`, and the amounts can be changed.
- **Arcade**: memory and minesweeper.

Everything is drawn anew as pixel art in one style. Databases of version 1 are taken over by themselves.

## 1.0.0

The first 14 bots.
