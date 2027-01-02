'use strict';
// API untuk seluruh Pekerja BRI (role dasar PEKERJA). Setiap endpoint hanya mengakses data milik pengguna sendiri.
const express = require('express');
const db = require('../db');
const params = require('../lib/params');
const R = require('../lib/rules');
const W = require('../lib/wellbeing');
const { encrypt, decrypt } = require('../lib/security');
const { audit, ROLE_LABEL } = require('../lib/auth');
const { notify, bus, attachStream } = require('../lib/notify');
const V = require('../lib/validate');

const router = express.Router();
const AUD = require('../lib/audience');
const PC = require('../lib/program-config');
const CM = require('../lib/community');
const CF = require('../lib/community-flow');
const now = () => params.now();
const iso = () => now().toISOString();
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const logPart = (userId, programCode, activity, ref = null) => {
  const p = programCode ? db.get('SELECT id FROM programs WHERE code=?', programCode) : null;
  db.run('INSERT INTO participations(user_id,program_id,activity,ref,created_at) VALUES(?,?,?,?,?)', userId, p?.id ?? null, activity, ref, iso());
};

/** Catat partisipasi satu kali per rujukan (daftar/batal/daftar ulang tidak menggandakan angka partisipasi). */
const logOnce = (userId, programCode, activity, ref) => { if (!db.get('SELECT 1 FROM participations WHERE user_id=? AND activity=? AND ref=?', userId, activity, ref)) logPart(userId, programCode, activity, ref); };
/** Bentuk kegiatan untuk pegawai: kode kehadiran & data internal TIDAK pernah dikirim (kode hanya ditampilkan host). */
const publicEvent = ({ checkin_code, meta, created_by, target, ...e }) => ({ ...e, needs_code: !!checkin_code });

// Akun FUNGSIONAL (Admin CTR/RO) bukan pegawai: tidak boleh membuat/membaca data wellbeing pribadi.
const FUNCTIONAL_OK = [['GET', /^\/me$/], ['PUT', /^\/profile\/prefs$/], ['GET', /^\/programs(\/[^/]+)?$/], ['GET', /^\/events$/], ['GET', /^\/contents(\/\d+)?$/],
  ['GET', /^\/timeline$/], ['GET', /^\/communities$/], ['GET', /^\/consent\/text$/], ['GET', /^\/notifications$/], ['POST', /^\/notifications\//], ['GET', /^\/stream$/]];
router.use((req, res, next) => {
  if (req.user?.account_type !== 'FUNGSIONAL') return next();
  if (FUNCTIONAL_OK.some(([m, re]) => m === req.method && re.test(req.path))) return next();
  res.status(403).json({ error: 'Akun fungsional tidak memiliki fitur wellbeing pribadi. Gunakan akun pribadi Anda.' });
});

// ---------------- Profil & status ----------------
router.get('/me', (req, res) => {
  const u = req.user;
  const n = now();
  const months = W.months();
  const consent = W.consentOf(u.id);
  const latest = W.latestResult(u.id);
  const isNewHire = (n - new Date(u.join_date)) / 864e5 <= params.num('new_hire_days');
  const mood = db.get('SELECT mood FROM moods WHERE user_id=? AND date=?', u.id, ymd(n));
  const bd = u.birth_date ? u.birth_date.slice(5) === ymd(n).slice(5) : false;
  res.json({
    user: { ...u, roleLabels: u.roles.map((r) => ROLE_LABEL[r]) },
    stage: W.careerStageOf(u), stageLabel: R.STAGE_LABEL[W.careerStageOf(u)],
    consent: consent ? { version: consent.version, given_at: consent.given_at, withdrawn_at: consent.withdrawn_at, allow_tier2: !!consent.allow_tier2 } : null,
    needsConsent: !consent || !!consent.withdrawn_at,
    needsOnboarding: isNewHire && !u.onboarded_at, isNewHire,
    hasResult: !!latest, moodToday: mood?.mood || null, birthdayToday: bd, cutoffs: W.cutoffs(),
    period: { current: R.periodOf(n, months), label: R.periodLabel(R.periodOf(n, months)), windowOpen: R.isWindowOpen(n, months), next: R.nextWindow(n, months) },
    eligibility: W.eligibility(u),
    unread: db.get('SELECT count(*) c FROM notifications WHERE user_id=? AND read_at IS NULL', u.id).c,
    today: n.toISOString(), isProvider: !!u.provider_type,
  });
});

router.post('/onboarding/complete', (req, res) => {
  db.run('UPDATE users SET onboarded_at=? WHERE id=?', iso(), req.user.id);
  res.json({ ok: true });
});

router.put('/profile/prefs', (req, res) => {
  const allowed = ['textSize', 'contrast', 'leaderboard', 'reduceMotion', 'navMode'];
  const prefs = { ...req.user.prefs };
  const ok = { textSize: (v) => ['md', 'lg', 'xl'].includes(v), contrast: (v) => typeof v === 'boolean', leaderboard: (v) => typeof v === 'boolean', reduceMotion: (v) => typeof v === 'boolean', navMode: (v) => ['full', 'mini'].includes(v) };
  for (const k of allowed) if (k in (req.body || {})) { if (!ok[k](req.body[k])) return bad(res, `Nilai preferensi ${k} tidak valid.`); prefs[k] = req.body[k]; }
  db.run('UPDATE users SET prefs=? WHERE id=?', JSON.stringify(prefs), req.user.id);
  res.json({ prefs });
});

router.get('/profile', (req, res) => {
  const u = req.user;
  const parts = db.all(`SELECT p.activity, p.created_at, p.ref, pr.name program, pr.dimension FROM participations p LEFT JOIN programs pr ON pr.id=p.program_id
    WHERE p.user_id=? ORDER BY p.created_at DESC LIMIT 50`, u.id);
  const counts = db.all('SELECT activity, count(*) c FROM participations WHERE user_id=? GROUP BY activity', u.id);
  const communities = db.all('SELECT c.* FROM communities c JOIN community_members m ON m.community_id=c.id WHERE m.user_id=?', u.id);
  res.json({ participations: parts, counts, communities });
});

// ---------------- Informed consent (BR-09) & hak subjek data (UU PDP) ----------------
const CONSENT_VERSION = '1.0';
router.get('/consent/text', (req, res) => res.json({
  version: CONSENT_VERSION,
  sections: [
    { key: 'purpose', title: 'Tujuan pengumpulan data', text: 'Data assessment, mood check-in, dan partisipasi program digunakan untuk memberikan hasil dan rekomendasi program wellbeing yang sesuai untukmu, serta untuk perencanaan program wellbeing BRI secara agregat (tanpa identitas).' },
    { key: 'access', title: 'Siapa yang dapat melihat data dan dalam bentuk apa', text: 'Hasil individumu hanya bisa dilihat oleh kamu sendiri. Konselor HSC hanya menerima data individu dengan persetujuanmu. RHCBP, atasan, dan CTR/Human Capital hanya melihat data agregat (minimal 5 orang per kelompok) sehingga individu tidak dapat dikenali. Atasan tidak pernah menerima hasil individu.' },
    { key: 'followup', title: 'Tindak lanjut hasil risiko tinggi', text: 'Jika hasil aspek Soul berada pada kategori Perlu Dukungan, aplikasi akan menawarkan dukungan dan menanyakan apakah konselor HSC boleh menghubungimu. Jika ada jawaban pada item pemicu (red flag), kamu akan melihat kontak darurat 24 jam dan — hanya jika kamu menyetujui poin khusus di bawah — konselor HSC akan diberi tahu (nama, kontak, dan status risiko, tanpa rincian jawaban) agar dapat menghubungimu dalam 1×24 jam.' },
    { key: 'performance', title: 'Larangan penggunaan untuk penilaian kinerja', text: 'Data wellbeing TIDAK digunakan untuk penilaian kinerja, promosi, mutasi, atau keputusan kepegawaian apa pun (BR-26).' },
    { key: 'rights', title: 'Hak kamu sebagai subjek data', text: 'Kamu berhak menarik persetujuan kapan saja, mengunduh salinan datamu, dan meminta penghapusan data melalui menu Profil › Privasi Data, sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi. Data kesehatan termasuk data pribadi yang bersifat spesifik dan dilindungi secara khusus.' },
  ],
}));

router.post('/consent', (req, res) => {
  const b = req.body || {};
  const required = ['purpose', 'access', 'followup', 'performance', 'rights'];
  if (!required.every((k) => b.agree?.[k] === true)) return bad(res, 'Mohon centang seluruh pernyataan persetujuan untuk melanjutkan.');
  db.run('INSERT INTO consents(user_id,version,purposes,allow_tier2,given_at) VALUES(?,?,?,?,?)', req.user.id, CONSENT_VERSION, required.join(','), b.allowTier2 ? 1 : 0, iso());
  audit(req, 'CONSENT_GIVEN', req.user.id, { version: CONSENT_VERSION, allowTier2: !!b.allowTier2 });
  res.json({ ok: true });
});

router.post('/consent/withdraw', (req, res) => {
  db.run('UPDATE consents SET withdrawn_at=? WHERE user_id=? AND withdrawn_at IS NULL', iso(), req.user.id);
  audit(req, 'CONSENT_WITHDRAWN', req.user.id);
  res.json({ ok: true });
});

router.post('/privacy/delete-request', (req, res) => {
  if (db.get("SELECT 1 FROM deletion_requests WHERE user_id=? AND status='DIAJUKAN'", req.user.id)) return bad(res, 'Permintaan penghapusan sudah diajukan dan sedang diproses.');
  db.run('INSERT INTO deletion_requests(user_id,reason,status,requested_at) VALUES(?,?,?,?)', req.user.id, String(req.body?.reason || '').slice(0, 500), 'DIAJUKAN', iso());
  audit(req, 'DELETION_REQUESTED', req.user.id);
  res.json({ ok: true });
});

router.get('/privacy/export', (req, res) => {
  const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
  const u = req.user;
  const data = {
    profil: { pn: u.pn, nama: u.name, unit: u.unit_name, jabatan: u.position },
    persetujuan: db.all('SELECT version, allow_tier2, given_at, withdrawn_at FROM consents WHERE user_id=?', u.id),
    assessment: W.submitted(u.id).map((a) => ({ instrumen: a.instrument_name, periode: a.period_code, dikirim: a.submitted_at, skor: W.dimsOf(a.id),
      jawaban: db.all('SELECT i.code, i.text, an.value FROM answers an JOIN items i ON i.id=an.item_id WHERE an.assessment_id=?', a.id) })),
    mood: db.all('SELECT date, mood, note_enc FROM moods WHERE user_id=? ORDER BY date', u.id).map((m) => ({ date: m.date, mood: m.mood, catatan: decrypt(m.note_enc) })),
    partisipasi: db.all('SELECT activity, ref, created_at FROM participations WHERE user_id=?', u.id),
    booking: db.all('SELECT type, start_at, status, topic, notes_enc FROM bookings WHERE user_id=?', u.id).map(({ notes_enc, ...b }) => ({ ...b, catatan: decrypt(notes_enc) })),
    soul_profile: db.all('SELECT created_at, level, scores, answers_enc FROM soul_screenings WHERE user_id=? ORDER BY created_at', u.id).map((s) => ({ tanggal: s.created_at, tingkat: s.level, skor: parse(s.scores), jawaban: parse(decrypt(s.answers_enc)) })),
    self_care: db.all('SELECT date, activity, minutes, mood_after, note_enc FROM selfcare_logs WHERE user_id=? ORDER BY created_at', u.id).map(({ note_enc, ...l }) => ({ ...l, catatan: decrypt(note_enc) })),
    survei: db.all('SELECT s.title, r.answers, r.submitted_at FROM survey_responses r JOIN surveys s ON s.id=r.survey_id WHERE r.user_id=?', u.id).map((r) => ({ survei: r.title, dikirim: r.submitted_at, jawaban: parse(r.answers) })),
    // Temuan yang harus disampaikan langsung oleh dokter tidak dibuka di sini (sama dengan halaman GMCU).
    mcu: db.all('SELECT exam_date, provider, items FROM mcu_results WHERE user_id=? ORDER BY exam_date', u.id).map((r) => { const all = parse(r.items) || []; const shown = all.filter((x) => ['NORMAL', 'RINGAN'].includes(x?.status)); return { tanggal: r.exam_date, penyedia: r.provider, hasil: shown, catatan: shown.length < all.length ? 'Sebagian hasil disampaikan langsung oleh dokter. Hubungi BRIMEDIKA untuk salinan lengkap.' : null }; }),
    aktivitas_challenge: db.all('SELECT date, activity, minutes, km, kcal FROM challenge_logs WHERE user_id=? ORDER BY date', u.id),
    komunitas: db.all('SELECT c.name, m.joined_at FROM community_members m JOIN communities c ON c.id=m.community_id WHERE m.user_id=?', u.id),
    kegiatan: db.all('SELECT e.title, e.start_at, r.status, r.checkin_at, r.feedback_rating, r.feedback_text FROM event_regs r JOIN events e ON e.id=r.event_id WHERE r.user_id=? ORDER BY e.start_at', u.id),
    pesan_komunitas: db.all('SELECT c.name komunitas, m.body, m.created_at FROM messages m JOIN communities c ON c.id=m.community_id WHERE m.user_id=? ORDER BY m.id', u.id),
    postingan_komunitas: db.all('SELECT c.name komunitas, p.body, p.created_at FROM community_posts p JOIN communities c ON c.id=p.community_id WHERE p.user_id=? ORDER BY p.id', u.id),
    pendaftaran_komunitas: db.all('SELECT c.name komunitas, r.wa, r.experience, r.reason, r.status, r.created_at FROM community_requests r JOIN communities c ON c.id=r.community_id WHERE r.user_id=? ORDER BY r.id', u.id),
    kuis: db.all('SELECT quiz_code, correct, total, created_at FROM quiz_attempts WHERE user_id=? ORDER BY id', u.id),
    refleksi_talks: db.all('SELECT e.title, t.reflection, t.created_at FROM talks_challenge_done t JOIN events e ON e.id=t.event_id WHERE t.user_id=?', u.id),
    dukungan_hsc: db.all('SELECT tier, status, consent_contact, created_at, responded_at, contacted_at, closed_at FROM referrals WHERE user_id=? ORDER BY id', u.id),
    poin_sobat: db.all('SELECT day, label, points, voided FROM sobat_points WHERE user_id=? ORDER BY created_at', u.id),
  };
  audit(req, 'DATA_EXPORT_SELF', u.id);
  res.setHeader('Content-Disposition', `attachment; filename="data-wellbeing-${u.pn}.json"`);
  res.json(data);
});

// ---------------- Mood check-in / pulse (BR-19) ----------------
const MOODS = ['CERAH', 'BERAWAN', 'BERANGIN', 'HUJAN', 'BADAI'];
router.get('/mood', (req, res) => {
  const days = Math.min(Number(req.query.days) || 30, 180);
  const from = ymd(new Date(+now() - days * 864e5));
  res.json(db.all('SELECT date, mood FROM moods WHERE user_id=? AND date>=? ORDER BY date', req.user.id, from));
});
router.post('/mood', (req, res) => {
  const mood = String(req.body?.mood || '');
  if (!MOODS.includes(mood)) return bad(res, 'Pilihan mood tidak valid.');
  const today = ymd(now());
  db.run(`INSERT INTO moods(user_id,date,mood,note_enc,created_at) VALUES(?,?,?,?,?)
    ON CONFLICT(user_id,date) DO UPDATE SET mood=excluded.mood, note_enc=coalesce(excluded.note_enc, note_enc)`, req.user.id, today, mood, encrypt(String(req.body?.note || '').slice(0, 500)), iso());
  // Tren 3 hari terakhir: bila badai/hujan beruntun, tawarkan dukungan (tidak mengubah kategori dimensi, tidak memberi tahu siapa pun).
  const last = db.all('SELECT mood FROM moods WHERE user_id=? ORDER BY date DESC LIMIT 3', req.user.id).map((r) => r.mood);
  const offerSupport = mood === 'BADAI' || (last.length === 3 && last.every((m) => m === 'HUJAN' || m === 'BADAI'));
  res.json({ ok: true, offerSupport });
});

// ---------------- Assessment ----------------
router.get('/assessment/status', (req, res) => {
  const e = W.eligibility(req.user);
  W.cleanupDrafts();
  const drafts = db.all(`SELECT a.id, a.updated_at, i.code, i.name, (SELECT count(*) FROM answers WHERE assessment_id=a.id) answered,
    (SELECT count(*) FROM items WHERE instrument_id=i.id AND is_active=1) total FROM assessments a JOIN instruments i ON i.id=a.instrument_id WHERE a.user_id=? AND a.status='DRAFT'`, req.user.id);
  const last = W.submitted(req.user.id)[0];
  const instruments = db.all("SELECT code, name, kind, version, status, description, (SELECT count(*) FROM items WHERE instrument_id=instruments.id AND is_active=1) items FROM instruments WHERE is_active=1 AND status IN ('PILOT','FINAL')"); // DRAFT belum dapat diisi
  res.json({ eligibility: e, drafts, lastSubmitted: last ? { id: last.id, at: last.submitted_at, period: last.period_code } : null, instruments, draftDays: params.num('draft_retention_days') });
});

router.post('/assessment/start', (req, res) => {
  const e = W.eligibility(req.user);
  if (!e.allowed) return bad(res, e.message, 403);
  const code = e.mode === 'ENTRANCE' ? 'WB-MINI' : (req.body?.code || e.instrument);
  const ins = W.instrumentByCode(code);
  if (!ins || !['PILOT', 'FINAL'].includes(ins.status)) return bad(res, 'Instrumen tidak ditemukan atau belum dirilis.', 404);
  W.cleanupDrafts();
  let a = db.get("SELECT * FROM assessments WHERE user_id=? AND instrument_id=? AND status='DRAFT'", req.user.id, ins.id);
  if (!a) {
    const r = db.run('INSERT INTO assessments(user_id,instrument_id,status,started_at,updated_at) VALUES(?,?,?,?,?)', req.user.id, ins.id, 'DRAFT', iso(), iso());
    a = db.get('SELECT * FROM assessments WHERE id=?', r.lastInsertRowid);
  }
  const answers = Object.fromEntries(db.all('SELECT item_id,value FROM answers WHERE assessment_id=?', a.id).map((r) => [r.item_id, r.value]));
  res.json({
    id: a.id, mode: e.mode, updated_at: a.updated_at,
    instrument: { code: ins.code, name: ins.name, version: ins.version, status: ins.status, description: ins.description },
    items: ins.items.map((i) => ({ id: i.id, code: i.code, dimension: i.dimension, facet: i.facet, text: i.text, answer_type: i.answer_type || 'LIKERT5', options: R.ANSWER_TYPES[i.answer_type || 'LIKERT5'].labels })), // ambang red flag tidak dikirim ke klien
    answers,
  });
});

function ownDraft(req, res) {
  const a = db.get('SELECT * FROM assessments WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!a) { bad(res, 'Assessment tidak ditemukan.', 404); return null; }
  if (a.status !== 'DRAFT') { bad(res, 'Assessment sudah dikirim dan terkunci, jawaban tidak dapat diubah (BR-17).', 409); return null; }
  return a;
}
router.put('/assessment/:id/answers', (req, res) => {
  const a = ownDraft(req, res); if (!a) return;
  const valid = new Map(db.all('SELECT id, answer_type FROM items WHERE instrument_id=?', a.instrument_id).map((r) => [r.id, R.pointsOf(r.answer_type)]));
  db.tx(() => {
    for (const [k, v] of Object.entries(req.body?.answers || {})) {
      const id = Number(k), val = Number(v);
      if (!valid.has(id) || !Number.isInteger(val) || val < 1 || val > valid.get(id)) continue;
      db.run('INSERT INTO answers VALUES(?,?,?) ON CONFLICT(assessment_id,item_id) DO UPDATE SET value=excluded.value', a.id, id, val);
    }
    db.run('UPDATE assessments SET updated_at=? WHERE id=?', iso(), a.id);
  });
  res.json({ ok: true, savedAt: iso() });
});
router.post('/assessment/:id/submit', (req, res) => {
  const a = ownDraft(req, res); if (!a) return;
  if (!W.consentActive(req.user.id)) return bad(res, 'Persetujuan penggunaan data sudah ditarik. Berikan persetujuan kembali untuk mengirim assessment.', 403);
  // BR-18: draf lama (mis. instrumen lain) tidak boleh dikirim bila pegawai sudah mengirim hasil dan jedanya belum lewat.
  const el = W.eligibility(req.user);
  if (!el.allowed) return bad(res, el.message, 409);
  try {
    const r = W.submitAssessment(req.user, a);
    audit(req, 'ASSESSMENT_SUBMITTED', req.user.id, { assessment: a.id });
    res.json({ id: r.id, tier: r.tier, referralId: r.referralId });
  } catch (e) { if (!e.status) console.error(e); res.status(e.status || 500).json({ error: e.status ? e.message : 'Terjadi kesalahan pada server.', missing: e.missing }); }
});

// ---------------- Hasil (BR-01, BR-02, BR-16) ----------------
/** Skor satu butir 0-100 + status (Kuat = setuju/positif, Cukup = satu tingkat di bawahnya, Perhatian = sisanya). */
function itemScore(r) {
  const pts = R.pointsOf(r.answer_type); const v = R.itemValue(r, r.value, pts);
  return { score: Math.round(((v - 1) / (pts - 1)) * 1000) / 10, status: v >= pts - 1 ? 'KUAT' : v >= pts - 2 ? 'CUKUP' : 'PERHATIAN' };
}
const facetList = (fs, dim) => Object.entries(fs).filter(([, x]) => !dim || x.pillar === dim).map(([code, x]) => ({ code, name: R.FACETS[code]?.name || code, label: R.FACETS[code]?.label || code, ...x }));
router.get('/results', (req, res) => {
  const list = W.submitted(req.user.id).map((a) => ({ id: a.id, instrument: a.instrument_name, period: a.period_code, periodLabel: R.periodLabel(a.period_code), at: a.submitted_at, voluntary: !!a.is_voluntary, overall: a.overall, dims: W.dimsOf(a.id) }));
  res.json(list);
});
router.get('/results/:id', (req, res) => {
  const list = W.submitted(req.user.id);
  const idx = req.params.id === 'latest' ? 0 : list.findIndex((a) => a.id === Number(req.params.id));
  if (idx < 0 || !list[idx]) return bad(res, 'Hasil tidak ditemukan.', 404);
  const a = list[idx];
  const dims = W.dimsOf(a.id);
  const prev = list[idx + 1] ? W.dimsOf(list[idx + 1].id) : null;
  const cmp = prev ? R.compareScores(prev, dims, params.num('trend_delta')) : null;
  const referral = db.get('SELECT id, tier, status FROM referrals WHERE assessment_id=? AND user_id=?', a.id, req.user.id);
  res.json({ id: a.id, instrument: a.instrument_name, period: a.period_code, periodLabel: R.periodLabel(a.period_code), at: a.submitted_at, overall: a.overall,
    dims, facets: facetList(W.facetsOf(a.id)), compare: cmp, prevPeriodLabel: list[idx + 1] ? R.periodLabel(list[idx + 1].period_code) : null, isLatest: idx === 0, referral,
    cutoffs: W.cutoffs() });
});

// Rincian hasil per pilar: indikator (butir) mana yang sudah kuat dan mana yang perlu perhatian. Hanya milik sendiri.
router.get('/results/:id/dimension/:dim', (req, res) => {
  const dim = String(req.params.dim).toUpperCase();
  if (!R.DIMENSIONS.includes(dim)) return bad(res, 'Pilar tidak dikenal.', 404);
  const list = W.submitted(req.user.id);
  const a = req.params.id === 'latest' ? list[0] : list.find((x) => x.id === Number(req.params.id));
  if (!a) return bad(res, 'Hasil tidak ditemukan.', 404);
  const dims = W.dimsOf(a.id);
  if (!dims[dim]) return bad(res, 'Pilar ini belum dinilai pada assessment tersebut.', 404);
  const rows = db.all(`SELECT i.code, i.text, i.indicator, i.tip, i.reverse, i.answer_type, i.facet, an.value FROM answers an JOIN items i ON i.id=an.item_id
    WHERE an.assessment_id=? AND i.dimension=? ORDER BY i.order_no`, a.id, dim);
  const indicators = rows.map((r) => ({ code: r.code, indicator: r.indicator || r.text, text: r.text, tip: r.tip, facet: r.facet, answer: r.value,
    answerLabel: R.ANSWER_TYPES[r.answer_type || 'LIKERT5'].labels[r.value - 1], ...itemScore(r) })).sort((x, y) => x.score - y.score);
  const idx = list.indexOf(a);
  const prev = list[idx + 1] ? W.dimsOf(list[idx + 1].id)[dim] : null;
  const recs = R.recommend({ dims: { [dim]: dims[dim] }, stage: W.careerStageOf(req.user), programs: W.programsFor(req.user), map: db.all('SELECT * FROM recommendation_map'),
    participated: W.participatedSet(req.user.id), max: 3, ongoing: W.ongoingPrograms(req.user).filter((p) => p.dimension === dim) });
  res.json({ id: a.id, dimension: dim, period: a.period_code, periodLabel: R.periodLabel(a.period_code), instrument: a.instrument_name, at: a.submitted_at,
    score: dims[dim].score, category: dims[dim].category, facets: facetList(W.facetsOf(a.id), dim), prev: prev ? { score: prev.score, category: prev.category, periodLabel: R.periodLabel(list[idx + 1].period_code) } : null,
    indicators, recommendations: recs });
});

// ---------------- Laporan Wellbeing Pribadi (hanya untuk pegawai ybs.) ----------------
// Ringkasan 4 aspek + makna + saran psikologis/kebiasaan + program & kegiatan BRI + rencana 30 hari + kontak dukungan.
const ADVICE = require('../data/advice');
const FACET_ADVICE = require('../data/facet-advice');
// Rincian aspek + makna & satu langkah sesuai kategorinya (instrumen WBA-34 / WB-MINI).
const withAdvice = (fs) => fs.map((f) => { const a = FACET_ADVICE[f.code]?.[f.category]; return { ...f, note: a?.[0] || null, step: a?.[1] || null }; });
function indicatorsOf(assessmentId, dim) {
  return db.all(`SELECT i.code, i.text, i.indicator, i.tip, i.reverse, i.answer_type, an.value FROM answers an JOIN items i ON i.id=an.item_id
    WHERE an.assessment_id=? AND i.dimension=? ORDER BY i.order_no`, assessmentId, dim).map((r) => ({ indicator: r.indicator || r.text, tip: r.tip, ...itemScore(r) }));
}
router.get('/my-report', (req, res) => {
  const u = req.user;
  const list = W.submitted(u.id);
  if (!list.length) return bad(res, 'Kamu belum memiliki hasil assessment. Isi assessment terlebih dahulu untuk mendapatkan laporan.', 404);
  const latest = list[0]; const dimsNow = W.dimsOf(latest.id);
  const prevA = list.find((a) => a.period_code !== latest.period_code); const dimsPrev = prevA ? W.dimsOf(prevA.id) : {};
  const stage = W.careerStageOf(u); const programs = W.programsFor(u); const map = db.all('SELECT * FROM recommendation_map');
  const part = W.participatedSet(u.id); const ongoing = W.ongoingPrograms(u);
  const amap = AUD.unitMap(); const me = amap.get(u.unit_id);
  const upcoming = db.all(`SELECT e.id, e.title, e.dimension, e.start_at, e.location, e.mode, e.program_id, e.ro_id, e.target FROM events e
    WHERE e.start_at >= ? AND e.start_at < ? AND (e.ro_id IS NULL OR e.ro_id=?)
    AND (e.community_id IS NULL OR e.community_id IN (SELECT community_id FROM community_members WHERE user_id=?)) ORDER BY e.start_at LIMIT 200`, iso(), new Date(+now() + 30 * 864e5).toISOString(), u.ro_id || '', u.id)
    .filter((e) => R.audienceMatch(e, me, (id) => amap.get(id)));
  const aspects = R.DIMENSIONS.map((dim) => {
    const d = dimsNow[dim]; if (!d) return { dimension: dim, assessed: false, label: ADVICE[dim].label };
    // indikator dari assessment terbaru pada periode yang sama; WBA-34 (triwulan) lebih rinci daripada WB-MINI
    const src = list.find((a) => a.period_code === latest.period_code && a.instrument_code === 'WBA-34') || latest;
    const ind = indicatorsOf(src.id, dim).sort((a, b) => a.score - b.score);
    const adv = ADVICE[dim][d.category];
    const recs = R.recommend({ dims: { [dim]: d }, stage, programs, map, participated: part, max: 3, ongoing: ongoing.filter((p) => p.dimension === dim) });
    const recIds = new Set(recs.map((p) => p.id));
    const events = upcoming.filter((e) => e.dimension === dim && (recIds.has(e.program_id) || d.category !== 'BAIK')).slice(0, 3).map(({ target, ...e }) => e);
    const prev = dimsPrev[dim];
    return { dimension: dim, assessed: true, label: ADVICE[dim].label, tag: ADVICE[dim].tag, score: d.score, category: d.category,
      facets: withAdvice(facetList(W.facetsOf(src.id), dim)),
      prev: prev ? { score: prev.score, category: prev.category } : null, makna: adv.makna, psikologis: adv.psikologis, kebiasaan: adv.kebiasaan,
      strengths: ind.filter((i) => i.status === 'KUAT').slice(-2).reverse().map((i) => i.indicator),
      // Butir yang perlu dirawat: jawaban kategori "perlu perhatian"; bila tidak ada tetapi aspek belum Baik, butir "cukup" terendah.
      focus: (ind.some((i) => i.status === 'PERHATIAN') ? ind.filter((i) => i.status === 'PERHATIAN') : d.category !== 'BAIK' ? ind.filter((i) => i.status === 'CUKUP') : []).slice(0, 3).map((i) => ({ indicator: i.indicator, tip: i.tip })),
      programs: recs.map((p) => ({ code: p.code, name: p.name, kind: p.kind, description: p.description, reason: p.reason, action: V.safeLink(p.action, `#/program/${p.code}`) })), events };
  });
  // Prioritas: aspek dengan skor terendah lebih dulu
  const ranked = aspects.filter((a) => a.assessed).sort((a, b) => a.score - b.score);
  const plan = [];
  const top = ranked[0]; const second = ranked[1];
  if (top) {
    plan.push({ week: 'Minggu 1', title: `Kenali kondisi ${top.label}`, todo: top.kebiasaan[0] });
    const p0 = top.programs[0]; const verb = { KALKULATOR: 'Gunakan', BOOKING: 'Jadwalkan', EDUKASI: 'Pelajari' }[p0?.kind] || 'Ikuti';
    plan.push({ week: 'Minggu 2', title: p0 ? `${verb} ${p0.name}` : `Latih kebiasaan baru di ${top.label}`, todo: p0?.description || top.kebiasaan[1] || top.psikologis[0] });
    plan.push({ week: 'Minggu 3', title: second ? `Perkuat ${second.label}` : 'Jaga konsistensi', todo: second ? second.kebiasaan[0] : top.psikologis[0] });
    plan.push({ week: 'Minggu 4', title: 'Refleksi & lanjutkan', todo: 'Catat perubahan yang kamu rasakan, pertahankan yang berhasil, dan isi pulse check suasana hati secara rutin.' });
  }
  const needSupport = aspects.some((a) => a.category === 'DUKUNGAN');
  audit(req, 'SELF_REPORT_VIEW', u.id, { assessment: latest.id });
  res.json({
    user: { name: u.name, unit: u.unit_name, position: u.position, stage: R.STAGE_LABEL[stage] },
    period: latest.period_code, periodLabel: R.periodLabel(latest.period_code), instrument: latest.instrument_name, submittedAt: latest.submitted_at, cutoffs: W.cutoffs(),
    context: withAdvice(facetList(W.facetsOf((list.find((x) => x.period_code === latest.period_code && x.instrument_code === 'WBA-34') || latest).id), 'CONTEXT')),
    prevPeriodLabel: prevA ? R.periodLabel(prevA.period_code) : null, aspects, priority: ranked.map((a) => a.dimension), plan, needSupport,
    support: { emergency: params.str('emergency_contact'), services: [
      { label: 'Teman Cerita — psikolog HSC (rahasia)', href: '#/booking/HSC' }, { label: 'Konsultasi keuangan dengan CFP', href: '#/booking/CFP' },
      { label: 'Konsultasi kesehatan BRIMEDIKA', href: '#/booking/KESEHATAN' }, { label: 'Ngobrol dengan RHCBP', href: '#/booking/RHCBP' }] },
    generatedAt: iso(),
  });
});

// ---------------- Survei untuk pegawai (anonim di laporan; satu kali jawab) ----------------
router.get('/surveys', (req, res) => {
  const today = ymd(now());
  const done = new Set(db.all('SELECT survey_id FROM survey_responses WHERE user_id=?', req.user.id).map((r) => r.survey_id));
  res.json(db.all("SELECT id, title, description, questions, target, start_date, end_date, status FROM surveys WHERE status='TERBIT' ORDER BY id DESC")
    .filter((s) => AUD.targetVisible(s, req.user, today))
    .map((s) => ({ id: s.id, title: s.title, description: s.description, end_date: s.end_date, count: JSON.parse(s.questions).length, answered: done.has(s.id) })));
});
function surveyFor(req, res) {
  const s = db.get('SELECT * FROM surveys WHERE id=?', req.params.id);
  if (!s || !AUD.targetVisible(s, req.user, ymd(now()))) { bad(res, 'Survei tidak ditemukan atau sudah ditutup.', 404); return null; }
  return s;
}
router.get('/surveys/:id', (req, res) => {
  const s = surveyFor(req, res); if (!s) return;
  const answered = !!db.get('SELECT 1 FROM survey_responses WHERE survey_id=? AND user_id=?', s.id, req.user.id);
  res.json({ id: s.id, title: s.title, description: s.description, end_date: s.end_date, allow_text: !!s.allow_text, questions: JSON.parse(s.questions), answered });
});
router.post('/surveys/:id/respond', (req, res) => {
  const s = surveyFor(req, res); if (!s) return;
  if (db.get('SELECT 1 FROM survey_responses WHERE survey_id=? AND user_id=?', s.id, req.user.id)) return bad(res, 'Kamu sudah mengisi survei ini. Terima kasih!', 409);
  const qs = JSON.parse(s.questions); const a = req.body?.answers || {}; const out = {};
  for (const q of qs) {
    const v = a[q.id];
    if (v === undefined || v === null || v === '') { if (q.required) return bad(res, `Mohon jawab: "${q.text.slice(0, 60)}"`); continue; }
    if (q.type === 'LIKERT5') { const n = V.intIn(v, 1, 5); if (n === null) return bad(res, 'Jawaban skala tidak valid.'); out[q.id] = n; }
    else if (q.type === 'PILIHAN') { if (!q.options.includes(v)) return bad(res, 'Pilihan jawaban tidak valid.'); out[q.id] = v; }
    else if (s.allow_text) out[q.id] = String(v).slice(0, 500);
  }
  db.run('INSERT INTO survey_responses(survey_id,user_id,answers,submitted_at) VALUES(?,?,?,?)', s.id, req.user.id, JSON.stringify(out), iso());
  res.json({ ok: true });
});

// ---------------- Tindak lanjut risiko tinggi (BR-07, BR-08) ----------------
router.get('/support/:id', (req, res) => {
  const r = db.get('SELECT id, tier, status, consent_contact, due_at, created_at FROM referrals WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!r) return bad(res, 'Data tidak ditemukan.', 404);
  const rhcbp = db.all("SELECT u.id, u.name, u.phone, u.email, ro.name ro_name FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO' LEFT JOIN units ro ON ro.id=u.ro_id WHERE u.is_active=1 AND (u.ro_id=? OR ? IN ('KP', ''))", req.user.ro_id || '', req.user.ro_id || '');
  res.json({ ...r, emergency: params.str('emergency_contact'), rhcbp: rhcbp.slice(0, 3), slaDays: params.num('hsc_contact_workdays'), slaHours: params.num('hsc_urgent_hours') });
});
router.post('/support/:id/respond', (req, res) => {
  const r = db.get('SELECT * FROM referrals WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!r) return bad(res, 'Data tidak ditemukan.', 404);
  if (r.tier !== 1 || !['MENUNGGU_PERSETUJUAN', 'DITOLAK'].includes(r.status)) return bad(res, 'Status tidak dapat diubah.', 409);
  W.respondTier1(req.user, r, !!req.body?.agree);
  audit(req, req.body?.agree ? 'REFERRAL_CONSENT_YES' : 'REFERRAL_CONSENT_NO', req.user.id, { referral: r.id });
  res.json({ ok: true });
});

// ---------------- Beranda & rekomendasi (BR-03 s.d. BR-06) ----------------
router.get('/home', (req, res) => {
  const u = req.user;
  const latest = W.latestResult(u.id);
  const recs = W.recommendationsFor(u, latest);
  const n = now();
  const umap = AUD.unitMap();
  const events = db.all(`SELECT e.*, (SELECT status FROM event_regs WHERE event_id=e.id AND user_id=?) my_status FROM events e
    WHERE e.start_at >= ? AND (e.ro_id IS NULL OR e.ro_id=?) AND (e.community_id IS NULL OR e.community_id IN (SELECT community_id FROM community_members WHERE user_id=?))
    ORDER BY e.start_at LIMIT 100`, u.id, n.toISOString(), u.ro_id || '', u.id).filter((e) => R.audienceMatch(e, umap.get(u.unit_id), (id) => umap.get(id))).slice(0, 5).map(publicEvent);
  const order = latest ? Object.entries(latest.dims).sort((a, b) => a[1].score - b[1].score).map(([d]) => d) : R.DIMENSIONS;
  const stage = W.careerStageOf(u);
  const contents = db.all('SELECT id,title,type,dimension,summary,duration_min,series,career_stage FROM contents WHERE career_stage IS NULL OR career_stage=? ORDER BY published_at DESC', stage)
    .sort((a, b) => order.indexOf(a.dimension) - order.indexOf(b.dimension)).slice(0, 6);
  let appreciation = [];
  const list = W.submitted(u.id);
  if (list[1]) {
    const cmp = R.compareScores(W.dimsOf(list[1].id), latest.dims, params.num('trend_delta'));
    appreciation = Object.entries(cmp).filter(([, v]) => v.trend === 'naik').map(([d]) => d);
  }
  const challenges = db.all(`SELECT DISTINCT pr.code, pr.name, pr.dimension FROM participations p JOIN programs pr ON pr.id=p.program_id WHERE p.user_id=? AND p.activity='JOIN_CHALLENGE'`, u.id);
  res.json({ latest: latest ? { id: latest.id, period: latest.period_code, periodLabel: R.periodLabel(latest.period_code), dims: latest.dims, overall: latest.overall } : null,
    recommendations: recs, events, contents, appreciation, challenges, eligibility: W.eligibility(u) });
});

router.get('/programs', (req, res) => {
  const part = W.participatedSet(req.user.id);
  const rows = W.programsFor(req.user).filter((p) => !req.query.dim || p.dimension === req.query.dim);
  const stage = W.careerStageOf(req.user);
  rows.sort((a, b) => (a.kind === 'KALKULATOR' && b.kind === 'KALKULATOR' ? (b.career_stage === stage) - (a.career_stage === stage) : 0));
  res.json(rows.map((p) => ({ ...p, joined: part.has(p.id) })));
});
router.get('/programs/:code', (req, res) => {
  const p = db.get('SELECT * FROM programs WHERE code=? AND is_active=1', req.params.code);
  const map = AUD.unitMap();
  if (!p || !W.programVisible(p, req.user, map)) return bad(res, 'Program tidak ditemukan.', 404);
  const me = map.get(req.user.unit_id);
  const events = db.all(`SELECT e.*, (SELECT status FROM event_regs WHERE event_id=e.id AND user_id=?) my_status, (SELECT count(*) FROM event_regs WHERE event_id=e.id AND status!='BATAL') registered
    FROM events e WHERE program_id=? AND start_at>=? AND (ro_id IS NULL OR ro_id=?) ORDER BY start_at LIMIT 30`, req.user.id, p.id, iso(), req.user.ro_id || '')
    .filter((e) => req.user.account_type === 'FUNGSIONAL' || R.audienceMatch(e, me, (id) => map.get(id))).slice(0, 10).map(publicEvent);
  const config = PC.parseConfig(p.config);
  // Data untuk blok "konten" & "komunitas" (Program Builder)
  const kontenBlk = config?.blocks.find((b) => b.type === 'konten');
  const contents = kontenBlk?.series
    ? db.all('SELECT id,title,type,dimension,summary,duration_min FROM contents WHERE series=? ORDER BY published_at DESC LIMIT ?', kontenBlk.series, kontenBlk.limit || 4)
    : db.all('SELECT id,title,type,dimension,summary,duration_min FROM contents WHERE program_code=? OR (dimension=? AND program_code IS NULL) ORDER BY published_at DESC LIMIT ?', p.code, p.dimension, kontenBlk?.limit || 4);
  const commIds = config?.blocks.filter((b) => b.type === 'komunitas').flatMap((b) => b.ids) || [];
  const communities = commIds.length ? db.all(`SELECT c.id, c.name, c.emoji, c.description, c.dimension, (SELECT count(*) FROM community_members m WHERE m.community_id=c.id) members,
    (SELECT 1 FROM community_members m WHERE m.community_id=c.id AND m.user_id=?) joined FROM communities c WHERE c.id IN (${commIds.map(() => '?').join(',')})`, req.user.id, ...commIds) : [];
  const joined = !!db.get('SELECT 1 FROM participations WHERE user_id=? AND program_id=?', req.user.id, p.id);
  const { target, ...pub } = p;
  res.json({ ...pub, config, events, contents, communities, joined });
});
router.post('/programs/:code/join', (req, res) => {
  const p = db.get('SELECT * FROM programs WHERE code=? AND is_active=1', req.params.code);
  if (!p || !W.programVisible(p, req.user)) return bad(res, 'Program tidak ditemukan.', 404);
  const ikut = PC.parseConfig(p.config)?.blocks.find((b) => b.type === 'ikut');
  const act = p.kind === 'CHALLENGE' ? 'JOIN_CHALLENGE' : p.kind === 'PENGINGAT' || ikut?.mode === 'PENGINGAT' ? 'MCU_REMINDER_ON' : 'JOIN_PROGRAM';
  if (!db.get('SELECT 1 FROM participations WHERE user_id=? AND program_id=? AND activity=?', req.user.id, p.id, act)) logPart(req.user.id, p.code, act, p.code);
  res.json({ ok: true });
});

// ---------------- Challenge & gamifikasi ----------------
router.get('/challenges/:code', (req, res) => {
  const p = db.get("SELECT * FROM programs WHERE code=? AND kind='CHALLENGE'", req.params.code);
  if (!p || !W.programVisible(p, req.user)) return bad(res, 'Challenge tidak ditemukan.', 404);
  const since = ymd(new Date(+now() - 30 * 864e5));
  const joined = !!db.get("SELECT 1 FROM participations WHERE user_id=? AND program_id=? AND activity='JOIN_CHALLENGE'", req.user.id, p.id);
  const mine = db.all('SELECT * FROM challenge_logs WHERE user_id=? AND program_id=? ORDER BY date DESC LIMIT 30', req.user.id, p.id);
  const tot = db.get('SELECT coalesce(sum(minutes),0) minutes, coalesce(sum(km),0) km, coalesce(sum(kcal),0) kcal, count(*) days FROM challenge_logs WHERE user_id=? AND program_id=? AND date>=?', req.user.id, p.id, since);
  // Poin: 60% kalori + 40% waktu (diadaptasi dari praktik gamifikasi korporasi)
  const board = db.all(`SELECT u.id, u.name, un.name unit, sum(l.minutes) minutes, sum(l.kcal) kcal, sum(l.km) km, round(sum(l.kcal)*0.06 + sum(l.minutes)*0.4) points, u.prefs
    FROM challenge_logs l JOIN users u ON u.id=l.user_id LEFT JOIN units un ON un.id=u.unit_id WHERE l.program_id=? AND l.date>=? GROUP BY u.id ORDER BY points DESC LIMIT 10`, p.id, since)
    .map((r, i) => { const hide = JSON.parse(r.prefs || '{}').leaderboard === false; return { rank: i + 1, me: r.id === req.user.id, name: hide ? 'Insan BRILiaN' : r.name.split(' ')[0] + ' ' + (r.name.split(' ')[1]?.[0] || '') + '.', unit: hide ? '' : r.unit, minutes: r.minutes, kcal: r.kcal, km: Math.round(r.km * 10) / 10, points: r.points }; });
  const totalAll = db.get('SELECT count(DISTINCT user_id) people, coalesce(sum(minutes),0) minutes, coalesce(sum(kcal),0) kcal, coalesce(sum(km),0) km FROM challenge_logs WHERE program_id=? AND date>=?', p.id, since);
  res.json({ program: p, joined, mine, total: { ...tot, points: Math.round(tot.kcal * 0.06 + tot.minutes * 0.4) }, board, community: totalAll });
});
router.post('/challenges/:code/log', (req, res) => {
  const p = db.get("SELECT * FROM programs WHERE code=? AND kind='CHALLENGE'", req.params.code);
  if (!p || !W.programVisible(p, req.user)) return bad(res, 'Challenge tidak ditemukan.', 404);
  const b = req.body || {};
  // Batas wajar agar papan peringkat tidak bisa dimanipulasi (audit): ≤ 15 kkal/menit, ≤ 0,5 km/menit (30 km/jam),
  // total ≤ 600 menit per hari, dan pencatatan mundur maksimal 7 hari.
  const minutes = Math.round(Number(b.minutes) || 0);
  if (!(minutes >= 1 && minutes <= 600)) return bad(res, 'Durasi aktivitas harus 1-600 menit.');
  const km = Math.round(Math.max(0, Number(b.km) || 0) * 10) / 10;
  const kcal = b.kcal === '' || b.kcal == null ? minutes * 6 : Math.round(Number(b.kcal));
  if (!Number.isFinite(km) || km > minutes * 0.5) return bad(res, 'Jarak tidak wajar untuk durasi tersebut (maks. 30 km/jam).');
  if (!Number.isFinite(kcal) || kcal < 0 || kcal > minutes * 15) return bad(res, `Kalori tidak wajar untuk durasi tersebut (maks. ${minutes * 15} kkal).`);
  const date = V.isYmd(b.date) ? b.date : ymd(now());
  if (date > ymd(now())) return bad(res, 'Tanggal tidak boleh di masa depan.');
  if (date < ymd(new Date(+now() - 7 * 864e5))) return bad(res, 'Aktivitas hanya dapat dicatat maksimal 7 hari ke belakang.');
  const sameDay = db.get('SELECT coalesce(sum(minutes),0) m FROM challenge_logs WHERE user_id=? AND date=?', req.user.id, date).m;
  if (sameDay + minutes > 600) return bad(res, `Total aktivitas pada tanggal ini melebihi 600 menit (sudah tercatat ${sameDay} menit).`);
  if (!db.get("SELECT 1 FROM participations WHERE user_id=? AND program_id=? AND activity='JOIN_CHALLENGE'", req.user.id, p.id)) logPart(req.user.id, p.code, 'JOIN_CHALLENGE', p.code);
  db.run('INSERT INTO challenge_logs(user_id,program_id,date,minutes,km,kcal,activity,created_at) VALUES(?,?,?,?,?,?,?,?)', req.user.id, p.id, date, minutes, km, kcal, String(b.activity || 'Aktivitas').slice(0, 40), iso());
  res.json({ ok: true });
});

// ---------------- Kalender & kegiatan ----------------
router.get('/events', (req, res) => {
  const u = req.user;
  const from = V.isYmd(req.query.from) ? req.query.from : ymd(new Date(now().getFullYear(), now().getMonth(), 1));
  const to = V.isYmd(req.query.to) ? req.query.to : ymd(new Date(now().getFullYear(), now().getMonth() + 1, 1));
  if ((new Date(to) - new Date(from)) / 864e5 > 400) return bad(res, 'Rentang tanggal maksimal 400 hari.');
  let rows = db.all(`SELECT e.*, pr.code program_code, pr.name program_name, c.name community_name, c.emoji, ro.name ro_name,
    (SELECT status FROM event_regs WHERE event_id=e.id AND user_id=?) my_status,
    (SELECT feedback_rating FROM event_regs WHERE event_id=e.id AND user_id=?) my_rating,
    (SELECT count(*) FROM event_regs WHERE event_id=e.id AND status!='BATAL') registered,
    (SELECT 1 FROM community_members WHERE community_id=e.community_id AND user_id=?) my_comm
    FROM events e LEFT JOIN programs pr ON pr.id=e.program_id LEFT JOIN communities c ON c.id=e.community_id LEFT JOIN units ro ON ro.id=e.ro_id
    WHERE e.start_at >= ? AND e.start_at < ? AND (e.ro_id IS NULL OR e.ro_id=?) ORDER BY e.start_at`, u.id, u.id, u.id, new Date(from + 'T00:00:00').toISOString(), new Date(to + 'T00:00:00').toISOString(), u.ro_id || '');
  // Target audiens: pegawai hanya melihat kegiatan yang ditujukan ke unit kerjanya (akun fungsional melihat semua dalam cakupannya).
  const map = AUD.unitMap(); const me = map.get(u.unit_id);
  rows = rows.filter((e) => (u.account_type === 'FUNGSIONAL' ? true : R.audienceMatch(e, me, (id) => map.get(id))))
    .map((e) => ({ ...publicEvent(e), target_label: AUD.targetLabel(e, map) }));
  if (req.query.program) rows = rows.filter((e) => e.program_code === req.query.program);
  if (req.query.mine === '1') rows = rows.filter((e) => e.my_status || e.my_comm);
  res.json(rows);
});
function eventFor(req, res) {
  const e = db.get('SELECT e.*, pr.code program_code FROM events e LEFT JOIN programs pr ON pr.id=e.program_id WHERE e.id=?', req.params.id);
  const map = AUD.unitMap();
  if (!e || !R.audienceMatch(e, map.get(req.user.unit_id), (id) => map.get(id))) { bad(res, 'Kegiatan tidak ditemukan.', 404); return null; }
  return e;
}
const myReg = (eventId, userId) => db.get('SELECT status FROM event_regs WHERE event_id=? AND user_id=?', eventId, userId);
router.post('/events/:id/register', (req, res) => {
  const e = eventFor(req, res); if (!e) return;
  // Donor darah & Wellness Day punya alur sendiri (pilih jam/kuota, kupon, jadwal buka pendaftaran) — tidak boleh dilewati dari sini.
  if (e.kind === 'DONOR') return bad(res, 'Pilih jam donor di halaman Donor Darah untuk mendaftar.');
  if (e.kind === 'WELLNESS') return bad(res, 'Daftar lewat halaman Wellness Day agar kupon barcode-mu terbit.');
  const mine = myReg(e.id, req.user.id);
  if (mine?.status === 'TERDAFTAR') return res.json({ ok: true });
  if (mine?.status === 'HADIR') return bad(res, 'Kehadiranmu sudah tercatat.', 409);
  if (new Date(e.start_at) < now()) return bad(res, 'Kegiatan sudah berlangsung.');
  const count = db.get("SELECT count(*) c FROM event_regs WHERE event_id=? AND status!='BATAL'", e.id).c;
  if (e.quota && count >= e.quota) return bad(res, 'Maaf, kuota kegiatan sudah penuh.');
  db.run(`INSERT INTO event_regs(event_id,user_id,status,registered_at) VALUES(?,?,?,?) ON CONFLICT(event_id,user_id) DO UPDATE SET status='TERDAFTAR'`, e.id, req.user.id, 'TERDAFTAR', iso());
  if (e.program_code === 'MCU') logOnce(req.user.id, 'MCU', 'MCU_REGISTER', `event:${e.id}`);
  else logOnce(req.user.id, e.program_code, 'REGISTER_EVENT', `event:${e.id}`);
  res.json({ ok: true });
});
router.post('/events/:id/cancel', (req, res) => {
  const e = eventFor(req, res); if (!e) return;
  if (myReg(e.id, req.user.id)?.status === 'HADIR') return bad(res, 'Kehadiran yang sudah tercatat tidak dapat dibatalkan.', 409);
  db.run("UPDATE event_regs SET status='BATAL', coupon=NULL WHERE event_id=? AND user_id=? AND status='TERDAFTAR'", e.id, req.user.id);
  res.json({ ok: true });
});
router.post('/events/:id/checkin', (req, res) => {
  const e = eventFor(req, res); if (!e) return;
  if (e.checkin_code) return bad(res, 'Kegiatan ini memakai kode kehadiran. Masukkan kode dari host di BRILiaN Talks Center.');
  const mine = myReg(e.id, req.user.id);
  if (mine?.status === 'HADIR') return res.json({ ok: true });
  if (['DONOR', 'WELLNESS'].includes(e.kind) && mine?.status !== 'TERDAFTAR') return bad(res, 'Daftar kegiatan ini terlebih dahulu sebelum check-in.');
  const n = now(); const start = new Date(e.start_at), end = new Date(e.end_at || +start + 2 * 36e5);
  if (n < new Date(+start - 60 * 60e3) || n > new Date(+end + 24 * 36e5)) return bad(res, 'Check-in hanya dapat dilakukan saat kegiatan berlangsung.');
  db.run(`INSERT INTO event_regs(event_id,user_id,status,registered_at,checkin_at) VALUES(?,?,?,?,?) ON CONFLICT(event_id,user_id) DO UPDATE SET status='HADIR', checkin_at=excluded.checkin_at`, e.id, req.user.id, 'HADIR', iso(), iso());
  logOnce(req.user.id, e.program_code, 'CHECKIN', `event:${e.id}`);
  res.json({ ok: true });
});
router.post('/events/:id/feedback', (req, res) => { // BR-14 (opsional)
  const e = eventFor(req, res); if (!e) return;
  const reg = db.get('SELECT * FROM event_regs WHERE event_id=? AND user_id=?', e.id, req.user.id);
  if (!reg || reg.status !== 'HADIR') return bad(res, 'Umpan balik dapat diberikan setelah check-in kegiatan.');
  const rating = V.intIn(req.body?.rating, 1, 5); if (!rating) return bad(res, 'Pilih penilaian 1–5 bintang terlebih dahulu.');
  db.run('UPDATE event_regs SET feedback_rating=?, feedback_text=? WHERE event_id=? AND user_id=?', rating, String(req.body?.text || '').slice(0, 500) || null, e.id, req.user.id);
  res.json({ ok: true });
});

// ---------------- Booking konseling / konsultasi ----------------
const BOOK_TYPES = { HSC: { provider: 'HSC', label: 'Konseling HSC — Teman Cerita', program: 'HSC' }, CFP: { provider: 'CFP', label: 'Konsultasi Certified Financial Planner', program: 'CFP' },
  KESEHATAN: { provider: 'DOKTER', label: 'Konsultasi Kesehatan BRIMEDIKA', program: 'KONS-KES' }, RHCBP: { provider: 'RHCBP', label: 'Ngobrol dengan RHCBP', program: 'RHCBP' } };
const bookType = (k) => (Object.hasOwn(BOOK_TYPES, String(k)) ? BOOK_TYPES[k] : null);
router.get('/booking/:type', (req, res) => {
  const t = bookType(req.params.type); if (!t) return bad(res, 'Jenis layanan tidak dikenal.', 404);
  const providers = t.provider === 'RHCBP'
    ? db.all("SELECT u.id, u.name, u.position, ro.name ro_name FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO' LEFT JOIN units ro ON ro.id=u.ro_id WHERE u.is_active=1 ORDER BY (u.ro_id=?) DESC, u.name", req.user.ro_id || '')
    : db.all("SELECT u.id, u.name, u.position FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='PIHAK_KETIGA' WHERE u.provider_type=? AND u.is_active=1", t.provider);
  const ids = providers.map((p) => p.id);
  const slots = ids.length ? db.all(`SELECT * FROM provider_slots WHERE is_booked=0 AND start_at>? AND provider_id IN (${ids.map(() => '?').join(',')}) ORDER BY start_at LIMIT 300`, iso(), ...ids) : [];
  res.json({ type: req.params.type, label: t.label, providers: providers.map((p) => ({ ...p, slots: slots.filter((s) => s.provider_id === p.id) })).filter((p) => p.slots.length || t.provider !== 'RHCBP' || p.ro_name) });
});
router.post('/bookings', (req, res) => {
  const t = bookType(req.body?.type); if (!t) return bad(res, 'Jenis layanan tidak dikenal.');
  const slot = db.get('SELECT * FROM provider_slots WHERE id=?', req.body.slotId);
  if (!slot || slot.is_booked || new Date(slot.start_at) < now()) return bad(res, 'Jadwal sudah tidak tersedia. Silakan pilih jadwal lain.', 409);
  // Slot harus milik penyedia jenis layanan yang sama (mis. slot CFP tidak boleh dipakai untuk booking konseling HSC).
  const prov = t.provider === 'RHCBP'
    ? db.get("SELECT 1 FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO' WHERE u.id=? AND u.is_active=1", slot.provider_id)
    : db.get("SELECT 1 FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='PIHAK_KETIGA' WHERE u.id=? AND u.provider_type=? AND u.is_active=1", slot.provider_id, t.provider);
  if (!prov) return bad(res, 'Jadwal tidak sesuai dengan jenis layanan yang dipilih.');
  if (slot.provider_id === req.user.id) return bad(res, 'Tidak dapat membooking jadwal milik sendiri.');
  // Satu pegawai tidak bisa berada di dua sesi pada jam yang sama; slot ganda juga menutup kesempatan pegawai lain.
  if (db.get("SELECT 1 FROM bookings WHERE user_id=? AND status='DIJADWALKAN' AND start_at=?", req.user.id, slot.start_at)) return bad(res, 'Kamu sudah punya sesi lain pada jam tersebut. Pilih jam lain atau batalkan sesi sebelumnya.', 409);
  let r;
  try { r = db.tx(() => {
    if (!db.run('UPDATE provider_slots SET is_booked=1 WHERE id=? AND is_booked=0', slot.id).changes) throw Object.assign(new Error('Jadwal baru saja diambil pegawai lain.'), { status: 409 });
    return db.run('INSERT INTO bookings(user_id,type,provider_id,slot_id,start_at,mode,status,topic,notes_enc,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)', req.user.id, req.body.type, slot.provider_id, slot.id, slot.start_at, slot.mode, 'DIJADWALKAN', String(req.body.topic || '').slice(0, 120), encrypt(String(req.body.notes || '').slice(0, 1000)), iso());
  }); } catch (e) { if (e.status) return bad(res, e.message, e.status); throw e; }
  logPart(req.user.id, t.program, 'BOOKING', `booking:${r.lastInsertRowid}`);
  const when = new Date(slot.start_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  notify(slot.provider_id, { type: 'BOOKING', title: `Booking baru: ${t.label}`, body: `${when} · ${slot.mode}`, link: '#/provider', key: `bk:${r.lastInsertRowid}` });
  notify(req.user.id, { type: 'BOOKING', title: 'Booking berhasil ✅', body: `${t.label} · ${when}`, link: '#/my-bookings', key: `bku:${r.lastInsertRowid}` });
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});
router.get('/my/bookings', (req, res) => {
  res.json(db.all(`SELECT b.id, b.type, b.start_at, b.mode, b.status, b.topic, u.name provider FROM bookings b LEFT JOIN users u ON u.id=b.provider_id WHERE b.user_id=? ORDER BY b.start_at DESC`, req.user.id)
    .map((b) => ({ ...b, label: BOOK_TYPES[b.type]?.label })));
});
router.post('/bookings/:id/cancel', (req, res) => {
  const b = db.get('SELECT * FROM bookings WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!b || b.status !== 'DIJADWALKAN') return bad(res, 'Booking tidak dapat dibatalkan.');
  if (new Date(b.start_at) < now()) return bad(res, 'Sesi sudah berlangsung sehingga tidak dapat dibatalkan.', 409); // status akhir dicatat penyedia layanan
  db.tx(() => { db.run("UPDATE bookings SET status='DIBATALKAN' WHERE id=?", b.id); if (b.slot_id) db.run('UPDATE provider_slots SET is_booked=0 WHERE id=?', b.slot_id); });
  notify(b.provider_id, { type: 'BOOKING', title: 'Booking dibatalkan pegawai', body: new Date(b.start_at).toLocaleString('id-ID'), link: '#/provider', key: `bkc:${b.id}` });
  res.json({ ok: true });
});

// ---------------- Konten edukasi ----------------
router.get('/contents', (req, res) => {
  const q = req.query;
  let rows = db.all(`SELECT c.id,c.title,c.type,c.dimension,c.summary,c.duration_min,c.career_stage,c.series,c.published_at,
    (SELECT 1 FROM content_views v WHERE v.content_id=c.id AND v.user_id=?) viewed FROM contents c ORDER BY published_at DESC`, req.user.id);
  if (q.dim) rows = rows.filter((r) => r.dimension === q.dim);
  if (q.series) rows = rows.filter((r) => r.series === q.series);
  if (q.stage) rows = rows.filter((r) => r.career_stage === q.stage);
  if (q.type) rows = rows.filter((r) => r.type === q.type);
  if (q.q) rows = rows.filter((r) => (r.title + r.summary).toLowerCase().includes(String(q.q).toLowerCase()));
  res.json(rows);
});
router.get('/contents/:id', (req, res) => {
  const c = db.get('SELECT * FROM contents WHERE id=?', req.params.id);
  if (!c) return bad(res, 'Konten tidak ditemukan.', 404);
  if (req.user.account_type === 'FUNGSIONAL') return res.json(c); // pratinjau admin tidak dihitung sebagai partisipasi
  const first = db.run('INSERT OR IGNORE INTO content_views VALUES(?,?,?)', c.id, req.user.id, iso()).changes;
  if (first) logPart(req.user.id, c.program_code, c.series ? 'WATCH_TALKS' : 'READ_CONTENT', `content:${c.id}`);
  res.json(c);
});

// ---------------- Kalkulator finansial (BR-05) ----------------
router.post('/finance/log', (req, res) => {
  const code = `CALC-${String(req.body?.calc || '').toUpperCase()}`;
  if (!db.get('SELECT 1 FROM programs WHERE code=?', code)) return bad(res, 'Kalkulator tidak dikenal.');
  logPart(req.user.id, code, 'USE_CALCULATOR', code);
  res.json({ ok: true });
});

// ---------------- Komunitas & saluran chat ----------------
router.get('/communities', (req, res) => {
  const rows = db.all(`SELECT c.*, (SELECT count(*) FROM community_members m WHERE m.community_id=c.id) members,
    (SELECT 1 FROM community_members m WHERE m.community_id=c.id AND m.user_id=?) joined,
    (SELECT body FROM messages WHERE community_id=c.id ORDER BY id DESC LIMIT 1) last_message,
    (SELECT min(start_at) FROM events e WHERE e.community_id=c.id AND e.start_at>=?) next_event
    FROM communities c WHERE c.is_active=1 ORDER BY c.dimension, c.name`, req.user.id, iso());
  res.json(rows.map((c) => ({ ...CM.publicCommunity(c, !!c.joined), last_message: c.joined ? c.last_message : null, ...CF.statusFor(c, req.user.id), is_humas: CF.isHumas(c, req.user.id), is_pengurus: CF.isPengurus(c, req.user.id),
    pending: CF.isHumas(c, req.user.id) ? db.get("SELECT count(*) n FROM community_requests WHERE community_id=? AND status='MENUNGGU'", c.id).n : undefined })));
});
function joinCommunity(user, c) {
  const r = db.run('INSERT OR IGNORE INTO community_members VALUES(?,?,?)', c.id, user.id, iso());
  if (r.changes) logPart(user.id, c.dimension === 'PHYSIC' ? 'BSC' : 'COMM', 'JOIN_COMMUNITY', c.code);
  return r.changes;
}
/** Ajukan pendaftaran ke komunitas yang memerlukan persetujuan Humas. Mengembalikan {request, wa_link} atau melempar error 400. */
function requestJoin(user, c, f) {
  const st = CF.statusFor(c, user.id);
  if (st.my_status === 'ANGGOTA') return { member: true };
  if (st.my_status === 'MENUNGGU') throw Object.assign(new Error('Pendaftaranmu masih menunggu persetujuan Humas.'), { status: 400 });
  if (st.my_status === 'DITOLAK') throw Object.assign(new Error(`Kamu dapat mendaftar kembali mulai ${new Date(st.request.reapply_at).toLocaleDateString('id-ID', { dateStyle: 'long' })}.`), { status: 400 });
  const id = Number(db.run('INSERT INTO community_requests(community_id,user_id,wa,experience,reason,status,created_at) VALUES(?,?,?,?,?,?,?)', c.id, user.id, f.wa, f.experience, f.reason, 'MENUNGGU', iso()).lastInsertRowid);
  const humas = CF.humasOf(c);
  for (const h of humas) notify(h.id, { type: 'KOMUNITAS', title: `Pendaftar baru ${c.name}`, body: `${user.name} menunggu persetujuanmu.`, link: `#/community/${c.id}?tab=kelola`, key: `creq:${id}:${h.id}` });
  const h = humas.find((x) => CF.normalizeWa(x.phone));
  const text = `Halo Humas ${c.name}, saya ${user.name} (PN ${user.pn}) dari ${user.unit_name || 'BRI'}. Saya baru saja mendaftar ${c.name} melalui BRI Wellbeing Hub. Mohon persetujuannya, terima kasih 🙏`;
  return { request: { id, status: 'MENUNGGU', created_at: iso() }, wa_link: h ? CF.waLink(h.phone, text) : null, humas: h ? h.name : null };
}
router.post('/communities/interests', (req, res) => { // pilih minat -> tergabung (atau diajukan ke Humas bila perlu persetujuan)
  const codes = Array.isArray(req.body?.codes) ? req.body.codes : [];
  let joined = 0, requested = 0;
  if (codes.length > 50) return bad(res, 'Terlalu banyak pilihan.');
  for (const code of codes) {
    const c = db.get('SELECT * FROM communities WHERE code=? AND is_active=1', String(code)); if (!c) continue;
    if (!c.requires_approval) { joined += joinCommunity(req.user, c); continue; }
    try { if (requestJoin(req.user, c, { wa: CF.normalizeWa(req.user.phone), experience: null, reason: 'Dipilih sebagai minat saat orientasi aplikasi.' }).request) requested++; } catch { /* sudah diajukan / masa tunggu */ }
  }
  res.json({ ok: true, joined, requested });
});
router.post('/communities/:id/join', (req, res) => {
  const c = db.get('SELECT * FROM communities WHERE id=? AND is_active=1', req.params.id); if (!c) return bad(res, 'Komunitas tidak ditemukan.', 404);
  if (!c.requires_approval) { joinCommunity(req.user, c); return res.json({ ok: true, community: CM.publicCommunity(c, true) }); } // undangan grup langsung tersedia setelah bergabung
  const b = req.body || {};
  if (b.agree !== true) return bad(res, 'Setujui aturan main komunitas terlebih dahulu.');
  const wa = CF.normalizeWa(b.wa); if (!wa) return bad(res, 'Nomor WhatsApp tidak valid (contoh: 0812xxxxxxx).');
  const reason = String(b.reason || '').trim().slice(0, 300); if (reason.length < 5) return bad(res, 'Ceritakan alasan bergabung (minimal 5 karakter).');
  const experience = String(b.experience || '').trim().slice(0, 300) || null;
  let r; try { r = requestJoin(req.user, c, { wa, experience, reason }); } catch (e) { if (e.status) return bad(res, e.message, e.status); throw e; }
  if (r.member) return res.json({ ok: true, status: 'ANGGOTA', community: CM.publicCommunity(c, true) });
  res.json({ ok: true, status: 'MENUNGGU', ...r, community: CM.publicCommunity(c, false) });
});
router.post('/communities/:id/cancel-request', (req, res) => {
  db.run("UPDATE community_requests SET status='BATAL' WHERE community_id=? AND user_id=? AND status='MENUNGGU'", req.params.id, req.user.id); res.json({ ok: true });
});
router.post('/communities/:id/leave', (req, res) => { // poin yang sudah diperoleh tetap tersimpan
  db.run('DELETE FROM community_members WHERE community_id=? AND user_id=?', req.params.id, req.user.id); res.json({ ok: true });
});
function member(req, res) {
  const c = db.get('SELECT * FROM communities WHERE id=? AND is_active=1', req.params.id);
  if (!c) { bad(res, 'Komunitas tidak ditemukan.', 404); return null; }
  if (!db.get('SELECT 1 FROM community_members WHERE community_id=? AND user_id=?', c.id, req.user.id)) { bad(res, 'Gabung komunitas untuk membuka saluran chat.', 403); return null; }
  return c;
}
router.get('/communities/:id/messages', (req, res) => {
  const c = member(req, res); if (!c) return;
  const after = Number(req.query.after) || 0;
  const msgs = db.all(`SELECT m.id, m.body, m.created_at, m.user_id, u.name, un.name unit FROM messages m JOIN users u ON u.id=m.user_id LEFT JOIN units un ON un.id=u.unit_id
    WHERE m.community_id=? AND m.id>? ORDER BY m.id DESC LIMIT 100`, c.id, after).reverse();
  const events = db.all('SELECT id,title,start_at,location FROM events WHERE community_id=? AND start_at>=? ORDER BY start_at LIMIT 3', c.id, iso());
  const members = db.get('SELECT count(*) n FROM community_members WHERE community_id=?', c.id).n;
  res.json({ community: { ...CM.publicCommunity(c, true), members }, messages: msgs.map((m) => ({ ...m, mine: m.user_id === req.user.id })), events });
});
router.post('/communities/:id/messages', (req, res) => {
  const c = member(req, res); if (!c) return;
  const body = String(req.body?.body || '').trim().slice(0, 1000);
  if (!body) return bad(res, 'Pesan tidak boleh kosong.');
  if (db.get('SELECT count(*) n FROM messages WHERE user_id=? AND created_at>=?', req.user.id, new Date(+now() - 60e3).toISOString()).n >= 20) return bad(res, 'Pesan terlalu cepat. Tunggu sebentar lalu kirim lagi.', 429);
  const r = db.run('INSERT INTO messages(community_id,user_id,body,created_at) VALUES(?,?,?,?)', c.id, req.user.id, body, iso());
  const msg = { id: Number(r.lastInsertRowid), community_id: c.id, body, created_at: iso(), user_id: req.user.id, name: req.user.name, unit: req.user.unit_name };
  bus.emit('chat', { userIds: db.all('SELECT user_id FROM community_members WHERE community_id=?', c.id).map((x) => x.user_id), msg });
  res.json(msg);
});

// ---------------- Timeline ----------------
// Siaran Admin RO hanya untuk wilayahnya (posts.ro_id); Super Admin melihat semua untuk pengelolaan.
const seesPost = (u, p) => !p.ro_id || p.ro_id === u.ro_id || u.roles.includes('SUPER_ADMIN');
router.get('/timeline', (req, res) => {
  res.json(db.all(`SELECT p.*, c.name community, c.emoji, (SELECT count(*) FROM post_likes WHERE post_id=p.id) likes,
    (SELECT 1 FROM post_likes WHERE post_id=p.id AND user_id=?) liked FROM posts p LEFT JOIN communities c ON c.id=p.community_id
    WHERE p.ro_id IS NULL OR p.ro_id=? OR ?=1 ORDER BY p.created_at DESC LIMIT 50`, req.user.id, req.user.ro_id || '', req.user.roles.includes('SUPER_ADMIN') ? 1 : 0)); // siaran wilayah hanya untuk wilayahnya
});
router.post('/posts/:id/like', (req, res) => {
  const p = db.get('SELECT ro_id FROM posts WHERE id=?', req.params.id);
  if (!p || !seesPost(req.user, p)) return bad(res, 'Kabar tidak ditemukan.', 404);
  const r = db.run('INSERT OR IGNORE INTO post_likes VALUES(?,?)', req.params.id, req.user.id);
  if (!r.changes) db.run('DELETE FROM post_likes WHERE post_id=? AND user_id=?', req.params.id, req.user.id);
  res.json({ liked: !!r.changes });
});

// ---------------- Notifikasi ----------------
router.get('/notifications', (req, res) => res.json(db.all('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC, id DESC LIMIT 100', req.user.id)));
router.post('/notifications/read-all', (req, res) => { db.run('UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL', iso(), req.user.id); res.json({ ok: true }); });
router.post('/notifications/:id/read', (req, res) => { db.run('UPDATE notifications SET read_at=? WHERE id=? AND user_id=?', iso(), req.params.id, req.user.id); res.json({ ok: true }); });
router.get('/stream', (req, res) => attachStream(req, res));

module.exports = router;
