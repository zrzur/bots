![Reminders](cover.png)

# Reminders

Reminds you of things and messages, once or again and again.

## Run it

```sh
cp bots/reminders/.env.example bots/reminders/.env   # put the bot's token there
npm run deploy reminders                       # registers the commands
npm start reminders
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
| `/remind` | Remind me of something |
| `/reminders` | See and delete your reminders |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |
| **Remind me** | in the Apps menu of a message |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Time zone of this server (at first: UTC)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
