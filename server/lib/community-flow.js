'use strict';
// Alur BRILiaN Community: pendaftaran → persetujuan Humas, struktur pengurus, dan hak kelola per komunitas.
const db = require('../db');
const params = require('./params');
const { safeLink } = require('./validate');

const ROLES = { KETUA: 'Ketua', WAKIL: 'Wakil Ketua', SEKRETARIS: 'Sekretaris', BENDAHARA: 'Bendahara', HUMAS: 'Humas' };
const ROLE_ORDER = Object.keys(ROLES);
// Jenis kegiatan komunitas. Olahraga memakai "Sparing"; seni/sosial memakai "Penampilan/Lomba".
const EVENT_KINDS = { LATIHAN: 'Latihan', KEGIATAN: 'Kegiatan', SPARING: 'Sparing', TURNAMEN: 'Turnamen', PENAMPILAN: 'Penampilan', LOMBA: 'Lomba' };
const COMPETE_KINDS = ['SPARING', 'TURNAMEN', 'PENAMPILAN', 'LOMBA'];

function parseStructure(c) {
  try { const a = JSON.parse(c?.structure || '[]'); return Array.isArray(a) ? a.filter((x) => ROLES[x?.role] && Number.isInteger(x.user_id)) : []; } catch { return []; }
}
function parseWall(c) {
  try { const a = JSON.parse(c?.wall || '[]'); return Array.isArray(a) ? a.slice(0, 30) : []; } catch { return []; }
}
const rolesOf = (c, userId) => parseStructure(c).filter((x) => x.user_id === userId).map((x) => x.role);
const isHumas = (c, userId) => rolesOf(c, userId).includes('HUMAS');
/** Pengurus (termasuk Humas) boleh mengubah profil, jadwal, Wall of Fame, aturan; struktur hanya Ketua/Wakil atau admin divisi. */
const isPengurus = (c, userId) => rolesOf(c, userId).length > 0;
const canEditStructure = (c, userId) => rolesOf(c, userId).some((r) => r === 'KETUA' || r === 'WAKIL');
const humasOf = (c) => {
  const ids = parseStructure(c).filter((x) => x.role === 'HUMAS').map((x) => x.user_id);
  return ids.length ? db.all(`SELECT id, name, phone FROM users WHERE is_active=1 AND id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
};
/** Struktur untuk ditampilkan (nama & unit saja — tanpa data wellbeing). */
function structureView(c) {
  const s = parseStructure(c);
  if (!s.length) return [];
  const users = new Map(db.all(`SELECT u.id, u.name, un.name unit FROM users u LEFT JOIN units un ON un.id=u.unit_id WHERE u.id IN (${s.map(() => '?').join(',')})`, ...s.map((x) => x.user_id)).map((u) => [u.id, u]));
  return s.filter((x) => users.has(x.user_id)).sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role))
    .map((x) => ({ role: x.role, role_label: ROLES[x.role], name: users.get(x.user_id).name, unit: users.get(x.user_id).unit }));
}

/** Nomor WhatsApp Indonesia → format internasional 62xxxxxxxx; null bila tidak valid. */
function normalizeWa(raw) {
  let d = String(raw || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  return /^628\d{7,12}$/.test(d) ? d : null;
}
function waLink(phone, text) {
  const n = normalizeWa(phone); if (!n) return null;
  return safeLink(`https://wa.me/${n}?text=${encodeURIComponent(text)}`);
}

/** Status keanggotaan pengguna di sebuah komunitas. */
function statusFor(c, userId) {
  if (db.get('SELECT 1 FROM community_members WHERE community_id=? AND user_id=?', c.id, userId)) return { my_status: 'ANGGOTA', request: null };
  const r = db.get('SELECT id, status, created_at, decided_at, reject_reason FROM community_requests WHERE community_id=? AND user_id=? ORDER BY id DESC LIMIT 1', c.id, userId);
  if (!r || r.status === 'DISETUJUI' || r.status === 'BATAL') return { my_status: null, request: null };
  if (r.status === 'MENUNGGU') return { my_status: 'MENUNGGU', request: r };
  const reapply = new Date(+new Date(r.decided_at || r.created_at) + params.num('community_reapply_days') * 864e5);
  if (reapply <= params.now()) return { my_status: null, request: null };
  return { my_status: 'DITOLAK', request: { ...r, reapply_at: reapply.toISOString() } };
}

module.exports = { ROLES, ROLE_ORDER, EVENT_KINDS, COMPETE_KINDS, parseStructure, parseWall, rolesOf, isHumas, isPengurus, canEditStructure, humasOf, structureView, normalizeWa, waLink, statusFor };
