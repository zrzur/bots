/**
 * Where Zrzur runs. Without these two lines in .env it is zrzur.com; a server of your own has its own addresses:
 * ZRZUR_API_URL=https://api.example.org and ZRZUR_WS_URL=wss://events.example.org
 */
export function serverAddress(env = process.env) {
  const address = (name, kinds) => {
    const text = env[name]?.trim();
    if (!text) return undefined;
    const url = URL.canParse(text) ? new URL(text) : null;
    if (!kinds.includes(url?.protocol)) throw new Error(`${name} is not an address that begins with ${kinds.map((k) => `${k}//`).join(" or ")}`);
    return text.replace(/\/+$/, "");
  };
  const apiUrl = address("ZRZUR_API_URL", ["https:", "http:"]), wsUrl = address("ZRZUR_WS_URL", ["wss:", "ws:"]);
  if (!apiUrl !== !wsUrl) throw new Error("ZRZUR_API_URL and ZRZUR_WS_URL belong together: set both or none");
  return apiUrl ? { apiUrl, wsUrl } : {};
}

/** The address that adds the bot to a server. With ZRZUR_APP_URL it opens in your own web app. */
export function inviteOf(client, env = process.env) {
  const app = env.ZRZUR_APP_URL?.trim();
  return app && URL.canParse(app) ? `${app.replace(/\/+$/, "")}/bot/${client.user.id}` : client.generateInvite();
}
