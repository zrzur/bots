[![Bots for Zrzur](docs/images/banner.png)](https://bots.zrzur.com)

# Bots for Zrzur

**18 ready-made bots for [Zrzur](https://zrzur.com), and a core to build your own on.** Take one and run it, change it, or start a new
bot from it. You don't begin at zero: commands, buttons, settings, translations, pictures, storage and privacy are already there.

Open source under the [MIT licence](LICENSE). No paid plan and no feature behind a wall. See every bot, with its commands, at **[bots.zrzur.com](https://bots.zrzur.com)**.

[The bots](#the-bots) · [Run them](#run-them) · [Build your own](docs/BUILD.md) · [Keep them running](docs/HOSTING.md) · [Take part](CONTRIBUTING.md)

<table>
<tr>
<td width="50%" valign="top"><img src="docs/images/welcome.png" alt="Welcome greets a new member with a picture"></td>
<td width="50%" valign="top"><img src="docs/images/poll.png" alt="A poll with live results"><br><img src="docs/images/rank.png" alt="The level card of a member"></td>
</tr>
<tr>
<td valign="top"><img src="docs/images/games.png" alt="Tic-tac-toe against the bot"></td>
<td valign="top"><img src="docs/images/giveaway.png" alt="A giveaway with one button"></td>
</tr>
</table>

## The bots

<!-- bots -->
| | Bot | What it does | Id |
|---|---|---|---|
| <img src="bots/answers/icon.png" width="40" alt=""> | [**Answers**](bots/answers/README.md) | Ready answers to questions that come again and again | `answers` |
| <img src="bots/arcade/icon.png" width="40" alt=""> | [**Arcade**](bots/arcade/README.md) | Eight small games in the chat, against friends or the bot | `arcade` |
| <img src="bots/birthdays/icon.png" width="40" alt=""> | [**Birthdays**](bots/birthdays/README.md) | Congratulates members who told it their day | `birthdays` |
| <img src="bots/coins/icon.png" width="40" alt=""> | [**Coins**](bots/coins/README.md) | Play coins: a daily gift, presents and a shop for roles | `coins` |
| <img src="bots/counter/icon.png" width="40" alt=""> | [**Counter**](bots/counter/README.md) | Live numbers in channel names: members, a goal, channels, roles, the date | `counter` |
| <img src="bots/events/icon.png" width="40" alt=""> | [**Events**](bots/events/README.md) | Events with sign-up, limited places, a waiting list and a reminder | `events` |
| <img src="bots/giveaways/icon.png" width="40" alt=""> | [**Giveaways**](bots/giveaways/README.md) | Free giveaways with one button and a fair draw | `giveaways` |
| <img src="bots/guard/icon.png" width="40" alt=""> | [**Guard**](bots/guard/README.md) | Warnings, timeouts and bans with a history, reports from members, and a stop for floods | `guard` |
| <img src="bots/herald/icon.png" width="40" alt=""> | [**Herald**](bots/herald/README.md) | Announcements at a set time: once, daily or weekly | `herald` |
| <img src="bots/ideas/icon.png" width="40" alt=""> | [**Ideas**](bots/ideas/README.md) | Members suggest, everybody votes, the team decides | `ideas` |
| <img src="bots/levels/icon.png" width="40" alt=""> | [**Levels**](bots/levels/README.md) | XP for active members, a leaderboard and roles as rewards | `levels` |
| <img src="bots/noor/icon.png" width="40" alt=""> | [**Noor**](bots/noor/README.md) | Prayer times, Quran verses, duas and dhikr | `noor` |
| <img src="bots/polls/icon.png" width="40" alt=""> | [**Polls**](bots/polls/README.md) | Polls with up to ten answers, live results and a picture at the end | `polls` |
| <img src="bots/reminders/icon.png" width="40" alt=""> | [**Reminders**](bots/reminders/README.md) | Reminds you of things and messages, once or again and again | `reminders` |
| <img src="bots/roles/icon.png" width="40" alt=""> | [**Role Menus**](bots/roles/README.md) | Members pick their own roles with buttons | `roles` |
| <img src="bots/stars/icon.png" width="40" alt=""> | [**Star Board**](bots/stars/README.md) | Collects the best messages: enough ⭐ and a message is shown on the board | `stars` |
| <img src="bots/tickets/icon.png" width="40" alt=""> | [**Ticket Desk**](bots/tickets/README.md) | Private support tickets with a form, for your support team | `tickets` |
| <img src="bots/welcome/icon.png" width="40" alt=""> | [**Welcome**](bots/welcome/README.md) | Greets new members with a picture, keeps bots out and gives a first role | `welcome` |
<!-- /bots -->

Each bot has its own name, token, icon and page. Run one, some or all of them; they don't need each other.

What they have in common:

- **Set up without typing.** `/settings` is a panel with menus and buttons.
- **Seven languages.** English, Arabic, German, French, Spanish, Russian and Chinese. Each person is answered in their own.
- **Few permissions.** A bot asks only for what it needs, never for Administrator, and says so when something is missing.
- **Little data.** One small SQLite file per bot. `/my-data` shows people what is kept about them and deletes it.
- **Drawn in pixels.** Icons, signs and pictures are made by code, so yours can look the same.

## Run them

You need [Node.js](https://nodejs.org) 22.13 or newer.

1. Get the project:

   ```sh
   git clone https://github.com/zrzur/bots.git
   cd bots
   npm install
   ```

2. Create a bot at <https://developers.zrzur.com> for each one you want, and give it the permissions from its page in the table above.
3. Copy `bots/levels/.env.example` to `bots/levels/.env` and put the bot's token there. Never publish it.
4. Register its commands, give it its icon and cover, and start it:

   ```sh
   npm run deploy levels
   npm run look levels
   npm start levels
   ```

5. Open the link that it prints, add the bot to a test server and write `/settings` there.

`npm start all` starts every bot that has a token. `npm run deploy levels SERVER_ID` registers the commands only in one server, which is
handy while you try things.

### Two things to know

- **Roles:** Levels, Role Menus, Welcome, Birthdays, Coins and Guard need their own role **above** the roles and members they work with.
  Ticket Desk needs its role above your support role. The bots never give away a role with moderation rights.
- **Welcome** needs the privileged intent *Server Members*. Switch it on for that bot in the Developer Portal. No other bot needs one.

### Drawn signs in messages and buttons

At first the bots use ordinary emojis. To show the drawn signs instead:

1. Choose a server of yours as the home of the signs and add all your bots to it.
2. Give one of them *Manage Customisation* there.
3. Run `npm run emojis SERVER_ID levels` and start the bots again. You can take the permission away afterwards.

Where a server has no room for more emojis, the ordinary ones stay and everything works the same.

## Build your own

With an AI: [three prompts to copy](prompts/README.md), for a bot, a game, or both.

```sh
npm run new hello "Hello Bot"
```

makes a small bot with a command, a button, a setting and a database that works at once. [Build your own](docs/BUILD.md) explains each part
and says which of the 18 bots to look at for what you want to make.

```
bots/       the 18 bots, one folder each
core/       what they share: commands, settings, cards, pictures, languages, storage
docs/       the guides
test/       plays every bot against a fake Zrzur, without network
tools/      new bots, icons and covers, pages, drawn signs, Quran data
```

## Help and taking part

Ideas, corrections of translations and new bots are welcome: [CONTRIBUTING.md](CONTRIBUTING.md). For a question or a fault, open an
[issue](https://github.com/zrzur/bots/issues). Security problems please only through [SECURITY.md](SECURITY.md).

The code and the drawings are MIT. The Quran text, the fonts and the packages keep their own licences:
[THIRD_PARTY.md](THIRD_PARTY.md). If you publish a bot made from this project, give it a name of its own.
