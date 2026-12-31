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
const V = require('../lib/validate');
const { audit, has, requireRole, ROLE_LABEL } = require('../lib/auth');
const { notify } = require('../lib/notify');
const AUD = require('../lib/audience');
const RS = require('../lib/research');
const CM = require('../lib/community');
const CF = require('../lib/community-flow');
const INI = require('../catalog-initiatives');
const I = require('../lib/initiatives');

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
const minN = () => params.num('anonymity_min_n');
const validRo = (id) => !!db.get("SELECT 1 FROM units WHERE id=? AND type IN ('KP','RO','RAO')", String(id));
const scopeRo = (req) => (isSuper(req) ? null : req.user.ro_id);
router.get('/events', ADMIN, (req, res) => {
  const ro = scopeRo(req); const to = V.toIsoOrNull(req.query.to);
  const map = AUD.unitMap();
  // Admin RO: kegiatan wilayahnya (dapat dikelola) + kegiatan nasional CTR yang menjangkau wilayahnya (lihat saja).
  const rows = db.all(`SELECT e.*, pr.name program_name, pr.code program_code, c.name community_name, c.emoji, un.name ro_name, cu.name created_by_name, cu.account_type created_by_type,
    (SELECT count(*) FROM event_regs r WHERE r.event_id=e.id AND r.status!='BATAL') registered,
    (SELECT count(*) FROM event_regs r WHERE r.event_id=e.id AND r.status='HADIR') attended,
    (SELECT CASE WHEN count(feedback_rating) >= ${Number(minN())} THEN round(avg(feedback_rating),2) END FROM event_regs r WHERE r.event_id=e.id) rating
    FROM events e LEFT JOIN programs pr ON pr.id=e.program_id LEFT JOIN communities c ON c.id=e.community_id LEFT JOIN units un ON un.id=e.ro_id LEFT JOIN users cu ON cu.id=e.created_by
    WHERE e.start_at >= ? ${to ? 'AND e.start_at < ?' : ''} ${ro ? 'AND (e.ro_id=? OR e.ro_id IS NULL)' : ''} ORDER BY e.start_at LIMIT 600`, ...[V.toIsoOrNull(req.query.from) || new Date(+params.now() - 45 * 864e5).toISOString(), ...(to ? [to] : []), ...(ro ? [ro] : [])]);
  const regionUnits = ro ? [...map.values()].filter((u) => u.ro_id === ro) : null;
  const out = rows.filter((e) => !ro || e.ro_id === ro || regionUnits.some((u) => R.audienceMatch(e, u, (id) => map.get(id))))
    .map(({ checkin_code, ...e }) => ({ ...e, target: R.parseTarget(e.target), target_label: AUD.targetLabel(e, map), editable: isSuper(req) || e.ro_id === ro, scope: e.ro_id ? 'WILAYAH' : 'NASIONAL',
      created_by_name: e.created_by_type === 'FUNGSIONAL' ? e.created_by_name : null, created_by_type: undefined }));
  res.json(out);
});
// Pilihan target audiens sesuai kewenangan (CTR: seluruh jenis & unit hingga BRI Unit; RO: unit di wilayahnya).
router.get('/event-audience', ADMIN, (req, res) => {
  const ro = scopeRo(req);
  const units = db.all('SELECT id, name, type, path, ro_id, parent_id FROM units ORDER BY path').filter((u) => !ro || u.ro_id === ro);
  const groups = new Set(units.map((u) => R.audienceGroupOf(u.type)));
  res.json({ scope: ro ? { id: ro, name: db.get('SELECT name FROM units WHERE id=?', ro)?.name } : null,
    types: Object.entries(R.AUDIENCE_TYPES).filter(([k]) => groups.has(k)).map(([k, v]) => ({ key: k, label: v.label, count: units.filter((u) => R.audienceGroupOf(u.type) === k).length })),
    units: units.map((u) => ({ id: u.id, name: u.name, type: u.type, group: R.audienceGroupOf(u.type), depth: u.path.split('/').filter(Boolean).length - 1, ro_id: u.ro_id })) });
});
function eventFields(req) {
  const b = req.body || {};
  if (!b.title || !b.start_at) throw Object.assign(new Error('Judul dan waktu mulai wajib diisi.'), { status: 400 });
  const start = V.toIsoOrNull(b.start_at), end = V.toIsoOrNull(b.end_at);
  if (!start) throw Object.assign(new Error('Waktu mulai tidak valid.'), { status: 400 });
  if (end && end < start) throw Object.assign(new Error('Waktu selesai harus setelah waktu mulai.'), { status: 400 });
  if (b.program_id && !db.get('SELECT 1 FROM programs WHERE id=?', b.program_id)) throw Object.assign(new Error('Program tidak ditemukan.'), { status: 400 });
  if (b.community_id && !db.get('SELECT 1 FROM communities WHERE id=?', b.community_id)) throw Object.assign(new Error('Komunitas tidak ditemukan.'), { status: 400 });
  if (isSuper(req) && b.ro_id && !db.get("SELECT 1 FROM units WHERE id=? AND type IN ('RO','RAO')", b.ro_id)) throw Object.assign(new Error('Wilayah tidak valid.'), { status: 400 });
  const quota = b.quota == null || b.quota === '' ? null : V.intIn(b.quota, 1, 100000);
  if (quota === null && !(b.quota == null || b.quota === '')) throw Object.assign(new Error('Kuota harus bilangan bulat 1–100000 atau dikosongkan (tanpa batas).'), { status: 400 });
  return {
    title: String(b.title).slice(0, 150), description: String(b.description || '').slice(0, 2000), dimension: R.DIMENSIONS.includes(b.dimension) ? b.dimension : null,
    program_id: b.program_id || null, community_id: b.community_id || null, ro_id: isSuper(req) ? b.ro_id || null : req.user.ro_id,
    start_at: start, end_at: end, target: AUD.validateTarget(b.target, { isSuper: isSuper(req), roId: req.user.ro_id }),
    location: String(b.location || '').slice(0, 200), mode: ['ONLINE', 'OFFLINE', 'HYBRID'].includes(b.mode) ? b.mode : 'OFFLINE', quota,
  };
}
/** Agenda BRILiaN Talks wajib punya kode kehadiran agar peserta dapat check-in di Talks Center. */
const newTalksCode = () => `TALK${require('node:crypto').randomInt(1000, 10000)}`;
const isTalks = (programId) => !!(programId && db.get("SELECT 1 FROM programs WHERE id=? AND code IN ('TALKS','TALKS-FIN')", programId));
const ensureTalksCode = (id, programId) => { if (isTalks(programId)) db.run("UPDATE events SET checkin_code=coalesce(checkin_code,?), kind=coalesce(kind,'TALKS') WHERE id=?", newTalksCode(), id); };
router.post('/events', ADMIN, (req, res) => {
  try {
    const f = eventFields(req);
    const r = db.run('INSERT INTO events(title,description,dimension,program_id,community_id,ro_id,start_at,end_at,location,mode,quota,target,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      f.title, f.description, f.dimension, f.program_id, f.community_id, f.ro_id, f.start_at, f.end_at, f.location, f.mode, f.quota, f.target, req.user.id, iso());
    ensureTalksCode(Number(r.lastInsertRowid), f.program_id);
    audit(req, 'EVENT_CREATE', null, { id: Number(r.lastInsertRowid), title: f.title, target: f.target });
    let announced = 0;
    if (req.body.announce) {
      const targets = AUD.audienceUsers(f); announced = targets.length;
      for (const t of targets) notify(t.id, { type: 'EVENT', title: `Kegiatan baru: ${f.title}`, body: new Date(f.start_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) + ` · ${f.location}`, link: `#/calendar?event=${r.lastInsertRowid}`, key: `evnew:${r.lastInsertRowid}:${t.id}` });
    }
    res.json({ ok: true, id: Number(r.lastInsertRowid), audience: AUD.audienceUsers(f).length, announced });
  } catch (e) { if (!e.status) console.error(e); res.status(e.status || 500).json({ error: e.status ? e.message : 'Terjadi kesalahan pada server.' }); }
});
router.put('/events/:id', ADMIN, (req, res) => {
  const e = db.get('SELECT * FROM events WHERE id=?', req.params.id);
  if (!e || (!isSuper(req) && e.ro_id !== req.user.ro_id)) return res.status(404).json({ error: 'Kegiatan tidak ditemukan di wilayah Anda.' });
  try {
    const f = eventFields(req);
    db.run('UPDATE events SET title=?,description=?,dimension=?,program_id=?,community_id=?,ro_id=?,start_at=?,end_at=?,location=?,mode=?,quota=?,target=? WHERE id=?',
      f.title, f.description, f.dimension, f.program_id, f.community_id, f.ro_id, f.start_at, f.end_at, f.location, f.mode, f.quota, f.target, e.id);
    ensureTalksCode(e.id, f.program_id);
    // Jadwal/lokasi berubah → peserta terdaftar diberi tahu agar tidak datang di waktu/tempat yang salah.
    if ((f.start_at !== e.start_at || (f.location || '') !== (e.location || '')) && new Date(f.start_at) > params.now())
      for (const r of db.all("SELECT user_id FROM event_regs WHERE event_id=? AND status='TERDAFTAR'", e.id))
        notify(r.user_id, { type: 'EVENT', title: `Perubahan jadwal: ${f.title}`, body: `Kini ${new Date(f.start_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} · ${f.location || 'lokasi menyusul'}`, link: `#/calendar?event=${e.id}`, key: `evchg:${e.id}:${f.start_at}:${f.location}:${r.user_id}` });
    audit(req, 'EVENT_UPDATE', null, { id: e.id, target: f.target });
    res.json({ ok: true });
  } catch (err) { if (!err.status) console.error(err); res.status(err.status || 500).json({ error: err.status ? err.message : 'Terjadi kesalahan pada server.' }); }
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
  for (const r of rows) { const k = r.name || r.title; byProg[k] ||= { program: k, dimension: null, n: 0, sum: 0, low: 0, last: r.start_at, comments: [] }; byProg[k].n++; byProg[k].sum += r.feedback_rating; if (r.feedback_rating <= 2) byProg[k].low++; if (r.feedback_text) byProg[k].comments.push(r.feedback_text); }
  // Umpan balik dijanjikan anonim: nilai & komentar baru tampil bila penilai ≥ batas anonimitas.
  res.json(Object.values(byProg).map((p) => (p.n < minN() ? { program: p.program, n: null, suppressed: true, avg: null, low: null, last: p.last, comments: [], minN: minN() }
    : { program: p.program, n: p.n, avg: Math.round((p.sum / p.n) * 100) / 100, low: p.low, last: p.last, comments: [...new Set(p.comments)].slice(0, 12) })));
});

// ---------------- Program & konten ----------------
const W = require('../lib/wellbeing');
const canManage = (req, p) => isSuper(req) || (p.ro_id && p.ro_id === req.user.ro_id);
router.get('/programs', ADMIN, (req, res) => {
  // Jumlah peserta = agregat lewat analytics.js (pegawai yang menarik consent dikecualikan; < n minimal disembunyikan).
  const ro = isSuper(req) ? null : req.user.ro_id;
  const count = A.programParticipants(ro ? { roId: ro } : {}); const amap = AUD.unitMap();
  const rows = db.all(`SELECT * FROM programs ORDER BY dimension, featured DESC, ${W.PROGRAM_ORDER}`)
    .filter((p) => !ro || !p.ro_id || p.ro_id === ro)
    .map((p) => ({ ...p, participants: count(p.id), editable: canManage(req, p), config: PC.parseConfig(p.config), target: R.parseTarget(p.target), target_label: AUD.targetLabel(p, amap) }));
  res.json(rows);
});
// Atur urutan tampil program dalam satu aspek (naik/turun). CTR: semua program; Admin RO: program wilayahnya.
router.post('/programs/:id/move', ADMIN, (req, res) => {
  const p = db.get('SELECT * FROM programs WHERE id=?', req.params.id);
  if (!p || !canManage(req, p)) return res.status(404).json({ error: 'Program nasional hanya dapat diatur CTR.' });
  const dir = Number(req.body?.dir); if (![-1, 1].includes(dir)) return res.status(400).json({ error: 'Arah tidak valid.' });
  const all = db.all(`SELECT * FROM programs WHERE dimension=? ORDER BY featured DESC, ${W.PROGRAM_ORDER}`, p.dimension);
  db.tx(() => all.forEach((x, i) => db.run('UPDATE programs SET sort_order=? WHERE id=?', (i + 1) * 10, x.id)));
  const list = db.all(`SELECT * FROM programs WHERE dimension=? AND featured=? ORDER BY ${W.PROGRAM_ORDER}`, p.dimension, p.featured).filter((x) => canManage(req, x));
  const i = list.findIndex((x) => x.id === p.id); const j = i + dir;
  if (j < 0 || j >= list.length) return res.json({ ok: true, moved: false });
  db.tx(() => { db.run('UPDATE programs SET sort_order=? WHERE id=?', list[j].sort_order, p.id); db.run('UPDATE programs SET sort_order=? WHERE id=?', list[i].sort_order, list[j].id); });
  audit(req, 'PROGRAM_REORDER', null, { code: p.code, dir }); res.json({ ok: true, moved: true });
});
router.put('/programs/:id/feature', ADMIN, (req, res) => {
  const p = db.get('SELECT * FROM programs WHERE id=?', req.params.id);
  if (!p || !canManage(req, p)) return res.status(404).json({ error: 'Program nasional hanya dapat diatur CTR.' });
  db.run('UPDATE programs SET featured=? WHERE id=?', req.body?.featured ? 1 : 0, p.id);
  audit(req, 'PROGRAM_FEATURE', null, { code: p.code, featured: !!req.body?.featured }); res.json({ ok: true });
});
// Program Builder: field umum + target audiens + periode + status + susunan blok halaman (config).
const PC = require('../lib/program-config');
const PKINDS = ['EVENT', 'CHALLENGE', 'EDUKASI', 'KOMUNITAS', 'BOOKING', 'INFO', 'PENGINGAT'];
function programFields(req, p = null) {
  const b = { ...(p || {}), ...(req.body || {}) };
  const err = (m) => Object.assign(new Error(m), { status: 400 });
  if (!String(b.name || '').trim()) throw err('Nama program wajib diisi.');
  if (!p && !R.DIMENSIONS.includes(b.dimension)) throw err('Pilih aspek wellbeing.');
  const sd = b.start_date || null; const ed = b.end_date || null;
  if ((sd && !V.isYmd(sd)) || (ed && !V.isYmd(ed))) throw err('Tanggal periode tidak valid.');
  if (sd && ed && ed < sd) throw err('Tanggal selesai harus setelah tanggal mulai.');
  const has = (k) => req.body && k in req.body;
  return {
    name: String(b.name).trim().slice(0, 120), description: String(b.description || '').slice(0, 1000), provider: String(b.provider || '').slice(0, 120),
    recurring: b.recurring ? 1 : 0, effort: V.intIn(b.effort, 1, 3) || 2, is_active: b.is_active === undefined ? 1 : b.is_active ? 1 : 0,
    kind: PKINDS.includes(b.kind) ? b.kind : p?.kind || 'EVENT', status: ['DRAF', 'TERBIT'].includes(b.status) ? b.status : p?.status || 'TERBIT',
    start_date: sd, end_date: ed,
    target: has('target') ? AUD.validateTarget(b.target, { isSuper: isSuper(req), roId: req.user.ro_id }) : p?.target ?? null,
    config: has('config') ? PC.validateConfig(b.config) : p?.config ?? null,
  };
}
const sendErr = (res, e) => { if (!e.status) console.error(e); res.status(e.status || 500).json({ error: e.status ? e.message : 'Terjadi kesalahan pada server.' }); };
router.post('/programs', ADMIN, (req, res) => {
  const b = req.body || {};
  if (!/^[A-Za-z0-9-]{2,20}$/.test(String(b.code || ''))) return res.status(400).json({ error: 'Kode program hanya huruf, angka, dan tanda minus (2–20 karakter).' });
  if (b.action && !V.safeLink(b.action)) return res.status(400).json({ error: 'Tautan aksi harus diawali #/ (halaman aplikasi) atau https://.' });
  if (isSuper(req) && b.ro_id && !validRo(b.ro_id)) return res.status(400).json({ error: 'Wilayah tidak valid.' });
  try {
    const f = programFields(req); const code = String(b.code).toUpperCase();
    if (db.get('SELECT 1 FROM programs WHERE code=?', code)) return res.status(400).json({ error: 'Kode program sudah digunakan.' });
    const max = db.get('SELECT coalesce(max(COALESCE(sort_order, effort * 1000 + id)), 0) m FROM programs WHERE dimension=?', b.dimension).m; // program baru tampil paling akhir
    db.run(`INSERT INTO programs(code,name,dimension,kind,description,provider,recurring,effort,ro_id,action,is_active,status,start_date,end_date,target,config,sort_order)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, code, f.name, b.dimension, f.kind, f.description, f.provider, f.recurring, f.effort, isSuper(req) ? b.ro_id || null : req.user.ro_id,
      V.safeLink(b.action, `#/program/${code}`), f.is_active, f.status, f.start_date, f.end_date, f.target, f.config, max + 10);
    audit(req, 'PROGRAM_CREATE', null, { code, status: f.status }); res.json({ ok: true, code });
  } catch (e) { sendErr(res, e); }
});
router.put('/programs/:id', ADMIN, (req, res) => {
  const p = db.get('SELECT * FROM programs WHERE id=?', req.params.id);
  if (!p || !canManage(req, p)) return res.status(404).json({ error: 'Program nasional hanya dapat diubah CTR.' });
  try {
    const f = programFields(req, p);
    db.run('UPDATE programs SET name=?,description=?,provider=?,recurring=?,effort=?,is_active=?,kind=?,status=?,start_date=?,end_date=?,target=?,config=? WHERE id=?',
      f.name, f.description, f.provider, f.recurring, f.effort, f.is_active, f.kind, f.status, f.start_date, f.end_date, f.target, f.config, p.id);
    audit(req, 'PROGRAM_UPDATE', null, { code: p.code, status: f.status }); res.json({ ok: true });
  } catch (e) { sendErr(res, e); }
});
router.get('/contents', SUPER, (req, res) => res.json(db.all('SELECT * FROM contents ORDER BY published_at DESC')));
router.post('/contents', SUPER, (req, res) => {
  const b = req.body || {};
  if (!b.title || !R.DIMENSIONS.includes(b.dimension)) return res.status(400).json({ error: 'Judul dan dimensi wajib diisi.' });
  if (b.media_url && !V.safeLink(b.media_url)) return res.status(400).json({ error: 'URL media harus https://.' });
  const TYPES = ['ARTIKEL', 'VIDEO', 'AUDIO', 'PODCAST'];
  const r = db.run('INSERT INTO contents(title,type,dimension,summary,body,media_url,duration_min,career_stage,series,program_code,published_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    String(b.title).slice(0, 200), TYPES.includes(b.type) ? b.type : 'ARTIKEL', b.dimension, String(b.summary || '').slice(0, 500), String(b.body || '').slice(0, 20000), V.safeLink(b.media_url), V.intIn(b.duration_min, 1, 600), ['EARLY', 'MID', 'PRE'].includes(b.career_stage) ? b.career_stage : null, b.series || null, b.program_code || null, iso());
  audit(req, 'CONTENT_CREATE', null, { id: Number(r.lastInsertRowid) }); res.json({ ok: true });
});
router.delete('/contents/:id', SUPER, (req, res) => { db.run('DELETE FROM contents WHERE id=?', req.params.id); audit(req, 'CONTENT_DELETE', null, { id: req.params.id }); res.json({ ok: true }); });

// Siaran informasi (timeline + notifikasi). Admin RO hanya ke wilayahnya.
router.post('/broadcast', ADMIN, (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.body) return res.status(400).json({ error: 'Judul dan isi wajib diisi.' });
  if (b.link && !V.safeLink(b.link)) return res.status(400).json({ error: 'Tautan harus diawali #/ (halaman aplikasi) atau https://.' });
  if (b.dimension && !R.DIMENSIONS.includes(b.dimension)) return res.status(400).json({ error: 'Aspek tidak valid.' });
  if (isSuper(req) && b.ro_id && !validRo(b.ro_id)) return res.status(400).json({ error: 'Wilayah tidak valid.' });
  b.title = String(b.title).slice(0, 120); b.body = String(b.body).slice(0, 1000);
  const ro = isSuper(req) ? b.ro_id || null : req.user.ro_id;
  const author = isSuper(req) ? 'Culture Transformation Group' : `HC ${req.user.ro_name}`;
  const pid = db.run('INSERT INTO posts(author,dimension,title,body,image,created_at,ro_id) VALUES(?,?,?,?,?,?,?)', author, b.dimension || null, b.title, b.body, b.dimension ? b.dimension.toLowerCase() : 'info', iso(), ro).lastInsertRowid;
  const targets = ro ? db.all('SELECT id FROM users WHERE ro_id=? AND is_active=1', ro) : db.all('SELECT id FROM users WHERE is_active=1');
  let c = 0;
  if (b.notify) for (const t of targets) c += notify(t.id, { type: 'INFO', title: b.title, body: b.body.slice(0, 140), link: V.safeLink(b.link, '#/timeline'), key: `bc:${pid}:${t.id}` }) ? 1 : 0;
  audit(req, 'BROADCAST', null, { post: Number(pid), ro, recipients: c });
  res.json({ ok: true, recipients: c });
});

// Riwayat siaran (dari audit BROADCAST + posts). Admin RO hanya melihat siaran wilayahnya.
router.get('/broadcasts', ADMIN, (req, res) => {
  const ro = scopeRo(req);
  const rows = db.all("SELECT a.detail, a.created_at, u.name actor FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id WHERE a.action='BROADCAST' ORDER BY a.id DESC LIMIT 300");
  const out = [];
  for (const r of rows) {
    let d = {}; try { d = JSON.parse(r.detail || '{}') || {}; } catch { /* */ }
    if (ro && d.ro !== ro) continue;
    const p = d.post ? db.get('SELECT title, body, dimension FROM posts WHERE id=?', d.post) : null; if (!p) continue;
    out.push({ title: p.title, body: p.body.slice(0, 200), dimension: p.dimension, at: r.created_at, by: r.actor || '—', target: d.ro ? (db.get('SELECT name FROM units WHERE id=?', d.ro)?.name || d.ro) : 'Seluruh pegawai', recipients: d.recipients ?? 0 });
    if (out.length >= 30) break;
  }
  res.json(out);
});
// Ringkasan menu Program & Kegiatan (angka pada tab).
router.get('/ops/summary', ADMIN, (req, res) => {
  const ro = scopeRo(req); const now = params.now();
  const upcoming = db.get(`SELECT count(*) n FROM events WHERE start_at >= ? AND start_at < ? ${ro ? 'AND ro_id=?' : ''}`, now.toISOString(), new Date(+now + 30 * 864e5).toISOString(), ...(ro ? [ro] : [])).n;
  const programs = db.get(`SELECT count(*) n FROM programs WHERE is_active=1 ${ro ? 'AND (ro_id=? OR ro_id IS NULL)' : ''}`, ...(ro ? [ro] : [])).n;
  const fb = db.get(`SELECT count(*) n, round(avg(r.feedback_rating),2) avg, sum(CASE WHEN r.feedback_rating<=2 THEN 1 ELSE 0 END) low FROM event_regs r JOIN events e ON e.id=r.event_id
    WHERE r.feedback_rating IS NOT NULL AND e.start_at >= ? ${ro ? 'AND e.ro_id=?' : ''}`, new Date(+now - 90 * 864e5).toISOString(), ...(ro ? [ro] : []));
  const communities = db.get('SELECT count(*) n FROM communities WHERE is_active=1').n;
  res.json({ upcoming, programs, communities, feedback: fb.n >= minN() ? { n: fb.n, avg: fb.avg, low: fb.low || 0 } : { n: 0, avg: null, low: 0 } });
});

// ---------------- Komunitas BRILiaN (tautan grup & sosmed) ----------------
// Admin hanya melihat jumlah anggota (agregat), tidak pernah daftar nama anggota.
const COMM_CATS = ['OLAHRAGA', 'SENI', 'SOSIAL', 'KEAGAMAAN', 'HOBI', 'MENTAL', 'FINANSIAL'];
router.get('/communities', ADMIN, (req, res) => {
  const rows = db.all(`SELECT c.*, (SELECT count(*) FROM community_members m WHERE m.community_id=c.id) members,
    (SELECT count(*) FROM messages g WHERE g.community_id=c.id AND g.created_at>=?) msgs30,
    (SELECT count(*) FROM events e WHERE e.community_id=c.id AND e.start_at>=?) upcoming FROM communities c ORDER BY c.is_active DESC, c.dimension, c.name`,
  new Date(+params.now() - 30 * 864e5).toISOString(), iso());
  res.json({ communities: rows.map((c) => ({ ...c, structure: undefined, wall: undefined, links: CM.parseLinks(c.links), rules: c.rules || '', pengurus: CF.structureView(c),
    pending: db.get("SELECT count(*) n FROM community_requests WHERE community_id=? AND status='MENUNGGU'", c.id).n })), platforms: CM.platformList(), categories: COMM_CATS, defaultRules: CM.DEFAULT_RULES, canEdit: isSuper(req), roles: CF.ROLES });
});
function communityInput(b) {
  const str = (v, n) => String(v ?? '').trim().slice(0, n);
  const f = { name: str(b.name, 80), emoji: str(b.emoji, 8) || '🤝', category: str(b.category, 20), dimension: str(b.dimension, 12), description: str(b.description, 300),
    schedule: str(b.schedule, 120) || null, pic: str(b.pic, 120) || null, rules: str(b.rules, 1500) || null, is_active: b.is_active === false || b.is_active === 0 ? 0 : 1 };
  if (f.name.length < 3) throw Object.assign(new Error('Nama komunitas minimal 3 karakter.'), { status: 400 });
  if (!COMM_CATS.includes(f.category)) throw Object.assign(new Error('Kategori tidak dikenal.'), { status: 400 });
  if (!R.DIMENSIONS.includes(f.dimension)) throw Object.assign(new Error('Aspek tidak dikenal.'), { status: 400 });
  f.links = JSON.stringify(CM.validateLinks(b.links));
  return f;
}
router.post('/communities', SUPER, (req, res) => {
  let f; try { f = communityInput(req.body || {}); } catch (err) { return sendErr(res, err); }
  let code = f.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'KOM';
  for (let i = 2; db.get('SELECT 1 FROM communities WHERE code=?', code); i++) code = code.slice(0, 3) + i;
  const r = db.run('INSERT INTO communities(code,name,category,dimension,description,emoji,schedule,pic,rules,links,is_active) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    code, f.name, f.category, f.dimension, f.description, f.emoji, f.schedule, f.pic, f.rules, f.links, f.is_active);
  audit(req, 'COMMUNITY_UPDATE', null, { id: Number(r.lastInsertRowid), name: f.name, op: 'create' });
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});
router.put('/communities/:id', SUPER, (req, res) => {
  const c = db.get('SELECT id FROM communities WHERE id=?', req.params.id); if (!c) return res.status(404).json({ error: 'Komunitas tidak ditemukan.' });
  let f; try { f = communityInput(req.body || {}); } catch (err) { return sendErr(res, err); }
  db.run('UPDATE communities SET name=?,category=?,dimension=?,description=?,emoji=?,schedule=?,pic=?,rules=?,links=?,is_active=? WHERE id=?',
    f.name, f.category, f.dimension, f.description, f.emoji, f.schedule, f.pic, f.rules, f.links, f.is_active, c.id);
  audit(req, 'COMMUNITY_UPDATE', null, { id: c.id, name: f.name, op: 'update' });
  res.json({ ok: true });
});

// Admin divisi (Happy Physic / Happy Social — dipetakan ke Super Admin CTR) menetapkan pengurus & Humas komunitas via PN.
// Riwayat persetujuan tetap tersimpan saat Humas berganti (decided_by di community_requests tidak diubah).
router.get('/communities/:id/structure', SUPER, (req, res) => {
  const c = db.get('SELECT * FROM communities WHERE id=?', req.params.id); if (!c) return res.status(404).json({ error: 'Komunitas tidak ditemukan.' });
  const s = CF.parseStructure(c);
  const users = s.length ? db.all(`SELECT id, pn, name FROM users WHERE id IN (${s.map(() => '?').join(',')})`, ...s.map((x) => x.user_id)) : [];
  const decided = db.get("SELECT count(*) n FROM community_requests WHERE community_id=? AND status IN ('DISETUJUI','DITOLAK')", c.id).n;
  res.json({ structure: s.map((x) => ({ role: x.role, ...users.find((u) => u.id === x.user_id) })).filter((x) => x.pn), roles: CF.ROLES, decided });
});
router.put('/communities/:id/structure', SUPER, (req, res) => {
  const c = db.get('SELECT * FROM communities WHERE id=?', req.params.id); if (!c) return res.status(404).json({ error: 'Komunitas tidak ditemukan.' });
  const list = Array.isArray(req.body?.structure) ? req.body.structure.slice(0, 30) : null;
  if (!list) return res.status(400).json({ error: 'Struktur tidak valid.' });
  const out = [];
  for (const x of list) {
    if (!CF.ROLES[x?.role]) return res.status(400).json({ error: 'Jabatan tidak dikenal.' });
    const u = db.get("SELECT id FROM users WHERE pn=? AND is_active=1 AND account_type='PERSONAL'", String(x.pn || '').trim());
    if (!u) return res.status(400).json({ error: `PN ${String(x.pn || '').slice(0, 8)} tidak ditemukan (harus akun pribadi aktif).` });
    if (!out.some((y) => y.role === x.role && y.user_id === u.id)) out.push({ role: x.role, user_id: u.id });
  }
  if (!out.some((x) => x.role === 'HUMAS') && c.requires_approval) return res.status(400).json({ error: 'Tetapkan minimal satu Humas untuk memproses pendaftaran anggota.' });
  db.run('UPDATE communities SET structure=? WHERE id=?', JSON.stringify(out), c.id);
  audit(req, 'COMMUNITY_STRUCTURE', null, { id: c.id, roles: out.map((x) => x.role) });
  res.json({ ok: true });
});

// ---------------- Talks Center & Si SoBat (admin) ----------------
const TALKS_SQL = "SELECT e.* FROM events e JOIN programs p ON p.id=e.program_id WHERE p.code IN ('TALKS','TALKS-FIN')";
router.get('/initiatives/talks', ADMIN, (req, res) => {
  const evs = db.all(`${TALKS_SQL} AND e.start_at>=? ORDER BY e.start_at LIMIT 40`, new Date(+params.now() - 60 * 864e5).toISOString()).map((e) => ({
    id: e.id, title: e.title, start_at: e.start_at, end_at: e.end_at, mode: e.mode, location: e.location, checkin_code: isSuper(req) || (e.ro_id && e.ro_id === req.user.ro_id) ? e.checkin_code : undefined,
    challenge: (() => { try { return JSON.parse(e.meta || '{}').challenge || null; } catch { return null; } })(),
    registered: db.get("SELECT count(*) n FROM event_regs WHERE event_id=? AND status!='BATAL'", e.id).n,
    attended: db.get("SELECT count(*) n FROM event_regs WHERE event_id=? AND status='HADIR'", e.id).n,
    challenges: db.get('SELECT count(*) n FROM talks_challenge_done WHERE event_id=?', e.id).n,
  }));
  const videos = db.all("SELECT c.id, c.title, c.duration_min, (SELECT count(*) FROM content_progress p WHERE p.content_id=c.id) started, (SELECT count(*) FROM content_progress p WHERE p.content_id=c.id AND p.pct>=80) completed FROM contents c WHERE c.series='BRILiaN Talks' ORDER BY c.published_at DESC");
  const quizzes = Object.entries(INI.TALKS_QUIZ).map(([title, code]) => {
    const a = db.get('SELECT count(*) n, avg(q.correct*100.0/q.total) avg FROM quiz_attempts q WHERE q.quiz_code=? AND q.id=(SELECT min(x.id) FROM quiz_attempts x WHERE x.user_id=q.user_id AND x.quiz_code=q.quiz_code)', code);
    return { code, title: INI.QUIZZES[code].title, session: title, participants: a.n, avg: a.n >= minN() ? Math.round(a.avg) : null }; // rerata hanya bila n ≥ batas anonimitas
  });
  res.json({ events: evs, videos, quizzes, canEdit: isSuper(req), min_n: minN() });
});
router.post('/initiatives/talks', SUPER, (req, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim().slice(0, 120); if (title.length < 5) return res.status(400).json({ error: 'Judul agenda minimal 5 karakter.' });
  if (!V.isYmd(b.date) || !/^\d{2}:\d{2}$/.test(String(b.time || ''))) return res.status(400).json({ error: 'Tanggal/jam tidak valid.' });
  const start = new Date(`${b.date}T${b.time}:00`); if (isNaN(start) || start < params.now()) return res.status(400).json({ error: 'Waktu agenda harus di masa depan.' });
  const mins = V.intIn(b.minutes ?? 90, 15, 480); if (!mins) return res.status(400).json({ error: 'Durasi 15–480 menit.' });
  const mode = ['ONLINE', 'OFFLINE', 'HYBRID'].includes(b.mode) ? b.mode : 'ONLINE';
  const challenge = String(b.challenge || '').trim().slice(0, 300) || null;
  const prog = db.get("SELECT id FROM programs WHERE code=?", b.series === 'FIN' ? 'TALKS-FIN' : 'TALKS');
  const code = newTalksCode();
  const id = Number(db.run('INSERT INTO events(title,description,dimension,program_id,start_at,end_at,location,mode,created_by,created_at,kind,meta,checkin_code) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
    title, String(b.description || '').slice(0, 600) || null, b.series === 'FIN' ? 'FINANCIAL' : 'SOCIAL', prog.id, start.toISOString(), new Date(+start + mins * 6e4).toISOString(), String(b.location || 'Online (BRILiaN TV)').slice(0, 120), mode, req.user.id, iso(), 'TALKS', JSON.stringify({ challenge }), code).lastInsertRowid);
  audit(req, 'TALKS_CREATE', null, { id, title });
  res.json({ ok: true, id, checkin_code: code });
});
router.get('/initiatives/sobat', ADMIN, (req, res) => {
  const year = I.yearOf();
  const totals = db.all("SELECT p.user_id, sum(p.points) t FROM sobat_points p JOIN users u ON u.id=p.user_id WHERE p.year=? AND p.voided=0 AND u.account_type='PERSONAL' GROUP BY p.user_id", year);
  const dist = { NONE: 0, BRONZE: 0, SILVER: 0, GOLD: 0 }; for (const r of totals) dist[I.badgeOf(r.t).key]++;
  const bySource = db.all('SELECT source, sum(points) points, count(DISTINCT user_id) people FROM sobat_points WHERE year=? AND voided=0 GROUP BY source', year);
  // Papan peringkat yang sama dengan yang dilihat pegawai (nama disamarkan sesuai preferensi privasi).
  const top = db.all(`SELECT u.id, u.name, u.prefs, ro.name ro, sum(p.points) total FROM sobat_points p JOIN users u ON u.id=p.user_id LEFT JOIN units ro ON ro.id=u.ro_id
    WHERE p.year=? AND p.voided=0 AND u.account_type='PERSONAL' ${isSuper(req) ? '' : 'AND u.ro_id=?'} GROUP BY u.id ORDER BY total DESC LIMIT 10`, year, ...(isSuper(req) ? [] : [req.user.ro_id]))
    .map((r, i) => { let hide = false; try { hide = JSON.parse(r.prefs || '{}').leaderboard === false; } catch { /* */ } return { rank: i + 1, name: hide ? 'Insan BRILiaN' : r.name, ro: r.ro, total: r.total, badge: I.badgeOf(r.total).key }; });
  const adjustments = isSuper(req) ? db.all("SELECT p.points, p.label, p.created_at, u.pn, u.name FROM sobat_points p JOIN users u ON u.id=p.user_id WHERE p.source='ADMIN' ORDER BY p.id DESC LIMIT 20") : [];
  const winners = db.all('SELECT w.year, w.scope, w.rank, w.total, u.name, ro.name ro FROM sobat_winners w JOIN users u ON u.id=w.user_id LEFT JOIN units ro ON ro.id=u.ro_id WHERE w.year>=? ORDER BY w.year DESC, w.scope, w.rank', year - 1);
  res.json({ year, participants: totals.length, distribution: dist, by_source: bySource, top, adjustments, winners, canEdit: isSuper(req),
    values: Object.fromEntries(['sobat_daily_target', 'sobat_badge_bronze', 'sobat_badge_silver', 'sobat_badge_gold', 'pts_talks_attend', 'pts_talks_watch', 'pts_talks_challenge', 'pts_talks_quiz_max', 'pts_comm_join', 'pts_comm_attend', 'pts_comm_compete', 'pts_comm_post'].map((k) => [k, params.num(k)])) });
});
router.post('/initiatives/sobat/adjust', SUPER, (req, res) => {
  const u = db.get("SELECT id, name FROM users WHERE pn=? AND account_type='PERSONAL'", String(req.body?.pn || '').trim());
  if (!u) return res.status(400).json({ error: 'PN pegawai tidak ditemukan.' });
  const pts = Math.round(Number(req.body?.points));
  if (!Number.isFinite(pts) || pts === 0 || Math.abs(pts) > 1000) return res.status(400).json({ error: 'Koreksi poin harus antara -1000 dan 1000 (bukan 0).' });
  const reason = String(req.body?.reason || '').trim().slice(0, 200); if (reason.length < 5) return res.status(400).json({ error: 'Alasan koreksi minimal 5 karakter.' });
  if (pts < 0 && I.yearTotal(u.id) + pts < 0) return res.status(400).json({ error: 'Koreksi melebihi total poin pegawai tahun ini.' });
  const ref = `adj:${Date.now()}:${require('node:crypto').randomInt(1e6)}`;
  db.run('INSERT INTO sobat_points(user_id,source,pillar,activity,ref,label,raw,points,day,year,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)', u.id, 'ADMIN', null, 'ADJUST', ref, `Koreksi admin: ${reason}`, pts, pts, I.wibDay(), I.yearOf(), iso());
  audit(req, 'SOBAT_ADJUST', u.id, { points: pts, reason });
  notify(u.id, { type: 'SOBAT', title: 'Koreksi poin Si SoBat BRILiaN', body: `${pts > 0 ? '+' : ''}${pts} poin · ${reason}`, link: '#/sobat', key: `adj:${ref}` });
  res.json({ ok: true });
});
router.post('/initiatives/sobat/winners', SUPER, (req, res) => {
  const year = V.intIn(req.body?.year ?? I.yearOf(), 2024, 2100); const n = V.intIn(req.body?.n ?? 3, 1, 10);
  if (!year || !n) return res.status(400).json({ error: 'Tahun/jumlah pemenang tidak valid.' });
  const rank = (where, args) => db.all(`SELECT u.id, sum(p.points) total FROM sobat_points p JOIN users u ON u.id=p.user_id WHERE p.year=? AND p.voided=0 AND u.account_type='PERSONAL' ${where} GROUP BY u.id HAVING total>0 ORDER BY total DESC, min(p.created_at) LIMIT ?`, year, ...args, n);
  const scopes = [['NASIONAL', rank('', [])], ...db.all("SELECT id FROM units WHERE type='RO'").map((r) => [`RO:${r.id}`, rank('AND u.ro_id=?', [r.id])])];
  db.tx(() => {
    db.run('DELETE FROM sobat_winners WHERE year=?', year);
    for (const [scope, rows] of scopes) rows.forEach((r, i) => db.run('INSERT INTO sobat_winners VALUES(?,?,?,?,?,?)', year, scope, i + 1, r.id, r.total, iso()));
  });
  for (const [scope, rows] of scopes) rows.forEach((r, i) => notify(r.id, { type: 'SOBAT', title: `🏆 Pemenang Si SoBat BRILiaN ${year}`, body: `Selamat! Kamu peringkat ${i + 1} ${scope === 'NASIONAL' ? 'nasional' : 'di Regional Office-mu'}.`, link: '#/sobat', key: `win:${year}:${scope}:${r.id}` }));
  audit(req, 'SOBAT_WINNERS', null, { year, n });
  res.json({ ok: true, scopes: scopes.filter(([, r]) => r.length).length });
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
  if (i.status === 'FINAL' && b.status !== 'FINAL') return res.status(409).json({ error: 'Instrumen FINAL tidak dapat dikembalikan ke DRAFT/PILOT. Buat versi baru.' });
  // Naik ke PILOT/FINAL hanya bila instrumen layak diujikan: ada butir aktif, setiap rincian aspek ≥ 2 butir aktif, dan setiap butir bertanya.
  if (b.status !== i.status && ['PILOT', 'FINAL'].includes(b.status)) {
    const its = db.all('SELECT code, text, facet, dimension FROM items WHERE instrument_id=? AND is_active=1', i.id);
    if (!its.length) return res.status(409).json({ error: 'Instrumen belum memiliki butir aktif.' });
    const per = {}; its.forEach((x) => { const k = x.facet || x.dimension; per[k] = (per[k] || 0) + 1; });
    const thin = Object.entries(per).filter(([, n]) => n < 2).map(([k]) => k);
    if (thin.length) return res.status(409).json({ error: `Setiap rincian aspek perlu minimal 2 butir aktif agar reliabilitas dapat dihitung. Kurang: ${thin.join(', ')}.` });
    if (its.some((x) => !String(x.text || '').trim())) return res.status(409).json({ error: 'Masih ada butir tanpa teks pertanyaan.' });
  }
  if (!b.is_active && [params.str('periodic_instrument'), params.str('entrance_instrument')].includes(i.code)) return res.status(409).json({ error: 'Instrumen ini sedang dipakai untuk assessment awal/periodik. Ganti parameter instrumennya terlebih dahulu.' });
  if (!String(b.name || '').trim() || !String(b.version || '').trim()) return res.status(400).json({ error: 'Nama dan versi instrumen wajib diisi.' });
  db.run('UPDATE instruments SET name=?, version=?, status=?, description=?, is_active=? WHERE id=?', b.name, b.version, b.status, b.description, b.is_active ? 1 : 0, i.id);
  audit(req, 'INSTRUMENT_UPDATE', null, { id: i.id, status: b.status, version: b.version }); res.json({ ok: true });
});
// Validasi pilar/subdimensi/skala butir (dipakai form ubah & tambah soal).
function itemShape(b) {
  const facet = b.facet ? String(b.facet).toUpperCase() : null;
  if (facet && !R.FACETS[facet]) return { error: 'Subdimensi tidak valid.' };
  const dimension = facet ? R.FACETS[facet].pillar : b.dimension;
  if (![...R.DIMENSIONS, 'CONTEXT'].includes(dimension)) return { error: 'Dimensi tidak valid.' };
  if (b.dimension && facet && b.dimension !== dimension) return { error: `Subdimensi ${facet} termasuk pilar ${dimension}.` };
  if (dimension === 'CONTEXT' && !facet) return { error: 'Butir konteks kerja wajib memiliki subdimensi (WDD/WDR).' };
  const answer_type = b.answer_type || 'LIKERT5';
  if (!R.ANSWER_TYPES[answer_type]) return { error: 'Skala jawaban tidak valid.' };
  const pts = R.pointsOf(answer_type); const raw = b.red_flag_threshold;
  const rf = raw === '' || raw == null ? null : V.intIn(raw, 1, pts);
  if (rf === null && !(raw === '' || raw == null)) return { error: `Ambang red flag harus bilangan bulat 1–${pts}.` };
  return { facet, dimension, answer_type, rf };
}
router.put('/items/:id', SUPER, (req, res) => {
  const it = db.get('SELECT * FROM items WHERE id=?', req.params.id); if (!it) return res.status(404).json({ error: 'Tidak ditemukan.' });
  const ins = db.get('SELECT * FROM instruments WHERE id=?', it.instrument_id);
  if (ins.status === 'FINAL') return res.status(409).json({ error: 'Instrumen FINAL terkunci. Buat versi baru untuk mengubah butir agar riwayat tetap valid.' });
  const b = { ...it, ...req.body }; if (!('facet' in (req.body || {}))) b.facet = it.facet;
  const sh = itemShape(b); if (sh.error) return res.status(400).json({ error: sh.error });
  if (!String(b.text || '').trim()) return res.status(400).json({ error: 'Teks butir wajib diisi.' });
  db.run('UPDATE items SET text=?, dimension=?, facet=?, answer_type=?, reverse=?, red_flag_threshold=?, is_active=?, order_no=?, indicator=?, tip=? WHERE id=?', String(b.text).slice(0, 400), sh.dimension, sh.facet, sh.answer_type, b.reverse ? 1 : 0, sh.rf, b.is_active ? 1 : 0, Number(b.order_no) || it.order_no, String(b.indicator || '').slice(0, 120) || null, String(b.tip || '').slice(0, 300) || null, it.id);
  audit(req, 'ITEM_UPDATE', null, { id: it.id, code: it.code }); res.json({ ok: true });
});
router.post('/instruments/:id/items', SUPER, (req, res) => {
  const ins = db.get('SELECT * FROM instruments WHERE id=?', req.params.id); if (!ins) return res.status(404).json({ error: 'Tidak ditemukan.' });
  if (ins.status === 'FINAL') return res.status(409).json({ error: 'Instrumen FINAL terkunci.' });
  const b = req.body || {};
  if (!b.code || !String(b.text || '').trim() || !/^[A-Za-z0-9._-]{1,10}$/.test(String(b.code))) return res.status(400).json({ error: 'Kode (maks. 10 karakter huruf/angka), teks, dan dimensi wajib diisi.' });
  const sh = itemShape(b); if (sh.error) return res.status(400).json({ error: sh.error });
  const order = db.get('SELECT coalesce(max(order_no),0)+1 n FROM items WHERE instrument_id=?', ins.id).n;
  try { db.run('INSERT INTO items(instrument_id,code,dimension,facet,answer_type,text,reverse,red_flag_threshold,order_no,indicator,tip) VALUES(?,?,?,?,?,?,?,?,?,?,?)', ins.id, String(b.code), sh.dimension, sh.facet, sh.answer_type, String(b.text).slice(0, 400), b.reverse ? 1 : 0, sh.rf, order, String(b.indicator || '').slice(0, 120) || null, String(b.tip || '').slice(0, 300) || null); }
  catch { return res.status(400).json({ error: 'Kode butir sudah ada.' }); }
  audit(req, 'ITEM_CREATE', null, { instrument: ins.code, code: b.code }); res.json({ ok: true });
});

// ---------------- Parameter & peta rekomendasi ----------------
router.get('/params', SUPER, (req, res) => {
  const def = Object.fromEntries(params.DEFAULTS.map((d) => [d[0], d[1]]));
  const order = params.DEFAULTS.map((d) => d[0]);
  const rows = db.all('SELECT * FROM settings').sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
    .map((r) => ({ ...r, def: def[r.key] ?? null, min: PARAM_RANGE[r.key]?.[0] ?? null, max: PARAM_RANGE[r.key]?.[1] ?? null, ...(params.META[r.key] || {}) }));
  res.json(rows);
});
router.get('/params/meta', SUPER, (req, res) => res.json({ groups: params.GROUP_META, instruments: db.all("SELECT code, name, status FROM instruments WHERE is_active=1 AND status IN ('PILOT','FINAL')") }));
// Rentang aman setiap parameter. Validasi SELURUH perubahan dilakukan dulu, baru disimpan (atomik).
const PARAM_RANGE = {
  cutoff_baik: [1, 100], cutoff_penguatan: [0, 99], trend_delta: [1, 50], max_recommendations: [1, 10],
  hsc_contact_workdays: [1, 10], tier1_reminder_days: [1, 60], hsc_urgent_hours: [1, 72], nudge_days: [1, 90], nudge_max_per_month: [0, 10],
  draft_retention_days: [1, 60], voluntary_retake_days: [0, 365],
  anonymity_min_n: [5, 50], // batas bawah 5 dikunci: aturan anonimitas tidak boleh dilemahkan lewat UI
  critical_pct: [1, 100], early_career_max_years: [1, 15], retirement_age: [45, 70], pre_retirement_years: [1, 15],
  new_hire_days: [1, 365], session_idle_minutes: [5, 120], data_retention_years: [1, 30],
  community_approval_days: [1, 30], community_reapply_days: [0, 365], sobat_daily_target: [5, 500], sobat_badge_bronze: [1, 100000], sobat_badge_silver: [1, 100000], sobat_badge_gold: [1, 100000],
  pts_talks_attend: [0, 500], pts_talks_watch: [0, 500], pts_talks_watch_daily: [0, 20], pts_talks_challenge: [0, 500], pts_talks_quiz_max: [0, 500], talks_challenge_days: [1, 60],
  pts_comm_join: [0, 500], pts_comm_join_max: [0, 50], pts_comm_attend: [0, 500], pts_comm_compete: [0, 500], pts_comm_post: [0, 100], video_demo_speed: [1, 120],
  wellness_reg_open_days: [1, 60], soul_screening_interval_days: [7, 365],
};
router.put('/params', SUPER, (req, res) => {
  const changes = req.body && typeof req.body === 'object' ? req.body : {};
  const next = { ...params.all() };
  for (const [k, raw] of Object.entries(changes)) {
    const row = db.get('SELECT * FROM settings WHERE key=?', k); if (!row) continue;
    const v = String(raw ?? '').trim();
    if (PARAM_RANGE[k]) {
      const n = Number(v); const [lo, hi] = PARAM_RANGE[k];
      if (v === '' || !Number.isFinite(n) || n < lo || n > hi) return res.status(400).json({ error: `Nilai "${row.label}" harus angka ${lo}–${hi}.` });
    }
    if (k === 'period_months' && !R.parseMonths(v).length) return res.status(400).json({ error: 'Bulan periode tidak valid (contoh: 5,10).' });
    if (k === 'entrance_instrument' && !db.get("SELECT 1 FROM instruments WHERE code=? AND is_active=1 AND status IN ('PILOT','FINAL')", v)) return res.status(400).json({ error: 'Instrumen mini harus instrumen aktif berstatus PILOT/FINAL.' });
    if (k === 'periodic_instrument' && !db.get("SELECT 1 FROM instruments WHERE code=? AND is_active=1 AND status IN ('PILOT','FINAL')", v)) return res.status(400).json({ error: 'Instrumen periodik harus instrumen aktif berstatus PILOT/FINAL.' });
    if (k === 'demo_date' && v && !require('../lib/validate').isYmd(v)) return res.status(400).json({ error: 'Format tanggal simulasi YYYY-MM-DD.' });
    if (k === 'emergency_contact' && !v) return res.status(400).json({ error: 'Kontak darurat tidak boleh kosong.' });
    next[k] = v.slice(0, 500);
  }
  if (!(Number(next.sobat_badge_bronze) < Number(next.sobat_badge_silver) && Number(next.sobat_badge_silver) < Number(next.sobat_badge_gold))) return res.status(400).json({ error: 'Ambang badge harus naik: Bronze < Silver < Gold.' });
  if (Number(next.cutoff_penguatan) >= Number(next.cutoff_baik)) return res.status(400).json({ error: 'Cut-off Perlu Penguatan harus lebih kecil dari cut-off Baik.' });
  db.tx(() => { for (const k of Object.keys(changes)) if (k in next && db.get('SELECT 1 FROM settings WHERE key=?', k)) params.set(k, next[k]); });
  audit(req, 'PARAMS_UPDATE', null, changes); res.json({ ok: true });
});
router.get('/mapping', SUPER, (req, res) => res.json({ map: db.all('SELECT * FROM recommendation_map ORDER BY dimension, category, priority'), programs: db.all('SELECT code,name,dimension FROM programs WHERE is_active=1 ORDER BY dimension') }));
router.put('/mapping', SUPER, (req, res) => {
  const { dimension, category, codes } = req.body || {};
  if (!R.DIMENSIONS.includes(dimension) || !R.CATEGORIES.includes(category) || !Array.isArray(codes) || codes.length > 10) return res.status(400).json({ error: 'Data tidak valid.' });
  const unknown = codes.filter((c) => !['CALC', 'EDU-FIN'].includes(c) && !db.get('SELECT 1 FROM programs WHERE code=?', c));
  if (unknown.length) return res.status(400).json({ error: `Kode program tidak dikenal: ${unknown.join(', ')}` });
  db.tx(() => { db.run('DELETE FROM recommendation_map WHERE dimension=? AND category=?', dimension, category); codes.forEach((c, i) => db.run('INSERT INTO recommendation_map(dimension,category,program_code,priority) VALUES(?,?,?,?)', dimension, category, c, i + 1)); });
  audit(req, 'MAPPING_UPDATE', null, { dimension, category, codes }); res.json({ ok: true });
});

// ---------------- Pengguna & role ----------------
router.get('/users', SUPER, (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  const rows = db.all(`SELECT u.id, u.pn, u.name, u.position, u.employment_type, u.provider_type, u.leads_unit_id, u.is_active, u.account_type, un.name unit_name, ro.name ro_name,
    (SELECT group_concat(role) FROM user_roles WHERE user_id=u.id) roles FROM users u LEFT JOIN units un ON un.id=u.unit_id LEFT JOIN units ro ON ro.id=u.ro_id
    WHERE u.pn LIKE ? OR u.name LIKE ? ORDER BY (SELECT count(*) FROM user_roles WHERE user_id=u.id) DESC, u.name LIMIT 60`, q, q);
  res.json({ users: rows.map((r) => ({ ...r, roles: (r.roles || '').split(',') })), roleLabels: ROLE_LABEL });
});
router.put('/users/:id', SUPER, (req, res) => {
  const u = db.get('SELECT * FROM users WHERE id=?', req.params.id); if (!u) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
  const roles = (req.body?.roles || []).filter((r) => ROLE_LABEL[r]);
  // Pemisahan akun: peran admin (Super Admin/Admin RO) hanya untuk akun FUNGSIONAL; akun fungsional tidak boleh memegang peran pegawai.
  const ADMIN = ['SUPER_ADMIN', 'ADMIN_RO'];
  if (u.account_type === 'FUNGSIONAL') {
    if (roles.some((r) => !ADMIN.includes(r)) || roles.length !== 1) return res.status(400).json({ error: 'Akun fungsional hanya dapat memegang satu peran admin (Super Admin atau Admin RO).' });
  } else {
    if (roles.some((r) => ADMIN.includes(r))) return res.status(400).json({ error: 'Peran admin hanya diberikan pada akun fungsional, bukan akun pribadi pegawai.' });
    if (!roles.includes('PEKERJA') && !u.provider_type) roles.push('PEKERJA');
  }
  if (u.id === req.user.id && !roles.includes('SUPER_ADMIN')) return res.status(400).json({ error: 'Anda tidak dapat mencabut role Super Admin milik sendiri.' });
  if (u.id === req.user.id && req.body.is_active === false) return res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun sendiri.' });
  if (roles.includes('ATASAN') && (!req.body.leads_unit_id || !db.get('SELECT 1 FROM units WHERE id=?', req.body.leads_unit_id))) return res.status(400).json({ error: 'Pilih unit yang dipimpin untuk role Atasan.' });
  if (roles.includes('PIHAK_KETIGA') && !['HSC', 'CFP', 'DOKTER'].includes(req.body.provider_type)) return res.status(400).json({ error: 'Pilih jenis pihak ketiga (HSC/CFP/DOKTER).' });
  if (roles.includes('ADMIN_RO') && !u.ro_id) return res.status(400).json({ error: 'Akun Admin RO harus terhubung ke sebuah wilayah (RO/RAO).' });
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
  const g = db.get("SELECT u.ro_id FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO' WHERE u.id=?", b.grantee_id);
  if (!g) return res.status(400).json({ error: 'Izin hanya dapat diberikan kepada RHCBP (Admin RO).' });
  b.days = V.intIn(b.days, 1, 180); if (!b.days) return res.status(400).json({ error: 'Durasi izin harus 1–180 hari.' });
  db.run('INSERT INTO access_grants(grantee_id,scope,ro_id,reason,granted_by,created_at,expires_at) VALUES(?,?,?,?,?,?,?)', b.grantee_id, 'RHCBP_DETAIL', g?.ro_id, String(b.reason).slice(0, 300), req.user.id, iso(), new Date(+params.now() + Math.min(Number(b.days), 180) * 864e5).toISOString());
  notify(b.grantee_id, { type: 'INFO', title: 'Izin akses data diberikan CTR', body: `Anda dapat melihat rincian agregat demografis RO selama ${b.days} hari.`, link: '#/ro/dashboard' });
  audit(req, 'GRANT_CREATE', b.grantee_id, { days: b.days, reason: b.reason }); res.json({ ok: true });
});
router.delete('/grants/:id', SUPER, (req, res) => { db.run('UPDATE access_grants SET revoked_at=? WHERE id=? AND revoked_at IS NULL', iso(), req.params.id); audit(req, 'GRANT_REVOKE', null, { id: req.params.id }); res.json({ ok: true }); });

// ---------------- Audit log & hak subjek data ----------------
// BR-10: CTR tidak boleh mengetahui siapa yang mendapat rujukan risiko tinggi atau sesi konseling.
// Identitas pada entri sensitif disamarkan di tampilan audit (data lengkap tetap tersimpan untuk pemeriksaan resmi oleh DPO).
const SENSITIVE_AUDIT = new Set(['REFERRAL_CONSENT_YES', 'REFERRAL_CONSENT_NO', 'REFERRAL_UPDATE', 'BOOKING_UPDATE']);
const dayOf = (s) => (s.length === 10 ? s : R.ymdLocal(new Date(s)));
router.get('/audit', SUPER, (req, res) => {
  const q = String(req.query.q || '').toLowerCase().slice(0, 100);
  const rows = db.all(`SELECT a.*, u.name actor_name, t.name target_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id LEFT JOIN users t ON t.id=a.target_user_id
    ORDER BY a.id DESC LIMIT 2000`).map(({ actor_id, target_user_id, ...a }) => {
    if (!SENSITIVE_AUDIT.has(a.action)) return a;
    const actorIsEmployee = a.action.startsWith('REFERRAL_CONSENT');
    return { ...a, actor_pn: actorIsEmployee ? null : a.actor_pn, actor_name: actorIsEmployee ? 'Pegawai (disamarkan)' : a.actor_name,
      target_name: 'Pegawai (disamarkan)', detail: null,
      // Id, IP & jam dapat dicocokkan dengan entri LOGIN/ASSESSMENT_SUBMITTED pegawai yang sama → ikut disamarkan.
      ...(actorIsEmployee ? { id: null, ip: null, created_at: dayOf(a.created_at), time_masked: true } : {}) };
  });
  // Entri tersamar diletakkan di akhir harinya agar urutan tidak menunjukkan siapa pelakunya.
  rows.sort((a, b) => dayOf(b.created_at).localeCompare(dayOf(a.created_at)) || (a.time_masked ? 1 : 0) - (b.time_masked ? 1 : 0) || (b.id || 0) - (a.id || 0));
  const out = q ? rows.filter((a) => [a.action, a.actor_pn, a.actor_name, a.target_name].some((x) => String(x || '').toLowerCase().includes(q))) : rows;
  res.json(out.slice(0, 300));
});
router.get('/deletion-requests', SUPER, (req, res) => res.json(db.all('SELECT d.*, u.name, u.pn FROM deletion_requests d JOIN users u ON u.id=d.user_id ORDER BY d.requested_at DESC')));
router.post('/deletion-requests/:id/process', SUPER, (req, res) => {
  const d = db.get('SELECT * FROM deletion_requests WHERE id=?', req.params.id);
  if (!d || d.status !== 'DIAJUKAN') return res.status(400).json({ error: 'Permintaan tidak valid.' });
  db.tx(() => {
    db.run('DELETE FROM assessments WHERE user_id=?', d.user_id); // answers & scores ikut terhapus (CASCADE)
    for (const t of ['moods', 'soul_screenings', 'selfcare_logs', 'selfcare_challenges', 'survey_responses']) db.run(`DELETE FROM ${t} WHERE user_id=?`, d.user_id);
    db.run("UPDATE bookings SET topic=NULL, notes_enc=NULL WHERE user_id=? AND status!='DIJADWALKAN'", d.user_id); // sesi mendatang masih memerlukan catatannya
    db.run('UPDATE referrals SET notes_enc=NULL WHERE user_id=?', d.user_id);
    db.run("UPDATE deletion_requests SET status='DIPROSES', processed_at=?, processed_by=? WHERE id=?", iso(), req.user.id, d.id);
  });
  notify(d.user_id, { type: 'INFO', title: 'Permintaan penghapusan data selesai', body: 'Data assessment, Soul Profile, mood check-in, jurnal self-care, dan jawaban surveimu telah dihapus sesuai UU PDP.', link: '#/profile' });
  audit(req, 'DATA_DELETED', d.user_id, { request: d.id });
  res.json({ ok: true });
});

// ---------------- Instrumen & Riset (impor Excel, versi, survei, codebook) ----------------
router.use('/lab', SUPER, require('./lab'));

// ---------------- Job / penjadwal ----------------
router.get('/jobs', SUPER, (req, res) => res.json({ runs: db.all('SELECT * FROM job_runs ORDER BY id DESC LIMIT 20'), jobs: Object.keys(jobs.JOBS) }));
router.post('/jobs/run', SUPER, (req, res) => { const r = jobs.runAll(); audit(req, 'JOBS_RUN', null, r); res.json(r); });

// ---------------- Mode piloting / riset ----------------
router.get('/research/summary', SUPER, (req, res) => {
  const out = RS.summary(req.query.instrument || 'WBA-34', req.query.period || null, { target: Number(req.query.target) || null });
  if (!out) return res.status(404).json({ error: 'Instrumen tidak ditemukan.' });
  audit(req, 'RESEARCH_SUMMARY', null, { instrument: out.instrument.code, period: req.query.period || 'ALL' });
  res.json(out);
});
router.get('/research/export.csv', SUPER, (req, res) => {
  const d = RS.researchRows(req.query.instrument || 'WBA-34', req.query.period || null);
  if (!d) return res.status(404).json({ error: 'Instrumen tidak ditemukan.' });
  if (d.rows.length < params.num('anonymity_min_n')) return res.status(400).json({ error: `Ekspor ditolak: responden kurang dari ${params.num('anonymity_min_n')} orang (risiko re-identifikasi).` });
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
