'use strict';
// Login dengan Personal Number (PN 8 digit) + password SSO BRI.
// Prototipe: password diverifikasi lokal (dummy). Produksi: ganti verifyCredential() dengan adapter SSO/LDAP BRI.
const express = require('express');
const db = require('../db');
const params = require('../lib/params');
const { verifyPassword, newToken, sha256 } = require('../lib/security');
const { COOKIE, audit, loadUser } = require('../lib/auth');

const { closeStreams } = require('../lib/notify');

const router = express.Router();
const attempts = new Map(); // pn -> { count, until }
const MAX_ATTEMPTS = 5, LOCK_MIN = 15;

// Hash tiruan agar waktu respons sama untuk PN yang ada maupun tidak ada (mencegah enumerasi akun lewat timing).
const DUMMY_HASH = require('../lib/security').hashPassword('dummy-password-for-timing');
function verifyCredential(pn, password) {
  const u = db.get('SELECT * FROM users WHERE pn=? AND is_active=1', pn);
  const ok = verifyPassword(password, u ? u.password_hash : DUMMY_HASH);
  return u && ok ? u : null;
}
// Batas percobaan per alamat IP (melengkapi kunci per-PN) + pembersihan berkala agar Map tidak tumbuh tanpa batas.
// Hanya login GAGAL yang dihitung: banyak pegawai bisa keluar lewat satu IP proxy kantor yang sama.
const ipHits = new Map(); const IP_LIMIT = 50, IP_WINDOW = 10 * 60e3;
const ipFails = (ip) => (ipHits.get(ip) || []).filter((t) => Date.now() - t < IP_WINDOW);
const ipBlocked = (ip) => ipFails(ip).length >= IP_LIMIT;
const ipFail = (ip) => ipHits.set(ip, [...ipFails(ip), Date.now()]);
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of attempts) if ((!v.until || v.until < now) && (!v.at || now - v.at > LOCK_MIN * 60e3)) attempts.delete(k);
  for (const [k, v] of ipHits) if (!v.some((t) => now - t < IP_WINDOW)) ipHits.delete(k);
}, 5 * 60e3).unref?.();
const demoEnabled = () => process.env.WB_DEMO === '1' || (process.env.NODE_ENV !== 'production' && process.env.WB_HIDE_DEMO !== '1');

router.post('/login', (req, res) => {
  const pn = String(req.body?.pn || '').trim();
  const password = String(req.body?.password || '');
  if (!/^\d{8}$/.test(pn)) return res.status(400).json({ error: 'Personal Number harus 8 digit angka.' });
  if (password.length > 200) return res.status(400).json({ error: 'Password tidak valid.' });
  if (ipBlocked(req.ip || 'unknown')) return res.status(429).json({ error: 'Terlalu banyak percobaan masuk dari perangkat ini. Coba lagi dalam beberapa menit.' });
  const a = attempts.get(pn);
  if (a?.until && a.until > Date.now()) return res.status(429).json({ error: `Akun terkunci sementara. Coba lagi dalam ${Math.ceil((a.until - Date.now()) / 60e3)} menit.` });
  const u = verifyCredential(pn, password);
  if (!u) {
    ipFail(req.ip || 'unknown');
    const n = (a?.count || 0) + 1;
    attempts.set(pn, n >= MAX_ATTEMPTS ? { count: 0, until: Date.now() + LOCK_MIN * 60e3, at: Date.now() } : { count: n, at: Date.now() });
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
  if (req.sessionHash) { db.run('DELETE FROM sessions WHERE token_hash=?', req.sessionHash); closeStreams(req.sessionHash); }
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
  res.json({ ok: true });
});

router.get('/demo-accounts', (req, res) => {
  if (!demoEnabled()) return res.json([]);
  res.json([
    { pn: '80000001', label: 'Admin CTR — akun fungsional Super Admin' },
    { pn: '81000006', label: 'Admin RO Jakarta 1 — akun fungsional' },
    { pn: '82000006', label: 'Admin RAO Jakarta 1 — akun fungsional' },
    { pn: '12345678', label: 'Pekerja (Rina, Mid Career)' },
    { pn: '23456789', label: 'Pekerja baru BFLP (Bima)' },
    { pn: '90000001', label: 'Pegawai — Dewi, Group Head CTR (akun pribadi)' },
    { pn: '90000002', label: 'Pegawai — Rizal, RHCBP Jakarta 1 (akun pribadi)' },
    { pn: '90000003', label: 'Atasan — Group Head Digital Retail Banking' },
    { pn: '90000004', label: 'Atasan — RCEO Jakarta 1' },
    { pn: '90000009', label: 'Atasan UKO — Pimpinan KC Jakarta Kelapa Gading' },
    { pn: '90000011', label: 'Atasan — Kepala RAO Jakarta 1' },
    { pn: '90000005', label: 'Pihak Ketiga — Konselor HSC' },
    { pn: '90000006', label: 'Pihak Ketiga — CFP' },
  ]);
});

module.exports = router;
