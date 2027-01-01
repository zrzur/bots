![Arcade](cover.png)

# Arcade

Eight small games in the chat, against friends or the bot.

## Run it

```sh
cp bots/arcade/.env.example bots/arcade/.env   # put the bot's token there
npm run deploy arcade                       # registers the commands
npm start arcade
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/2048` | Slide the tiles and reach 2048 |
| `/help` | What this bot can do |
| `/xo` | Tic-tac-toe |
| `/four` | Connect four |
| `/flags` | Guess the country of a flag |
| `/sums` | A quick sum |
| `/rps` | Rock, paper, scissors |
| `/memory` | Find the pairs |
| `/mines` | Minesweeper |
| `/scores` | Who has the most points |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |
| **Play tic-tac-toe** | in the Apps menu of a person |

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
