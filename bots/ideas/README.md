![Ideas](cover.png)

# Ideas

Members suggest, everybody votes, the team decides.

## Run it

```sh
cp bots/ideas/.env.example bots/ideas/.env   # put the bot's token there
npm run deploy ideas                       # registers the commands
npm start ideas
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Read Message History, Create Threads |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/suggest` | Suggest something for this server |
| `/ideas` | The best ideas so far |
| `/idea-answer` | Decide about an idea |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Where ideas are posted

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
