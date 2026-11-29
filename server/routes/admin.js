'use strict';
// Admin Regional Office (RHCBP) dan Super Admin sistem (CTR Group).
const express = require('express');
const db = require('../db');
const params = require('../lib/params');
const R = require('../lib/rules');
const A = require('../lib/analytics');
const S = require('../lib/stats');
const jobs = require('../lib/jobs');
const { pseudoId } = require('../lib/security');
const { audit, has, requireRole, ROLE_LABEL } = require('../lib/auth');
const { notify } = require('../lib/notify');

const router = express.Router();
const iso = () => params.now().toISOString();
const SUPER = requireRole('SUPER_ADMIN');
const ADMIN = requireRole('SUPER_ADMIN', 'ADMIN_RO');
const isSuper = (req) => has(req.user, 'SUPER_ADMIN');

// ---------------- Unit (untuk filter) ----------------
router.get('/units', ADMIN, (req, res) => {
  const rows = db.all('SELECT u.*, (SELECT count(*) FROM users x WHERE x.unit_id=u.id) staff FROM units u ORDER BY path');
  res.json(isSuper(req) ? rows : rows.filter((u) => u.ro_id === req.user.ro_id));
});

// ---------------- Kalender / kegiatan ----------------
const scopeRo = (req) => (isSuper(req) ? null : req.user.ro_id);
router.get('/events', ADMIN, (req, res) => {
  const ro = scopeRo(req);
  const rows = db.all(`SELECT e.*, pr.name program_name, c.name community_name, un.name ro_name,
    (SELECT count(*) FROM event_regs r WHERE r.event_id=e.id AND r.status!='BATAL') registered,
    (SELECT count(*) FROM event_regs r WHERE r.event_id=e.id AND r.status='HADIR') attended,
    (SELECT round(avg(feedback_rating),2) FROM event_regs r WHERE r.event_id=e.id) rating
    FROM events e LEFT JOIN programs pr ON pr.id=e.program_id LEFT JOIN communities c ON c.id=e.community_id LEFT JOIN units un ON un.id=e.ro_id
    WHERE e.start_at >= ? ${ro ? 'AND e.ro_id=?' : ''} ORDER BY e.start_at LIMIT 300`, ...[req.query.from || new Date(+params.now() - 45 * 864e5).toISOString(), ...(ro ? [ro] : [])]);
  res.json(rows);
});
function eventFields(req) {
  const b = req.body || {};
  if (!b.title || !b.start_at) throw Object.assign(new Error('Judul dan waktu mulai wajib diisi.'), { status: 400 });
  return {
    title: String(b.title).slice(0, 150), description: String(b.description || '').slice(0, 2000), dimension: R.DIMENSIONS.includes(b.dimension) ? b.dimension : null,
    program_id: b.program_id || null, community_id: b.community_id || null, ro_id: isSuper(req) ? b.ro_id || null : req.user.ro_id,
    start_at: new Date(b.start_at).toISOString(), end_at: b.end_at ? new Date(b.end_at).toISOString() : null,
    location: String(b.location || '').slice(0, 200), mode: ['ONLINE', 'OFFLINE', 'HYBRID'].includes(b.mode) ? b.mode : 'OFFLINE', quota: Number(b.quota) || null,
  };
}
router.post('/events', ADMIN, (req, res) => {
  try {
    const f = eventFields(req);
    const r = db.run('INSERT INTO events(title,description,dimension,program_id,community_id,ro_id,start_at,end_at,location,mode,quota,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
      f.title, f.description, f.dimension, f.program_id, f.community_id, f.ro_id, f.start_at, f.end_at, f.location, f.mode, f.quota, req.user.id, iso());
    audit(req, 'EVENT_CREATE', null, { id: Number(r.lastInsertRowid), title: f.title });
    if (req.body.announce) {
      const targets = f.ro_id ? db.all('SELECT id FROM users WHERE ro_id=? AND is_active=1', f.ro_id) : db.all('SELECT id FROM users WHERE is_active=1 AND unit_id IS NOT NULL');
      for (const t of targets) notify(t.id, { type: 'EVENT', title: `Kegiatan baru: ${f.title}`, body: new Date(f.start_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) + ` · ${f.location}`, link: `#/calendar?event=${r.lastInsertRowid}`, key: `evnew:${r.lastInsertRowid}:${t.id}` });
    }
    res.json({ ok: true, id: Number(r.lastInsertRowid) });
  } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
});
router.put('/events/:id', ADMIN, (req, res) => {
  const e = db.get('SELECT * FROM events WHERE id=?', req.params.id);
  if (!e || (!isSuper(req) && e.ro_id !== req.user.ro_id)) return res.status(404).json({ error: 'Kegiatan tidak ditemukan di wilayah Anda.' });
  try {
    const f = eventFields(req);
    db.run('UPDATE events SET title=?,description=?,dimension=?,program_id=?,community_id=?,ro_id=?,start_at=?,end_at=?,location=?,mode=?,quota=? WHERE id=?',
      f.title, f.description, f.dimension, f.program_id, f.community_id, f.ro_id, f.start_at, f.end_at, f.location, f.mode, f.quota, e.id);
    audit(req, 'EVENT_UPDATE', null, { id: e.id });
    res.json({ ok: true });
  } catch (err) { res.status(err.status || 500).json({ error: err.message }); }
});
router.delete('/events/:id', ADMIN, (req, res) => {
  const e = db.get('SELECT * FROM events WHERE id=?', req.params.id);
  if (!e || (!isSuper(req) && e.ro_id !== req.user.ro_id)) return res.status(404).json({ error: 'Kegiatan tidak ditemukan di wilayah Anda.' });
  for (const r of db.all("SELECT user_id FROM event_regs WHERE event_id=? AND status='TERDAFTAR'", e.id))
    notify(r.user_id, { type: 'EVENT', title: `Dibatalkan: ${e.title}`, body: 'Kegiatan ini dibatalkan oleh penyelenggara.', link: '#/calendar', key: `evdel:${e.id}:${r.user_id}` });
  db.run('DELETE FROM events WHERE id=?', e.id);
  audit(req, 'EVENT_DELETE', null, { id: e.id, title: e.title });
  res.json({ ok: true });
});
// BR-14: umpan balik (anonim) per program — bahan topik BRILiaN Talks berikutnya (REFLECT)
router.get('/feedback', ADMIN, (req, res) => {
  const ro = scopeRo(req);
  const rows = db.all(`SELECT pr.code, pr.name, e.title, e.start_at, r.feedback_rating, r.feedback_text FROM event_regs r JOIN events e ON e.id=r.event_id LEFT JOIN programs pr ON pr.id=e.program_id
    WHERE r.feedback_rating IS NOT NULL ${ro ? 'AND e.ro_id=?' : ''} ORDER BY e.start_at DESC LIMIT 500`, ...(ro ? [ro] : []));
  const byProg = {};
  for (const r of rows) { const k = r.name || r.title; byProg[k] ||= { program: k, n: 0, sum: 0, comments: [] }; byProg[k].n++; byProg[k].sum += r.feedback_rating; if (r.feedback_text) byProg[k].comments.push(r.feedback_text); }
  res.json(Object.values(byProg).map((p) => ({ program: p.program, n: p.n, avg: Math.round((p.sum / p.n) * 100) / 100, comments: [...new Set(p.comments)].slice(0, 12) })));
});

// ---------------- Program & konten ----------------
router.get('/programs', ADMIN, (req, res) => res.json(db.all('SELECT * FROM programs ORDER BY dimension, id').filter((p) => isSuper(req) || !p.ro_id || p.ro_id === req.user.ro_id)));
router.post('/programs', ADMIN, (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name || !R.DIMENSIONS.includes(b.dimension)) return res.status(400).json({ error: 'Kode, nama, dan dimensi wajib diisi.' });
  try {
    db.run('INSERT INTO programs(code,name,dimension,kind,description,provider,recurring,effort,ro_id,action) VALUES(?,?,?,?,?,?,?,?,?,?)', String(b.code).toUpperCase(), b.name, b.dimension, b.kind || 'EVENT',
      b.description || '', b.provider || '', b.recurring ? 1 : 0, Number(b.effort) || 2, isSuper(req) ? b.ro_id || null : req.user.ro_id, b.action || `#/program/${String(b.code).toUpperCase()}`);
    audit(req, 'PROGRAM_CREATE', null, { code: b.code }); res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: 'Kode program sudah digunakan.' }); }
});
router.put('/programs/:id', ADMIN, (req, res) => {
  const p = db.get('SELECT * FROM programs WHERE id=?', req.params.id);
  if (!p || (!isSuper(req) && p.ro_id !== req.user.ro_id)) return res.status(404).json({ error: 'Program nasional hanya dapat diubah CTR.' });
  const b = { ...p, ...req.body };
  db.run('UPDATE programs SET name=?,description=?,provider=?,recurring=?,effort=?,is_active=? WHERE id=?', b.name, b.description, b.provider, b.recurring ? 1 : 0, Number(b.effort) || 2, b.is_active ? 1 : 0, p.id);
  audit(req, 'PROGRAM_UPDATE', null, { code: p.code }); res.json({ ok: true });
});
router.get('/contents', SUPER, (req, res) => res.json(db.all('SELECT * FROM contents ORDER BY published_at DESC')));
router.post('/contents', SUPER, (req, res) => {
  const b = req.body || {};
  if (!b.title || !R.DIMENSIONS.includes(b.dimension)) return res.status(400).json({ error: 'Judul dan dimensi wajib diisi.' });
  const r = db.run('INSERT INTO contents(title,type,dimension,summary,body,media_url,duration_min,career_stage,series,program_code,published_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    b.title, b.type || 'ARTIKEL', b.dimension, b.summary || '', b.body || '', b.media_url || null, Number(b.duration_min) || null, b.career_stage || null, b.series || null, b.program_code || null, iso());
  audit(req, 'CONTENT_CREATE', null, { id: Number(r.lastInsertRowid) }); res.json({ ok: true });
});
router.delete('/contents/:id', SUPER, (req, res) => { db.run('DELETE FROM contents WHERE id=?', req.params.id); audit(req, 'CONTENT_DELETE', null, { id: req.params.id }); res.json({ ok: true }); });

// Siaran informasi (timeline + notifikasi). Admin RO hanya ke wilayahnya.
router.post('/broadcast', ADMIN, (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.body) return res.status(400).json({ error: 'Judul dan isi wajib diisi.' });
  const ro = isSuper(req) ? b.ro_id || null : req.user.ro_id;
  const author = isSuper(req) ? 'Culture Transformation Group' : `HC ${req.user.ro_name}`;
  const pid = db.run('INSERT INTO posts(author,dimension,title,body,image,created_at) VALUES(?,?,?,?,?,?)', author, b.dimension || null, b.title, b.body, b.dimension ? b.dimension.toLowerCase() : 'info', iso()).lastInsertRowid;
  const targets = ro ? db.all('SELECT id FROM users WHERE ro_id=? AND is_active=1', ro) : db.all('SELECT id FROM users WHERE is_active=1');
  let c = 0;
  if (b.notify) for (const t of targets) c += notify(t.id, { type: 'INFO', title: b.title, body: b.body.slice(0, 140), link: b.link || '#/timeline', key: `bc:${pid}:${t.id}` }) ? 1 : 0;
  audit(req, 'BROADCAST', null, { post: Number(pid), ro, recipients: c });
  res.json({ ok: true, recipients: c });
});

// ---------------- Instrumen (menunggu expert judgement) ----------------
router.get('/instruments', SUPER, (req, res) => {
  const ins = db.all('SELECT * FROM instruments ORDER BY id');
  for (const i of ins) {
    i.items = db.all('SELECT * FROM items WHERE instrument_id=? ORDER BY order_no', i.id);
    i.responses = db.get("SELECT count(*) c FROM assessments WHERE instrument_id=? AND status='SUBMITTED'", i.id).c;
  }
  res.json(ins);
});
router.put('/instruments/:id', SUPER, (req, res) => {
  const i = db.get('SELECT * FROM instruments WHERE id=?', req.params.id); if (!i) return res.status(404).json({ error: 'Tidak ditemukan.' });
  const b = { ...i, ...req.body };
  if (!['DRAFT', 'PILOT', 'FINAL'].includes(b.status)) return res.status(400).json({ error: 'Status tidak valid.' });
  db.run('UPDATE instruments SET name=?, version=?, status=?, description=?, is_active=? WHERE id=?', b.name, b.version, b.status, b.description, b.is_active ? 1 : 0, i.id);
  audit(req, 'INSTRUMENT_UPDATE', null, { id: i.id, status: b.status, version: b.version }); res.json({ ok: true });
});
router.put('/items/:id', SUPER, (req, res) => {
  const it = db.get('SELECT * FROM items WHERE id=?', req.params.id); if (!it) return res.status(404).json({ error: 'Tidak ditemukan.' });
  const ins = db.get('SELECT * FROM instruments WHERE id=?', it.instrument_id);
  if (ins.status === 'FINAL') return res.status(409).json({ error: 'Instrumen FINAL terkunci. Buat versi baru untuk mengubah butir agar riwayat tetap valid.' });
  const b = { ...it, ...req.body };
  if (!R.DIMENSIONS.includes(b.dimension)) return res.status(400).json({ error: 'Dimensi tidak valid.' });
  const rf = b.red_flag_threshold === '' || b.red_flag_threshold == null ? null : Math.min(5, Math.max(1, Number(b.red_flag_threshold)));
  db.run('UPDATE items SET text=?, dimension=?, reverse=?, red_flag_threshold=?, is_active=?, order_no=? WHERE id=?', String(b.text).slice(0, 400), b.dimension, b.reverse ? 1 : 0, rf, b.is_active ? 1 : 0, Number(b.order_no) || it.order_no, it.id);
  audit(req, 'ITEM_UPDATE', null, { id: it.id, code: it.code }); res.json({ ok: true });
});
router.post('/instruments/:id/items', SUPER, (req, res) => {
  const ins = db.get('SELECT * FROM instruments WHERE id=?', req.params.id); if (!ins) return res.status(404).json({ error: 'Tidak ditemukan.' });
  if (ins.status === 'FINAL') return res.status(409).json({ error: 'Instrumen FINAL terkunci.' });
  const b = req.body || {};
  if (!b.code || !b.text || !R.DIMENSIONS.includes(b.dimension)) return res.status(400).json({ error: 'Kode, teks, dan dimensi wajib diisi.' });
  const order = db.get('SELECT coalesce(max(order_no),0)+1 n FROM items WHERE instrument_id=?', ins.id).n;
  try { db.run('INSERT INTO items(instrument_id,code,dimension,text,reverse,red_flag_threshold,order_no) VALUES(?,?,?,?,?,?,?)', ins.id, b.code, b.dimension, b.text, b.reverse ? 1 : 0, b.red_flag_threshold || null, order); }
  catch { return res.status(400).json({ error: 'Kode butir sudah ada.' }); }
  audit(req, 'ITEM_CREATE', null, { instrument: ins.code, code: b.code }); res.json({ ok: true });
});

// ---------------- Parameter & peta rekomendasi ----------------
router.get('/params', SUPER, (req, res) => res.json(db.all('SELECT * FROM settings ORDER BY grp, key')));
router.put('/params', SUPER, (req, res) => {
  const changes = req.body || {};
  for (const [k, v] of Object.entries(changes)) {
    const row = db.get('SELECT * FROM settings WHERE key=?', k); if (!row) continue;
    const numeric = /^-?\d+(\.\d+)?$/.test(row.value) && k !== 'period_months';
    if (numeric && (v === '' || isNaN(Number(v)))) return res.status(400).json({ error: `Nilai "${row.label}" harus angka.` });
    if (k === 'period_months' && !R.parseMonths(v).length) return res.status(400).json({ error: 'Bulan periode tidak valid (contoh: 5,10).' });
    if (k === 'demo_date' && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return res.status(400).json({ error: 'Format tanggal simulasi YYYY-MM-DD.' });
    params.set(k, v);
  }
  if (Number(params.num('cutoff_penguatan')) >= Number(params.num('cutoff_baik'))) return res.status(400).json({ error: 'Cut-off Perlu Penguatan harus lebih kecil dari cut-off Baik.' });
  audit(req, 'PARAMS_UPDATE', null, changes); res.json({ ok: true });
});
router.get('/mapping', SUPER, (req, res) => res.json({ map: db.all('SELECT * FROM recommendation_map ORDER BY dimension, category, priority'), programs: db.all('SELECT code,name,dimension FROM programs WHERE is_active=1 ORDER BY dimension') }));
router.put('/mapping', SUPER, (req, res) => {
  const { dimension, category, codes } = req.body || {};
  if (!R.DIMENSIONS.includes(dimension) || !R.CATEGORIES.includes(category) || !Array.isArray(codes)) return res.status(400).json({ error: 'Data tidak valid.' });
  db.tx(() => { db.run('DELETE FROM recommendation_map WHERE dimension=? AND category=?', dimension, category); codes.forEach((c, i) => db.run('INSERT INTO recommendation_map(dimension,category,program_code,priority) VALUES(?,?,?,?)', dimension, category, c, i + 1)); });
  audit(req, 'MAPPING_UPDATE', null, { dimension, category, codes }); res.json({ ok: true });
});

// ---------------- Pengguna & role ----------------
router.get('/users', SUPER, (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  const rows = db.all(`SELECT u.id, u.pn, u.name, u.position, u.employment_type, u.provider_type, u.leads_unit_id, u.is_active, un.name unit_name, ro.name ro_name,
    (SELECT group_concat(role) FROM user_roles WHERE user_id=u.id) roles FROM users u LEFT JOIN units un ON un.id=u.unit_id LEFT JOIN units ro ON ro.id=u.ro_id
    WHERE u.pn LIKE ? OR u.name LIKE ? ORDER BY (SELECT count(*) FROM user_roles WHERE user_id=u.id) DESC, u.name LIMIT 60`, q, q);
  res.json({ users: rows.map((r) => ({ ...r, roles: (r.roles || '').split(',') })), roleLabels: ROLE_LABEL });
});
router.put('/users/:id', SUPER, (req, res) => {
  const u = db.get('SELECT * FROM users WHERE id=?', req.params.id); if (!u) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
  const roles = (req.body?.roles || []).filter((r) => ROLE_LABEL[r]);
  if (!roles.includes('PEKERJA') && !u.provider_type) roles.push('PEKERJA');
  if (u.id === req.user.id && !roles.includes('SUPER_ADMIN')) return res.status(400).json({ error: 'Anda tidak dapat mencabut role Super Admin milik sendiri.' });
  db.tx(() => {
    db.run('DELETE FROM user_roles WHERE user_id=?', u.id);
    for (const r of new Set(roles)) db.run('INSERT INTO user_roles VALUES(?,?)', u.id, r);
    db.run('UPDATE users SET leads_unit_id=?, provider_type=?, is_active=? WHERE id=?', roles.includes('ATASAN') ? req.body.leads_unit_id || null : null,
      roles.includes('PIHAK_KETIGA') ? req.body.provider_type || null : null, req.body.is_active === false ? 0 : 1, u.id);
  });
  if (req.body.is_active === false) db.run('DELETE FROM sessions WHERE user_id=?', u.id);
  audit(req, 'ROLE_UPDATE', u.id, { roles, leads_unit_id: req.body.leads_unit_id, provider_type: req.body.provider_type });
  res.json({ ok: true });
});

// ---------------- Izin akses RHCBP (BR-11) ----------------
router.get('/grants', SUPER, (req, res) => res.json({
  grants: db.all(`SELECT g.*, u.name grantee, u.pn, ro.name ro_name, b.name granted_by_name FROM access_grants g JOIN users u ON u.id=g.grantee_id LEFT JOIN units ro ON ro.id=u.ro_id LEFT JOIN users b ON b.id=g.granted_by ORDER BY g.created_at DESC`),
  candidates: db.all("SELECT u.id, u.name, u.pn, ro.name ro_name FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO' LEFT JOIN units ro ON ro.id=u.ro_id ORDER BY ro.name"),
}));
router.post('/grants', SUPER, (req, res) => {
  const b = req.body || {};
  if (!b.grantee_id || !b.reason || !(Number(b.days) > 0)) return res.status(400).json({ error: 'Penerima, alasan, dan durasi wajib diisi.' });
  const g = db.get('SELECT ro_id FROM users WHERE id=?', b.grantee_id);
  db.run('INSERT INTO access_grants(grantee_id,scope,ro_id,reason,granted_by,created_at,expires_at) VALUES(?,?,?,?,?,?,?)', b.grantee_id, 'RHCBP_DETAIL', g?.ro_id, String(b.reason).slice(0, 300), req.user.id, iso(), new Date(+params.now() + Math.min(Number(b.days), 180) * 864e5).toISOString());
  notify(b.grantee_id, { type: 'INFO', title: 'Izin akses data diberikan CTR', body: `Anda dapat melihat rincian agregat demografis RO selama ${b.days} hari.`, link: '#/ro/dashboard' });
  audit(req, 'GRANT_CREATE', b.grantee_id, { days: b.days, reason: b.reason }); res.json({ ok: true });
});
router.delete('/grants/:id', SUPER, (req, res) => { db.run('UPDATE access_grants SET revoked_at=? WHERE id=?', iso(), req.params.id); audit(req, 'GRANT_REVOKE', null, { id: req.params.id }); res.json({ ok: true }); });

// ---------------- Audit log & hak subjek data ----------------
router.get('/audit', SUPER, (req, res) => {
  const q = `%${req.query.q || ''}%`;
  res.json(db.all(`SELECT a.*, u.name actor_name, t.name target_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id LEFT JOIN users t ON t.id=a.target_user_id
    WHERE a.action LIKE ? OR coalesce(a.actor_pn,'') LIKE ? OR coalesce(u.name,'') LIKE ? ORDER BY a.id DESC LIMIT 300`, q, q, q));
});
router.get('/deletion-requests', SUPER, (req, res) => res.json(db.all('SELECT d.*, u.name, u.pn FROM deletion_requests d JOIN users u ON u.id=d.user_id ORDER BY d.requested_at DESC')));
router.post('/deletion-requests/:id/process', SUPER, (req, res) => {
  const d = db.get('SELECT * FROM deletion_requests WHERE id=?', req.params.id);
  if (!d || d.status !== 'DIAJUKAN') return res.status(400).json({ error: 'Permintaan tidak valid.' });
  db.tx(() => {
    db.run('DELETE FROM assessments WHERE user_id=?', d.user_id); // answers & scores ikut terhapus (CASCADE)
    db.run('DELETE FROM moods WHERE user_id=?', d.user_id);
    db.run('UPDATE referrals SET notes_enc=NULL WHERE user_id=?', d.user_id);
    db.run("UPDATE deletion_requests SET status='DIPROSES', processed_at=?, processed_by=? WHERE id=?", iso(), req.user.id, d.id);
  });
  notify(d.user_id, { type: 'INFO', title: 'Permintaan penghapusan data selesai', body: 'Data assessment dan mood check-in kamu telah dihapus sesuai UU PDP.', link: '#/profile' });
  audit(req, 'DATA_DELETED', d.user_id, { request: d.id });
  res.json({ ok: true });
});

// ---------------- Job / penjadwal ----------------
router.get('/jobs', SUPER, (req, res) => res.json({ runs: db.all('SELECT * FROM job_runs ORDER BY id DESC LIMIT 20'), jobs: Object.keys(jobs.JOBS) }));
router.post('/jobs/run', SUPER, (req, res) => { const r = jobs.runAll(); audit(req, 'JOBS_RUN', null, r); res.json(r); });

// ---------------- Mode piloting / riset ----------------
function researchRows(code, period) {
  const ins = db.get('SELECT * FROM instruments WHERE code=?', code);
  if (!ins) return null;
  const items = db.all('SELECT * FROM items WHERE instrument_id=? ORDER BY order_no', ins.id);
  // Pegawai yang menarik persetujuan dikecualikan.
  const ass = db.all(`SELECT a.id, a.user_id, a.period_code, a.submitted_at, u.gender, u.birth_date, u.join_date, u.ro_id FROM assessments a JOIN users u ON u.id=a.user_id
    WHERE a.instrument_id=? AND a.status='SUBMITTED' ${period ? 'AND a.period_code=?' : ''}
    AND NOT EXISTS (SELECT 1 FROM consents c WHERE c.user_id=u.id AND c.id=(SELECT max(id) FROM consents WHERE user_id=u.id) AND c.withdrawn_at IS NOT NULL)`, ...[ins.id, ...(period ? [period] : [])]);
  const ans = new Map();
  for (const r of db.all(`SELECT an.* FROM answers an JOIN assessments a ON a.id=an.assessment_id WHERE a.instrument_id=? AND a.status='SUBMITTED'`, ins.id)) {
    if (!ans.has(r.assessment_id)) ans.set(r.assessment_id, {});
    ans.get(r.assessment_id)[r.item_id] = r.value;
  }
  return { ins, items, rows: ass.map((a) => ({ ...a, answers: ans.get(a.id) || {} })) };
}
router.get('/research/summary', SUPER, (req, res) => {
  const d = researchRows(req.query.instrument || 'WB-SA30', req.query.period || null);
  if (!d) return res.status(404).json({ error: 'Instrumen tidak ditemukan.' });
  const periods = db.all("SELECT DISTINCT period_code p FROM assessments WHERE instrument_id=? AND status='SUBMITTED'", d.ins.id).map((r) => r.p).sort();
  const dims = R.DIMENSIONS.map((dim) => {
    const its = d.items.filter((i) => i.dimension === dim && i.is_active);
    const matrix = d.rows.map((r) => its.map((i) => (r.answers[i.id] == null ? null : i.reverse ? 6 - r.answers[i.id] : r.answers[i.id]))).filter((row) => row.every((v) => v != null));
    const stats = matrix.length ? S.itemAnalysis(matrix) : [];
    return { dimension: dim, n: matrix.length, k: its.length, alpha: S.r3(S.cronbachAlpha(matrix)),
      items: its.map((i, j) => ({ code: i.code, text: i.text, reverse: !!i.reverse, redFlag: i.red_flag_threshold != null, mean: S.r3(stats[j]?.mean), sd: S.r3(stats[j]?.sd), citc: S.r3(stats[j]?.citc), alphaIfDeleted: S.r3(stats[j]?.alphaIfDeleted) })) };
  });
  audit(req, 'RESEARCH_SUMMARY', null, { instrument: d.ins.code, period: req.query.period || 'ALL' });
  res.json({ instrument: { code: d.ins.code, name: d.ins.name, version: d.ins.version, status: d.ins.status }, periods, n: d.rows.length, dims });
});
router.get('/research/export.csv', SUPER, (req, res) => {
  const d = researchRows(req.query.instrument || 'WB-SA30', req.query.period || null);
  if (!d) return res.status(404).json({ error: 'Instrumen tidak ditemukan.' });
  const now = params.now();
  const head = ['respondent_id', 'period', 'instrument_version', 'gender', 'age_band', 'tenure_band', 'region', ...d.items.map((i) => i.code + (i.reverse ? '_R' : ''))];
  const lines = [head.join(',')];
  for (const r of d.rows) lines.push([pseudoId(r.user_id), r.period_code, d.ins.version, r.gender, A.band(A.AGE_BANDS, A.yearsSince(r.birth_date, now)), A.band(A.TENURE_BANDS, A.yearsSince(r.join_date, now)), r.ro_id === 'KP' ? 'KP' : 'RO', ...d.items.map((i) => r.answers[i.id] ?? '')].join(','));
  audit(req, 'RESEARCH_EXPORT', null, { instrument: d.ins.code, period: req.query.period || 'ALL', rows: d.rows.length });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="riset-${d.ins.code}-${req.query.period || 'semua'}-anonim.csv"`);
  res.send('﻿' + lines.join('\n'));
});

module.exports = router;
