![Events](cover.png)

# Events

Events with sign-up, limited places, a waiting list and a reminder.

## Run it

```sh
cp bots/events/.env.example bots/events/.env   # put the bot's token there
npm run deploy events                       # registers the commands
npm start events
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
| `/event create` | Plan an event in this channel |
| `/event cancel` | Cancel an event and tell the guests |
| `/event edit` | Change an event and keep everybody who signed up |
| `/events-list` | The coming events |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Time zone of this server (at first: UTC)
- Remind the guests this long before (at first: 30)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
