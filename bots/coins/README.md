![Coins](cover.png)

# Coins

Play coins: a daily gift, presents and a shop for roles.

## Run it

```sh
cp bots/coins/.env.example bots/coins/.env   # put the bot's token there
npm run deploy coins                       # registers the commands
npm start coins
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
| `/daily` | Take today's gift |
| `/work` | Earn a few coins every hour |
| `/coins-set` | Set how many coins a member has |
| `/coins-add` | Give a member coins, or take some with a minus |
| `/balance` | How many coins you have, or somebody |
| `/gift` | Give coins to somebody |
| `/richest` | Who has the most coins |
| `/shop show` | What there is |
| `/shop buy` | Buy a role |
| `/shop-edit add` | Sell a role for coins |
| `/shop-edit remove` | Take a role out of the shop |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |
| **Give coins** | in the Apps menu of a person |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Coins of the daily gift (at first: 100)
- Coins for an hour of work (at first: 30)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
