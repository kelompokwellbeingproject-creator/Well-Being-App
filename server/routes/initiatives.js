'use strict';
// API Program Inisiatif 2.0 (Kertas Kerja Program Inisiatif) untuk pegawai: Happy Physic (FIT, GMCU, Donor, Wellness Day),
// BRILiaN Community (persetujuan Humas, timeline, posting), Happy Soul (Soul Profile, Library, Journey, Teman Cerita),
// Happy Social (Talks Center, Si SoBat), Happy Financial (hub). Setiap data pribadi hanya untuk pemiliknya.
const express = require('express');
const db = require('../db');
const params = require('../lib/params');
const R = require('../lib/rules');
const W = require('../lib/wellbeing');
const V = require('../lib/validate');
const AUD = require('../lib/audience');
const CM = require('../lib/community');
const CF = require('../lib/community-flow');
const I = require('../lib/initiatives');
const INI = require('../catalog-initiatives');
const { encrypt, decrypt } = require('../lib/security');
const { notify } = require('../lib/notify');

const router = express.Router();
const now = () => params.now();
const iso = (d = now()) => new Date(d).toISOString();
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const fail = (res, e) => { if (e.status) return bad(res, e.message, e.status); throw e; };
const err = (msg, status = 400) => Object.assign(new Error(msg), { status });
const logPart = (userId, programCode, activity, ref = null) => {
  const p = programCode ? db.get('SELECT id FROM programs WHERE code=?', programCode) : null;
  db.run('INSERT INTO participations(user_id,program_id,activity,ref,created_at) VALUES(?,?,?,?,?)', userId, p?.id ?? null, activity, ref, iso());
};
const once = (userId, programCode, activity, ref) => {
  const p = db.get('SELECT id FROM programs WHERE code=?', programCode);
  if (!db.get('SELECT 1 FROM participations WHERE user_id=? AND program_id IS ? AND activity=? AND ref IS ?', userId, p?.id ?? null, activity, ref)) logPart(userId, programCode, activity, ref);
};
const json = (s, d = null) => { if (s && typeof s === 'object') return s; try { return s ? JSON.parse(s) : d; } catch { return d; } }; // req.user.prefs sudah berupa objek
const P = (k) => params.num(k);

// Seluruh fitur di sini adalah fitur wellbeing pribadi → akun FUNGSIONAL tidak boleh mengakses.
const PATHS = /^\/(physic|gmcu|donor|wellness|today|community-feed|communities\/\d+\/(profile|posts|manage|events|attend|profile-edit)|community-posts|community-requests|community-events|soul|learning|quiz|contents\/\d+\/(meta|bookmark|progress)|my\/learning|talks|sobat|finance\/hub|teman-cerita)(\/|$)/;
router.use((req, res, next) => {
  if (!PATHS.test(req.path)) return next(); // bukan rute inisiatif → tidak ada rute di router ini yang cocok, lanjut ke router berikutnya
  if (req.user?.account_type === 'FUNGSIONAL') return res.status(403).json({ error: 'Akun fungsional tidak memiliki fitur wellbeing pribadi. Gunakan akun pribadi Anda.' });
  next();
});

const audienceOk = (e, user, map = AUD.unitMap()) => (!e.ro_id || e.ro_id === user.ro_id) && R.audienceMatch(e, map.get(user.unit_id), (id) => map.get(id));
const eventById = (id, kind) => db.get(`SELECT e.*, pr.code program_code FROM events e LEFT JOIN programs pr ON pr.id=e.program_id WHERE e.id=? ${kind ? 'AND e.kind=?' : ''}`, ...(kind ? [id, kind] : [id]));
const regCount = (eid) => db.get("SELECT count(*) c FROM event_regs WHERE event_id=? AND status!='BATAL'", eid).c;

// ======================= HAPPY PHYSIC =======================
router.get('/physic/fit', (req, res) => {
  const st = I.lifeStage(req.user);
  const part = W.participatedSet(req.user.id);
  const rows = db.all("SELECT code,name,kind,description,provider,action,life_stage,id FROM programs WHERE dimension='PHYSIC' AND is_active=1 AND (life_stage IS NOT NULL OR code IN ('GMCU','DONOR','SPORTACULAR','WELLNESS','BSC')) ORDER BY id");
  const shape = (p) => ({ ...p, joined: part.has(p.id) });
  res.json({
    stage: st,
    stages: INI.LIFE_STAGES.map((s) => ({ ...s, mine: s.key === st.key, programs: rows.filter((p) => p.life_stage === s.key).map(shape) })),
    foundation: rows.filter((p) => !p.life_stage).map(shape),
  });
});

// ---------- GMCU ----------
router.get('/gmcu', (req, res) => {
  const st = I.lifeStage(req.user);
  const hist = db.all('SELECT id, exam_date, provider, items FROM mcu_results WHERE user_id=? ORDER BY exam_date DESC', req.user.id).map((r) => {
    // Hanya temuan NORMAL & RINGAN yang ditampilkan; temuan berat dikomunikasikan langsung oleh dokter, bukan lewat aplikasi.
    const items = (json(r.items, []) || []).filter((x) => x && (x.status === 'NORMAL' || x.status === 'RINGAN'));
    return { ...r, items };
  });
  const last = hist[0] || null;
  const focus = last ? last.items.filter((x) => x.status === 'RINGAN').map((x) => ({ name: x.name, value: x.value, unit: x.unit, normal: x.normal, advice: (INI.MCU_TESTS.find((t) => t[0] === x.name) || [])[3] })) : [];
  const map = AUD.unitMap();
  const mini = db.all("SELECT e.id, e.title, e.start_at, e.end_at, e.location, e.quota, e.target, e.ro_id, (SELECT status FROM event_regs WHERE event_id=e.id AND user_id=?) my_status FROM events e JOIN programs p ON p.id=e.program_id WHERE p.code='MCU' AND e.start_at>=? ORDER BY e.start_at LIMIT 40", req.user.id, iso())
    .filter((e) => audienceOk(e, req.user, map)).slice(0, 4).map(({ target, ...e }) => e);
  res.json({
    stage: st, advice: INI.GMCU_ADVICE[st.key], has_history: hist.length > 0, history: hist, focus,
    mini, mini_checks: ['Tekanan darah', 'Kolesterol', 'Gula darah', 'Asam urat', 'Pemeriksaan mata', 'Postur tubuh', 'Kelelahan (fatigue)'],
    consult: { label: 'Konsultasi BRIMEDIKA', href: '#/booking/KESEHATAN' },
  });
});

// ---------- Donor Darah ----------
function donorView(e, user) {
  const slots = db.all("SELECT s.id, s.start_at, s.quota, (SELECT count(*) FROM event_regs r WHERE r.slot_id=s.id AND r.status!='BATAL') used FROM event_slots s WHERE s.event_id=? ORDER BY s.start_at", e.id)
    .map((s) => ({ ...s, left: Math.max(0, s.quota - s.used) }));
  const mine = db.get('SELECT status, slot_id, registered_at FROM event_regs WHERE event_id=? AND user_id=?', e.id, user.id);
  const { target, meta, checkin_code, ...pub } = e;
  return { ...pub, meta: json(meta, {}), slots, mine: mine && mine.status !== 'BATAL' ? { ...mine, slot: slots.find((s) => s.id === mine.slot_id) || null } : null };
}
router.get('/donor', (req, res) => {
  const map = AUD.unitMap();
  const evs = db.all("SELECT * FROM events WHERE kind='DONOR' AND end_at>=? ORDER BY start_at LIMIT 20", iso()).filter((e) => audienceOk(e, req.user, map));
  const past = db.get("SELECT count(*) n FROM event_regs r JOIN events e ON e.id=r.event_id WHERE e.kind='DONOR' AND r.user_id=? AND r.status='HADIR'", req.user.id).n;
  res.json({ events: evs.map((e) => donorView(e, req.user)), donated: past,
    requirements: ['Usia 17–60 tahun, berat badan ≥ 45 kg', 'Tidur cukup (≥ 5 jam) dan sudah makan', 'Tekanan darah & Hb normal (dicek petugas PMI)', 'Tidak sedang sakit/minum antibiotik', 'Jarak donor sebelumnya ≥ 2 bulan'] });
});
router.post('/donor/:id/register', (req, res) => {
  const e = eventById(req.params.id, 'DONOR');
  if (!e || !audienceOk(e, req.user)) return bad(res, 'Kegiatan donor tidak ditemukan.', 404);
  const slot = db.get('SELECT * FROM event_slots WHERE id=? AND event_id=?', Number(req.body?.slot_id), e.id);
  if (!slot) return bad(res, 'Pilih jam donor yang tersedia.');
  if (db.get("SELECT 1 FROM event_regs WHERE event_id=? AND user_id=? AND status='HADIR'", e.id, req.user.id)) return bad(res, 'Kehadiran donormu sudah tercatat. Terima kasih!', 409);
  if (new Date(slot.start_at) < now()) return bad(res, 'Jam tersebut sudah lewat. Pilih jam lain.');
  try {
    if (db.get("SELECT 1 FROM event_regs WHERE event_id=? AND user_id=? AND status='HADIR'", e.id, req.user.id)) throw err('Kehadiran donormu sudah tercatat.', 409);
    db.tx(() => {
      const used = db.get("SELECT count(*) c FROM event_regs WHERE slot_id=? AND status!='BATAL' AND user_id!=?", slot.id, req.user.id).c;
      if (used >= slot.quota) throw err('Kuota jam ini sudah penuh. Silakan pilih jam lain.', 409);
      db.run(`INSERT INTO event_regs(event_id,user_id,status,registered_at,slot_id) VALUES(?,?,?,?,?) ON CONFLICT(event_id,user_id) DO UPDATE SET status='TERDAFTAR', slot_id=excluded.slot_id, registered_at=excluded.registered_at`, e.id, req.user.id, 'TERDAFTAR', iso(), slot.id);
    });
  } catch (x) { return fail(res, x); }
  once(req.user.id, 'DONOR', 'REGISTER_EVENT', `event:${e.id}`);
  const when = new Date(slot.start_at).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' });
  notify(req.user.id, { type: 'EVENT', title: 'Pendaftaran donor darah berhasil 🩸', body: `${when} · ${e.location}. Pengingat dikirim H-1 dan pada hari-H.`, link: '#/donor', key: `donor-reg:${e.id}:${req.user.id}:${slot.id}` });
  res.json({ ok: true, event: donorView(e, req.user) });
});
router.post('/donor/:id/cancel', (req, res) => {
  const e = eventById(req.params.id, 'DONOR'); if (!e) return bad(res, 'Kegiatan donor tidak ditemukan.', 404);
  db.run("UPDATE event_regs SET status='BATAL' WHERE event_id=? AND user_id=? AND status='TERDAFTAR'", e.id, req.user.id); res.json({ ok: true });
});

// ---------- Wellness Day ----------
function wellnessView(e, user) {
  const meta = json(e.meta, {});
  const opens = new Date(+new Date(e.start_at) - P('wellness_reg_open_days') * 864e5);
  opens.setHours(0, 0, 0, 0);
  const mine = db.get('SELECT status, coupon, registered_at, checkin_at FROM event_regs WHERE event_id=? AND user_id=?', e.id, user.id);
  const { target, checkin_code, ...pub } = e;
  return { ...pub, meta, opens_at: opens.toISOString(), open: now() >= opens && now() < new Date(e.start_at), registered: regCount(e.id), mine: mine && mine.status !== 'BATAL' ? mine : null };
}
router.get('/wellness', (req, res) => {
  const map = AUD.unitMap();
  const evs = db.all("SELECT * FROM events WHERE kind='WELLNESS' AND end_at>=? ORDER BY start_at LIMIT 10", new Date(+now() - 864e5).toISOString()).filter((e) => audienceOk(e, req.user, map));
  res.json({ events: evs.map((e) => wellnessView(e, req.user)), open_days: P('wellness_reg_open_days') });
});
router.post('/wellness/:id/register', (req, res) => {
  const e = eventById(req.params.id, 'WELLNESS');
  if (!e || !audienceOk(e, req.user)) return bad(res, 'Wellness Day tidak ditemukan.', 404);
  const v = wellnessView(e, req.user);
  if (v.mine) return res.json({ ok: true, event: v });
  if (!v.open) return bad(res, now() >= new Date(e.start_at) ? 'Pendaftaran sudah ditutup.' : `Pendaftaran dibuka mulai ${new Date(v.opens_at).toLocaleDateString('id-ID', { dateStyle: 'long' })} (H-${P('wellness_reg_open_days')}).`);
  if (e.quota && regCount(e.id) >= e.quota) return bad(res, 'Maaf, kuota Wellness Day sudah penuh.', 409);
  let code; do code = I.coupon(); while (db.get('SELECT 1 FROM event_regs WHERE coupon=?', code));
  db.run(`INSERT INTO event_regs(event_id,user_id,status,registered_at,coupon) VALUES(?,?,?,?,?) ON CONFLICT(event_id,user_id) DO UPDATE SET status='TERDAFTAR', coupon=excluded.coupon, registered_at=excluded.registered_at`, e.id, req.user.id, 'TERDAFTAR', iso(), code);
  once(req.user.id, 'WELLNESS', 'REGISTER_EVENT', `event:${e.id}`);
  notify(req.user.id, { type: 'EVENT', title: 'Kupon Wellness Day siap 🎟️', body: `Kode ${code}. Tunjukkan barcode di booth.`, link: '#/wellness-day', key: `wd-reg:${e.id}:${req.user.id}` });
  res.json({ ok: true, event: wellnessView(e, req.user) });
});
router.post('/wellness/:id/cancel', (req, res) => {
  const e = eventById(req.params.id, 'WELLNESS'); if (!e) return bad(res, 'Wellness Day tidak ditemukan.', 404);
  db.run("UPDATE event_regs SET status='BATAL', coupon=NULL WHERE event_id=? AND user_id=? AND status='TERDAFTAR'", e.id, req.user.id); res.json({ ok: true });
});

// Pop-up hari-H (donor darah / Wellness Day yang diikuti hari ini).
router.get('/today', (req, res) => {
  const d0 = new Date(now()); d0.setHours(0, 0, 0, 0); const d1 = new Date(+d0 + 864e5);
  const rows = db.all(`SELECT e.id, e.title, e.kind, e.start_at, e.location, r.slot_id, r.coupon, s.start_at slot_at FROM event_regs r JOIN events e ON e.id=r.event_id LEFT JOIN event_slots s ON s.id=r.slot_id
    WHERE r.user_id=? AND r.status='TERDAFTAR' AND e.kind IN ('DONOR','WELLNESS') AND e.start_at>=? AND e.start_at<? ORDER BY e.start_at`, req.user.id, iso(d0), iso(d1));
  res.json(rows);
});

// ======================= BRILiaN COMMUNITY =======================
const commById = (id) => db.get('SELECT * FROM communities WHERE id=? AND is_active=1', id);
const isMember = (c, uid) => !!db.get('SELECT 1 FROM community_members WHERE community_id=? AND user_id=?', c.id, uid);
const postKind = (k) => (['POST', 'INFO'].includes(k) ? k : 'POST');
const postRow = (p, uid) => ({ id: p.id, community_id: p.community_id, community: p.community, emoji: p.emoji, kind: p.kind, body: p.body, official: !!p.official, created_at: p.created_at,
  author: p.author, unit: p.unit, mine: p.user_id === uid, reported: !!p.reported, reports: p.reports });
function commEvents(cids, uid, limit = 20) {
  if (!cids.length) return [];
  return db.all(`SELECT e.id, e.title, e.description, e.kind, e.start_at, e.end_at, e.location, e.mode, e.quota, e.community_id, c.name community, c.emoji,
    (SELECT status FROM event_regs WHERE event_id=e.id AND user_id=?) my_status, (SELECT count(*) FROM event_regs WHERE event_id=e.id AND status!='BATAL') registered
    FROM events e JOIN communities c ON c.id=e.community_id WHERE e.community_id IN (${cids.map(() => '?').join(',')}) AND e.start_at>=? ORDER BY e.start_at LIMIT ?`, uid, ...cids, new Date(+now() - 864e5).toISOString(), limit);
}
function commPosts(cids, uid, limit = 30) {
  if (!cids.length) return [];
  return db.all(`SELECT p.*, c.name community, c.emoji, u.name author, un.name unit, (SELECT 1 FROM community_post_reports r WHERE r.post_id=p.id AND r.user_id=?) reported, NULL reports
    FROM community_posts p JOIN communities c ON c.id=p.community_id JOIN users u ON u.id=p.user_id LEFT JOIN units un ON un.id=u.unit_id
    WHERE p.community_id IN (${cids.map(() => '?').join(',')}) AND p.hidden=0 ORDER BY p.created_at DESC LIMIT ?`, uid, ...cids, limit).map((p) => postRow(p, uid));
}

// Timeline komunitas yang diikuti (filter Semua / Sparing|Penampilan / Latihan / Postingan) + Explore komunitas yang belum diikuti.
router.get('/community-feed', (req, res) => {
  const dim = ['PHYSIC', 'SOCIAL'].includes(req.query.dim) ? req.query.dim : null;
  const mine = db.all(`SELECT c.id, c.name, c.emoji, c.dimension, c.category FROM community_members m JOIN communities c ON c.id=m.community_id WHERE m.user_id=? AND c.is_active=1 ${dim ? 'AND c.dimension=?' : ''} ORDER BY c.name`, req.user.id, ...(dim ? [dim] : []));
  const cids = mine.map((c) => c.id);
  const events = commEvents(cids, req.user.id, 30).map((e) => ({ ...e, type: 'EVENT' }));
  const posts = commPosts(cids, req.user.id, 30).map((p) => ({ ...p, type: 'POST' }));
  const f = String(req.query.filter || 'SEMUA');
  let items = [...events, ...posts];
  if (f === 'SPARING') items = events.filter((e) => CF.COMPETE_KINDS.includes(e.kind));
  else if (f === 'LATIHAN') items = events.filter((e) => !CF.COMPETE_KINDS.includes(e.kind));
  else if (f === 'POST') items = posts;
  // Urutan tampilan: kegiatan terdekat dulu, lalu postingan terbaru (diselang-seling agar timeline hidup).
  const ev = items.filter((x) => x.type === 'EVENT'), po = items.filter((x) => x.type === 'POST');
  const mixed = []; while (ev.length || po.length) { if (ev.length) mixed.push(ev.shift()); if (po.length) mixed.push(po.shift()); if (po.length) mixed.push(po.shift()); }
  const pending = db.all("SELECT r.community_id, c.name, c.emoji, r.created_at FROM community_requests r JOIN communities c ON c.id=r.community_id WHERE r.user_id=? AND r.status='MENUNGGU'", req.user.id);
  res.json({ communities: mine, items: mixed, pending, sobat: I.sobatSummary(req.user) });
});

router.get('/communities/:id/profile', (req, res) => {
  const c = commById(req.params.id); if (!c) return bad(res, 'Komunitas tidak ditemukan.', 404);
  const member = isMember(c, req.user.id);
  const members = db.get('SELECT count(*) n FROM community_members WHERE community_id=?', c.id).n;
  const humas = CF.isHumas(c, req.user.id);
  res.json({
    community: { ...CM.publicCommunity(c, member), members }, ...CF.statusFor(c, req.user.id),
    structure: CF.structureView(c), wall: CF.parseWall(c), events: commEvents([c.id], req.user.id, 12),
    posts: member ? commPosts([c.id], req.user.id, 40) : [],
    is_humas: humas, is_pengurus: CF.isPengurus(c, req.user.id), can_edit_structure: CF.canEditStructure(c, req.user.id),
    pending: humas ? db.get("SELECT count(*) n FROM community_requests WHERE community_id=? AND status='MENUNGGU'", c.id).n : 0,
    kinds: c.dimension === 'PHYSIC' ? ['LATIHAN', 'SPARING', 'TURNAMEN', 'KEGIATAN'] : ['LATIHAN', 'PENAMPILAN', 'LOMBA', 'KEGIATAN'],
    me: { name: req.user.name, pn: req.user.pn, unit: req.user.unit_name, phone: req.user.phone || '' },
  });
});

router.post('/communities/:id/posts', (req, res) => {
  const c = commById(req.params.id); if (!c) return bad(res, 'Komunitas tidak ditemukan.', 404);
  if (!isMember(c, req.user.id)) return bad(res, 'Hanya anggota yang dapat membuat postingan.', 403);
  const body = String(req.body?.body || '').trim().slice(0, 1000);
  if (body.length < 3) return bad(res, 'Postingan minimal 3 karakter.');
  const recent = db.get('SELECT count(*) n FROM community_posts WHERE user_id=? AND created_at>=?', req.user.id, iso(+now() - 36e5)).n;
  if (recent >= 10) return bad(res, 'Terlalu banyak postingan dalam satu jam. Coba lagi nanti.', 429);
  const official = CF.isPengurus(c, req.user.id) && req.body?.official === true ? 1 : 0;
  const id = Number(db.run('INSERT INTO community_posts(community_id,user_id,kind,body,official,created_at) VALUES(?,?,?,?,?,?)', c.id, req.user.id, official ? 'INFO' : postKind(req.body?.kind), body, official, iso()).lastInsertRowid);
  // Poin postingan maksimal 1 per hari (hari WIB).
  let pts = { awarded: 0 };
  if (!db.get("SELECT 1 FROM sobat_points WHERE user_id=? AND activity='COMM_POST' AND day=? AND voided=0", req.user.id, I.wibDay()))
    pts = I.award(req.user.id, { source: 'COMMUNITY', pillar: c.dimension, activity: 'COMM_POST', ref: `post:${id}`, raw: P('pts_comm_post'), label: `Postingan di ${c.name}` });
  res.json({ ok: true, id, points: pts.awarded });
});
function postFor(req, res) {
  const p = db.get('SELECT p.*, c.name community FROM community_posts p JOIN communities c ON c.id=p.community_id WHERE p.id=?', req.params.id);
  if (!p || p.hidden) { bad(res, 'Postingan tidak ditemukan.', 404); return null; }
  const c = db.get('SELECT * FROM communities WHERE id=?', p.community_id);
  if (!isMember(c, req.user.id) && !CF.isPengurus(c, req.user.id)) { bad(res, 'Hanya anggota yang dapat mengakses postingan.', 403); return null; }
  return { p, c };
}
router.post('/community-posts/:id/report', (req, res) => {
  const x = postFor(req, res); if (!x) return;
  if (x.p.user_id === req.user.id) return bad(res, 'Tidak dapat melaporkan postingan sendiri.');
  const reason = String(req.body?.reason || '').trim().slice(0, 200) || 'Tidak sesuai aturan';
  if (db.run('INSERT OR IGNORE INTO community_post_reports VALUES(?,?,?,?)', x.p.id, req.user.id, reason, iso()).changes)
    for (const h of CF.humasOf(x.c)) notify(h.id, { type: 'KOMUNITAS', title: `Laporan postingan di ${x.c.name}`, body: 'Ada postingan yang dilaporkan anggota. Mohon ditinjau.', link: `#/community/${x.c.id}?tab=kelola`, key: `rep:${x.p.id}:${h.id}` });
  res.json({ ok: true });
});
router.post('/community-posts/:id/hide', (req, res) => {
  const x = postFor(req, res); if (!x) return;
  const own = x.p.user_id === req.user.id;
  if (!own && !CF.isPengurus(x.c, req.user.id)) return bad(res, 'Hanya Humas/pengurus yang dapat menyembunyikan postingan.', 403);
  db.run('UPDATE community_posts SET hidden=1, hidden_by=? WHERE id=?', req.user.id, x.p.id);
  I.voidPoints(x.p.user_id, 'COMM_POST', `post:${x.p.id}`); // poin postingan yang dihapus/disembunyikan dibatalkan
  if (!own) notify(x.p.user_id, { type: 'KOMUNITAS', title: `Postinganmu di ${x.c.name} disembunyikan`, body: String(req.body?.reason || 'Tidak sesuai aturan main komunitas.').slice(0, 200), link: `#/community/${x.c.id}`, key: `hide:${x.p.id}` });
  res.json({ ok: true });
});

// ---------- Kelola (Humas & pengurus) ----------
function manager(req, res, needHumas = true) {
  const c = commById(req.params.id); if (!c) { bad(res, 'Komunitas tidak ditemukan.', 404); return null; }
  if (needHumas ? !CF.isHumas(c, req.user.id) : !CF.isPengurus(c, req.user.id)) { bad(res, needHumas ? 'Hanya Humas komunitas yang dapat mengakses.' : 'Hanya pengurus komunitas yang dapat mengakses.', 403); return null; }
  return c;
}
router.get('/communities/:id/manage', (req, res) => {
  const c = manager(req, res, false); if (!c) return;
  const humas = CF.isHumas(c, req.user.id);
  const days = P('community_approval_days');
  const reqs = humas ? db.all(`SELECT r.id, r.wa, r.experience, r.reason, r.status, r.created_at, r.decided_at, r.reject_reason, u.name, u.pn, un.name unit, d.name decided_by
    FROM community_requests r JOIN users u ON u.id=r.user_id LEFT JOIN units un ON un.id=u.unit_id LEFT JOIN users d ON d.id=r.decided_by WHERE r.community_id=? ORDER BY (r.status='MENUNGGU') DESC, r.created_at DESC LIMIT 100`, c.id)
    .map((r) => ({ ...r, overdue: r.status === 'MENUNGGU' && (now() - new Date(r.created_at)) / 864e5 >= days, wa_link: r.status === 'MENUNGGU' ? CF.waLink(r.wa, `Halo ${r.name}, saya Humas ${c.name}. Terima kasih sudah mendaftar 🙌`) : null })) : [];
  const reported = db.all(`SELECT p.id, p.body, p.created_at, u.name author, count(r.user_id) reports, group_concat(r.reason, '; ') reasons FROM community_posts p JOIN community_post_reports r ON r.post_id=p.id JOIN users u ON u.id=p.user_id
    WHERE p.community_id=? AND p.hidden=0 GROUP BY p.id ORDER BY reports DESC`, c.id);
  const evs = db.all('SELECT id, title, kind, start_at, location FROM events WHERE community_id=? AND start_at>=? AND start_at<=? ORDER BY start_at', c.id, iso(+now() - 14 * 864e5), iso(+now() + 30 * 864e5))
    .map((e) => ({ ...e, attendees: humas ? db.all(`SELECT u.id user_id, u.name, un.name unit, r.status FROM community_members m JOIN users u ON u.id=m.user_id LEFT JOIN units un ON un.id=u.unit_id
      LEFT JOIN event_regs r ON r.event_id=? AND r.user_id=m.user_id WHERE m.community_id=? ORDER BY (r.status='HADIR') DESC, (r.status='TERDAFTAR') DESC, u.name LIMIT 300`, e.id, c.id) : [], started: new Date(e.start_at) <= new Date(+now() + 36e5) }));
  res.json({ is_humas: humas, approval_days: days, requests: reqs, reported, events: evs, kinds: c.dimension === 'PHYSIC' ? ['LATIHAN', 'SPARING', 'TURNAMEN', 'KEGIATAN'] : ['LATIHAN', 'PENAMPILAN', 'LOMBA', 'KEGIATAN'],
    profile: { description: c.description, schedule: c.schedule, rules: c.rules || CM.DEFAULT_RULES, wall: CF.parseWall(c) } });
});
router.post('/community-requests/:rid/decide', (req, res) => {
  const r = db.get("SELECT * FROM community_requests WHERE id=? AND status='MENUNGGU'", req.params.rid);
  if (!r) return bad(res, 'Pendaftaran tidak ditemukan atau sudah diproses.', 404);
  const c = db.get('SELECT * FROM communities WHERE id=?', r.community_id);
  if (!CF.isHumas(c, req.user.id)) return bad(res, 'Hanya Humas komunitas yang dapat memproses pendaftaran.', 403);
  if (r.user_id === req.user.id) return bad(res, 'Pendaftaranmu sendiri diproses oleh Humas lain.', 403);
  const approve = req.body?.approve === true;
  const reason = String(req.body?.reason || '').trim().slice(0, 300);
  if (!approve && reason.length < 5) return bad(res, 'Tuliskan alasan penolakan (minimal 5 karakter) agar pendaftar memahami.');
  db.tx(() => {
    db.run('UPDATE community_requests SET status=?, decided_by=?, decided_at=?, reject_reason=? WHERE id=?', approve ? 'DISETUJUI' : 'DITOLAK', req.user.id, iso(), approve ? null : reason, r.id);
    if (approve && db.run('INSERT OR IGNORE INTO community_members VALUES(?,?,?)', c.id, r.user_id, iso()).changes)
      logPart(r.user_id, c.dimension === 'PHYSIC' ? 'BSC' : 'COMM', 'JOIN_COMMUNITY', c.code);
  });
  let pts = { awarded: 0 };
  if (approve) {
    const joinedThisYear = db.get("SELECT count(*) n FROM sobat_points WHERE user_id=? AND activity='COMM_JOIN' AND year=? AND voided=0", r.user_id, I.yearOf()).n;
    if (joinedThisYear < P('pts_comm_join_max')) pts = I.award(r.user_id, { source: 'COMMUNITY', pillar: c.dimension, activity: 'COMM_JOIN', ref: `comm:${c.id}`, raw: P('pts_comm_join'), label: `Bergabung ${c.name}` });
  }
  notify(r.user_id, approve
    ? { type: 'KOMUNITAS', title: `Selamat datang di ${c.name}! 🎉`, body: 'Pendaftaranmu disetujui Humas. Timeline, chat, dan grup komunitas kini terbuka.', link: `#/community/${c.id}`, key: `creq-ok:${r.id}` }
    : { type: 'KOMUNITAS', title: `Pendaftaran ${c.name} belum disetujui`, body: `Alasan: ${reason}. Kamu dapat mendaftar kembali setelah ${P('community_reapply_days')} hari.`, link: `#/community/${c.id}`, key: `creq-no:${r.id}` });
  res.json({ ok: true, points: pts.awarded });
});
const KIND_OK = (c, k) => (c.dimension === 'PHYSIC' ? ['LATIHAN', 'SPARING', 'TURNAMEN', 'KEGIATAN'] : ['LATIHAN', 'PENAMPILAN', 'LOMBA', 'KEGIATAN']).includes(k);
router.post('/communities/:id/events', (req, res) => {
  const c = manager(req, res, false); if (!c) return;
  const b = req.body || {};
  const title = String(b.title || '').trim().slice(0, 120); if (title.length < 3) return bad(res, 'Judul kegiatan minimal 3 karakter.');
  if (!KIND_OK(c, b.kind)) return bad(res, 'Jenis kegiatan tidak dikenal.');
  if (!V.isYmd(b.date) || !/^\d{2}:\d{2}$/.test(String(b.time || ''))) return bad(res, 'Tanggal/jam tidak valid.');
  const start = new Date(`${b.date}T${b.time}:00`); if (isNaN(start) || start < now()) return bad(res, 'Waktu kegiatan harus di masa depan.');
  const hours = Math.min(12, Math.max(1, Number(b.hours) || 2));
  const quota = b.quota ? V.intIn(b.quota, 1, 5000) : null; if (b.quota && !quota) return bad(res, 'Kuota 1–5000.');
  const id = Number(db.run('INSERT INTO events(title,description,dimension,community_id,start_at,end_at,location,mode,quota,created_by,created_at,kind) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
    title, String(b.description || '').slice(0, 500) || null, c.dimension, c.id, iso(start), iso(+start + hours * 36e5), String(b.location || 'Menyusul').slice(0, 120), 'OFFLINE', quota, req.user.id, iso(), b.kind).lastInsertRowid);
  for (const m of db.all('SELECT user_id FROM community_members WHERE community_id=? AND user_id!=?', c.id, req.user.id))
    notify(m.user_id, { type: 'KOMUNITAS', title: `${CF.EVENT_KINDS[b.kind]} baru: ${title}`, body: `${c.name} · ${start.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`, link: `#/community/${c.id}`, key: `cev:${id}:${m.user_id}` });
  res.json({ ok: true, id });
});
// Humas mencatat kehadiran (check-in) anggota → poin hadir / sparing-penampilan.
router.post('/communities/:id/attend', (req, res) => {
  const c = manager(req, res, true); if (!c) return;
  const e = db.get('SELECT * FROM events WHERE id=? AND community_id=?', Number(req.body?.event_id), c.id);
  if (!e) return bad(res, 'Kegiatan tidak ditemukan.', 404);
  if (new Date(e.start_at) > new Date(+now() + 36e5)) return bad(res, 'Kehadiran dapat dicatat saat kegiatan berlangsung.');
  const uid = Number(req.body?.user_id);
  if (!isMember(c, uid)) return bad(res, 'Pegawai bukan anggota komunitas ini.');
  const present = req.body?.present !== false;
  db.run(`INSERT INTO event_regs(event_id,user_id,status,registered_at,checkin_at) VALUES(?,?,?,?,?) ON CONFLICT(event_id,user_id) DO UPDATE SET status=excluded.status, checkin_at=excluded.checkin_at`, e.id, uid, present ? 'HADIR' : 'TERDAFTAR', iso(), present ? iso() : null);
  let pts = { awarded: 0 };
  if (present) {
    const compete = CF.COMPETE_KINDS.includes(e.kind);
    once(uid, c.dimension === 'PHYSIC' ? 'BSC' : 'COMM', 'CHECKIN', `event:${e.id}`);
    pts = I.award(uid, { source: 'COMMUNITY', pillar: c.dimension, activity: 'COMM_ATTEND', ref: `event:${e.id}`, raw: P(compete ? 'pts_comm_compete' : 'pts_comm_attend'), label: `${CF.EVENT_KINDS[e.kind] || 'Kegiatan'} ${c.name}` });
  } else I.voidPoints(uid, 'COMM_ATTEND', `event:${e.id}`);
  res.json({ ok: true, points: pts.awarded });
});
router.put('/communities/:id/profile-edit', (req, res) => {
  const c = manager(req, res, false); if (!c) return;
  const b = req.body || {};
  const str = (v, n) => String(v ?? '').trim().slice(0, n);
  const description = str(b.description, 300); if (description.length < 10) return bad(res, 'Deskripsi minimal 10 karakter.');
  const wall = Array.isArray(b.wall) ? b.wall.slice(0, 20).map((w) => ({ title: str(w?.title, 100), year: str(w?.year, 10), note: str(w?.note, 160) })).filter((w) => w.title.length >= 3) : CF.parseWall(c);
  db.run('UPDATE communities SET description=?, schedule=?, rules=?, wall=? WHERE id=?', description, str(b.schedule, 120) || null, str(b.rules, 1500) || null, JSON.stringify(wall), c.id);
  res.json({ ok: true });
});

// ======================= HAPPY SOUL =======================
const SOUL_DISCLAIMER = 'Soul Profile adalah skrining awal untuk mengenali kondisimu, BUKAN diagnosis klinis. Hasil bersifat rahasia — hanya kamu yang dapat melihatnya. Atasan, admin, dan HC hanya menerima data agregat tanpa identitas.';
router.get('/soul/profile', (req, res) => {
  const hist = db.all('SELECT id, level, crisis, created_at FROM soul_screenings WHERE user_id=? ORDER BY created_at DESC LIMIT 20', req.user.id);
  const next = hist[0] ? new Date(+new Date(hist[0].created_at) + P('soul_screening_interval_days') * 864e5) : null;
  res.json({ scale: INI.SOUL_SCALE, sections: INI.SOUL_SECTIONS.map((s) => ({ key: s.key, label: s.label, desc: s.desc, items: s.items.map(([code, text]) => ({ code, text })) })),
    disclaimer: SOUL_DISCLAIMER, history: hist.map((h) => ({ ...h, crisis: !!h.crisis, level_label: I.LEVEL_TEXT[h.level]?.title })), next_due: next?.toISOString() || null,
    interval_days: P('soul_screening_interval_days'), emergency: params.str('emergency_contact') });
});
router.post('/soul/screening', (req, res) => {
  const last = db.get('SELECT created_at FROM soul_screenings WHERE user_id=? ORDER BY created_at DESC LIMIT 1', req.user.id);
  if (last && now() - new Date(last.created_at) < 6 * 36e5) return bad(res, 'Kamu baru saja mengisi Soul Profile. Coba lagi beberapa jam lagi agar hasilnya bermakna.', 429);
  let r; try { r = I.scoreSoul(req.body?.answers); } catch (e) { return fail(res, e); }
  const id = Number(db.run('INSERT INTO soul_screenings(user_id,answers_enc,scores,level,crisis,created_at) VALUES(?,?,?,?,?,?)', req.user.id, encrypt(JSON.stringify(req.body.answers)), JSON.stringify(r.scores), r.level, r.crisis ? 1 : 0, iso()).lastInsertRowid);
  logPart(req.user.id, 'SOUL-PROFILE', 'SCREENING', `soul:${id}`);
  res.json({ ok: true, id });
});
router.get('/soul/screenings/:id', (req, res) => {
  const s = db.get('SELECT id, scores, level, crisis, created_at FROM soul_screenings WHERE id=? AND user_id=?', req.params.id, req.user.id); // hanya pemilik
  if (!s) return bad(res, 'Hasil tidak ditemukan.', 404);
  const scores = json(s.scores, {});
  const prev = db.get('SELECT scores, created_at FROM soul_screenings WHERE user_id=? AND created_at<? ORDER BY created_at DESC LIMIT 1', req.user.id, s.created_at);
  res.json({ id: s.id, created_at: s.created_at, level: s.level, crisis: !!s.crisis, level_text: I.LEVEL_TEXT[s.level], scores, prev: prev ? { created_at: prev.created_at, scores: json(prev.scores, {}) } : null,
    sections: INI.SOUL_SECTIONS.map((x) => ({ key: x.key, label: x.label, max: x.items.length * 3 })), recommendations: I.soulRecommendations(scores),
    disclaimer: SOUL_DISCLAIMER, emergency: params.str('emergency_contact') });
});

// ---------- Soul Journey ----------
const ymdLocal = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
function challengeProgress(uid, ch) {
  const st = db.get('SELECT started_at FROM selfcare_challenges WHERE user_id=? AND code=?', uid, ch.key);
  if (!st) return { ...ch, started: false, done_days: 0 };
  const acts = ch.activities ? `AND activity IN (${ch.activities.map(() => '?').join(',')})` : '';
  const days = db.all(`SELECT DISTINCT date FROM selfcare_logs WHERE user_id=? AND date>=? ${acts} ORDER BY date`, uid, ymdLocal(st.started_at), ...(ch.activities || [])).map((r) => r.date);
  return { ...ch, started: true, started_at: st.started_at, done_days: Math.min(ch.days, days.length), days_list: days, completed: days.length >= ch.days };
}
router.get('/soul/journey', (req, res) => {
  const uid = req.user.id;
  const last = db.get('SELECT id, level, scores, created_at FROM soul_screenings WHERE user_id=? ORDER BY created_at DESC LIMIT 1', uid);
  const moods = db.all('SELECT date, mood FROM moods WHERE user_id=? AND date>=? ORDER BY date', uid, ymdLocal(+now() - 13 * 864e5));
  const logs = db.all('SELECT id, activity, date, minutes, note_enc, mood_after, created_at FROM selfcare_logs WHERE user_id=? ORDER BY created_at DESC LIMIT 30', uid)
    .map(({ note_enc, ...l }) => ({ ...l, note: note_enc ? decrypt(note_enc) : null })); // refleksi hanya untuk pemilik
  const days = new Set(db.all('SELECT DISTINCT date FROM selfcare_logs WHERE user_id=?', uid).map((r) => r.date));
  let streak = 0; for (let d = days.has(ymdLocal(now())) ? new Date(now()) : new Date(+now() - 864e5); days.has(ymdLocal(d)); d = new Date(+d - 864e5)) streak++;
  const lowMood = moods.slice(-3).filter((m) => ['HUJAN', 'BADAI'].includes(m.mood)).length >= 2;
  const recs = last ? I.soulRecommendations(json(last.scores, {})).activities : (lowMood ? ['BREATH', 'RELAX', 'REFLECT'] : ['GRATITUDE', 'MINDFUL', 'BREATH']);
  res.json({ last: last ? { id: last.id, level: last.level, level_label: I.LEVEL_TEXT[last.level]?.title, created_at: last.created_at } : null, moods, low_mood: lowMood,
    activities: INI.SELFCARE.map((a) => ({ ...a, recommended: recs.includes(a.key) })), challenges: INI.SELFCARE_CHALLENGES.map((ch) => challengeProgress(uid, ch)),
    logs, streak, total: days.size, today_done: days.has(ymdLocal(now())), reminder: req.user.prefs?.selfcare_reminder !== false });
});
router.post('/soul/selfcare', (req, res) => {
  const a = INI.SELFCARE.find((x) => x.key === req.body?.activity); if (!a) return bad(res, 'Aktivitas tidak dikenal.');
  const note = String(req.body?.note || '').trim().slice(0, 1000);
  const mood = req.body?.mood_after == null || req.body.mood_after === '' ? null : V.intIn(req.body.mood_after, 1, 5);
  if (req.body?.mood_after != null && req.body.mood_after !== '' && mood == null) return bad(res, 'Nilai perasaan 1–5.');
  const today = ymdLocal(now());
  if (db.get('SELECT count(*) n FROM selfcare_logs WHERE user_id=? AND date=?', req.user.id, today).n >= 20) return bad(res, 'Batas pencatatan harian tercapai.', 429);
  db.run('INSERT INTO selfcare_logs(user_id,activity,date,minutes,note_enc,mood_after,created_at) VALUES(?,?,?,?,?,?,?)', req.user.id, a.key, today, a.minutes, note ? encrypt(note) : null, mood, iso());
  once(req.user.id, 'SOUL-JOURNEY', 'SELFCARE', today);
  const done = INI.SELFCARE_CHALLENGES.map((ch) => challengeProgress(req.user.id, ch)).filter((ch) => ch.completed);
  for (const ch of done) notify(req.user.id, { type: 'PROGRAM', title: `${ch.name} selesai! 🌿`, body: 'Hebat, kamu konsisten merawat diri. Pertahankan ya.', link: '#/soul-journey', key: `scc:${ch.key}:${req.user.id}:${ch.started_at}` });
  res.json({ ok: true });
});
router.post('/soul/challenges/:code/start', (req, res) => {
  const ch = INI.SELFCARE_CHALLENGES.find((x) => x.key === req.params.code); if (!ch) return bad(res, 'Challenge tidak dikenal.', 404);
  const cur = challengeProgress(req.user.id, ch);
  if (cur.started && !cur.completed) return res.json({ ok: true }); // sedang berjalan: jangan mengulang hitungan hari dari nol
  db.run('INSERT INTO selfcare_challenges VALUES(?,?,?) ON CONFLICT(user_id,code) DO UPDATE SET started_at=excluded.started_at', req.user.id, ch.key, iso());
  once(req.user.id, 'SOUL-JOURNEY', 'JOIN_CHALLENGE', ch.key);
  res.json({ ok: true });
});

// ---------- Teman Cerita BRILiaN ----------
router.get('/teman-cerita', (req, res) => {
  const mine = db.all("SELECT b.id, b.start_at, b.mode, b.status, u.name provider FROM bookings b LEFT JOIN users u ON u.id=b.provider_id WHERE b.user_id=? AND b.type='HSC' ORDER BY b.start_at DESC LIMIT 20", req.user.id);
  const slots = db.get("SELECT count(*) n, min(s.start_at) first FROM provider_slots s JOIN users u ON u.id=s.provider_id WHERE u.provider_type='HSC' AND u.is_active=1 AND s.is_booked=0 AND s.start_at>?", iso());
  res.json({ psychologists: INI.PSYCHOLOGISTS, bookings: mine, slots: slots.n, first_slot: slots.first, emergency: params.str('emergency_contact'),
    sla: [['Konfirmasi booking', '≤ 1 hari kerja'], ['Sesi pertama online/chat', '≤ 3 hari kerja'], ['Sesi tatap muka (in-house)', '≤ 7 hari kerja'], ['Tindak lanjut/rujukan', 'Sesuai kesepakatan dengan psikolog']],
    channels: [['ONLINE', 'Konseling online (video call)'], ['OFFLINE', 'Konseling in-house / tatap muka'], ['CHAT', 'Chat dengan psikolog']] });
});

// ======================= LEARNING (Soul Library & Financial Learning) =======================
const quizOf = (code) => (Object.hasOwn(INI.QUIZZES, String(code)) ? INI.QUIZZES[code] : null);
const quizMeta = (uid, code) => {
  const q = quizOf(code); if (!q) return null;
  const a = db.all('SELECT correct, total, created_at FROM quiz_attempts WHERE user_id=? AND quiz_code=? ORDER BY id', uid, code);
  return { code, title: q.title, questions: q.questions.length, attempts: a.length, first: a[0] || null, best: a.length ? Math.max(...a.map((x) => Math.round((x.correct / x.total) * 100))) : null };
};
function contentsOf(where, args, uid) {
  return db.all(`SELECT c.id, c.title, c.type, c.dimension, c.summary, c.duration_min, c.topic, c.module_code, c.series, c.published_at,
    (SELECT 1 FROM content_bookmarks b WHERE b.content_id=c.id AND b.user_id=?) bookmarked, (SELECT pct FROM content_progress p WHERE p.content_id=c.id AND p.user_id=?) pct,
    (SELECT 1 FROM content_views v WHERE v.content_id=c.id AND v.user_id=?) viewed FROM contents c WHERE ${where} ORDER BY c.published_at DESC`, uid, uid, uid, ...args);
}
router.get('/learning/:dim', (req, res) => {
  const dim = req.params.dim; if (!['SOUL', 'FINANCIAL'].includes(dim)) return bad(res, 'Learning center tidak dikenal.', 404);
  const uid = req.user.id; const stage = W.careerStageOf(req.user);
  const all = contentsOf('c.dimension=? AND c.module_code IS NOT NULL', [dim], uid);
  let focus = [];
  if (dim === 'SOUL') { const last = db.get('SELECT scores FROM soul_screenings WHERE user_id=? ORDER BY created_at DESC LIMIT 1', uid); focus = last ? I.soulRecommendations(json(last.scores, {})).modules : []; }
  const modules = INI.MODULES.filter((m) => m[1] === dim).map(([code, , track, title, summary, mstage]) => {
    const items = all.filter((c) => c.module_code === code);
    const done = items.filter((c) => c.viewed || (c.pct || 0) >= 80).length;
    return { code, track, title, summary, stage: mstage, recommended: dim === 'FINANCIAL' ? mstage === stage : focus.includes(code), items, done, total: items.length, quiz: quizMeta(uid, code) };
  });
  modules.sort((a, b) => b.recommended - a.recommended); // personalisasi hanya mengurutkan — semua modul tetap terbuka
  const bookmarks = contentsOf('c.id IN (SELECT content_id FROM content_bookmarks WHERE user_id=?) AND c.dimension=?', [uid, dim], uid);
  const history = db.all(`SELECT c.id, c.title, c.type, c.duration_min, p.pct, p.updated_at FROM content_progress p JOIN contents c ON c.id=p.content_id WHERE p.user_id=? AND c.dimension=? ORDER BY p.updated_at DESC LIMIT 10`, uid, dim);
  const articles = dim === 'FINANCIAL' ? contentsOf("c.dimension='FINANCIAL' AND c.type='ARTIKEL'", [], uid).slice(0, 12) : [];
  const quizzes = modules.filter((m) => m.quiz);
  res.json({ dim, stage, modules, bookmarks, history, articles,
    stats: { read: all.filter((c) => c.viewed).length, total: all.length, quizzes_done: quizzes.filter((m) => m.quiz.attempts).length, quizzes: quizzes.length, minutes: all.filter((c) => c.viewed).reduce((s, c) => s + (c.duration_min || 0), 0) } });
});
router.get('/contents/:id/meta', (req, res) => {
  const c = db.get('SELECT id, title, series, module_code, duration_min, type, points FROM contents WHERE id=?', req.params.id); if (!c) return bad(res, 'Konten tidak ditemukan.', 404);
  const pr = db.get('SELECT pct, pos_sec, completed_at FROM content_progress WHERE user_id=? AND content_id=?', req.user.id, c.id);
  const quiz = INI.TALKS_QUIZ[c.title] || (c.module_code && INI.QUIZZES[c.module_code] ? c.module_code : null);
  res.json({ bookmarked: !!db.get('SELECT 1 FROM content_bookmarks WHERE user_id=? AND content_id=?', req.user.id, c.id), progress: pr || null, points: json(c.points, []),
    quiz: quiz ? quizMeta(req.user.id, quiz) : null, talks: c.series === 'BRILiaN Talks', watch_points: c.series === 'BRILiaN Talks' ? P('pts_talks_watch') : 0, demo_speed: P('video_demo_speed') });
});
router.post('/contents/:id/bookmark', (req, res) => {
  const c = db.get('SELECT id FROM contents WHERE id=?', req.params.id); if (!c) return bad(res, 'Konten tidak ditemukan.', 404);
  const on = req.body?.on !== false;
  if (on) db.run('INSERT OR IGNORE INTO content_bookmarks VALUES(?,?,?)', req.user.id, c.id, iso()); else db.run('DELETE FROM content_bookmarks WHERE user_id=? AND content_id=?', req.user.id, c.id);
  res.json({ ok: true, bookmarked: on });
});
// Progres baca/tonton (posisi terakhir tersimpan). Poin tonton Talks: ≥ 80% durasi, sekali per video, maks. N video/hari.
router.post('/contents/:id/progress', (req, res) => {
  const c = db.get('SELECT * FROM contents WHERE id=?', req.params.id); if (!c) return bad(res, 'Konten tidak ditemukan.', 404);
  const pct = V.intIn(Math.round(Number(req.body?.pct)), 0, 100); if (pct == null) return bad(res, 'Progres 0–100.');
  const durSec = Math.max(60, (c.duration_min || 1) * 60);
  const pos = Math.min(durSec, Math.max(0, Math.round(Number(req.body?.pos_sec) || 0)));
  const cur = db.get('SELECT * FROM content_progress WHERE user_id=? AND content_id=?', req.user.id, c.id);
  if (!cur) db.run('INSERT INTO content_progress(user_id,content_id,pct,pos_sec,started_at,updated_at) VALUES(?,?,?,?,?,?)', req.user.id, c.id, pct, pos, iso(), iso());
  else db.run('UPDATE content_progress SET pct=max(pct,?), pos_sec=?, updated_at=? WHERE user_id=? AND content_id=?', pct, pos, iso(), req.user.id, c.id);
  const started = cur ? new Date(cur.started_at) : now();
  let points = 0, note = null;
  if (pct >= 80) {
    db.run('UPDATE content_progress SET completed_at=coalesce(completed_at,?) WHERE user_id=? AND content_id=?', iso(), req.user.id, c.id);
    if (db.run('INSERT OR IGNORE INTO content_views VALUES(?,?,?)', c.id, req.user.id, iso()).changes) logPart(req.user.id, c.program_code, c.series ? 'WATCH_TALKS' : 'READ_CONTENT', `content:${c.id}`);
    if (c.series === 'BRILiaN Talks' && c.type === 'VIDEO') {
      // Anti-lompat: waktu tonton nyata minimal 80% durasi (dipercepat × video_demo_speed pada prototipe).
      const minSec = (0.8 * durSec) / Math.max(1, P('video_demo_speed'));
      const watchedToday = db.get("SELECT count(*) n FROM sobat_points WHERE user_id=? AND activity='TALKS_WATCH' AND day=? AND voided=0", req.user.id, I.wibDay()).n;
      if ((now() - started) / 1000 + 1 < minSec) note = 'Tonton hingga ≥ 80% durasi untuk mendapatkan poin.';
      else if (db.get("SELECT 1 FROM sobat_points WHERE user_id=? AND activity='TALKS_WATCH' AND ref=?", req.user.id, `content:${c.id}`)) note = null;
      else if (watchedToday >= P('pts_talks_watch_daily')) note = `Poin tonton maksimal ${P('pts_talks_watch_daily')} video per hari.`;
      else points = I.award(req.user.id, { source: 'TALKS', activity: 'TALKS_WATCH', ref: `content:${c.id}`, raw: P('pts_talks_watch'), label: `Menonton ${c.title}` }).awarded;
    }
  }
  res.json({ ok: true, points, note });
});
router.get('/quiz/:code', (req, res) => {
  const q = quizOf(req.params.code); if (!q) return bad(res, 'Kuis tidak ditemukan.', 404);
  res.json({ ...quizMeta(req.user.id, req.params.code), items: q.questions.map(([text, options], i) => ({ i, text, options })) }); // tanpa kunci jawaban
});
router.post('/quiz/:code', (req, res) => {
  const code = req.params.code; const q = quizOf(code); if (!q) return bad(res, 'Kuis tidak ditemukan.', 404);
  const ans = req.body?.answers;
  if (!Array.isArray(ans) || ans.length !== q.questions.length || !ans.every((a, i) => Number.isInteger(a) && a >= 0 && a < q.questions[i][1].length)) return bad(res, 'Jawab semua pertanyaan terlebih dahulu.');
  if (db.get('SELECT count(*) n FROM quiz_attempts WHERE user_id=? AND quiz_code=? AND created_at>=?', req.user.id, code, iso(+now() - 36e5)).n >= 10) return bad(res, 'Terlalu banyak percobaan. Coba lagi nanti.', 429);
  const review = q.questions.map(([, , key], i) => ({ correct: ans[i] === key, answer: key }));
  const correct = review.filter((r) => r.correct).length;
  const first = !db.get('SELECT 1 FROM quiz_attempts WHERE user_id=? AND quiz_code=?', req.user.id, code);
  db.run('INSERT INTO quiz_attempts(user_id,quiz_code,correct,total,created_at) VALUES(?,?,?,?,?)', req.user.id, code, correct, q.questions.length, iso());
  const isTalks = Object.values(INI.TALKS_QUIZ).includes(code);
  const mod = INI.MODULES.find((m) => m[0] === code);
  if (first) logPart(req.user.id, isTalks ? 'TALKS-CENTER' : mod?.[1] === 'SOUL' ? 'SOUL-LIBRARY' : 'FIN-LEARN', 'QUIZ', code);
  let points = 0;
  if (isTalks && first) points = I.award(req.user.id, { source: 'TALKS', activity: 'TALKS_QUIZ', ref: code, raw: Math.round((correct / q.questions.length) * P('pts_talks_quiz_max')), label: q.title }).awarded; // hanya percobaan pertama
  res.json({ ok: true, correct, total: q.questions.length, score: Math.round((correct / q.questions.length) * 100), review, first, points });
});

// ======================= BRILiaN TALKS CENTER =======================
const challengeOf = (e) => json(e.meta, {})?.challenge || INI.TALKS_CHALLENGES[e.id % INI.TALKS_CHALLENGES.length];
router.get('/talks', (req, res) => {
  const uid = req.user.id; const map = AUD.unitMap();
  const base = `SELECT e.*, (SELECT status FROM event_regs WHERE event_id=e.id AND user_id=?) my_status, (SELECT count(*) FROM event_regs WHERE event_id=e.id AND status!='BATAL') registered,
    (SELECT 1 FROM talks_challenge_done d WHERE d.event_id=e.id AND d.user_id=?) ch_done FROM events e JOIN programs p ON p.id=e.program_id WHERE p.code IN ('TALKS','TALKS-FIN')`;
  const shape = ({ target, checkin_code, meta, ...e }) => ({ ...e, challenge: challengeOf({ ...e, meta }), challenge_until: iso(+new Date(e.start_at) + P('talks_challenge_days') * 864e5), checkin_open: now() >= new Date(+new Date(e.start_at) - 36e5) && now() <= new Date(+new Date(e.end_at || e.start_at) + 24 * 36e5) });
  const upcoming = db.all(`${base} AND coalesce(e.end_at, e.start_at)>=? ORDER BY e.start_at LIMIT 12`, uid, uid, iso()).filter((e) => audienceOk(e, req.user, map)).map(shape);
  const past = db.all(`${base} AND coalesce(e.end_at, e.start_at)<? AND e.start_at>=? ORDER BY e.start_at DESC LIMIT 6`, uid, uid, iso(), iso(+now() - P('talks_challenge_days') * 864e5)).filter((e) => audienceOk(e, req.user, map)).map(shape);
  const ondemand = db.all(`SELECT c.id, c.title, c.summary, c.duration_min, c.type, c.published_at, (SELECT pct FROM content_progress p WHERE p.content_id=c.id AND p.user_id=?) pct, (SELECT pos_sec FROM content_progress p WHERE p.content_id=c.id AND p.user_id=?) pos_sec,
    (SELECT 1 FROM sobat_points s WHERE s.user_id=? AND s.activity='TALKS_WATCH' AND s.ref='content:'||c.id) earned FROM contents c WHERE c.series='BRILiaN Talks' ORDER BY c.published_at DESC`, uid, uid, uid)
    .map((c) => ({ ...c, quiz: INI.TALKS_QUIZ[c.title] ? quizMeta(uid, INI.TALKS_QUIZ[c.title]) : null }));
  const quizzes = Object.values(INI.TALKS_QUIZ).map((code) => quizMeta(uid, code));
  res.json({ upcoming, past, ondemand, quizzes, sobat: I.sobatSummary(req.user), points: { attend: P('pts_talks_attend'), watch: P('pts_talks_watch'), challenge: P('pts_talks_challenge'), quiz: P('pts_talks_quiz_max'), watch_daily: P('pts_talks_watch_daily') } });
});
function talksEvent(req, res) {
  const e = db.get("SELECT e.* FROM events e JOIN programs p ON p.id=e.program_id WHERE e.id=? AND p.code IN ('TALKS','TALKS-FIN')", req.params.id);
  if (!e || !audienceOk(e, req.user)) { bad(res, 'Agenda BRILiaN Talks tidak ditemukan.', 404); return null; }
  return e;
}
// Kode kehadiran pendek: batasi tebakan (5 salah / 15 menit per pegawai per sesi).
const codeFails = new Map(); const CODE_MAX = 5, CODE_WINDOW = 15 * 60e3;
router.post('/talks/:id/checkin', (req, res) => {
  const e = talksEvent(req, res); if (!e) return;
  const start = new Date(e.start_at), end = new Date(e.end_at || +start + 2 * 36e5);
  if (now() < new Date(+start - 36e5) || now() > new Date(+end + 24 * 36e5)) return bad(res, 'Check-in hanya dapat dilakukan saat sesi berlangsung.');
  const code = String(req.body?.code || '').trim().toUpperCase();
  const fk = `${req.user.id}:${e.id}`; const fails = (codeFails.get(fk) || []).filter((t) => Date.now() - t < CODE_WINDOW);
  if (fails.length >= CODE_MAX) return bad(res, 'Terlalu banyak percobaan kode. Coba lagi 15 menit lagi atau hubungi host.', 429);
  if (!e.checkin_code || code !== e.checkin_code.toUpperCase()) { codeFails.set(fk, [...fails, Date.now()]); if (codeFails.size > 5000) codeFails.clear(); return bad(res, 'Kode kehadiran salah. Lihat kode/QR yang ditampilkan host.'); }
  codeFails.delete(fk);
  db.run(`INSERT INTO event_regs(event_id,user_id,status,registered_at,checkin_at) VALUES(?,?,?,?,?) ON CONFLICT(event_id,user_id) DO UPDATE SET status='HADIR', checkin_at=excluded.checkin_at`, e.id, req.user.id, 'HADIR', iso(), iso());
  once(req.user.id, 'TALKS', 'CHECKIN', `event:${e.id}`);
  const pts = I.award(req.user.id, { source: 'TALKS', activity: 'TALKS_ATTEND', ref: `event:${e.id}`, raw: P('pts_talks_attend'), label: `Hadir ${e.title}` });
  res.json({ ok: true, points: pts.awarded });
});
router.post('/talks/:id/challenge', (req, res) => {
  const e = talksEvent(req, res); if (!e) return;
  const start = new Date(e.start_at);
  if (now() < start) return bad(res, 'Challenge terbuka setelah sesi dimulai.');
  if (now() > new Date(+start + P('talks_challenge_days') * 864e5)) return bad(res, `Challenge hanya berlaku ${P('talks_challenge_days')} hari setelah sesi.`);
  const reflection = String(req.body?.reflection || '').trim().slice(0, 1000);
  if (reflection.length < 10) return bad(res, 'Ceritakan singkat apa yang kamu lakukan (minimal 10 karakter).');
  if (!db.run('INSERT OR IGNORE INTO talks_challenge_done VALUES(?,?,?,?)', req.user.id, e.id, reflection, iso()).changes) return bad(res, 'Challenge sesi ini sudah kamu selesaikan.');
  logPart(req.user.id, 'TALKS-CH', 'CHALLENGE_DONE', `event:${e.id}`);
  const pts = I.award(req.user.id, { source: 'TALKS', activity: 'TALKS_CHALLENGE', ref: `event:${e.id}`, raw: P('pts_talks_challenge'), label: `Challenge ${e.title}` });
  res.json({ ok: true, points: pts.awarded });
});

// ======================= SI SOBAT BRILiaN =======================
router.get('/sobat', (req, res) => {
  const scope = ['NASIONAL', 'RO', 'UNIT'].includes(req.query.scope) ? req.query.scope : 'NASIONAL';
  const s = I.sobatSummary(req.user);
  const rows = db.all('SELECT source, activity, label, raw, points, day, voided, created_at FROM sobat_points WHERE user_id=? AND year=? ORDER BY created_at DESC', req.user.id, s.year);
  const bySource = {}; for (const r of rows) if (!r.voided) bySource[r.source] = (bySource[r.source] || 0) + r.points;
  // Riwayat badge: tanggal saat total kumulatif melewati ambang.
  const asc = [...rows].filter((r) => !r.voided).reverse(); let cum = 0; const badges = [];
  for (const r of asc) { const b0 = I.badgeOf(cum).key; cum += r.points; const b1 = I.badgeOf(cum); if (b1.key !== b0) badges.push({ key: b1.key, label: b1.label, at: r.created_at }); }
  const winners = db.all('SELECT w.year, w.scope, w.rank, w.total, w.announced_at, CASE WHEN w.user_id=? THEN 1 ELSE 0 END me FROM sobat_winners w WHERE w.year>=? ORDER BY w.year DESC, w.scope, w.rank', req.user.id, s.year - 1)
    .filter((w) => w.scope === 'NASIONAL' || w.scope === `RO:${req.user.ro_id}`);
  const prefs = req.user.prefs || {}; // sudah berupa objek (di-parse saat sesi dimuat)
  res.json({ ...s, scope, board: I.leaderboard(req.user, scope, s.year), by_source: bySource, history: rows.slice(0, 30), badges, how: I.HOW_TO_EARN(), winners,
    thresholds: { bronze: P('sobat_badge_bronze'), silver: P('sobat_badge_silver'), gold: P('sobat_badge_gold') }, show_name: prefs.leaderboard !== false });
});

// ======================= HAPPY FINANCIAL (hub) =======================
router.get('/finance/hub', (req, res) => {
  const stage = W.careerStageOf(req.user);
  const uid = req.user.id;
  const journeys = INI.MODULES.filter((m) => m[1] === 'FINANCIAL').map(([code, , track, title, summary, mstage]) => ({ code, track, title, summary, stage: mstage, recommended: mstage === stage, quiz: quizMeta(uid, code),
    items: db.get('SELECT count(*) n FROM contents WHERE module_code=?', code).n, done: db.get('SELECT count(*) n FROM contents c JOIN content_views v ON v.content_id=c.id AND v.user_id=? WHERE c.module_code=?', uid, code).n }))
    .sort((a, b) => b.recommended - a.recommended);
  const articles = db.all("SELECT id, title, summary, duration_min, published_at FROM contents WHERE dimension='FINANCIAL' AND type='ARTIKEL' ORDER BY published_at DESC LIMIT 6");
  const used = new Set(db.all("SELECT DISTINCT p.code FROM participations x JOIN programs p ON p.id=x.program_id WHERE x.user_id=? AND x.activity='USE_CALCULATOR'", uid).map((r) => r.code));
  res.json({ stage, journeys, articles, used: [...used], cfp_slots: db.get("SELECT count(*) n FROM provider_slots s JOIN users u ON u.id=s.provider_id WHERE u.provider_type='CFP' AND u.is_active=1 AND s.is_booked=0 AND s.start_at>?", iso()).n });
});

module.exports = router;
