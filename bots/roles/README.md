![Role Menus](cover.png)

# Role Menus

Members pick their own roles with buttons.

## Run it

```sh
cp bots/roles/.env.example bots/roles/.env   # put the bot's token there
npm run deploy roles                       # registers the commands
npm start roles
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Assign Roles |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/role-menu create` | Post a new menu |
| `/role-menu change` | Change a menu: its roles, title and text |
| `/role-menu list` | Show the menus and their numbers |
| `/role-menu delete` | Delete a menu. Members keep their roles. |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
