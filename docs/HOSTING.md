# Keep the bots running

The bots are ordinary Node.js programs. They connect to Zrzur by themselves, so they need no domain, no open port and no certificate.
A small server is enough: all 18 bots together run on a machine with 2 GB of memory. One bot alone needs far less.

## Linux with systemd

`/etc/systemd/system/zrzur-bots.service`:

```ini
[Unit]
After=network-online.target

[Service]
User=zrzurbots
WorkingDirectory=/opt/zrzur-bots
ExecStart=/usr/bin/node run.mjs start all
Restart=always

[Install]
WantedBy=multi-user.target
```

Then `sudo systemctl enable --now zrzur-bots`, and `journalctl -u zrzur-bots -f` shows what they say.

## Docker

```sh
docker compose up -d --build
docker compose logs -f
```

The tokens stay in `bots/ID/.env` on your computer and are never copied into the image. The databases are in the volume `data`.

## Good to know

- `start all` starts every bot that has a token, each in a process of its own. One that fails is started again and the others go on.
- A bot with a wrong token stays off and says so, instead of trying for ever.
- **Backup:** stop the bots and copy the folder `data`. Keep it private: it holds what the bots know.
- **Update:** `git pull`, `npm install`, `npm run deploy ID` if commands changed, start again. Older databases are taken over by themselves.
- **Names in Chinese, Japanese or Korean** need such a font on the server to appear in pictures, for example `fonts-noto-cjk`.

## A Zrzur server of your own

Write its addresses into the `.env` of each bot:

```sh
ZRZUR_API_URL=https://chat.example.org/api
ZRZUR_WS_URL=wss://chat.example.org/ws
ZRZUR_APP_URL=https://chat.example.org
```

The first two belong together. The third one makes the links that the bot prints open in your own app.
