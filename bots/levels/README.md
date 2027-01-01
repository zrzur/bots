![Levels](cover.png)

# Levels

XP for active members, a leaderboard and roles as rewards.

## Run it

```sh
cp bots/levels/.env.example bots/levels/.env   # put the bot's token there
npm run deploy levels                       # registers the commands
npm start levels
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Send Embeds, Upload Files, Assign Roles |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/rank` | Your level, or somebody's |
| `/top` | The most active members |
| `/level-stop` | Stop or allow counting your messages |
| `/level-set` | Set the level of a member |
| `/level-rewards add` | Give a role at a level |
| `/level-rewards remove` | Remove the role of a level |
| `/level-rewards list` | Show the rewards |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |
| **Show level** | in the Apps menu of a person |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Where new levels are announced
- A channel without XP
- Double XP with this role
- Your own words for a new level. {user} and {level} are filled in
- XP for talking in voice rooms (at first: true)
- Announce levels with a picture (at first: true)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
