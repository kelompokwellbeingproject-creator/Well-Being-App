'use strict';
// Layanan domain: assessment, hasil, rekomendasi, dan tindak lanjut risiko tinggi.
const db = require('../db');
const params = require('./params');
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const R = require('./rules');
const { notify } = require('./notify');

const cutoffs = () => ({ baik: params.num('cutoff_baik'), penguatan: params.num('cutoff_penguatan') });
const months = () => R.parseMonths(params.str('period_months'));
const nowIso = () => params.now().toISOString();
const daysBetween = (a, b) => (new Date(b) - new Date(a)) / 864e5;

function consentOf(userId) {
  return db.get('SELECT * FROM consents WHERE user_id=? ORDER BY id DESC LIMIT 1', userId) || null;
}
const consentActive = (userId) => { const c = consentOf(userId); return !!(c && !c.withdrawn_at); };

function dimsOf(assessmentId) {
  return Object.fromEntries(db.all('SELECT dimension,score,category FROM scores WHERE assessment_id=?', assessmentId).map((r) => [r.dimension, { score: r.score, category: r.category }]));
}
function facetsOf(assessmentId) {
  return Object.fromEntries(db.all('SELECT facet,pillar,score,category FROM facet_scores WHERE assessment_id=?', assessmentId).map((r) => [r.facet, { pillar: r.pillar, score: r.score, category: r.category }]));
}
function submitted(userId) {
  return db.all(`SELECT a.*, i.code instrument_code, i.name instrument_name FROM assessments a JOIN instruments i ON i.id=a.instrument_id
    WHERE a.user_id=? AND a.status='SUBMITTED' ORDER BY a.submitted_at DESC`, userId);
}
function latestResult(userId) {
  const a = submitted(userId)[0];
  return a ? { ...a, dims: dimsOf(a.id) } : null;
}

function careerStageOf(user) {
  return R.careerStage(user, params.now(), {
    retirement_age: params.num('retirement_age'), pre_retirement_years: params.num('pre_retirement_years'),
    early_career_max_years: params.num('early_career_max_years'),
  });
}

/** Kelayakan memulai assessment (BR-15, BR-17, BR-18). */
function eligibility(user) {
  const now = params.now();
  if (!consentActive(user.id)) return { allowed: false, reason: 'CONSENT', message: 'Setujui informed consent terlebih dahulu.' };
  const list = submitted(user.id);
  const curPeriod = R.periodOf(now, months());
  const windowOpen = R.isWindowOpen(now, months());
  const periodic = params.str('periodic_instrument') || 'WBA-34';
  const mini = params.str('entrance_instrument') || 'WB-MINI';
  if (!list.length) return { allowed: true, mode: 'ENTRANCE', instrument: mini, message: 'Assessment awal singkat untuk personalisasi aplikasimu.' };
  const last = list[0];
  if (windowOpen && !list.some((a) => a.period_code === curPeriod)) return { allowed: true, mode: 'PERIODIC', instrument: periodic, period: curPeriod, message: `Saatnya cek kondisi wellbeing periode ${R.periodLabel(curPeriod)}.` };
  const minDays = params.num('voluntary_retake_days');
  const since = daysBetween(last.submitted_at, now);
  if (since >= minDays) return { allowed: true, mode: 'VOLUNTARY', instrument: mini, message: 'Kamu boleh mengisi ulang secara sukarela, misalnya setelah ada perubahan besar dalam hidup.' };
  const next = new Date(+new Date(last.submitted_at) + minDays * 864e5);
  return { allowed: false, reason: 'TOO_SOON', nextAllowed: next.toISOString(), message: `Pengisian ulang sukarela bisa dilakukan minimal ${minDays} hari setelah pengisian terakhir.` };
}

function cleanupDrafts() {
  const limit = new Date(+params.now() - params.num('draft_retention_days') * 864e5).toISOString();
  return db.run("DELETE FROM assessments WHERE status='DRAFT' AND updated_at < ?", limit).changes;
}

function instrumentByCode(code) {
  const ins = db.get('SELECT * FROM instruments WHERE code=? AND is_active=1', code);
  if (!ins) return null;
  ins.items = db.all('SELECT * FROM items WHERE instrument_id=? AND is_active=1 ORDER BY order_no', ins.id);
  return ins;
}

function leastBusyProvider(type) {
  return db.get(`SELECT u.id FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='PIHAK_KETIGA'
    WHERE u.provider_type=? AND u.is_active=1 ORDER BY (SELECT count(*) FROM referrals f WHERE f.provider_id=u.id AND f.status IN ('MENUNGGU_KONTAK','DIHUBUNGI','PENDAMPINGAN')), u.id LIMIT 1`, type)?.id ?? null;
}

/** Kirim assessment: kunci jawaban, hitung skor, tentukan periode, jalankan Tahap 3 bila perlu. */
function submitAssessment(user, assessment) {
  const ins = db.get('SELECT * FROM instruments WHERE id=?', assessment.instrument_id);
  const items = db.all('SELECT * FROM items WHERE instrument_id=? AND is_active=1', ins.id);
  const answers = Object.fromEntries(db.all('SELECT item_id,value FROM answers WHERE assessment_id=?', assessment.id).map((r) => [r.item_id, r.value]));
  const res = R.scoreAnswers(items, answers, cutoffs());
  if (res.missing.length) { const e = new Error(`Masih ada ${res.missing.length} pertanyaan yang belum dijawab.`); e.status = 400; e.missing = res.missing; throw e; }
  const elig = eligibility(user);
  // Dua draf (mini & lengkap) yang dibuka bersamaan tidak boleh sama-sama dikirim untuk melewati jeda pengisian (BR-18).
  if (!elig.allowed && submitted(user.id)[0]?.submitted_at > assessment.started_at) { const e = new Error(elig.message); e.status = 409; throw e; }
  const now = params.now();
  const period = R.periodOf(now, months());
  const tier = R.riskTier(res);
  let referralId = null;
  db.tx(() => {
    db.run("UPDATE assessments SET status='SUBMITTED', period_code=?, is_voluntary=?, red_flag=?, overall=?, submitted_at=?, updated_at=? WHERE id=?",
      period, elig.mode === 'VOLUNTARY' ? 1 : 0, res.redFlag ? 1 : 0, res.overall, now.toISOString(), now.toISOString(), assessment.id);
    for (const [d, s] of Object.entries(res.dims)) db.run('INSERT OR REPLACE INTO scores VALUES(?,?,?,?)', assessment.id, d, s.score, s.category);
    for (const [f, s] of Object.entries(res.facets)) db.run('INSERT OR REPLACE INTO facet_scores VALUES(?,?,?,?,?)', assessment.id, f, s.pillar, s.score, s.category);
    if (tier) referralId = openReferral(user, assessment.id, tier);
  });
  return { id: assessment.id, period, tier, referralId, ...res };
}

/**
 * Tahap 3 (BR-07, BR-08). Atasan, pimpinan unit, CTR TIDAK PERNAH diberi tahu (BR-10).
 * Tingkat 2: HSC diberi tahu hanya bila pegawai menyetujui di informed consent (BR-09).
 * Tingkat 1: menunggu jawaban pegawai "Bolehkah konselor HSC menghubungi Anda?".
 */
function openReferral(user, assessmentId, tier) {
  const now = params.now();
  if (tier === 2) {
    const allow = !!consentOf(user.id)?.allow_tier2;
    const provider = allow ? leastBusyProvider('HSC') : null;
    const due = new Date(+now + params.num('hsc_urgent_hours') * 36e5).toISOString();
    const r = db.run('INSERT INTO referrals(user_id,assessment_id,tier,status,consent_contact,provider_id,due_at,created_at,responded_at) VALUES(?,?,?,?,?,?,?,?,?)',
      user.id, assessmentId, 2, allow ? 'MENUNGGU_KONTAK' : 'TANPA_PEMBERITAHUAN', allow ? 1 : 0, provider, allow ? due : null, now.toISOString(), now.toISOString());
    if (provider) notify(provider, { type: 'REFERRAL', title: 'Rujukan PRIORITAS (Tingkat 2)', body: `Hubungi pegawai dalam ${params.num('hsc_urgent_hours')} jam. Rincian jawaban tidak dibagikan.`, link: '#/provider', key: `ref:${r.lastInsertRowid}` });
    return Number(r.lastInsertRowid);
  }
  const r = db.run('INSERT INTO referrals(user_id,assessment_id,tier,status,created_at) VALUES(?,?,?,?,?)', user.id, assessmentId, 1, 'MENUNGGU_PERSETUJUAN', now.toISOString());
  return Number(r.lastInsertRowid);
}

function respondTier1(user, referral, agree) {
  const now = params.now();
  if (agree) {
    const provider = leastBusyProvider('HSC');
    const due = R.addWorkdays(now, params.num('hsc_contact_workdays')).toISOString();
    db.run("UPDATE referrals SET status='MENUNGGU_KONTAK', consent_contact=1, provider_id=?, due_at=?, responded_at=? WHERE id=?", provider, due, now.toISOString(), referral.id);
    if (provider) notify(provider, { type: 'REFERRAL', title: 'Rujukan baru (Tingkat 1)', body: `Pegawai bersedia dihubungi. Hubungi dalam ${params.num('hsc_contact_workdays')} hari kerja.`, link: '#/provider', key: `ref:${referral.id}` });
  } else {
    db.run("UPDATE referrals SET status='DITOLAK', consent_contact=0, responded_at=? WHERE id=?", now.toISOString(), referral.id);
  }
}

// ---------- Rekomendasi ----------
function participatedSet(userId, since = null) {
  const rows = since
    ? db.all('SELECT DISTINCT program_id FROM participations WHERE user_id=? AND created_at>=? AND program_id IS NOT NULL', userId, since)
    : db.all('SELECT DISTINCT program_id FROM participations WHERE user_id=? AND program_id IS NOT NULL', userId);
  return new Set(rows.map((r) => r.program_id));
}
const PROGRAM_ORDER = 'COALESCE(sort_order, effort * 1000 + id), id';
/** Program terlihat oleh pegawai: terbit, dalam periode, dan termasuk target audiens (unit kerja & tahap karier). */
function programVisible(p, user, map = require('./audience').unitMap()) {
  if (!p.is_active || (p.status && p.status !== 'TERBIT')) return false;
  const today = ymd(params.now());
  if ((p.start_date && today < p.start_date) || (p.end_date && today > p.end_date)) return false;
  if (p.ro_id && p.ro_id !== user.ro_id) return false;
  if (!user.unit_id) return true; // akun fungsional/mitra: pratinjau katalog
  const t = R.parseTarget(p.target);
  if (t.stages.length && !t.stages.includes(careerStageOf(user))) return false;
  return R.audienceMatch(p, map.get(user.unit_id), (id) => map.get(id));
}
function programsFor(user) {
  // Urutan diatur admin (unggulan dulu, lalu sort_order); bawaan: bobot paling ringan dulu.
  const map = require('./audience').unitMap();
  return db.all(`SELECT * FROM programs WHERE is_active=1 AND (ro_id IS NULL OR ro_id=?) ORDER BY dimension, featured DESC, ${PROGRAM_ORDER}`, user.ro_id || '')
    .filter((p) => programVisible(p, user, map));
}
function ongoingPrograms(user) {
  const now = params.now();
  const until = new Date(+now + 30 * 864e5).toISOString();
  const evProgIds = new Set(db.all('SELECT DISTINCT program_id FROM events WHERE program_id IS NOT NULL AND start_at BETWEEN ? AND ? AND (ro_id IS NULL OR ro_id=?)', now.toISOString(), until, user.ro_id || '').map((r) => r.program_id));
  return programsFor(user).filter((p) => p.kind === 'CHALLENGE' || evProgIds.has(p.id));
}
function recommendationsFor(user, result = latestResult(user.id)) {
  const recs = R.recommend({
    dims: result?.dims, stage: careerStageOf(user), programs: programsFor(user),
    map: db.all('SELECT * FROM recommendation_map'), participated: participatedSet(user.id),
    max: params.num('max_recommendations'), ongoing: ongoingPrograms(user),
  });
  const cur = R.periodOf(params.now(), months());
  return { items: recs, fromPeriod: result?.period_code || null, isPastPeriod: !!result && result.period_code !== cur };
}

module.exports = { PROGRAM_ORDER, programVisible,
  cutoffs, months, consentOf, consentActive, dimsOf, facetsOf, submitted, latestResult, careerStageOf, eligibility, cleanupDrafts,
  instrumentByCode, submitAssessment, respondTier1, participatedSet, programsFor, ongoingPrograms, recommendationsFor, leastBusyProvider, nowIso,
};
