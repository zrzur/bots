![Polls](cover.png)

# Polls

Polls with up to ten answers, live results and a picture at the end.

## Run it

```sh
cp bots/polls/.env.example bots/polls/.env   # put the bot's token there
npm run deploy polls                       # registers the commands
npm start polls
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Read Message History, Upload Files |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/poll create` | Start a poll in this channel |
| `/poll end` | End a poll now |
| `/poll list` | Show running polls |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Every member may start polls (at first: false)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
