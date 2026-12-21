'use strict';
// "Server" versi demo yang berjalan di browser: memakai route & aturan bisnis yang SAMA dengan server Node.js.
const express = require('express');
const db = require('../server/db');
const params = require('../server/lib/params');
const jobs = require('../server/lib/jobs');
const { bus } = require('../server/lib/notify');
const { authenticate, requireAuth } = require('../server/lib/auth');
const { seed } = require('../server/seed');

const app = express.Router();
app.use(authenticate);
app.use('/api/auth', require('../server/routes/auth'));
app.use('/api/analytics', requireAuth, require('../server/routes/analytics'));
app.use('/api/provider', requireAuth, require('../server/routes/provider'));
app.use('/api/admin', requireAuth, require('../server/routes/admin'));
app.use('/api/monitoring', requireAuth, require('../server/routes/monitoring').router);
app.use('/api', requireAuth, require('../server/routes/initiatives'));
app.use('/api', requireAuth, require('../server/routes/employee'));

const TOKEN_KEY = 'wb-demo-session';
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* */ } } };
let currentUser = null;
let listener = () => {};
bus.on('notification', ({ userId, n }) => { if (userId === currentUser) listener('notification', n); });
bus.on('chat', ({ userIds, msg }) => { if (userIds.includes(currentUser) && msg.user_id !== currentUser) listener('chat', msg); });

function handle(method, url, body) {
  return new Promise((resolve) => {
    const [path, qs] = url.split('?');
    const token = store.get(TOKEN_KEY);
    const req = { method, path, url, query: Object.fromEntries(new URLSearchParams(qs || '')), body: body || {}, params: {}, headers: { cookie: token ? `wb_sid=${token}` : '' }, ip: 'browser', secure: false, on() {}, get: () => 'wellbeing-hub' };
    const headers = {};
    const res = {
      statusCode: 200, finished: false,
      status(c) { this.statusCode = c; return this; },
      setHeader(k, v) { headers[k.toLowerCase()] = v; return this; },
      json(d) { this.finished = true; resolve({ status: this.statusCode, data: d, headers }); },
      send(d) { this.finished = true; resolve({ status: this.statusCode, data: d, headers }); },
      writeHead() {}, write() {},
    };
    app.handle(req, res, (err) => {
      if (err) { console.error(err); res.status(err.status || 500).json({ error: err.message || 'Terjadi kesalahan.' }); }
      else res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
    });
  }).then((r) => {
    const c = r.headers['set-cookie'];
    if (c) { const v = c.split(';')[0].split('=')[1]; store.set(TOKEN_KEY, v && !/Max-Age=0/.test(c) ? v : null); }
    return r;
  });
}

module.exports = { handle, db, params, jobs, seed, setListener: (f) => { listener = f; }, setCurrentUser: (id) => { currentUser = id; } };
