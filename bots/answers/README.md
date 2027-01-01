![Answers](cover.png)

# Answers

Ready answers to questions that come again and again.

## Run it

```sh
cp bots/answers/.env.example bots/answers/.env   # put the bot's token there
npm run deploy answers                       # registers the commands
npm start answers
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
| `/answer` | Post a ready answer |
| `/answer-list` | All answers of this server |
| `/answer-edit write` | Write or change an answer |
| `/answer-edit panel` | Post a menu with the 25 most used questions |
| `/answer-edit delete` | Delete an answer |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |
| **Save as answer** | in the Apps menu of a message |

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
