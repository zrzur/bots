![Welcome](cover.png)

# Welcome

Greets new members with a picture, keeps bots out and gives a first role.

## Run it

```sh
cp bots/welcome/.env.example bots/welcome/.env   # put the bot's token there
npm run deploy welcome                       # registers the commands
npm start welcome
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Upload Files, Assign Roles |
| Privileged intents | Server Members |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/welcome-check` | Post a button that keeps bots out |
| `/welcome-test` | Post a greeting for yourself, to see it |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Where new members are greeted
- Your own text. {user}, {server} and {count} are filled in
- With a picture (at first: true)
- The channel with the rules
- A role for every new member
- The role after the check (post it with /welcome-check)
- Where the bot says goodbye

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
