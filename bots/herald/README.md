![Herald](cover.png)

# Herald

Announcements at a set time: once, daily or weekly.

## Run it

```sh
cp bots/herald/.env.example bots/herald/.env   # put the bot's token there
npm run deploy herald                       # registers the commands
npm start herald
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
| `/help` | What this bot can do |
| `/announce add` | Plan an announcement |
| `/announce list` | See, change, pause and delete them |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Time zone (at first: UTC)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
