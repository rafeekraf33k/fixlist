import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const id = (n) => randomBytes(n).toString('base64url');

export function openStore(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS scans (
      id TEXT PRIMARY KEY, host TEXT NOT NULL, score INTEGER, result TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (
      session_id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, scan_id TEXT NOT NULL REFERENCES scans(id),
      email TEXT, amount INTEGER NOT NULL, currency TEXT NOT NULL, created_at INTEGER NOT NULL,
      email_status TEXT NOT NULL, email_tries INTEGER NOT NULL DEFAULT 0, email_next INTEGER NOT NULL DEFAULT 0, email_error TEXT);
    CREATE INDEX IF NOT EXISTS scans_created ON scans(created_at);
  `);
  const q = (sql) => db.prepare(sql);
  const parse = (r) => r && { ...r, result: JSON.parse(r.result) };
  return {
    close: () => db.close(),
    addScan(result) {
      const scanId = id(9);
      q('INSERT INTO scans VALUES (?,?,?,?,?)').run(scanId, result.host, result.score, JSON.stringify(result), Date.now());
      return scanId;
    },
    scan: (scanId) => parse(q('SELECT * FROM scans WHERE id = ?').get(scanId)),
    // The primary key makes this safe to call twice for one payment.
    addOrder({ sessionId, scanId, email, amount, currency }) {
      q('INSERT OR IGNORE INTO orders (session_id, token, scan_id, email, amount, currency, created_at, email_status) VALUES (?,?,?,?,?,?,?,?)')
        .run(sessionId, id(24), scanId, email, amount, currency, Date.now(), email ? 'pending' : 'none');
      return q('SELECT * FROM orders WHERE session_id = ?').get(sessionId);
    },
    report: (token) => parse(q('SELECT s.*, o.token FROM orders o JOIN scans s ON s.id = o.scan_id WHERE o.token = ?').get(token)),
    dueEmails: () => q(`SELECT o.*, s.host, s.score FROM orders o JOIN scans s ON s.id = o.scan_id
      WHERE email_status = 'pending' AND email_next <= ? ORDER BY o.created_at LIMIT 20`).all(Date.now()),
    emailSent: (sessionId) => q(`UPDATE orders SET email_status = 'sent', email_error = NULL WHERE session_id = ?`).run(sessionId),
    emailFailed(o, message) {
      const tries = o.email_tries + 1;
      q('UPDATE orders SET email_tries = ?, email_next = ?, email_error = ?, email_status = ? WHERE session_id = ?')
        .run(tries, Date.now() + Math.min(2 ** tries, 120) * 60_000, message.slice(0, 300), tries >= 12 ? 'failed' : 'pending', o.session_id);
    },
    // Unsold scans are dropped after 30 days, as the privacy page promises.
    cleanup: () => q('DELETE FROM scans WHERE created_at < ? AND id NOT IN (SELECT scan_id FROM orders)').run(Date.now() - 30 * 864e5),
    stats: () => ({
      revenue: q('SELECT currency, COUNT(*) n, SUM(amount) total FROM orders GROUP BY currency').all(),
      month: q('SELECT currency, COUNT(*) n, SUM(amount) total FROM orders WHERE created_at > ? GROUP BY currency').all(Date.now() - 30 * 864e5),
      scans30: q('SELECT COUNT(*) n FROM scans WHERE created_at > ?').get(Date.now() - 30 * 864e5).n,
      stuck: q(`SELECT COUNT(*) n FROM orders WHERE email_status IN ('failed','pending')`).get().n,
      orders: q('SELECT o.*, s.host FROM orders o JOIN scans s ON s.id = o.scan_id ORDER BY o.created_at DESC LIMIT 50').all(),
    }),
  };
}
