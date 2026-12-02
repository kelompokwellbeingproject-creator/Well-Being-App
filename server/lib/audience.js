'use strict';
// Target audiens kegiatan kalender: CTR dapat menjangkau hingga BRI Unit; Admin RO hanya unit di bawah wilayahnya.
const db = require('../db');
const R = require('./rules');

const unitMap = () => new Map(db.all('SELECT id, name, path, type, ro_id FROM units').map((u) => [u.id, u]));

/** Label singkat target untuk tampilan (tanpa data individu). */
function targetLabel(ev, map) {
  const t = R.parseTarget(ev.target);
  const scope = ev.ro_id ? map.get(ev.ro_id)?.name || ev.ro_id : null;
  const parts = [];
  if (t.types.length) parts.push(t.types.map((k) => R.AUDIENCE_TYPES[k].label).join(', '));
  if (t.units.length) {
    const names = t.units.map((id) => map.get(id)?.name).filter(Boolean);
    parts.push(names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3} unit lain` : ''));
  }
  const st = t.stages.length ? ` · ${t.stages.map((x) => R.STAGE_LABEL[x]).join(', ')}` : '';
  if (!parts.length) return (scope ? `Seluruh pegawai ${scope}` : 'Seluruh pegawai BRI') + st;
  return parts.join(' · ') + (scope ? ` (${scope})` : '') + st;
}

/**
 * Validasi target dari form. CTR: semua jenis & unit. Admin RO: hanya unit dalam wilayahnya (ro_id sendiri).
 * @returns {string|null} JSON target atau null (= semua pegawai dalam cakupan)
 */
function validateTarget(raw, { isSuper, roId }) {
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) throw Object.assign(new Error('Target audiens tidak valid.'), { status: 400 });
  const types = Array.isArray(raw.types) ? [...new Set(raw.types.map(String))] : [];
  const units = Array.isArray(raw.units) ? [...new Set(raw.units.map(String))] : [];
  const stages = Array.isArray(raw.stages) ? [...new Set(raw.stages.map(String))] : [];
  if (stages.some((x) => !R.STAGE_LABEL[x])) throw Object.assign(new Error('Tahap karier target tidak dikenal.'), { status: 400 });
  if (types.some((k) => !R.AUDIENCE_TYPES[k])) throw Object.assign(new Error('Jenis unit target tidak dikenal.'), { status: 400 });
  if (units.length > 60) throw Object.assign(new Error('Maksimal 60 unit kerja per kegiatan.'), { status: 400 });
  const map = unitMap();
  for (const id of units) {
    const u = map.get(id);
    if (!u) throw Object.assign(new Error('Unit kerja target tidak ditemukan.'), { status: 400 });
    if (!isSuper && u.ro_id !== roId) throw Object.assign(new Error('Admin RO hanya dapat menargetkan unit kerja di wilayahnya.'), { status: 403 });
  }
  if (!isSuper) {
    const inRegion = new Set([...map.values()].filter((u) => u.ro_id === roId).map((u) => R.audienceGroupOf(u.type)));
    if (types.some((k) => !inRegion.has(k))) throw Object.assign(new Error('Jenis unit tersebut tidak ada di wilayah Anda.'), { status: 403 });
  }
  return types.length || units.length || stages.length ? JSON.stringify(stages.length ? { types, units, stages } : { types, units }) : null;
}

/** Pegawai aktif yang termasuk audiens (unit kerja + tahap karier bila ditetapkan) — untuk notifikasi pengumuman. */
function audienceUsers(ev) {
  const map = unitMap(); const t = R.parseTarget(ev.target);
  const W = t.stages.length ? require('./wellbeing') : null;
  return db.all('SELECT u.* FROM users u WHERE u.is_active=1 AND u.unit_id IS NOT NULL')
    .filter((x) => R.audienceMatch(ev, map.get(x.unit_id), (id) => map.get(id)) && (!W || t.stages.includes(W.careerStageOf(x))))
    .map((x) => ({ id: x.id, unit_id: x.unit_id }));
}
/** Survei/konten bertarget terlihat oleh pengguna: terbit, dalam periode, sesuai unit & tahap karier. */
function targetVisible(obj, user, today) {
  if (obj.status !== 'TERBIT') return false;
  if ((obj.start_date && today < obj.start_date) || (obj.end_date && today > obj.end_date)) return false;
  if (!user.unit_id) return false;
  const t = R.parseTarget(obj.target);
  if (t.stages.length && !t.stages.includes(require('./wellbeing').careerStageOf(user))) return false;
  const map = unitMap();
  return R.audienceMatch({ ro_id: null, target: obj.target }, map.get(user.unit_id), (id) => map.get(id));
}

module.exports = { unitMap, targetLabel, validateTarget, audienceUsers, targetVisible };
