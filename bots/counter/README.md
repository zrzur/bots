![Counter](cover.png)

# Counter

Live numbers in channel names: members, a goal, channels, roles, the date.

## Run it

```sh
cp bots/counter/.env.example bots/counter/.env   # put the bot's token there
npm run deploy counter                       # registers the commands
npm start counter
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Manage Channel |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Channel that shows the members
- Channel that shows the way to the goal
- Channel that shows the channels
- Channel that shows the roles
- Channel that shows the date
- The goal: how many members
- Your own name for the members, with {count}
- Time zone (at first: UTC)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
