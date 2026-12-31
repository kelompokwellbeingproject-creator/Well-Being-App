'use strict';
// Notifikasi in-app + "message broker" internal (EventEmitter) yang dapat diganti Kafka/RabbitMQ/
// push gateway BRI di produksi. Klien menerima notifikasi real-time lewat Server-Sent Events.
const { EventEmitter } = require('node:events');
const db = require('../db');
const params = require('./params');

const bus = new EventEmitter();
bus.setMaxListeners(1000);
const streams = new Map(); // userId -> Set(res)

function notify(userId, { type = 'INFO', title, body = '', link = null, key = null }) {
  const r = db.run('INSERT OR IGNORE INTO notifications(user_id,type,title,body,link,dedupe_key,created_at) VALUES(?,?,?,?,?,?,?)',
    userId, type, title, body, link, key, params.now().toISOString());
  if (r.changes) {
    const n = { id: Number(r.lastInsertRowid), type, title, body, link };
    bus.emit('notification', { userId, n });
    return true;
  }
  return false;
}

// Batas pengingat app per bulan (BR-13): berlaku untuk tipe NUDGE dan pengingat dukungan.
function remindersThisMonth(userId, now = params.now()) {
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  return db.get("SELECT count(*) c FROM notifications WHERE user_id=? AND type IN ('NUDGE','SUPPORT_REMINDER') AND created_at>=?", userId, from).c;
}
function canRemind(userId, now) { return remindersThisMonth(userId, now) < params.num('nudge_max_per_month'); }

function send(userId, event, data) {
  const set = streams.get(userId); if (!set) return;
  for (const res of set) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}
bus.on('notification', ({ userId, n }) => send(userId, 'notification', n));
bus.on('chat', ({ userIds, msg }) => userIds.forEach((id) => send(id, 'chat', msg)));

function sessionAlive(hash) {
  const s = db.get('SELECT last_seen, expires_at FROM sessions WHERE token_hash=?', hash);
  return !!s && new Date(s.expires_at) > Date.now() && Date.now() - new Date(s.last_seen) <= params.num('session_idle_minutes') * 60e3;
}
/** Tutup seluruh aliran milik satu sesi (dipanggil saat keluar). */
function closeStreams(hash) { for (const set of streams.values()) for (const res of [...set]) if (res.sessionHash === hash) res.end(); }

function attachStream(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.write('retry: 5000\n\n');
  const id = req.user.id;
  if (!streams.has(id)) streams.set(id, new Set());
  streams.get(id).add(res);
  res.sessionHash = req.sessionHash;
  // Aliran ikut berakhir bersama sesinya (keluar, idle, atau akun dinonaktifkan).
  const ping = setInterval(() => (sessionAlive(req.sessionHash) ? res.write(': ping\n\n') : res.end()), 25000);
  req.on('close', () => { clearInterval(ping); const set = streams.get(id); set?.delete(res); if (set && !set.size) streams.delete(id); });
}

module.exports = { bus, notify, canRemind, remindersThisMonth, attachStream, closeStreams };
