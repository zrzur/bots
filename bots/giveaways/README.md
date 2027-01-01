![Giveaways](cover.png)

# Giveaways

Free giveaways with one button and a fair draw.

## Run it

```sh
cp bots/giveaways/.env.example bots/giveaways/.env   # put the bot's token there
npm run deploy giveaways                       # registers the commands
npm start giveaways
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Read Message History, Send Embeds, Upload Files |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/giveaway start` | Start one in this channel |
| `/giveaway end` | End one now and draw |
| `/giveaway cancel` | Cancel one without a winner |
| `/giveaway reroll` | Draw one new winner |
| `/giveaway list` | Show running giveaways |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
