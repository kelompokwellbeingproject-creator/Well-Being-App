'use strict';
// Kriptografi: hash password (scrypt), token sesi, enkripsi kolom sensitif (AES-256-GCM),
// dan pseudonimisasi untuk ekspor riset (HMAC-SHA256).
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DATA_DIR } = require('../db');

function loadKey(envName, file) {
  if (process.env[envName]) return Buffer.from(process.env[envName], 'base64');
  const p = path.join(DATA_DIR, file);
  if (!fs.existsSync(p)) fs.writeFileSync(p, crypto.randomBytes(32).toString('base64'), { mode: 0o600 });
  return Buffer.from(fs.readFileSync(p, 'utf8').trim(), 'base64');
}
// Di produksi kunci WAJIB berasal dari HSM/KMS bank, bukan dari file.
const DATA_KEY = loadKey('WB_DATA_KEY', '.data.key');
const RESEARCH_KEY = loadKey('WB_RESEARCH_KEY', '.research.key');

function hashPassword(pw, salt = crypto.randomBytes(16)) {
  const h = crypto.scryptSync(pw, salt, 32);
  return `scrypt$${salt.toString('base64')}$${h.toString('base64')}`;
}
function verifyPassword(pw, stored) {
  const [alg, s, h] = String(stored).split('$');
  if (alg !== 'scrypt') return false;
  const calc = crypto.scryptSync(pw, Buffer.from(s, 'base64'), 32);
  const want = Buffer.from(h, 'base64');
  return want.length === calc.length && crypto.timingSafeEqual(calc, want);
}

const newToken = () => crypto.randomBytes(32).toString('base64url');
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function encrypt(plain) {
  if (plain == null || plain === '') return null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', DATA_KEY, iv);
  const enc = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
}
function decrypt(blob) {
  if (!blob) return null;
  try {
    const [, iv, tag, data] = blob.split(':');
    const d = crypto.createDecipheriv('aes-256-gcm', DATA_KEY, Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
  } catch { return null; }
}

// ID responden riset: stabil antar periode (untuk test-retest) tapi tidak bisa dibalik ke PN.
const pseudoId = (userId) =>
  'R-' + crypto.createHmac('sha256', RESEARCH_KEY).update(String(userId)).digest('hex').slice(0, 10).toUpperCase();

module.exports = { hashPassword, verifyPassword, newToken, sha256, encrypt, decrypt, pseudoId };
