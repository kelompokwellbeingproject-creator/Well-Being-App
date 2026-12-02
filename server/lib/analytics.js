'use strict';
// Analitik AGREGAT untuk Dashboard HC (CTR), Admin RO, dan Wellbeing Unit (Atasan).
// Tidak ada fungsi di modul ini yang mengembalikan data individu. Semua kelompok n < anonymity_min_n disupresi.
const db = require('../db');
const params = require('./params');
const R = require('./rules');
const W = require('./wellbeing');

const AGE_BANDS = [['<30', 0, 30], ['30-39', 30, 40], ['40-49', 40, 50], ['≥50', 50, 200]];
const TENURE_BANDS = [['0-4 th', 0, 5], ['5-14 th', 5, 15], ['15-24 th', 15, 25], ['≥25 th', 25, 100]];
const yearsSince = (d, now) => (now - new Date(d)) / (365.25 * 864e5);
const band = (bands, v) => bands.find(([, a, b]) => v >= a && v < b)?.[0] ?? '-';

/**
 * Populasi dalam cakupan. Pegawai yang menarik persetujuan dikecualikan dari agregat.
 * scope: { unitPath?, roId? }
 */
function population(scope) {
  const where = ['u.is_active=1', 'u.unit_id IS NOT NULL'];
  const args = [];
  if (scope.unitPath) { where.push('un.path LIKE ?'); args.push(scope.unitPath + '%'); }
  if (scope.roId) { where.push('u.ro_id=?'); args.push(scope.roId); }
  // Satu query untuk daftar pegawai yang persetujuan terakhirnya ditarik (lebih cepat dari subquery per baris).
  const withdrawn = new Set(db.all('SELECT c.user_id FROM consents c JOIN (SELECT user_id, max(id) id FROM consents GROUP BY user_id) l ON l.id=c.id WHERE c.withdrawn_at IS NOT NULL').map((r) => r.user_id));
  return db.all(`SELECT u.id, u.unit_id, u.ro_id, u.gender, u.birth_date, u.join_date, u.employment_type, un.path, un.type unit_type
    FROM users u JOIN units un ON un.id=u.unit_id WHERE ${where.join(' AND ')}`, ...args).filter((u) => !withdrawn.has(u.id));
}

/** Satu hasil per pegawai per periode = hasil terakhir dalam periode tersebut (BR-18). */
// Cache hasil-terakhir-per-periode; otomatis tidak berlaku begitu ada assessment baru/terhapus (tanda tangan data berubah).
let latestCache = { sig: null, rows: null };
function allLatestRows() {
  const sig = Object.values(db.get("SELECT count(*) c, coalesce(max(id),0) m, coalesce(max(submitted_at),'') t FROM assessments WHERE status='SUBMITTED'")).join('|');
  if (latestCache.sig !== sig) {
    latestCache = { sig, rows: db.all(`SELECT x.id, x.user_id, x.period_code, s.dimension, s.score, s.category FROM (
      SELECT a.id, a.user_id, a.period_code, ROW_NUMBER() OVER (PARTITION BY a.user_id, a.period_code ORDER BY a.submitted_at DESC) rn
      FROM assessments a WHERE a.status='SUBMITTED') x JOIN scores s ON s.assessment_id=x.id WHERE x.rn=1`) };
  }
  return latestCache.rows;
}
function latestPerPeriod(userIds) {
  if (!userIds.length) return [];
  const set = new Set(userIds);
  const rows = allLatestRows();
  const out = new Map();
  for (const r of rows) {
    if (!set.has(r.user_id)) continue;
    const k = r.id;
    if (!out.has(k)) out.set(k, { user_id: r.user_id, period: r.period_code, dims: {} });
    out.get(k).dims[r.dimension] = { score: r.score, category: r.category };
  }
  return [...out.values()];
}

function summarize(results) {
  const n = results.length;
  const dims = {};
  for (const d of R.DIMENSIONS) {
    const vals = results.map((r) => r.dims[d]).filter(Boolean);
    if (!vals.length) continue;
    const dist = { BAIK: 0, PENGUATAN: 0, DUKUNGAN: 0 };
    vals.forEach((v) => dist[v.category]++);
    dims[d] = {
      avg: Math.round((vals.reduce((s, v) => s + v.score, 0) / vals.length) * 10) / 10,
      pct: Object.fromEntries(Object.entries(dist).map(([k, c]) => [k, Math.round((c / vals.length) * 1000) / 10])),
    };
  }
  const avgs = Object.values(dims).map((d) => d.avg);
  return { n, dims, overall: avgs.length ? Math.round((avgs.reduce((a, b) => a + b, 0) / avgs.length) * 10) / 10 : null };
}

function groupRows(pop, results, groupBy, rootUnit) {
  const now = params.now();
  const byUser = new Map(pop.map((u) => [u.id, u]));
  let groups = [];
  if (groupBy === 'unit') {
    const children = db.all('SELECT * FROM units WHERE parent_id IS ? ORDER BY name', rootUnit?.id ?? null);
    if (rootUnit) groups.push({ id: rootUnit.id + ':direct', name: `${rootUnit.name} (langsung)`, test: (u) => u.unit_id === rootUnit.id });
    for (const c of children) groups.push({ id: c.id, name: c.name, test: (u) => u.path.startsWith(c.path) });
  } else if (groupBy === 'ro') {
    groups = db.all("SELECT * FROM units WHERE type IN ('RO','RAO','KP') ORDER BY CASE type WHEN 'KP' THEN 0 WHEN 'RO' THEN 1 ELSE 2 END, name").map((c) => ({ id: c.id, name: c.name, test: (u) => u.ro_id === c.id }));
  } else if (groupBy === 'gender') {
    groups = [['L', 'Laki-laki'], ['P', 'Perempuan']].map(([id, name]) => ({ id, name, test: (u) => u.gender === id }));
  } else if (groupBy === 'age') {
    groups = AGE_BANDS.map(([id]) => ({ id, name: `Usia ${id}`, test: (u) => band(AGE_BANDS, yearsSince(u.birth_date, now)) === id }));
  } else if (groupBy === 'tenure') {
    groups = TENURE_BANDS.map(([id]) => ({ id, name: `Masa kerja ${id}`, test: (u) => band(TENURE_BANDS, yearsSince(u.join_date, now)) === id }));
  } else if (groupBy === 'ukotype') {
    groups = [['RO', 'Kantor Wilayah (RO)'], ['RAO', 'Regional Audit Office (RAO)'], ['KC', 'Kantor Cabang (KC)'], ['KCP', 'Kantor Cabang Pembantu (KCP)'], ['KK', 'Kantor Kas'], ['UNIT', 'BRI Unit']]
      .map(([id, name]) => ({ id, name, test: (u) => u.unit_type === id }));
  } else if (groupBy === 'employment') {
    groups = [...new Set(pop.map((u) => u.employment_type))].map((id) => ({ id, name: id, test: (u) => u.employment_type === id }));
  }
  const rows = groups.map((g) => {
    const rs = results.filter((r) => g.test(byUser.get(r.user_id)));
    const s = summarize(rs);
    return { id: g.id, name: g.name, n: s.n, population: pop.filter(g.test).length, overall: s.overall,
      dims: Object.fromEntries(Object.entries(s.dims).map(([d, v]) => [d, { avg: v.avg, dukungan: v.pct.DUKUNGAN }])) };
  }).filter((r) => r.population > 0);
  return R.suppress(rows, params.num('anonymity_min_n'));
}

function moodWeekly(userIds, weeks = 8) {
  const minN = params.num('anonymity_min_n');
  const now = params.now();
  const set = new Set(userIds);
  const from = new Date(+now - weeks * 7 * 864e5);
  const rows = db.all('SELECT user_id, date, mood FROM moods WHERE date >= ?', from.toISOString().slice(0, 10)).filter((r) => set.has(r.user_id));
  const out = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const end = new Date(+now - w * 7 * 864e5), start = new Date(+end - 7 * 864e5);
    const inWeek = rows.filter((r) => { const d = new Date(r.date + 'T12:00:00'); return d > start && d <= end; });
    const users = new Set(inWeek.map((r) => r.user_id)).size;
    const label = `${start.getDate() + 1}/${start.getMonth() + 1}`;
    if (users < minN) { out.push({ week: label, suppressed: true }); continue; }
    const dist = {}; inWeek.forEach((r) => (dist[r.mood] = (dist[r.mood] || 0) + 1));
    out.push({ week: label, users, pct: Object.fromEntries(Object.entries(dist).map(([k, v]) => [k, Math.round((v / inWeek.length) * 1000) / 10])) });
  }
  return out;
}

function participation(userIds, days = 90) {
  const set = new Set(userIds);
  const since = new Date(+params.now() - days * 864e5).toISOString();
  const rows = db.all(`SELECT p.user_id, p.activity, pr.name program, pr.dimension FROM participations p LEFT JOIN programs pr ON pr.id=p.program_id WHERE p.created_at>=?`, since).filter((r) => set.has(r.user_id));
  const byAct = {}, byProg = {}, byDim = {};
  rows.forEach((r) => { byAct[r.activity] = (byAct[r.activity] || 0) + 1; if (r.program) byProg[r.program] = (byProg[r.program] || 0) + 1; if (r.dimension) byDim[r.dimension] = (byDim[r.dimension] || 0) + 1; });
  const participants = new Set(rows.map((r) => r.user_id)).size;
  return { participants, rate: userIds.length ? Math.round((participants / userIds.length) * 1000) / 10 : 0, byActivity: byAct, byDimension: byDim,
    topPrograms: Object.entries(byProg).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, count]) => ({ name, count })) };
}

/**
 * Ringkasan untuk satu cakupan.
 * @param {object} o { scope, groupBy, rootUnit, period, label }
 */
function overview(o) {
  const minN = params.num('anonymity_min_n');
  const pop = population(o.scope);
  const ids = pop.map((u) => u.id);
  const all = latestPerPeriod(ids);
  const periods = [...new Set(all.map((r) => r.period))].sort((a, b) => R.periodSortKey(a) - R.periodSortKey(b));
  const period = o.period && periods.includes(o.period) ? o.period : periods[periods.length - 1];
  const cur = all.filter((r) => r.period === period);
  const s = summarize(cur);
  const critical = params.num('critical_pct');
  const base = { label: o.label, minN, population: pop.length, periods: periods.map((p) => ({ code: p, label: R.periodLabel(p) })), period, periodLabel: R.periodLabel(period) };
  const trend = periods.map((p) => { const t = summarize(all.filter((r) => r.period === p)); return t.n < minN ? { period: R.periodLabel(p), suppressed: true } : { period: R.periodLabel(p), n: t.n, overall: t.overall, dims: Object.fromEntries(Object.entries(t.dims).map(([d, v]) => [d, v.avg])) }; });
  if (s.n < minN) return { ...base, suppressed: true, n: null, trend, participation: pop.length >= minN ? participation(ids) : null };
  const alerts = Object.entries(s.dims).filter(([, v]) => v.pct.DUKUNGAN >= critical).map(([d, v]) => ({ dimension: d, pct: v.pct.DUKUNGAN, message: `${v.pct.DUKUNGAN}% pekerja berada pada kategori Perlu Dukungan di aspek ${R.DIM_LABEL[d]}.` }));
  return {
    ...base, suppressed: false, n: s.n, responseRate: Math.round((s.n / pop.length) * 1000) / 10, overall: s.overall, dims: s.dims, trend, alerts,
    breakdown: o.groupBy ? groupRows(pop, cur, o.groupBy, o.rootUnit) : [],
    mood: moodWeekly(ids), participation: participation(ids),
  };
}

/**
 * Aktivitas wellbeing dalam rentang tanggal (mis. satu triwulan) — HANYA agregat.
 * Check-in suasana hati & partisipasi program disupresi bila jumlah pegawai < anonymity_min_n.
 * @param {object} scope { unitPath?, roId? }  @param {string} from YYYY-MM-DD  @param {string} to YYYY-MM-DD (inklusif)
 */
function activity(scope, from, to) {
  const minN = params.num('anonymity_min_n');
  const pop = population(scope); const set = new Set(pop.map((u) => u.id));
  if (pop.length < minN) return { suppressed: true, minN };
  const moods = db.all('SELECT user_id, mood FROM moods WHERE date >= ? AND date <= ?', from, to).filter((r) => set.has(r.user_id));
  const moodUsers = new Set(moods.map((r) => r.user_id)).size;
  const dist = {}; moods.forEach((r) => (dist[r.mood] = (dist[r.mood] || 0) + 1));
  const mood = moodUsers < minN ? { suppressed: true, users: null } : { users: moodUsers, checkins: moods.length, rate: Math.round((moodUsers / pop.length) * 1000) / 10,
    pct: Object.fromEntries(Object.entries(dist).map(([k, v]) => [k, Math.round((v / moods.length) * 1000) / 10])) };
  const rows = db.all(`SELECT p.user_id, p.activity, pr.name program, pr.dimension FROM participations p LEFT JOIN programs pr ON pr.id=p.program_id
    WHERE p.created_at >= ? AND p.created_at < ?`, from, `${to}T23:59:59.999Z`).filter((r) => set.has(r.user_id));
  const participants = new Set(rows.map((r) => r.user_id)).size;
  const byDim = {}; const byProg = {};
  rows.forEach((r) => { if (r.dimension) byDim[r.dimension] = (byDim[r.dimension] || 0) + 1; if (r.program) byProg[r.program] = (byProg[r.program] || 0) + 1; });
  const participation = participants < minN ? { suppressed: true, participants: null, activities: rows.length } : { participants, activities: rows.length, rate: Math.round((participants / pop.length) * 1000) / 10,
    byDimension: byDim, topPrograms: Object.entries(byProg).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count })) };
  return { suppressed: false, minN, population: pop.length, mood, participation };
}

/** Jumlah peserta unik per program dalam cakupan (agregat; < n minimal → null). */
function programParticipants(scope) {
  const minN = params.num('anonymity_min_n');
  const set = new Set(population(scope).map((u) => u.id));
  const by = new Map();
  for (const r of db.all('SELECT DISTINCT program_id, user_id FROM participations WHERE program_id IS NOT NULL')) {
    if (!set.has(r.user_id)) continue; by.set(r.program_id, (by.get(r.program_id) || 0) + 1);
  }
  return (id) => { const n = by.get(id) || 0; return n >= minN ? n : null; };
}

/**
 * Hasil survei agregat. Responden yang menarik persetujuan dikecualikan; < n minimal → disembunyikan.
 * Jawaban teks hanya ditampilkan bila n ≥ minimal & diizinkan, diacak tanpa identitas.
 */
function surveyResults(survey) {
  const minN = params.num('anonymity_min_n');
  const withdrawn = new Set(db.all('SELECT c.user_id FROM consents c JOIN (SELECT user_id, max(id) id FROM consents GROUP BY user_id) l ON l.id=c.id WHERE c.withdrawn_at IS NOT NULL').map((r) => r.user_id));
  const rows = db.all('SELECT user_id, answers FROM survey_responses WHERE survey_id=?', survey.id).filter((r) => !withdrawn.has(r.user_id)).map((r) => JSON.parse(r.answers));
  const n = rows.length;
  if (n < minN) return { n: null, minN, suppressed: true, questions: [] };
  const questions = survey.questions.map((q) => {
    const vals = rows.map((a) => a[q.id]).filter((v) => v !== undefined && v !== null && v !== '');
    if (q.type === 'LIKERT5') {
      const nums = vals.map(Number).filter((v) => v >= 1 && v <= 5);
      const dist = [1, 2, 3, 4, 5].map((k) => (nums.length ? Math.round((nums.filter((v) => v === k).length / nums.length) * 1000) / 10 : 0));
      return { ...q, answered: nums.length, mean: nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100 : null, dist };
    }
    if (q.type === 'PILIHAN') return { ...q, answered: vals.length, counts: q.options.map((o) => ({ option: o, pct: vals.length ? Math.round((vals.filter((v) => v === o).length / vals.length) * 1000) / 10 : 0 })) };
    const texts = survey.allow_text && vals.length >= minN ? vals.map((v) => String(v).slice(0, 500)).sort(() => Math.random() - 0.5) : [];
    return { ...q, answered: vals.length, texts, textsHidden: !survey.allow_text || vals.length < minN };
  });
  return { n, minN, suppressed: false, questions };
}

/** Kondisi kritis per unit untuk notifikasi intervensi (agregat, tanpa identitas). */
function criticalUnits(period) {
  const minN = params.num('anonymity_min_n'), critical = params.num('critical_pct');
  const out = [];
  const leaders = db.all('SELECT DISTINCT leads_unit_id id FROM users WHERE leads_unit_id IS NOT NULL');
  const ros = db.all("SELECT id FROM units WHERE type IN ('RO','RAO')");
  const ids = new Set([...leaders, ...ros].map((x) => x.id));
  for (const id of ids) {
    const unit = db.get('SELECT * FROM units WHERE id=?', id);
    const pop = population({ unitPath: unit.path });
    const res = latestPerPeriod(pop.map((u) => u.id)).filter((r) => r.period === period);
    const s = summarize(res);
    if (s.n < minN) continue;
    for (const [d, v] of Object.entries(s.dims)) if (v.pct.DUKUNGAN >= critical) out.push({ unit, dimension: d, pct: v.pct.DUKUNGAN, n: s.n });
  }
  return out;
}

module.exports = { groupRows, moodWeekly, participation, activity, programParticipants, surveyResults, overview, population, latestPerPeriod, summarize, criticalUnits, AGE_BANDS, TENURE_BANDS, band, yearsSince };
