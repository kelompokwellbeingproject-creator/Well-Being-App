'use strict';
// Login dengan Personal Number (PN 8 digit) + password SSO BRI.
// Prototipe: password diverifikasi lokal (dummy). Produksi: ganti verifyCredential() dengan adapter SSO/LDAP BRI.
const express = require('express');
const db = require('../db');
const params = require('../lib/params');
const { verifyPassword, newToken, sha256 } = require('../lib/security');
const { COOKIE, audit, loadUser } = require('../lib/auth');

const router = express.Router();
const attempts = new Map(); // pn -> { count, until }
const MAX_ATTEMPTS = 5, LOCK_MIN = 15;

function verifyCredential(pn, password) {
  const u = db.get('SELECT * FROM users WHERE pn=? AND is_active=1', pn);
  return u && verifyPassword(password, u.password_hash) ? u : null;
}

router.post('/login', (req, res) => {
  const pn = String(req.body?.pn || '').trim();
  const password = String(req.body?.password || '');
  if (!/^\d{8}$/.test(pn)) return res.status(400).json({ error: 'Personal Number harus 8 digit angka.' });
  const a = attempts.get(pn);
  if (a?.until && a.until > Date.now()) return res.status(429).json({ error: `Akun terkunci sementara. Coba lagi dalam ${Math.ceil((a.until - Date.now()) / 60e3)} menit.` });
  const u = verifyCredential(pn, password);
  if (!u) {
    const n = (a?.count || 0) + 1;
    attempts.set(pn, n >= MAX_ATTEMPTS ? { count: 0, until: Date.now() + LOCK_MIN * 60e3 } : { count: n });
    db.run('INSERT INTO audit_logs(actor_pn,action,ip,created_at) VALUES(?,?,?,?)', pn, 'LOGIN_FAILED', req.ip, new Date().toISOString());
    return res.status(401).json({ error: `PN atau password salah. Sisa percobaan: ${Math.max(0, MAX_ATTEMPTS - n)}.` });
  }
  attempts.delete(pn);
  const token = newToken();
  const now = new Date();
  db.run('INSERT INTO sessions(token_hash,user_id,created_at,last_seen,expires_at) VALUES(?,?,?,?,?)', sha256(token), u.id, now.toISOString(), now.toISOString(), new Date(+now + 8 * 36e5).toISOString());
  const secure = req.secure || process.env.WB_SECURE_COOKIE === '1' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${8 * 3600}${secure}`);
  req.user = u;
  audit(req, 'LOGIN');
  res.json({ ok: true, user: loadUser(u.id) });
});

router.post('/logout', (req, res) => {
  if (req.sessionHash) db.run('DELETE FROM sessions WHERE token_hash=?', req.sessionHash);
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
  res.json({ ok: true });
});

router.get('/demo-accounts', (req, res) => {
  if (process.env.WB_HIDE_DEMO === '1') return res.json([]);
  res.json([
    { pn: '12345678', label: 'Pekerja (Rina, Mid Career)' },
    { pn: '23456789', label: 'Pekerja baru BFLP (Bima)' },
    { pn: '90000003', label: 'Atasan — Group Head' },
    { pn: '90000004', label: 'Atasan — RCEO Jakarta 1' },
    { pn: '90000002', label: 'Admin RO / RHCBP Jakarta 1' },
    { pn: '90000005', label: 'Pihak Ketiga — Konselor HSC' },
    { pn: '90000006', label: 'Pihak Ketiga — CFP' },
    { pn: '90000001', label: 'Super Admin — CTR Group' },
  ]);
});

module.exports = router;
