![Star Board](cover.png)

# Star Board

Collects the best messages: enough ⭐ and a message is shown on the board.

## Run it

```sh
cp bots/stars/.env.example bots/stars/.env   # put the bot's token there
npm run deploy stars                       # registers the commands
npm start stars
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Read Message History |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/best` | The messages with the most stars |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- The channel of the board
- How many stars a message needs (at first: 3)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
