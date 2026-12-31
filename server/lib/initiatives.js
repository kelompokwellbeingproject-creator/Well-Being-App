'use strict';
// Logika murni & mesin poin Program Inisiatif 2.0: tahap hidup (FIT), Si SoBat BRILiaN, skoring Soul Profile.
const db = require('../db');
const params = require('./params');
const INI = require('../catalog-initiatives');
const { notify } = require('./notify');

// ---------- Employee Life Stage (Happy Physic) ----------
/** Tahap FIT dari masa kerja (tahun penuh sejak join_date): 0–3 START, 3–10 BUILD, 10–20 SUSTAIN, 20+ THRIVE. */
function lifeStage(user, now = params.now()) {
  const j = user?.join_date ? new Date(user.join_date) : null;
  const years = j && !isNaN(j) ? Math.max(0, (now - j) / (365.25 * 864e5)) : 0;
  const s = INI.LIFE_STAGES.find((x) => years >= x.min && years < x.max) || INI.LIFE_STAGES[0];
  return { ...s, years: Math.floor(years) };
}

// ---------- Si SoBat BRILiaN ----------
// Hari poin dihitung dalam WIB (UTC+7) agar reset harian seragam untuk pegawai WIB/WITA/WIT.
const wibDay = (d = params.now()) => new Date(+d + 7 * 36e5).toISOString().slice(0, 10);
const yearOf = (d = params.now()) => Number(wibDay(d).slice(0, 4));
function badgeOf(total) {
  const g = params.num('sobat_badge_gold'), s = params.num('sobat_badge_silver'), b = params.num('sobat_badge_bronze');
  if (total >= g) return { key: 'GOLD', label: 'Gold', next: null, need: 0 };
  if (total >= s) return { key: 'SILVER', label: 'Silver', next: 'Gold', need: g - total };
  if (total >= b) return { key: 'BRONZE', label: 'Bronze', next: 'Silver', need: s - total };
  return { key: 'NONE', label: 'Belum ada badge', next: 'Bronze', need: b - total };
}
const yearTotal = (userId, year = yearOf()) => db.get('SELECT coalesce(sum(points),0) t FROM sobat_points WHERE user_id=? AND year=? AND voided=0', userId, year).t;
const dayTotal = (userId, day = wibDay()) => db.get("SELECT coalesce(sum(points),0) t FROM sobat_points WHERE user_id=? AND day=? AND voided=0 AND source!='ADMIN'", userId, day).t; // koreksi admin tidak memakai jatah target harian

/**
 * Catat poin satu aktivitas nyata. Satu aktivitas hanya menghasilkan poin sekali (UNIQUE user+activity+ref),
 * meskipun tercatat di dua program. Poin di atas target harian tidak dihitung (tetap tercatat dengan points=0).
 * @returns {{awarded:number, raw:number, duplicate?:boolean}}
 */
function award(userId, { source, pillar = 'SOCIAL', activity, ref, raw, label }) {
  raw = Math.max(0, Math.round(Number(raw) || 0));
  const prior = db.get('SELECT id, voided FROM sobat_points WHERE user_id=? AND activity=? AND ref=?', userId, activity, String(ref));
  if (prior && !prior.voided) return { awarded: 0, raw, duplicate: true };
  if (prior) db.run('DELETE FROM sobat_points WHERE id=?', prior.id); // pernah dibatalkan (mis. Humas salah menandai) lalu dicatat ulang
  const day = wibDay(); const year = yearOf();
  const before = yearTotal(userId, year);
  const target = params.num('sobat_daily_target');
  const today = dayTotal(userId, day);
  const pts = Math.max(0, Math.min(raw, target - today));
  db.run('INSERT INTO sobat_points(user_id,source,pillar,activity,ref,label,raw,points,day,year,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    userId, source, pillar, activity, String(ref), label || activity, raw, pts, day, year, params.now().toISOString());
  if (pts > 0) {
    const after = before + pts;
    const b0 = badgeOf(before), b1 = badgeOf(after);
    if (b1.key !== b0.key) notify(userId, { type: 'SOBAT', title: `Selamat! Badge ${b1.label} Si SoBat BRILiaN 🏅`, body: `Total poinmu tahun ini ${after}.`, link: '#/sobat', key: `badge:${year}:${b1.key}:${userId}` });
    if (today < target && today + pts >= target) notify(userId, { type: 'SOBAT', title: 'Target poin harian tercapai 🎯', body: `Kamu sudah meraih ${target} poin hari ini. Sampai jumpa besok!`, link: '#/sobat', key: `daily:${day}:${userId}` });
  }
  return { awarded: pts, raw };
}
/** Batalkan poin (mis. postingan disembunyikan karena melanggar aturan). */
function voidPoints(userId, activity, ref) { db.run('UPDATE sobat_points SET voided=1 WHERE user_id=? AND activity=? AND ref=?', userId, activity, String(ref)); }

const hideName = (prefs) => { try { return JSON.parse(prefs || '{}').leaderboard === false; } catch { return false; } };
/** Papan peringkat tahunan: scope NASIONAL | RO | UNIT. Nama disamarkan bila pegawai menolak tampil di peringkat. */
function leaderboard(user, scope = 'NASIONAL', year = yearOf()) {
  const where = scope === 'RO' && user.ro_id ? 'AND u.ro_id=?' : scope === 'UNIT' && user.unit_id ? 'AND u.unit_id=?' : '';
  const args = where ? [scope === 'RO' ? user.ro_id : user.unit_id] : [];
  const rows = db.all(`SELECT u.id, u.name, u.prefs, un.name unit, sum(p.points) total FROM sobat_points p JOIN users u ON u.id=p.user_id LEFT JOIN units un ON un.id=u.unit_id
    WHERE p.year=? AND p.voided=0 AND u.account_type='PERSONAL' ${where} GROUP BY u.id HAVING total>0 ORDER BY total DESC, min(p.created_at) ASC`, year, ...args);
  const shape = (r, i) => { const hide = hideName(r.prefs) && r.id !== user.id; return { rank: i + 1, me: r.id === user.id, name: hide ? 'Insan BRILiaN' : r.name, unit: hide ? '' : r.unit, total: r.total, badge: badgeOf(r.total).key }; };
  const meIdx = rows.findIndex((r) => r.id === user.id);
  return { top: rows.slice(0, 3).map(shape), me: meIdx >= 0 ? shape(rows[meIdx], meIdx) : null, participants: rows.length };
}

function sobatSummary(user) {
  const year = yearOf(); const total = yearTotal(user.id, year); const target = params.num('sobat_daily_target');
  const today = dayTotal(user.id);
  const nat = leaderboard(user, 'NASIONAL', year);
  return { year, total, badge: badgeOf(total), today, target, rank: nat.me?.rank || null, participants: nat.participants };
}

const HOW_TO_EARN = () => [
  ['BRILiaN Talks Center', 'Hadir di agenda (check-in kode/QR)', params.num('pts_talks_attend'), '#/talks'],
  ['BRILiaN Talks Center', `Menonton rekaman ≥ 80% durasi (maks. ${params.num('pts_talks_watch_daily')} video/hari, sekali per video)`, params.num('pts_talks_watch'), '#/talks?tab=ondemand'],
  ['BRILiaN Talks Center', `Menyelesaikan challenge agenda (≤ ${params.num('talks_challenge_days')} hari setelah sesi)`, params.num('pts_talks_challenge'), '#/talks?tab=challenge'],
  ['BRILiaN Talks Center', 'Quiz sesuai skor — hanya percobaan pertama', `maks. ${params.num('pts_talks_quiz_max')}`, '#/talks?tab=challenge'],
  ['BRILiaN Community', `Keanggotaan disetujui (sekali per komunitas, maks. ${params.num('pts_comm_join_max')} komunitas/tahun)`, params.num('pts_comm_join'), '#/community'],
  ['BRILiaN Community', 'Hadir di kegiatan/latihan komunitas (check-in Humas)', params.num('pts_comm_attend'), '#/community'],
  ['BRILiaN Community', 'Ikut sparing, turnamen, atau penampilan/lomba', params.num('pts_comm_compete'), '#/community'],
  ['BRILiaN Community', 'Membuat postingan di timeline (maks. 1 per hari)', params.num('pts_comm_post'), '#/community'],
];

// ---------- Soul Profile ----------
const LEVELS = {
  ANX: [[15, 'Berat'], [10, 'Sedang'], [5, 'Ringan'], [0, 'Minimal']],
  DEP: [[20, 'Berat'], [15, 'Cukup berat'], [10, 'Sedang'], [5, 'Ringan'], [0, 'Minimal']],
  EXT: [[12, 'Tinggi'], [6, 'Sedang'], [0, 'Rendah']],
  INT: [[12, 'Tinggi'], [6, 'Sedang'], [0, 'Rendah']],
};
const levelOf = (key, v) => LEVELS[key].find(([min]) => v >= min)[1];
/** Validasi & skor jawaban Soul Profile. answers: {kode: 0..3}. Melempar Error bila tidak lengkap. */
function scoreSoul(answers) {
  const a = answers && typeof answers === 'object' ? answers : {};
  const scores = {}; const clean = {};
  for (const s of INI.SOUL_SECTIONS) {
    let sum = 0;
    for (const [code] of s.items) {
      const v = Number(a[code]);
      if (!Number.isInteger(v) || v < 0 || v > 3) throw Object.assign(new Error('Semua pertanyaan wajib dijawab.'), { status: 400 });
      clean[code] = v; sum += v;
    }
    scores[s.key] = { score: sum, max: s.items.length * 3, level: levelOf(s.key, sum), label: s.label };
  }
  const crisis = clean[INI.CRISIS_ITEM] > 0;
  // Tingkat kebutuhan: SEGERA (indikasi risiko keselamatan) > PROFESIONAL > PERHATIAN > SELF_CARE
  const level = crisis || scores.DEP.score >= 20 ? 'SEGERA'
    : scores.ANX.score >= 10 || scores.DEP.score >= 10 ? 'PROFESIONAL'
      : scores.ANX.score >= 5 || scores.DEP.score >= 5 || scores.EXT.score >= 12 || scores.INT.score >= 12 ? 'PERHATIAN' : 'SELF_CARE';
  return { scores, level, crisis, clean };
}
const LEVEL_TEXT = {
  SELF_CARE: { title: 'Kondisimu cukup terjaga', text: 'Hasilmu menunjukkan indikasi gejala minimal. Lanjutkan kebiasaan baik dan rutin lakukan self-care agar tetap seimbang.', tone: 'ok' },
  PERHATIAN: { title: 'Ada hal yang perlu kamu rawat', text: 'Ada indikasi stres atau gejala ringan. Coba aktivitas self-care yang disarankan dan pantau perasaanmu beberapa minggu ke depan.', tone: 'mid' },
  PROFESIONAL: { title: 'Disarankan berbicara dengan profesional', text: 'Hasilmu menunjukkan indikasi gejala tingkat sedang. Berbicara dengan psikolog Teman Cerita BRILiaN dapat membantumu — rahasia terjaga.', tone: 'low' },
  SEGERA: { title: 'Kamu tidak sendiri — bantuan tersedia sekarang', text: 'Hasilmu menunjukkan kamu mungkin sedang sangat berat. Mohon segera hubungi layanan bantuan di bawah ini atau orang yang kamu percaya.', tone: 'low' },
};
/** Rekomendasi self-care & materi dari skor Soul Profile (hanya mengurutkan; semua aktivitas tetap terbuka). */
function soulRecommendations(scores) {
  const acts = [];
  if (!scores) return { activities: ['BREATH', 'MINDFUL', 'GRATITUDE'], modules: ['SL-STRES', 'SL-EMOSI'] };
  if (scores.ANX.score >= 5) acts.push('BREATH', 'RELAX');
  if (scores.DEP.score >= 5) acts.push('GRATITUDE', 'REFLECT');
  if (scores.INT.score >= 6) acts.push('REFLECT', 'GRATITUDE');
  if (scores.EXT.score >= 6) acts.push('MINDFUL', 'BREATH');
  acts.push('MINDFUL', 'GRATITUDE', 'BREATH', 'REFLECT', 'RELAX');
  const mods = [];
  if (scores.EXT.score >= 6) mods.push('SL-STRES', 'SL-WLI');
  if (scores.INT.score >= 6) mods.push('SL-RESILIEN');
  if (scores.ANX.score >= 5) mods.push('SL-CEMAS');
  if (scores.DEP.score >= 5) mods.push('SL-EMOSI', 'SL-STIGMA');
  mods.push('SL-STRES', 'SL-EMOSI', 'SL-RELASI');
  return { activities: [...new Set(acts)].slice(0, 5), modules: [...new Set(mods)].slice(0, 4) };
}

// ---------- Kupon Wellness Day ----------
const COUPON_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function coupon() { let s = 'WD-'; for (let i = 0; i < 8; i++) s += COUPON_CHARS[require('node:crypto').randomInt(COUPON_CHARS.length)]; return s; }

module.exports = { lifeStage, wibDay, yearOf, badgeOf, award, voidPoints, leaderboard, sobatSummary, yearTotal, dayTotal, HOW_TO_EARN, scoreSoul, LEVEL_TEXT, soulRecommendations, coupon };
