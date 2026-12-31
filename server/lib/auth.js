'use strict';
const db = require('../db');
const params = require('./params');
const { sha256 } = require('./security');

const COOKIE = 'wb_sid';
const ROLE_LABEL = {
  PEKERJA: 'Pekerja BRI', ATASAN: 'Atasan', ADMIN_RO: 'Admin Regional Office (RHCBP)',
  PIHAK_KETIGA: 'Pihak Ketiga', SUPER_ADMIN: 'Super Admin (CTR Group)',
};

const decode = (v) => { try { return decodeURIComponent(v); } catch { return v; } }; // cookie rusak (mis. dari situs lain di domain yang sama) tidak boleh menjatuhkan halaman
function parseCookies(h = '') {
  return Object.fromEntries(h.split(';').map((p) => p.trim().split('=')).filter((x) => x[0]).map(([k, ...v]) => [k, decode(v.join('='))]));
}

function loadUser(id) {
  const u = db.get(`SELECT u.*, un.name unit_name, un.path unit_path, ro.name ro_name, lu.name leads_unit_name, lu.path leads_unit_path
    FROM users u LEFT JOIN units un ON un.id=u.unit_id LEFT JOIN units ro ON ro.id=u.ro_id LEFT JOIN units lu ON lu.id=u.leads_unit_id WHERE u.id=?`, id);
  if (!u) return null;
  u.roles = db.all('SELECT role FROM user_roles WHERE user_id=?', id).map((r) => r.role);
  u.prefs = JSON.parse(u.prefs || '{}');
  delete u.password_hash;
  return u;
}

function authenticate(req, res, next) {
  const sid = parseCookies(req.headers.cookie)[COOKIE];
  if (!sid) return next();
  const s = db.get('SELECT * FROM sessions WHERE token_hash=?', sha256(sid));
  if (!s) return next();
  const now = Date.now();
  const idle = params.num('session_idle_minutes') * 60e3;
  if (new Date(s.expires_at) < now || now - new Date(s.last_seen) > idle) {
    db.run('DELETE FROM sessions WHERE token_hash=?', s.token_hash);
    return next();
  }
  db.run('UPDATE sessions SET last_seen=? WHERE token_hash=?', new Date().toISOString(), s.token_hash);
  const u = loadUser(s.user_id);
  if (u && u.is_active) { req.user = u; req.sessionHash = s.token_hash; }
  next();
}

const requireAuth = (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' }));
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' });
  if (!roles.some((r) => req.user.roles.includes(r))) return res.status(403).json({ error: 'Anda tidak memiliki akses ke fitur ini.' });
  next();
};
const has = (u, role) => u?.roles?.includes(role);

function audit(req, action, targetUserId = null, detail = null) {
  db.run('INSERT INTO audit_logs(actor_id,actor_pn,action,target_user_id,detail,ip,created_at) VALUES(?,?,?,?,?,?,?)',
    req.user?.id ?? null, req.user?.pn ?? null, action, targetUserId, detail ? JSON.stringify(detail) : null, req.ip, new Date().toISOString());
}

function activeGrant(userId, scope) {
  return db.get('SELECT * FROM access_grants WHERE grantee_id=? AND scope=? AND revoked_at IS NULL AND expires_at > ?', userId, scope, new Date().toISOString());
}

module.exports = { COOKIE, ROLE_LABEL, authenticate, requireAuth, requireRole, has, audit, loadUser, activeGrant, parseCookies };
