![Birthdays](cover.png)

# Birthdays

Congratulates members who told it their day.

## Run it

```sh
cp bots/birthdays/.env.example bots/birthdays/.env   # put the bot's token there
npm run deploy birthdays                       # registers the commands
npm start birthdays
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Upload Files, Assign Roles |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/birthday set` | Tell the bot your day |
| `/birthday remove` | Delete your day |
| `/birthday next` | The next birthdays |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Where the bot congratulates
- A role for this day
- With a picture (at first: true)
- The hour (0 to 23) (at first: 9)
- Time zone (at first: UTC)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
