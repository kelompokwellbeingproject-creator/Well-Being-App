'use strict';
// Analitik AGREGAT untuk Dashboard HC (CTR), Admin RO, dan Wellbeing Unit (Atasan).
// Tidak ada fungsi di modul ini yang mengembalikan data individu. Semua kelompok n < anonymity_min_n disupresi.
const db = require('../db');
const params = require('./params');
const R = require('./rules');
const W = require('./wellbeing');

const AGE_BANDS = [['<30', 0, 30], ['30-39', 30, 40], ['40-49', 40, 50], ['≥50', 50, 200]];
const TENURE_BANDS = [['0-4 th', 0, 5], ['5-14 th', 5, 15], ['15-24 th', 15, 25], ['≥25 th', 25, 100]];
// Kelompok jabatan dari job grade (selaras kategori 'Level Jabatan' pada data piloting).
const JOB_BANDS = [['Pelaksana', 0, 10], ['Supervisor/Junior Manager', 10, 13], ['Manager', 13, 15], ['Senior Manager ke atas', 15, 100]];
const yearsSince = (d, now) => (now - new Date(d)) / (365.25 * 864e5);
const band = (bands, v) => bands.find(([, a, b]) => v >= a && v < b)?.[0] ?? '-';

/** Pegawai yang persetujuan terakhirnya ditarik — dikecualikan dari semua agregat. */
const withdrawnIds = () => new Set(db.all('SELECT c.user_id FROM consents c JOIN (SELECT user_id, max(id) id FROM consents GROUP BY user_id) l ON l.id=c.id WHERE c.withdrawn_at IS NOT NULL').map((r) => r.user_id));
/** Hitung aktivitas per kelompok, hanya untuk kelompok dengan ≥ n pegawai unik (mis. "Konseling: 2" di unit kecil dapat dikenali). */
function countSafe(rows, key, minN) {
  const m = new Map();
  for (const r of rows) { const k = r[key]; if (!k) continue; if (!m.has(k)) m.set(k, { c: 0, u: new Set() }); const g = m.get(k); g.c++; g.u.add(r.user_id); }
  return Object.fromEntries([...m].filter(([, g]) => g.u.size >= minN).map(([k, g]) => [k, g.c]));
}

/**
 * Populasi dalam cakupan. Pegawai yang menarik persetujuan dikecualikan dari agregat.
 * scope: { unitPath?, roId? }
 */
function population(scope) {
  const where = ['u.is_active=1', 'u.unit_id IS NOT NULL'];
  const args = [];
  if (scope.unitPath) { where.push('un.path LIKE ?'); args.push(scope.unitPath + '%'); }
  if (scope.roId) { where.push('u.ro_id=?'); args.push(scope.roId); }
  const withdrawn = withdrawnIds();
  return db.all(`SELECT u.id, u.unit_id, u.ro_id, u.gender, u.birth_date, u.join_date, u.employment_type, u.job_grade, un.path, un.type unit_type
    FROM users u JOIN units un ON un.id=u.unit_id WHERE ${where.join(' AND ')}`, ...args).filter((u) => !withdrawn.has(u.id));
}

/** Satu hasil per pegawai per periode = hasil terakhir dalam periode tersebut (BR-18). */
// Cache hasil-terakhir-per-periode; otomatis tidak berlaku begitu ada assessment baru/terhapus (tanda tangan data berubah).
let latestCache = { sig: null, rows: null };
function allLatestRows() {
  const sig = Object.values(db.get("SELECT count(*) c, coalesce(max(id),0) m, coalesce(max(submitted_at),'') t FROM assessments WHERE status='SUBMITTED'")).join('|');
  if (latestCache.sig !== sig) {
    latestCache = { sig, rows: db.all(`WITH x AS (SELECT a.id, a.user_id, a.period_code, ROW_NUMBER() OVER (PARTITION BY a.user_id, a.period_code ORDER BY a.submitted_at DESC) rn
      FROM assessments a WHERE a.status='SUBMITTED')
      SELECT x.id, x.user_id, x.period_code, 'D' kind, s.dimension, s.score, s.category FROM x JOIN scores s ON s.assessment_id=x.id WHERE x.rn=1
      UNION ALL SELECT x.id, x.user_id, x.period_code, 'F' kind, f.facet, f.score, f.category FROM x JOIN facet_scores f ON f.assessment_id=x.id WHERE x.rn=1`) };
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
    if (!out.has(k)) out.set(k, { user_id: r.user_id, period: r.period_code, dims: {}, facets: {} });
    out.get(k)[r.kind === 'F' ? 'facets' : 'dims'][r.dimension] = { score: r.score, category: r.category };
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
  // Subdimensi (instrumen hasil piloting) termasuk konteks kerja; hanya dihitung dari responden yang memilikinya.
  const facets = {};
  for (const f of R.FACET_CODES) {
    const vals = results.map((r) => r.facets?.[f]).filter(Boolean);
    if (vals.length < params.num('anonymity_min_n')) continue; // subset (mis. pengisi mini) terlalu kecil → tidak ditampilkan
    const dist = { BAIK: 0, PENGUATAN: 0, DUKUNGAN: 0 }; vals.forEach((v) => dist[v.category]++);
    facets[f] = { n: vals.length, avg: Math.round((vals.reduce((a, v) => a + v.score, 0) / vals.length) * 10) / 10,
      pct: Object.fromEntries(Object.entries(dist).map(([k, c]) => [k, Math.round((c / vals.length) * 1000) / 10])) };
  }
  const avgs = Object.values(dims).map((d) => d.avg);
  return { n, dims, facets, overall: avgs.length ? Math.round((avgs.reduce((a, b) => a + b, 0) / avgs.length) * 10) / 10 : null };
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
  } else if (groupBy === 'uko') {
    // Setiap unit kerja operasional (pegawai langsung di unit tsb.) — untuk kuadran & rincian UKO
    const list = rootUnit ? db.all('SELECT * FROM units WHERE path LIKE ? ORDER BY path', rootUnit.path + '%') : db.all("SELECT * FROM units WHERE type IN ('KC','KCP','KK','UNIT') ORDER BY path");
    groups = list.map((c) => ({ id: c.id, name: c.name, test: (u) => u.unit_id === c.id }));
  } else if (groupBy === 'jabatan') {
    groups = JOB_BANDS.map(([id]) => ({ id, name: id, test: (u) => u.job_grade != null && band(JOB_BANDS, u.job_grade) === id }));
  } else if (groupBy === 'employment') {
    groups = [...new Set(pop.map((u) => u.employment_type))].map((id) => ({ id, name: id, test: (u) => u.employment_type === id }));
  }
  const rows = groups.map((g) => {
    const rs = results.filter((r) => g.test(byUser.get(r.user_id)));
    const s = summarize(rs);
    return { id: g.id, name: g.name, n: s.n, population: pop.filter(g.test).length, overall: s.overall,
      dims: Object.fromEntries(Object.entries(s.dims).map(([d, v]) => [d, { avg: v.avg, dukungan: v.pct.DUKUNGAN }])),
      facets: Object.fromEntries(Object.entries(s.facets).map(([f, v]) => [f, { avg: v.avg, dukungan: v.pct.DUKUNGAN }])) };
  }).filter((r) => r.population > 0);
  return R.suppress(rows, params.num('anonymity_min_n'), { total: results.length });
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
    const first = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1); // lewat Date agar akhir bulan tidak menjadi "32/12"
    const label = `${first.getDate()}/${first.getMonth() + 1}`;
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
  const minN = params.num('anonymity_min_n');
  const participants = new Set(rows.map((r) => r.user_id)).size;
  if (participants < minN) return { suppressed: true, participants: null, rate: null, byActivity: {}, byDimension: {}, topPrograms: [] };
  const byAct = countSafe(rows, 'activity', minN), byProg = countSafe(rows, 'program', minN), byDim = countSafe(rows, 'dimension', minN);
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
    ...base, suppressed: false, n: s.n, responseRate: Math.round((s.n / pop.length) * 1000) / 10, overall: s.overall, dims: s.dims, facets: s.facets, trend, alerts,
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
    WHERE p.created_at >= ? AND p.created_at <= ?`, new Date(`${from}T00:00:00`).toISOString(), new Date(`${to}T23:59:59.999`).toISOString()).filter((r) => set.has(r.user_id));
  const participants = new Set(rows.map((r) => r.user_id)).size;
  const byDim = countSafe(rows, 'dimension', minN); const byProg = countSafe(rows, 'program', minN);
  const participation = participants < minN ? { suppressed: true, participants: null, activities: null } : { participants, activities: rows.length, rate: Math.round((participants / pop.length) * 1000) / 10,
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
  const withdrawn = withdrawnIds();
  const rows = db.all('SELECT user_id, answers FROM survey_responses WHERE survey_id=?', survey.id).filter((r) => !withdrawn.has(r.user_id)).map((r) => JSON.parse(r.answers));
  const n = rows.length;
  if (n < minN) return { n: null, minN, suppressed: true, questions: [] };
  const questions = survey.questions.map((q) => {
    const vals = rows.map((a) => a[q.id]).filter((v) => v !== undefined && v !== null && v !== '');
    // Pertanyaan opsional bisa dijawab lebih sedikit orang daripada total responden → disupresi per pertanyaan.
    if (q.type !== 'TEKS' && vals.length < minN) return { ...q, answered: null, suppressed: true };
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

/**
 * Umpan balik kegiatan per program (BR-14), anonim. Penilaian & komentar hanya tampil bila penilai ≥ n minimal
 * (komentar dari 1–2 orang mudah dikenali); pegawai yang menarik persetujuan dikecualikan.
 */
function feedbackSummary({ roId = null, since = null } = {}) {
  const minN = params.num('anonymity_min_n');
  const withdrawn = withdrawnIds();
  const rows = db.all(`SELECT r.user_id, pr.name, e.title, e.start_at, r.feedback_rating, r.feedback_text FROM event_regs r JOIN events e ON e.id=r.event_id LEFT JOIN programs pr ON pr.id=e.program_id
    WHERE r.feedback_rating IS NOT NULL ${roId ? 'AND e.ro_id=?' : ''} ${since ? 'AND e.start_at>=?' : ''} ORDER BY e.start_at DESC`, ...(roId ? [roId] : []), ...(since ? [since] : [])).filter((r) => !withdrawn.has(r.user_id));
  const by = new Map();
  for (const r of rows) {
    const k = r.name || r.title;
    if (!by.has(k)) by.set(k, { program: k, users: new Set(), n: 0, sum: 0, low: 0, last: r.start_at, comments: [] });
    const g = by.get(k); g.users.add(r.user_id); g.n++; g.sum += r.feedback_rating; if (r.feedback_rating <= 2) g.low++; if (r.feedback_text) g.comments.push(r.feedback_text);
  }
  return [...by.values()].map((g) => (g.users.size < minN
    ? { program: g.program, suppressed: true, minN, n: null, avg: null, low: null, last: g.last, comments: [] }
    : { program: g.program, suppressed: false, n: g.n, avg: Math.round((g.sum / g.n) * 100) / 100, low: g.low, last: g.last, comments: [...new Set(g.comments)].slice(0, 12) }));
}

// ---------- Dashboard bercerita (per triwulan) ----------
const availPeriods = () => db.all("SELECT DISTINCT period_code p FROM assessments WHERE status='SUBMITTED'").map((r) => r.p).sort((a, b) => R.periodSortKey(a) - R.periodSortKey(b));
/** Periode assessment yang berlaku pada akhir TW (atau hari ini bila TW berjalan). */
function periodForTw(code) {
  const tw = R.twInfo(code); if (!tw) return null;
  const end = new Date(Math.min(+new Date(tw.end + 'T23:59:59'), +params.now()));
  const want = R.periodOf(end, R.parseMonths(params.str('period_months')));
  const av = availPeriods().filter((p) => R.periodSortKey(p) <= R.periodSortKey(want));
  return av[av.length - 1] || null;
}
/** Daftar TW dari TW berjalan mundur sampai TW assessment pertama. */
function twList(max = 8) {
  const first = db.get("SELECT min(submitted_at) t FROM assessments WHERE status='SUBMITTED'")?.t;
  let code = R.twOf(params.now()); const out = [];
  for (let i = 0; i < max; i++) { const t = R.twInfo(code); out.push(t); if (!first || t.start <= String(first).slice(0, 10)) break; code = R.prevTw(code); }
  return out;
}
/**
 * Paket dashboard bercerita untuk satu cakupan & TW — HANYA agregat (n ≥ minimal, supresi komplementer via groupRows).
 * o: { scope, groupBy, rootUnit, label, tw }
 */
function story(o) {
  const minN = params.num('anonymity_min_n');
  const tws = twList(8);
  // Bawaan: TW tempat assessment terakhir dilakukan. Awal TW berjalan belum punya assessment baru, jadi data Desember
  // tidak boleh tampil sebagai "TW I" (menyesatkan) — TW berjalan tetap dapat dipilih dan diberi keterangan (carried).
  const ownTw = (i) => { while (tws[i + 1] && periodForTw(tws[i + 1].code) === periodForTw(tws[i].code)) i++; return i; };
  const tw = R.twInfo(o.tw) && tws.some((t) => t.code === o.tw) ? R.twInfo(o.tw) : tws[ownTw(0)];
  const period = periodForTw(tw.code);
  const cur = overview({ ...o, period });
  // Pembanding: TW sebelumnya yang memakai periode assessment berbeda
  let prevTw = null; let prevPeriod = null;
  for (let c = R.prevTw(tw.code), i = 0; i < 8; i++, c = R.prevTw(c)) { const pp = periodForTw(c); if (!pp) break; if (pp !== period) { prevTw = R.twInfo(c); prevPeriod = pp; break; } }
  const pop = population(o.scope); const ids = pop.map((u) => u.id);
  const all = latestPerPeriod(ids);
  const sumOf = (p) => { const x = summarize(all.filter((r) => r.period === p)); return x.n < minN ? null : x; };
  const prev = prevPeriod ? sumOf(prevPeriod) : null;
  // Heatmap kelompok jabatan (agregat + supresi) — hanya bila pemanggil berhak melihat rincian demografis.
  const byJabatan = o.withJabatan && !cur.suppressed ? groupRows(pop, all.filter((r) => r.period === period), 'jabatan', o.rootUnit) : null;
  // Tren aspek per TW (6 TW terakhir s.d. TW terpilih)
  const idx = tws.findIndex((t) => t.code === tw.code); const carried = ownTw(idx) !== idx;
  const twTrend = tws.slice(idx, idx + 6).reverse().map((t) => { const p = periodForTw(t.code); const x = p ? sumOf(p) : null;
    return { tw: t.label, code: t.code, period: p, periodLabel: R.periodLabel(p), suppressed: !x, overall: x?.overall ?? null, dims: x ? Object.fromEntries(Object.entries(x.dims).map(([d, v]) => [d, v.avg])) : {}, facets: x ? Object.fromEntries(Object.entries(x.facets).map(([d, v]) => [d, v.avg])) : {} }; });
  // Tren program terpopuler per bulan (6 bulan terakhir, peserta unik; < minN → null)
  const set = new Set(ids); const now = params.now();
  const months = [...Array(6)].map((_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }) }; });
  const since = `${months[0].key}-01`;
  const rows = db.all('SELECT p.user_id, p.created_at, pr.name program, pr.dimension FROM participations p JOIN programs pr ON pr.id=p.program_id WHERE p.created_at >= ?', new Date(`${since}T00:00:00`).toISOString()).filter((r) => set.has(r.user_id))
    .map((r) => ({ ...r, m: R.ymdLocal(new Date(r.created_at)).slice(0, 7) })); // bulan menurut WIB, bukan UTC
  const byProg = new Map();
  for (const r of rows) { if (!byProg.has(r.program)) byProg.set(r.program, { name: r.program, dimension: r.dimension, months: new Map(), users: new Set() }); const g = byProg.get(r.program); g.users.add(r.user_id); if (!g.months.has(r.m)) g.months.set(r.m, new Set()); g.months.get(r.m).add(r.user_id); }
  const programs = [...byProg.values()].filter((g) => g.users.size >= minN).sort((a, b) => b.users.size - a.users.size).slice(0, 6)
    .map((g) => ({ name: g.name, dimension: g.dimension, total: g.users.size, series: months.map((m) => { const n = g.months.get(m.key)?.size || 0; return n >= minN ? n : null; }) })).filter((g) => g.series.some((v) => v != null));
  return { label: o.label, minN, tw, tws, carried, period, periodLabel: R.periodLabel(period), current: cur, byJabatan,
    compare: prev ? { tw: prevTw, period: prevPeriod, periodLabel: R.periodLabel(prevPeriod), overall: prev.overall, n: prev.n, dims: prev.dims, facets: prev.facets } : null,
    eventFunnel: eventFunnel(ids, minN), programImpact: o.withImpact && !cur.suppressed ? programImpact(all.filter((r) => r.period === period), minN) : null,
    twTrend, programTrend: { months: months.map((m) => m.label), programs }, mood: cur.suppressed ? moodWeekly(ids, 12) : moodWeekly(ids, 12),
    cutoffs: { baik: params.num('cutoff_baik'), penguatan: params.num('cutoff_penguatan') } };
}

/** Corong kegiatan 90 hari terakhir (hitungan agregat): mendaftar → hadir → memberi ulasan. Tahap < minN → null. */
function eventFunnel(ids, minN) {
  const set = new Set(ids); const now = params.now(); const since = new Date(+now - 90 * 864e5).toISOString();
  const rows = db.all("SELECT r.user_id, r.status, r.checkin_at, r.feedback_rating FROM event_regs r JOIN events e ON e.id=r.event_id WHERE e.start_at>=? AND e.start_at<=? AND r.status<>'BATAL'", since, now.toISOString()).filter((r) => set.has(r.user_id));
  // Ambang dihitung dari pegawai UNIK: satu orang yang ikut 5 kegiatan tetap satu orang.
  const n = (xs) => (new Set(xs.map((r) => r.user_id)).size >= minN ? xs.length : null);
  if (n(rows) == null) return null;
  return { registered: rows.length, attended: n(rows.filter((r) => r.checkin_at || r.status === 'HADIR')), reviewed: n(rows.filter((r) => r.feedback_rating != null)) };
}

/**
 * Evaluasi program (khusus CTR): rata-rata skor aspek program antara pegawai yang pernah ikut vs belum, pada periode terpilih.
 * Hanya agregat; kedua kelompok wajib ≥ minN (supresi komplementer). Bukan untuk penilaian kinerja.
 */
function programImpact(curRows, minN) {
  const byUser = new Map(curRows.map((r) => [r.user_id, r]));
  const progs = new Map();
  for (const r of db.all('SELECT DISTINCT p.user_id, pr.id, pr.name, pr.dimension FROM participations p JOIN programs pr ON pr.id=p.program_id WHERE pr.dimension IS NOT NULL')) {
    if (!byUser.has(r.user_id)) continue;
    if (!progs.has(r.id)) progs.set(r.id, { name: r.name, dimension: r.dimension, users: new Set() });
    progs.get(r.id).users.add(r.user_id);
  }
  const avg = (list, dim) => { const v = list.map((r) => r.dims[dim]?.score).filter((x) => x != null); return v.length ? { n: v.length, avg: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 } : { n: 0, avg: null }; };
  return [...progs.values()].map((g) => {
    const a = avg([...g.users].map((id) => byUser.get(id)), g.dimension); const b = avg(curRows.filter((r) => !g.users.has(r.user_id)), g.dimension);
    return a.n >= minN && b.n >= minN ? { name: g.name, dimension: g.dimension, participants: a, others: b } : null;
  }).filter(Boolean).sort((x, y) => y.participants.n - x.participants.n).slice(0, 6);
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

module.exports = { groupRows, moodWeekly, participation, activity, programParticipants, surveyResults, feedbackSummary, story, twList, periodForTw, overview, population, latestPerPeriod, summarize, criticalUnits, AGE_BANDS, TENURE_BANDS, JOB_BANDS, band, yearsSince };
