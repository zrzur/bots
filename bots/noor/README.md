![Noor](cover.png)

# Noor

Prayer times, Quran verses, duas and dhikr.

## Run it

```sh
cp bots/noor/.env.example bots/noor/.env   # put the bot's token there
npm run deploy noor                       # registers the commands
npm start noor
```

New here? The [main page](../../README.md#run-them) explains every step.

| | |
|---|---|
| Permissions | View Channel, Send Messages, Send Embeds, Upload Files |
| Privileged intents | none |
| Languages | English, Arabic, German, French, Spanish, Russian, Chinese |
| What it keeps | [PRIVACY.md](PRIVACY.md) |

## Commands

| Command | What it does |
|---|---|
| `/help` | What this bot can do |
| `/prayer` | Prayer times of today |
| `/hijri` | The Hijri date, and the days until Ramadan and Eid |
| `/qibla` | Direction of the Qibla |
| `/verse` | A verse of the Quran |
| `/dua` | A dua from the Quran |
| `/dhikr` | A dhikr with its source |
| `/tasbih` | Count with a button |
| `/settings` | Settings of this bot |
| `/my-data` | See and delete what this bot keeps about you |

## Settings

People with *Manage Server* change these with `/settings`, without typing:

- Where the bot posts by itself
- City for the prayer times
- Post when a prayer time begins (at first: true)
- Hour of the daily verse (0 to 23)
- A dhikr every so many hours
- Remind of Surah Al-Kahf on Fridays (at first: false)
- How the times are calculated (at first: auto)
- Asr by the Hanafi school (at first: false)

## Change it

Everything this bot says and does is in [`bot.mjs`](bot.mjs). [Build your own](../../docs/BUILD.md) explains the parts.
