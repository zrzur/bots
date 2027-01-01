// What the bot remembers. No names and no text of a ticket: only ids, a state and times.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function openStore(file) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = DELETE;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS settings (
      guild_id TEXT PRIMARY KEY,
      panel_channel_id TEXT NOT NULL,
      panel_message_id TEXT NOT NULL,
      support_role_id TEXT NOT NULL,
      language TEXT NOT NULL,
      keep_days INTEGER NOT NULL,
      last_number INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS tickets (
      guild_id TEXT NOT NULL,
      number INTEGER NOT NULL,
      owner_id TEXT NOT NULL,
      ref TEXT NOT NULL,
      channel_id TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'open',
      claimed_by TEXT,
      created_at INTEGER NOT NULL,
      closed_at INTEGER,
      PRIMARY KEY (guild_id, number)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_open_ticket ON tickets (guild_id, owner_id) WHERE status = 'open';
  `);

  const q = (sql) => db.prepare(sql);
  const s = {
    settings: q("SELECT * FROM settings WHERE guild_id = ?"),
    save: q(`INSERT INTO settings (guild_id, panel_channel_id, panel_message_id, support_role_id, language, keep_days)
             VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT (guild_id) DO UPDATE SET panel_channel_id = excluded.panel_channel_id,
               panel_message_id = excluded.panel_message_id, support_role_id = excluded.support_role_id,
               language = excluded.language, keep_days = excluded.keep_days`),
    nextNumber: q("UPDATE settings SET last_number = last_number + 1 WHERE guild_id = ? RETURNING last_number"),
    reserve: q("INSERT INTO tickets (guild_id, number, owner_id, ref, created_at) VALUES (?, ?, ?, ?, ?)"),
    setChannel: q("UPDATE tickets SET channel_id = ? WHERE guild_id = ? AND number = ?"),
    byChannel: q("SELECT * FROM tickets WHERE channel_id = ?"),
    openOf: q("SELECT * FROM tickets WHERE guild_id = ? AND owner_id = ? AND status = 'open'"),
    ofPerson: q("SELECT * FROM tickets WHERE owner_id = ?"),
    counts: q(`SELECT COUNT(*) AS total, COALESCE(SUM(status = 'open'), 0) AS open FROM tickets WHERE guild_id = ?`),
    claim: q("UPDATE tickets SET claimed_by = ? WHERE channel_id = ? AND claimed_by IS NULL AND status = 'open'"),
    unclaim: q("UPDATE tickets SET claimed_by = NULL WHERE channel_id = ?"),
    forgetClaims: q("UPDATE tickets SET claimed_by = NULL WHERE claimed_by = ?"),
    close: q("UPDATE tickets SET status = 'closed', closed_at = ? WHERE channel_id = ? AND status = 'open'"),
    reopen: q("UPDATE tickets SET status = 'open', closed_at = NULL WHERE channel_id = ? AND status = 'closed'"),
    remove: q("DELETE FROM tickets WHERE guild_id = ? AND number = ?"),
    removeChannel: q("DELETE FROM tickets WHERE channel_id = ?"),
    all: q("SELECT * FROM tickets"),
    expired: q(`SELECT t.* FROM tickets t JOIN settings s ON s.guild_id = t.guild_id
                WHERE t.status = 'closed' AND t.closed_at + s.keep_days * 86400000 <= ?`),
    guilds: q("SELECT guild_id FROM settings UNION SELECT guild_id FROM tickets"),
    dropTickets: q("DELETE FROM tickets WHERE guild_id = ?"),
    dropSettings: q("DELETE FROM settings WHERE guild_id = ?"),
  };

  return {
    settings: (guildId) => s.settings.get(guildId),
    saveSettings: (x) =>
      s.save.run(x.guildId, x.panelChannelId, x.panelMessageId, x.supportRoleId, x.language, x.keepDays),
    /** Reserves a number. Throws when the person already has an open ticket in the server. */
    reserve(guildId, ownerId, ref) {
      const number = s.nextNumber.get(guildId).last_number;
      s.reserve.run(guildId, number, ownerId, ref, Date.now());
      return number;
    },
    setChannel: (guildId, number, channelId) => s.setChannel.run(channelId, guildId, number),
    byChannel: (channelId) => s.byChannel.get(channelId),
    openOf: (guildId, ownerId) => s.openOf.get(guildId, ownerId),
    ofPerson: (ownerId) => s.ofPerson.all(ownerId),
    counts: (guildId) => s.counts.get(guildId),
    claim: (channelId, userId) => s.claim.run(userId, channelId).changes > 0,
    unclaim: (channelId) => s.unclaim.run(channelId),
    forgetClaims: (userId) => s.forgetClaims.run(userId),
    close: (channelId) => s.close.run(Date.now(), channelId).changes > 0,
    reopen: (channelId) => s.reopen.run(channelId).changes > 0,
    remove: (guildId, number) => s.remove.run(guildId, number),
    removeChannel: (channelId) => s.removeChannel.run(channelId),
    all: () => s.all.all(),
    expired: () => s.expired.all(Date.now()),
    guildIds: () => s.guilds.all().map((row) => row.guild_id),
    dropGuild(guildId) {
      s.dropTickets.run(guildId);
      s.dropSettings.run(guildId);
    },
    shutdown: () => db.close(),
  };
}
