![Ticket Desk](cover.png)

# Ticket Desk

Private support tickets with a form, for your support team.

## Run it

```sh
cp bots/tickets/.env.example bots/tickets/.env   # put the bot's token there
npm run deploy tickets                       # registers the commands
npm start tickets
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Read Message History, Manage Channel, Manage Permissions |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/ticket open` | Open a ticket |
| `/ticket close` | Close the ticket of this channel |
| `/my-data` | See and delete what this bot keeps about you |
| `/ticket-settings setup` | Post the ticket button and choose the support role |
| `/ticket-settings show` | Show the settings and check them |

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs) and [`tickets.mjs`](tickets.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
