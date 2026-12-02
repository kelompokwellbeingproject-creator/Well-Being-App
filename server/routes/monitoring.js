'use strict';
// API Siklus Monitoring Wellbeing — kewenangan mengikuti matriks CTR → RO/RAO → UKO.
const express = require('express');
const db = require('../db');
const params = require('../lib/params');
const R = require('../lib/rules');
const A = require('../lib/analytics');
const M = require('../lib/monitoring');
const V = require('../lib/validate');
const { has, audit } = require('../lib/auth');
const { notify } = require('../lib/notify');

const router = express.Router();
const iso = () => params.now().toISOString();
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const unitOf = (id) => db.get('SELECT * FROM units WHERE id=?', id);

/** Peran pengguna terhadap sebuah RO: CTR (semua), RO (Admin RO wilayahnya), UKO (pimpinan unit di wilayah tsb). */
function roleFor(user, roId) {
  if (has(user, 'SUPER_ADMIN')) return 'CTR';
  if (has(user, 'ADMIN_RO') && user.ro_id === roId) return 'RO';
  if (has(user, 'ATASAN') && user.leads_unit_id) { const u = unitOf(user.leads_unit_id); if (u && u.id === roId) return 'RO_LEADER'; if (u && u.ro_id === roId) return 'UKO'; }
  return null;
}
const ukoScope = (user) => unitOf(user.leads_unit_id); // unit yang dipimpin (subtree)
const inSubtree = (unitId, root) => { const u = unitOf(unitId); return !!(u && root && u.path.startsWith(root.path)); };

function activeCycle(id) {
  return id ? db.get('SELECT * FROM monitoring_cycles WHERE id=?', id) : db.get("SELECT * FROM monitoring_cycles ORDER BY (status='AKTIF') DESC, id DESC LIMIT 1");
}
function caseRow(cycleId, roId) {
  let c = db.get('SELECT * FROM ro_cases WHERE cycle_id=? AND ro_id=?', cycleId, roId);
  if (!c && db.get("SELECT 1 FROM units WHERE id=? AND type IN ('RO','RAO')", roId)) {
    db.run('INSERT INTO ro_cases(cycle_id, ro_id, updated_at) VALUES(?,?,?)', cycleId, roId, iso());
    c = db.get('SELECT * FROM ro_cases WHERE cycle_id=? AND ro_id=?', cycleId, roId);
  }
  return c;
}
const plansOf = (caseId) => db.all(`SELECT p.*, u.name unit_name, u.type unit_type, x.name updated_by_name FROM action_plans p JOIN units u ON u.id=p.unit_id
  LEFT JOIN users x ON x.id=p.updated_by WHERE p.case_id=? ORDER BY p.due_date IS NULL, p.due_date, p.id`, caseId);
const notesOf = (caseId) => db.all(`SELECT n.*, u.name author, un.name unit_name FROM case_notes n LEFT JOIN users u ON u.id=n.author_id LEFT JOIN units un ON un.id=n.unit_id
  WHERE n.case_id=? ORDER BY n.id`, caseId);

/** Paket data lengkap satu RO dalam satu siklus (dipakai dashboard, laporan, dan cetak). */
function caseBundle(cycle, roId, role, user) {
  const ro = unitOf(roId);
  const c = caseRow(cycle.id, roId);
  const period = db.get("SELECT 1 FROM assessments WHERE period_code=? AND status='SUBMITTED' LIMIT 1", cycle.period_code) ? cycle.period_code : M.latestPeriod();
  const overview = A.overview({ label: ro.name, scope: { roId }, groupBy: 'ukotype', rootUnit: ro, period });
  const table = M.unitTable(ro, period);
  const issues = M.identifyIssues(table);
  let plans = plansOf(c.id);
  let notes = notesOf(c.id);
  if (role === 'UKO') { // pimpinan UKO hanya melihat tindak lanjut & catatan untuk unitnya
    const root = ukoScope(user);
    plans = plans.filter((p) => inSubtree(p.unit_id, root));
    notes = notes.filter((n) => !n.unit_id || inSubtree(n.unit_id, root) || n.author_id === user.id);
  }
  const prevOverall = table.rows.find((r) => r.id === roId)?.prevOverall ?? null;
  const summary = overview.suppressed ? { suppressed: true } : { overall: overview.overall, n: overview.n, population: overview.population, responseRate: overview.responseRate, dims: overview.dims };
  return {
    role, cycle: { ...cycle, tw_plan: JSON.parse(cycle.tw_plan || '[]') }, ro: { id: ro.id, name: ro.name }, case: c, stages: M.STAGES,
    period, periodLabel: R.periodLabel(period), prevPeriodLabel: table.prevPeriod ? R.periodLabel(table.prevPeriod) : null,
    overview, table, issues, ideas: M.recommendIdeas(issues), plans, notes,
    autoConclusion: M.conclusion({ label: ro.name, summary, prevOverall, table, issues, plans, periodLabel: R.periodLabel(period) }),
  };
}

// ---------- Siklus (CTR: menetapkan jadwal & rencana monitoring TW) ----------
router.get('/cycles', (req, res) => {
  if (!has(req.user, 'SUPER_ADMIN') && !has(req.user, 'ADMIN_RO') && !has(req.user, 'ATASAN')) return bad(res, 'Tidak memiliki akses.', 403);
  res.json(db.all('SELECT * FROM monitoring_cycles ORDER BY id DESC').map((c) => ({ ...c, tw_plan: JSON.parse(c.tw_plan || '[]'), periodLabel: R.periodLabel(c.period_code) })));
});
function cycleFields(b) {
  const tw = Array.isArray(b.tw_plan) ? b.tw_plan.slice(0, 12).map((x) => ({ tw: String(x.tw || '').slice(0, 20), date: V.isYmd(x.date) ? x.date : null, activity: String(x.activity || '').slice(0, 200) })).filter((x) => x.tw && x.activity) : [];
  if (!b.title || !V.isYmd(b.start_date) || !V.isYmd(b.end_date) || b.end_date < b.start_date) throw Object.assign(new Error('Judul, tanggal mulai, dan tanggal selesai (setelah mulai) wajib diisi.'), { status: 400 });
  if (!/^\d{4}-[A-Z]{3}$/.test(String(b.period_code || ''))) throw Object.assign(new Error('Periode assessment tidak valid.'), { status: 400 });
  return { title: String(b.title).slice(0, 150), period_code: b.period_code, start_date: b.start_date, end_date: b.end_date, tw_plan: JSON.stringify(tw) };
}
router.post('/cycles', (req, res) => {
  if (!has(req.user, 'SUPER_ADMIN')) return bad(res, 'Hanya CTR yang menetapkan jadwal siklus monitoring.', 403);
  try {
    const f = cycleFields(req.body || {});
    const id = Number(db.tx(() => {
      db.run("UPDATE monitoring_cycles SET status='SELESAI' WHERE status='AKTIF'");
      const r = db.run('INSERT INTO monitoring_cycles(period_code,title,start_date,end_date,tw_plan,status,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)', f.period_code, f.title, f.start_date, f.end_date, f.tw_plan, 'AKTIF', req.user.id, iso());
      for (const ro of db.all("SELECT id FROM units WHERE type IN ('RO','RAO')")) db.run('INSERT INTO ro_cases(cycle_id, ro_id, updated_at) VALUES(?,?,?)', r.lastInsertRowid, ro.id, iso());
      return r.lastInsertRowid;
    }));
    for (const u of db.all("SELECT u.id FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO'"))
      notify(u.id, { type: 'INFO', title: `Siklus monitoring baru: ${f.title}`, body: `Jadwal ${f.start_date} s.d. ${f.end_date}. Mulai koordinasi pengumpulan data di wilayah Anda.`, link: '#/ro/monitoring', key: `cyc:${id}:${u.id}` });
    audit(req, 'CYCLE_CREATE', null, { id, title: f.title });
    res.json({ ok: true, id });
  } catch (e) { if (!e.status) console.error(e); bad(res, e.status ? e.message : 'Terjadi kesalahan pada server.', e.status || 500); }
});
router.put('/cycles/:id', (req, res) => {
  if (!has(req.user, 'SUPER_ADMIN')) return bad(res, 'Hanya CTR.', 403);
  const c = activeCycle(Number(req.params.id)); if (!c) return bad(res, 'Siklus tidak ditemukan.', 404);
  try {
    const f = cycleFields({ ...c, tw_plan: JSON.parse(c.tw_plan), ...req.body });
    const status = ['AKTIF', 'SELESAI'].includes(req.body?.status) ? req.body.status : c.status;
    db.run('UPDATE monitoring_cycles SET title=?, period_code=?, start_date=?, end_date=?, tw_plan=?, status=? WHERE id=?', f.title, f.period_code, f.start_date, f.end_date, f.tw_plan, status, c.id);
    audit(req, 'CYCLE_UPDATE', null, { id: c.id }); res.json({ ok: true });
  } catch (e) { if (!e.status) console.error(e); bad(res, e.status ? e.message : 'Terjadi kesalahan pada server.', e.status || 500); }
});

// ---------- Papan pipeline CTR (konsolidasi seluruh RO) ----------
router.get('/board', (req, res) => {
  if (!has(req.user, 'SUPER_ADMIN')) return bad(res, 'Hanya CTR.', 403);
  const cycle = activeCycle(Number(req.query.cycle) || null); if (!cycle) return res.json({ cycle: null, cases: [], stages: M.STAGES });
  const period = db.get("SELECT 1 FROM assessments WHERE period_code=? AND status='SUBMITTED' LIMIT 1", cycle.period_code) ? cycle.period_code : M.latestPeriod();
  const cases = db.all("SELECT u.id ro_id, u.name ro_name, u.type ro_type FROM units u WHERE u.type IN ('RO','RAO') ORDER BY u.type DESC, u.name").map((ro) => {
    const c = caseRow(cycle.id, ro.ro_id);
    const t = M.unitTable(unitOf(ro.ro_id), period);
    const top = t.rows.find((r) => r.id === ro.ro_id);
    const issues = M.identifyIssues(t);
    const plans = plansOf(c.id);
    const worst = top?.dims ? Object.entries(top.dims).sort((a, b) => b[1].dukungan - a[1].dukungan)[0] : null;
    return { ...c, ro_name: ro.ro_name, ro_type: ro.ro_type, overall: top?.overall ?? null, prevOverall: top?.prevOverall ?? null, rate: top?.rate ?? null, suppressed: !top || top.suppressed || top.hidden,
      worst: worst ? { dimension: worst[0], dukungan: worst[1].dukungan } : null, issues: issues.length, critical: issues.filter((i) => i.kind === 'KRITIS').length,
      plans: plans.length, plansDone: plans.filter((p) => p.status === 'SELESAI').length, progress: plans.length ? Math.round(plans.reduce((s, p) => s + p.progress, 0) / plans.length) : 0 };
  });
  audit(req, 'VIEW_MONITORING_BOARD', null, { cycle: cycle.id });
  res.json({ cycle: { ...cycle, tw_plan: JSON.parse(cycle.tw_plan || '[]') }, period, periodLabel: R.periodLabel(period), stages: M.STAGES, cases, national: A.overview({ label: 'Seluruh BRI', scope: {}, groupBy: 'ro', period }) });
});

// ---------- Kasus per RO ----------
router.get('/case', (req, res) => {
  const cycle = activeCycle(Number(req.query.cycle) || null); if (!cycle) return bad(res, 'Belum ada siklus monitoring. CTR perlu menetapkan jadwal terlebih dahulu.', 404);
  const roId = req.query.ro || (has(req.user, 'ADMIN_RO') ? req.user.ro_id : req.user.leads_unit_id ? unitOf(req.user.leads_unit_id)?.ro_id : null);
  const role = roId ? roleFor(req.user, roId) : null;
  if (!role) return bad(res, 'Anda tidak memiliki akses ke data monitoring wilayah ini.', 403);
  const b = caseBundle(cycle, roId, role === 'RO_LEADER' ? 'RO' : role, req.user);
  if (role === 'UKO' || role === 'RO_LEADER') b.readonly = true;
  audit(req, 'VIEW_MONITORING_CASE', null, { cycle: cycle.id, ro: roId, role });
  res.json(b);
});

// ---------- Jejak audit unduhan laporan (PowerPoint format resmi / cetak PDF) ----------
// File disusun di peramban dari data agregat yang sama dengan halaman laporan; server hanya memeriksa hak akses & mencatat audit.
router.post('/report-export', (req, res) => {
  const b = req.body || {};
  const format = ['PPTX', 'PDF'].includes(b.format) ? b.format : null;
  if (!format) return bad(res, 'Format laporan tidak valid.');
  const cycle = activeCycle(Number(b.cycle) || null); if (!cycle) return bad(res, 'Siklus monitoring tidak ditemukan.', 404);
  if (b.ro === 'NASIONAL') {
    if (!has(req.user, 'SUPER_ADMIN')) return bad(res, 'Hanya CTR.', 403);
  } else {
    const roId = typeof b.ro === 'string' && b.ro.length <= 40 ? b.ro : null;
    const ro = roId ? unitOf(roId) : null;
    if (!ro || !['RO', 'RAO'].includes(ro.type)) return bad(res, 'Wilayah tidak ditemukan.', 404);
    if (!roleFor(req.user, roId)) return bad(res, 'Anda tidak memiliki akses ke laporan wilayah ini.', 403);
  }
  audit(req, 'REPORT_EXPORT', null, { cycle: cycle.id, ro: b.ro, format });
  res.json({ ok: true });
});

const FIELD_ROLE = {
  ro_analysis: 'RO', ro_confirmation: 'RO', ro_conclusion: 'RO',
  ctr_review: 'CTR', ctr_validation: 'CTR', priority: 'CTR', priority_reason: 'CTR', directive: 'CTR', target: 'CTR', standard: 'CTR', evaluation: 'CTR', next_cycle: 'CTR',
};
// Perpindahan tahap sesuai matriks: 1→2 & 2→3 & 4→5 oleh RO; 3→4 & penutupan oleh CTR; CTR boleh mengatur tahap mana pun.
// RO: mengirim ringkasan wilayah langsung dari tahap 1/2 ke 3 (pengumpulan & analisis menyatu di UI), dan 4→5 (laporan).
const STAGE_MOVE = { RO: { 1: [2, 3], 2: [3], 4: [5] } };
router.put('/case/:id', (req, res) => {
  const c = db.get('SELECT * FROM ro_cases WHERE id=?', req.params.id); if (!c) return bad(res, 'Data tidak ditemukan.', 404);
  const role = roleFor(req.user, c.ro_id);
  if (role !== 'RO' && role !== 'CTR') return bad(res, 'Anda tidak berwenang mengubah data ini.', 403);
  const b = req.body || {};
  const sets = {};
  for (const [k, v] of Object.entries(b)) {
    if (!(k in FIELD_ROLE)) continue;
    if (FIELD_ROLE[k] !== role) return bad(res, `Kolom "${k}" hanya dapat diisi oleh ${FIELD_ROLE[k] === 'CTR' ? 'CTR' : 'Admin RO'}.`, 403);
    if (k === 'priority') sets[k] = v ? 1 : 0;
    else if (k === 'ro_confirmation') { if (!['BELUM', 'DIKONFIRMASI', 'PERLU_REVISI'].includes(v)) return bad(res, 'Status konfirmasi tidak valid.'); sets[k] = v; }
    else if (k === 'ctr_validation') { if (!['BELUM', 'VALID', 'PERLU_REVISI'].includes(v)) return bad(res, 'Status validasi tidak valid.'); sets[k] = v; }
    else sets[k] = String(v ?? '').slice(0, 4000);
  }
  if ('stage' in b) {
    const to = Number(b.stage);
    const ok = role === 'CTR' ? to >= 1 && to <= 6 : (STAGE_MOVE.RO[c.stage] || []).includes(to);
    if (!ok) return bad(res, role === 'RO' ? 'Tahap ini dilanjutkan oleh CTR sesuai matriks kewenangan.' : 'Tahap tidak valid.', 403);
    if (role === 'RO' && to === 3 && !(sets.ro_analysis ?? c.ro_analysis)) return bad(res, 'Isi analisis awal & isu regional sebelum mengirim ke CTR untuk validasi.');
    if (role === 'CTR' && to === 4 && (sets.ctr_validation ?? c.ctr_validation) !== 'VALID') return bad(res, 'Validasi hasil analisis terlebih dahulu sebelum masuk tahap tindak lanjut.');
    sets.stage = to;
    // Mengirim ulang ringkasan = konfirmasi RO; status validasi kembali menunggu tinjauan Pusat.
    if (role === 'RO' && to === 3) { sets.ro_confirmation = 'DIKONFIRMASI'; sets.ctr_validation = 'BELUM'; }
  }
  if (!Object.keys(sets).length) return bad(res, 'Tidak ada perubahan.');
  const cols = Object.keys(sets);
  db.run(`UPDATE ro_cases SET ${cols.map((k) => `${k}=?`).join(', ')}, updated_at=? WHERE id=?`, ...cols.map((k) => sets[k]), iso(), c.id);
  // Notifikasi alur dua arah RO ⇄ CTR
  const ro = unitOf(c.ro_id);
  const ctrs = db.all("SELECT user_id id FROM user_roles WHERE role='SUPER_ADMIN'");
  const ros = db.all("SELECT u.id FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO' WHERE u.ro_id=?", c.ro_id);
  const tell = (list, title, body, link) => list.forEach((u) => notify(u.id, { type: 'INFO', title, body, link, key: `case:${c.id}:${title}:${iso().slice(0, 16)}:${u.id}` }));
  if (sets.stage === 3) tell(ctrs, `Analisis ${ro.name} siap divalidasi`, 'RO telah mengirim analisis awal & isu regional.', `#/ctr/monitoring?ro=${c.ro_id}`);
  if (sets.stage === 5) tell(ctrs, `Laporan tindak lanjut ${ro.name}`, 'RO melaporkan progres action plan untuk dievaluasi.', `#/ctr/monitoring?ro=${c.ro_id}`);
  if (sets.ctr_validation && sets.ctr_validation !== 'BELUM') tell(ros, `Hasil validasi CTR: ${sets.ctr_validation === 'VALID' ? 'Valid' : 'Perlu revisi'}`, sets.ctr_review || 'Lihat catatan review CTR.', '#/ro/monitoring');
  if (sets.priority === 1) tell(ros, 'Wilayah Anda masuk perhatian khusus CTR', sets.priority_reason || '', '#/ro/monitoring');
  if (sets.stage === 4 && role === 'CTR') tell(ros, 'Arahan intervensi dari CTR', 'Susun dan jalankan action plan regional.', '#/ro/monitoring?tab=4');
  if (sets.stage === 6) tell(ros, 'Evaluasi siklus selesai', 'CTR telah memberikan evaluasi dan rekomendasi next cycle.', '#/ro/monitoring?tab=5');
  audit(req, 'CASE_UPDATE', null, { case: c.id, ro: c.ro_id, fields: cols });
  res.json({ ok: true });
});

// ---------- Action plan (RO menyusun; UKO melaksanakan & melapor) ----------
const PLAN_STATUS = ['RENCANA', 'BERJALAN', 'SELESAI', 'TERKENDALA'];
router.post('/case/:id/plans', (req, res) => {
  const c = db.get('SELECT * FROM ro_cases WHERE id=?', req.params.id); if (!c) return bad(res, 'Data tidak ditemukan.', 404);
  const role = roleFor(req.user, c.ro_id);
  if (role !== 'RO' && role !== 'CTR') return bad(res, 'Action plan disusun oleh Admin RO.', 403);
  const b = req.body || {};
  const unit = unitOf(b.unit_id);
  if (!unit || unit.ro_id !== c.ro_id) return bad(res, 'Pilih unit (RO/KC/KCP/Kantor Kas/BRI Unit) di wilayah ini.');
  if (!String(b.title || '').trim()) return bad(res, 'Judul action plan wajib diisi.');
  if (b.dimension && ![...R.DIMENSIONS, 'PARTISIPASI'].includes(b.dimension)) return bad(res, 'Aspek tidak valid.');
  if (b.due_date && !V.isYmd(b.due_date)) return bad(res, 'Tanggal target tidak valid.');
  if (b.program_code && !db.get('SELECT 1 FROM programs WHERE code=?', b.program_code)) return bad(res, 'Program tidak dikenal.');
  const r = db.run('INSERT INTO action_plans(case_id,unit_id,dimension,title,program_code,target_metric,due_date,status,progress,updated_by,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    c.id, unit.id, b.dimension || null, String(b.title).slice(0, 200), b.program_code || null, String(b.target_metric || '').slice(0, 200), b.due_date || null, 'RENCANA', 0, req.user.id, iso());
  // Pimpinan UKO terkait diberi tahu untuk implementasi
  for (const l of db.all('SELECT u.id FROM users u JOIN units x ON x.id=u.leads_unit_id WHERE ? LIKE x.path || \'%\' AND x.ro_id=? AND x.id != x.ro_id', unit.path, c.ro_id))
    notify(l.id, { type: 'INFO', title: `Action plan untuk ${unit.name}`, body: String(b.title).slice(0, 140), link: '#/unit/followup', key: `plan:${r.lastInsertRowid}:${l.id}` });
  audit(req, 'PLAN_CREATE', null, { case: c.id, plan: Number(r.lastInsertRowid), unit: unit.id });
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});
router.put('/plans/:id', (req, res) => {
  const p = db.get('SELECT p.*, c.ro_id FROM action_plans p JOIN ro_cases c ON c.id=p.case_id WHERE p.id=?', req.params.id); if (!p) return bad(res, 'Action plan tidak ditemukan.', 404);
  const role = roleFor(req.user, p.ro_id);
  const b = req.body || {};
  if (role === 'UKO') {
    if (!inSubtree(p.unit_id, ukoScope(req.user))) return bad(res, 'Action plan ini bukan untuk unit Anda.', 403);
    const extra = Object.keys(b).filter((k) => !['status', 'progress', 'report', 'benefit'].includes(k));
    if (extra.length) return bad(res, 'Pimpinan UKO hanya dapat memperbarui status, progres, laporan, dan benefit.', 403);
  } else if (role !== 'RO' && role !== 'CTR') return bad(res, 'Anda tidak berwenang.', 403);
  const n = { ...p, ...b };
  if (!PLAN_STATUS.includes(n.status)) return bad(res, 'Status tidak valid.');
  const progress = V.intIn(n.progress, 0, 100); if (progress === null) return bad(res, 'Progres harus 0–100.');
  if (n.due_date && !V.isYmd(n.due_date)) return bad(res, 'Tanggal target tidak valid.');
  db.run('UPDATE action_plans SET title=?, target_metric=?, due_date=?, status=?, progress=?, report=?, benefit=?, updated_by=?, updated_at=? WHERE id=?',
    String(n.title).slice(0, 200), String(n.target_metric || '').slice(0, 200), n.due_date || null, n.status, n.status === 'SELESAI' ? 100 : progress,
    n.report ? String(n.report).slice(0, 2000) : null, n.benefit ? String(n.benefit).slice(0, 2000) : null, req.user.id, iso(), p.id);
  audit(req, 'PLAN_UPDATE', null, { plan: p.id, role, status: n.status });
  res.json({ ok: true });
});
router.delete('/plans/:id', (req, res) => {
  const p = db.get('SELECT p.*, c.ro_id FROM action_plans p JOIN ro_cases c ON c.id=p.case_id WHERE p.id=?', req.params.id); if (!p) return bad(res, 'Action plan tidak ditemukan.', 404);
  const role = roleFor(req.user, p.ro_id); if (role !== 'RO' && role !== 'CTR') return bad(res, 'Anda tidak berwenang.', 403);
  db.run('DELETE FROM action_plans WHERE id=?', p.id); audit(req, 'PLAN_DELETE', null, { plan: p.id }); res.json({ ok: true });
});

// ---------- Catatan dua arah (arahan, konfirmasi, klarifikasi, evidence, laporan) ----------
const NOTE_KINDS = { CTR: ['ARAHAN', 'REVIEW', 'CATATAN'], RO: ['KONFIRMASI', 'LAPORAN', 'CATATAN'], UKO: ['KLARIFIKASI', 'EVIDENCE', 'LAPORAN'] };
router.post('/case/:id/notes', (req, res) => {
  const c = db.get('SELECT * FROM ro_cases WHERE id=?', req.params.id); if (!c) return bad(res, 'Data tidak ditemukan.', 404);
  const role = roleFor(req.user, c.ro_id); if (!role || role === 'RO_LEADER') return bad(res, 'Anda tidak berwenang.', 403);
  const b = req.body || {};
  if (!NOTE_KINDS[role].includes(b.kind)) return bad(res, `Jenis catatan untuk peran Anda: ${NOTE_KINDS[role].join(', ')}.`);
  const body = String(b.body || '').trim(); if (!body) return bad(res, 'Catatan tidak boleh kosong.');
  let unitId = null;
  if (role === 'UKO') unitId = req.user.leads_unit_id;
  else if (b.unit_id) { const u = unitOf(b.unit_id); if (!u || u.ro_id !== c.ro_id) return bad(res, 'Unit tidak valid.'); unitId = u.id; }
  db.run('INSERT INTO case_notes(case_id,author_id,role,kind,unit_id,body,created_at) VALUES(?,?,?,?,?,?,?)', c.id, req.user.id, role, b.kind, unitId, body.slice(0, 2000), iso());
  const target = role === 'CTR' ? db.all("SELECT u.id FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO' WHERE u.ro_id=?", c.ro_id)
    : role === 'RO' ? db.all("SELECT user_id id FROM user_roles WHERE role='SUPER_ADMIN'") : db.all("SELECT u.id FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO' WHERE u.ro_id=?", c.ro_id);
  const link = role === 'RO' ? `#/ctr/monitoring?ro=${c.ro_id}` : '#/ro/monitoring';
  target.forEach((u) => notify(u.id, { type: 'INFO', title: `Catatan ${b.kind.toLowerCase()} baru — ${unitOf(c.ro_id).name}`, body: body.slice(0, 140), link }));
  audit(req, 'CASE_NOTE', null, { case: c.id, kind: b.kind });
  res.json({ ok: true });
});

// ---------- Pengingat pengisian (pengumpulan data) — tanpa membuka identitas siapa yang belum mengisi ----------
router.post('/remind', (req, res) => {
  const unit = unitOf(req.body?.unit_id); if (!unit) return bad(res, 'Unit tidak ditemukan.', 404);
  const role = unit.ro_id === 'KP' ? (has(req.user, 'SUPER_ADMIN') ? 'CTR' : null) : roleFor(req.user, unit.ro_id);
  if (role !== 'RO' && role !== 'CTR' && !(role === 'UKO' && inSubtree(unit.id, ukoScope(req.user)))) return bad(res, 'Anda tidak berwenang untuk unit ini.', 403);
  const period = R.periodOf(params.now(), R.parseMonths(params.str('period_months')));
  const users = db.all(`SELECT u.id FROM users u JOIN units x ON x.id=u.unit_id WHERE x.path LIKE ? AND u.is_active=1
    AND EXISTS (SELECT 1 FROM consents c WHERE c.user_id=u.id AND c.withdrawn_at IS NULL)
    AND NOT EXISTS (SELECT 1 FROM assessments a WHERE a.user_id=u.id AND a.status='SUBMITTED' AND a.period_code=?)`, unit.path + '%', period);
  const noConsent = db.all(`SELECT u.id FROM users u JOIN units x ON x.id=u.unit_id WHERE x.path LIKE ? AND u.is_active=1 AND NOT EXISTS (SELECT 1 FROM consents c WHERE c.user_id=u.id AND c.withdrawn_at IS NULL)`, unit.path + '%');
  let sent = 0;
  for (const u of [...users, ...noConsent]) sent += notify(u.id, { type: 'ASSESSMENT', title: 'Yuk cek kondisi wellbeing-mu 🌱', body: 'Hanya ±3 menit. Hasil individumu rahasia — atasan hanya melihat data gabungan.', link: '#/assessment', key: `remind:${period}:${unit.id}:${u.id}` }) ? 1 : 0;
  audit(req, 'SURVEY_REMINDER', null, { unit: unit.id, sent });
  // Unit kecil (< n minimal): jumlah penerima tidak ditampilkan agar tidak membuka siapa yang belum mengisi.
  const small = db.get('SELECT count(*) c FROM users u JOIN units x ON x.id=u.unit_id WHERE x.path LIKE ? AND u.is_active=1', unit.path + '%').c < params.num('anonymity_min_n');
  res.json({ ok: true, sent: small ? null : sent, message: small ? 'Pengingat telah diproses untuk pegawai yang belum mengisi di unit ini (jumlah tidak ditampilkan karena unit kecil).'
    : sent ? `Pengingat terkirim ke ${sent} pegawai yang belum mengisi (identitas tidak ditampilkan).` : 'Semua pegawai di unit ini sudah mengisi atau sudah mendapat pengingat periode ini.' });
});

// ---------- Tindak lanjut untuk pimpinan UKO ----------
router.get('/my-plans', (req, res) => {
  if (!has(req.user, 'ATASAN') || !req.user.leads_unit_id) return bad(res, 'Khusus pimpinan unit.', 403);
  const root = ukoScope(req.user);
  const cycle = activeCycle(null);
  if (!cycle || root.ro_id === 'KP') return res.json({ cycle: null, plans: [], notes: [], unit: root });
  const c = caseRow(cycle.id, root.ro_id);
  res.json({ cycle: { ...cycle, tw_plan: JSON.parse(cycle.tw_plan || '[]') }, case: { id: c.id, stage: c.stage, directive: c.directive, target: c.target, standard: c.standard }, stages: M.STAGES, unit: root,
    plans: plansOf(c.id).filter((p) => inSubtree(p.unit_id, root)), notes: notesOf(c.id).filter((n) => n.author_id === req.user.id || (n.unit_id && inSubtree(n.unit_id, root))),
    role: root.id === root.ro_id ? 'RO_LEADER' : 'UKO' });
});

module.exports = { router, caseBundle, roleFor };
