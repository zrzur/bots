![Guard](cover.png)

# Guard

Warnings, timeouts and bans with a history, reports from members, and a stop for floods.

## Run it

```sh
cp bots/guard/.env.example bots/guard/.env   # put the bot's token there
npm run deploy guard                       # registers the commands
npm start guard
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Read Message History, Manage Messages, Timeout Members, Kick Members, Ban Members |
| Optional | Manage Channel (/slowmode, /lock), Manage Permissions (/lock) |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/warn` | Warn a member |
| `/timeout` | Silence a member for a time |
| `/untimeout` | End a timeout early |
| `/kick` | Remove a member from the server |
| `/ban` | Ban a person |
| `/tempban` | Ban a person for a time |
| `/note` | Write a note about a member that only the team sees |
| `/unban` | Lift a ban |
| `/purge` | Delete the last messages of this channel |
| `/history` | The cases of a person |
| `/lock` | Close this channel for members, or open it again |
| `/slowmode` | Seconds between two messages of a person |
| `/case-delete` | Remove a case for good |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |
| **Report message** | in the Apps menu of a message |
| **Warn** | in the Apps menu of a person |
| **History** | in the Apps menu of a person |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Where cases are logged
- Warnings in 30 days until an hour of timeout
- Messages within 8 seconds until 5 minutes of timeout

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
