'use strict';
// Instrumen & Riset (CTR): impor butir dari Excel/CSV, versi instrumen, survei, codebook riset.
const express = require('express');
const db = require('../db');
const params = require('../lib/params');
const R = require('../lib/rules');
const A = require('../lib/analytics');
const V = require('../lib/validate');
const AUD = require('../lib/audience');
const { audit } = require('../lib/auth');
const { notify } = require('../lib/notify');
const PILOT = require('../lib/pilot');

const router = express.Router();
const iso = () => params.now().toISOString();
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

// ---------- Normalisasi nilai dari Excel (toleran terhadap variasi penulisan) ----------
const DIM_ALIAS = { PHYSIC: 'PHYSIC', PHYSICAL: 'PHYSIC', FISIK: 'PHYSIC', 'HAPPY PHYSIC': 'PHYSIC', SOUL: 'SOUL', JIWA: 'SOUL', MENTAL: 'SOUL', 'HAPPY SOUL': 'SOUL',
  SOCIAL: 'SOCIAL', SOSIAL: 'SOCIAL', 'HAPPY SOCIAL': 'SOCIAL', FINANCIAL: 'FINANCIAL', FINANSIAL: 'FINANCIAL', KEUANGAN: 'FINANCIAL', 'HAPPY FINANCIAL': 'FINANCIAL',
  CONTEXT: 'CONTEXT', 'KONTEKS KERJA': 'CONTEXT', KONTEKS: 'CONTEXT', 'WORK CONTEXT': 'CONTEXT' };
// Subdimensi: kode (EH/PB/FS/PH/SC/PS/WDD/WDR), nama Inggris, atau kode dimensi skoring dari kamus piloting (mis. WD_Demands).
const FACET_ALIAS = Object.fromEntries(Object.entries(R.FACETS).flatMap(([k, f]) => [[k, k], [f.name.toUpperCase(), k], [f.label.toUpperCase(), k]]).concat([['WD_DEMANDS', 'WDD'], ['WD-DEMANDS', 'WDD'], ['WD_RESOURCES', 'WDR'], ['WD-RESOURCES', 'WDR']]));
const normFacet = (v) => { const s = String(v ?? '').trim().toUpperCase(); return !s || s === '—' || s === '-' ? '' : FACET_ALIAS[s] || null; };
// Skala jawaban butir assessment: Likert 1-5, 4 poin setuju (STS–SS), 4 poin frekuensi (Tidak Pernah–Selalu).
const normScale = (v) => { const s = String(v ?? '').trim().toUpperCase().replace(/\s+/g, ''); if (!s || ['LIKERT', 'LIKERT5', 'SKALA', 'SKALA5', '1-5'].includes(s)) return 'LIKERT5';
  if (['AGREE4', 'SETUJU4', '4POIN', '1-4', 'SETUJU(STS–SS)', 'SETUJU(STS-SS)', 'SETUJU'].includes(s)) return 'AGREE4'; if (s.startsWith('FREQ') || s.startsWith('FREKUENSI')) return 'FREQ4'; return null; };
const normDim = (v) => DIM_ALIAS[String(v ?? '').trim().toUpperCase()] || null;
const yes = (v) => ['YA', 'Y', 'YES', 'TRUE', '1', 'AKTIF'].includes(String(v ?? '').trim().toUpperCase());
const no = (v) => ['TIDAK', 'T', 'NO', 'N', 'FALSE', '0', 'NONAKTIF'].includes(String(v ?? '').trim().toUpperCase());
const normReverse = (v) => { const s = String(v ?? '').trim().toUpperCase(); if (!s || ['POSITIF', 'FAVORABLE', 'NORMAL', 'TIDAK', 'N', '0', 'FALSE'].includes(s)) return 0; if (['REVERSE', 'R', 'NEGATIF', 'UNFAVORABLE', 'YA', 'Y', '1', 'TRUE'].includes(s)) return 1; return null; };
const TYPES = ['LIKERT5', 'PILIHAN', 'TEKS'];
const normType = (v) => { const s = String(v ?? '').trim().toUpperCase().replace(/\s+/g, ''); if (!s || s === 'LIKERT' || s === 'LIKERT5' || s === 'SKALA') return 'LIKERT5'; if (['PILIHAN', 'PILIHANGANDA', 'OPSI'].includes(s)) return 'PILIHAN'; if (['TEKS', 'ESAI', 'ISIAN', 'TERBUKA'].includes(s)) return 'TEKS'; return null; };

/** Validasi satu baris butir instrumen. @returns {{item, error}} */
function itemRow(r, i) {
  const err = (m) => ({ error: `Baris ${r.__row || i + 2}: ${m}` });
  const code = String(r.code ?? '').trim();
  if (!/^[A-Za-z0-9._-]{1,10}$/.test(code)) return err('kode wajib diisi (maks. 10 karakter huruf/angka/titik/minus).');
  const facet = normFacet(r.facet); if (facet === null) return err(`subdimensi "${r.facet}" tidak dikenal (${R.FACET_CODES.join('/')}) — kosongkan bila tidak dipakai.`);
  const dimension = normDim(r.dimension) || (facet ? R.FACETS[facet].pillar : null); if (!dimension) return err(`dimensi "${r.dimension ?? ''}" tidak dikenal (PHYSIC/SOUL/SOCIAL/FINANCIAL/CONTEXT).`);
  if (facet && R.FACETS[facet].pillar !== dimension) return err(`subdimensi ${facet} termasuk pilar ${R.FACETS[facet].pillar}, bukan ${dimension}.`);
  if (dimension === 'CONTEXT' && !facet) return err('butir konteks kerja wajib memiliki subdimensi (WDD/WDR).');
  const answer_type = normScale(r.scale); if (!answer_type) return err('skala harus LIKERT5, AGREE4 (setuju 4 poin), atau FREQ4 (frekuensi 4 poin).');
  const text = String(r.text ?? '').trim(); if (!text) return err('teks pertanyaan wajib diisi.'); if (text.length > 400) return err('teks pertanyaan maks. 400 karakter.');
  const reverse = normReverse(r.reverse); if (reverse === null) return err('arah harus POSITIF atau REVERSE.');
  const type = normType(r.type); if (type !== 'LIKERT5') return err('instrumen assessment hanya menerima tipe LIKERT5 (tipe PILIHAN/TEKS khusus survei).');
  const pts = R.pointsOf(answer_type);
  const rfRaw = String(r.red_flag_threshold ?? '').trim(); const rf = rfRaw ? V.intIn(rfRaw, 1, pts) : null;
  if (rfRaw && rf === null) return err(`ambang red flag harus 1–${pts} atau kosong.`);
  const order = String(r.order_no ?? '').trim() ? V.intIn(r.order_no, 1, 9999) : null;
  return { item: { code, dimension, facet: facet || null, answer_type, text, reverse, red_flag_threshold: rf, indicator: String(r.indicator ?? '').trim().slice(0, 120) || null, tip: String(r.tip ?? '').trim().slice(0, 300) || null,
    order_no: order, is_active: no(r.is_active) ? 0 : 1 } };
}

// ---------- Impor butir instrumen ----------
router.post('/instruments/:id/items/import', (req, res) => {
  const ins = db.get('SELECT * FROM instruments WHERE id=?', req.params.id); if (!ins) return bad(res, 'Instrumen tidak ditemukan.', 404);
  if (ins.status === 'FINAL') return bad(res, 'Instrumen FINAL terkunci. Buat versi baru untuk mengimpor butir.', 409);
  const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;
  if (!rows || !rows.length) return bad(res, 'Tidak ada baris yang dapat diimpor.');
  if (rows.length > 200) return bad(res, 'Maksimal 200 butir per impor.');
  const mode = req.body.mode === 'upsert' ? 'upsert' : 'append';
  const errors = []; const items = []; const seen = new Set();
  rows.forEach((r, i) => { const { item, error } = itemRow(r || {}, i); if (error) return errors.push(error); if (seen.has(item.code.toUpperCase())) return errors.push(`Baris ${r.__row || i + 2}: kode ${item.code} ganda di file.`); seen.add(item.code.toUpperCase()); items.push(item); });
  const existing = new Map(db.all('SELECT * FROM items WHERE instrument_id=?', ins.id).map((x) => [x.code.toUpperCase(), x]));
  let created = 0; let updated = 0;
  for (const it of items) { if (existing.has(it.code.toUpperCase())) { if (mode === 'append') errors.push(`Kode ${it.code} sudah ada — pilih mode "Perbarui butir yang kodenya sama".`); else updated++; } else created++; }
  const preview = items.map((it) => ({ ...it, action: existing.has(it.code.toUpperCase()) ? 'PERBARUI' : 'BARU' }));
  if (req.body.dryRun || errors.length) return res.status(errors.length && !req.body.dryRun ? 400 : 200).json({ ok: !errors.length, dryRun: true, created, updated, errors, preview, error: errors.length && !req.body.dryRun ? `${errors.length} baris bermasalah.` : undefined });
  db.tx(() => {
    let order = db.get('SELECT coalesce(max(order_no),0) n FROM items WHERE instrument_id=?', ins.id).n;
    for (const it of items) {
      const ex = existing.get(it.code.toUpperCase());
      if (ex) db.run('UPDATE items SET dimension=?, facet=?, answer_type=?, text=?, indicator=?, tip=?, reverse=?, red_flag_threshold=?, is_active=?, order_no=? WHERE id=?', it.dimension, it.facet, it.answer_type, it.text, it.indicator, it.tip, it.reverse, it.red_flag_threshold, it.is_active, it.order_no || ex.order_no, ex.id);
      else db.run('INSERT INTO items(instrument_id,code,dimension,facet,answer_type,text,indicator,tip,reverse,red_flag_threshold,order_no,is_active) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', ins.id, it.code, it.dimension, it.facet, it.answer_type, it.text, it.indicator, it.tip, it.reverse, it.red_flag_threshold, it.order_no || ++order, it.is_active);
    }
  });
  audit(req, 'ITEMS_IMPORT', null, { instrument: ins.code, created, updated, mode });
  res.json({ ok: true, created, updated });
});

// ---------- Versi baru instrumen (butir disalin, status DRAFT) ----------
router.post('/instruments/:id/version', (req, res) => {
  const ins = db.get('SELECT * FROM instruments WHERE id=?', req.params.id); if (!ins) return bad(res, 'Instrumen tidak ditemukan.', 404);
  const version = String(req.body?.version || '').trim();
  if (!/^[0-9A-Za-z.-]{1,15}$/.test(version)) return bad(res, 'Versi wajib diisi (mis. 1.1 atau 2.0).');
  const base = ins.code.replace(/-V[0-9A-Z.]+$/i, '');
  const code = `${base}-V${version.replace(/\./g, '')}`.toUpperCase().slice(0, 30);
  if (db.get('SELECT 1 FROM instruments WHERE code=?', code)) return bad(res, `Kode instrumen ${code} sudah ada.`);
  const id = db.tx(() => {
    const nid = Number(db.run('INSERT INTO instruments(code,name,kind,version,status,description,is_active) VALUES(?,?,?,?,?,?,1)', code, String(req.body?.name || ins.name).slice(0, 120), ins.kind, version, 'DRAFT', ins.description).lastInsertRowid);
    for (const it of db.all('SELECT * FROM items WHERE instrument_id=? ORDER BY order_no', ins.id))
      db.run('INSERT INTO items(instrument_id,code,dimension,facet,answer_type,text,indicator,tip,reverse,red_flag_threshold,order_no,is_active) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', nid, it.code, it.dimension, it.facet, it.answer_type, it.text, it.indicator, it.tip, it.reverse, it.red_flag_threshold, it.order_no, it.is_active);
    return nid;
  });
  audit(req, 'INSTRUMENT_VERSION', null, { from: ins.code, to: code });
  res.json({ ok: true, id, code });
});

// ---------- Codebook (kamus data) untuk riset lanjutan ----------
router.get('/codebook.csv', (req, res) => {
  const ins = db.get('SELECT * FROM instruments WHERE code=?', String(req.query.instrument || 'WBA-34')); if (!ins) return bad(res, 'Instrumen tidak ditemukan.', 404);
  const lines = [['variabel', 'pertanyaan', 'dimensi', 'subdimensi', 'indikator', 'skala', 'arah', 'red_flag_ambang', 'aktif'].join(',')];
  for (const v of [['respondent_id', 'ID responden pseudonim (HMAC)'], ['period', 'Kode periode assessment'], ['instrument_version', 'Versi instrumen'], ['gender', 'L/P'], ['age_band', 'Kelompok usia'], ['tenure_band', 'Kelompok masa kerja'], ['region', 'KP/RO']])
    lines.push([v[0], v[1], '', '', '', '', '', '', ''].map(V.csvCell).join(','));
  for (const it of db.all('SELECT * FROM items WHERE instrument_id=? ORDER BY order_no', ins.id))
  { const pts = R.pointsOf(it.answer_type); const lbl = R.ANSWER_TYPES[it.answer_type || 'LIKERT5'].labels;
    lines.push([it.code + (it.reverse && !/_R$/i.test(it.code) ? '_R' : ''), it.text, it.dimension, it.facet || '', it.indicator || '', `${pts} poin: ${lbl.map((l, k) => `${k + 1}=${l}`).join('; ')}`, it.reverse ? `REVERSE (skor = ${pts + 1} - jawaban)` : 'POSITIF', it.red_flag_threshold ?? '', it.is_active ? 'YA' : 'TIDAK'].map(V.csvCell).join(',')); }
  audit(req, 'RESEARCH_CODEBOOK', null, { instrument: ins.code });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="codebook-${ins.code}.csv"`);
  res.send('﻿' + lines.join('\n'));
});

// ---------- Survei (pulse survey) ----------
function surveyQuestions(raw) {
  if (!Array.isArray(raw) || !raw.length) throw Object.assign(new Error('Tambahkan minimal satu pertanyaan.'), { status: 400 });
  if (raw.length > 40) throw Object.assign(new Error('Maksimal 40 pertanyaan per survei.'), { status: 400 });
  const ids = new Set();
  return raw.map((q, i) => {
    const type = normType(q?.type); if (!type) throw Object.assign(new Error(`Pertanyaan ${i + 1}: tipe tidak dikenal.`), { status: 400 });
    const text = String(q?.text ?? '').trim().slice(0, 300); if (!text) throw Object.assign(new Error(`Pertanyaan ${i + 1}: teks wajib diisi.`), { status: 400 });
    let id = String(q?.id || `q${i + 1}`).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12) || `q${i + 1}`; while (ids.has(id)) id += 'x'; ids.add(id);
    const options = type === 'PILIHAN' ? (Array.isArray(q.options) ? q.options : String(q.options || '').split('|')).map((o) => String(o).trim().slice(0, 80)).filter(Boolean) : [];
    if (type === 'PILIHAN' && (options.length < 2 || options.length > 10)) throw Object.assign(new Error(`Pertanyaan ${i + 1}: pilihan jawaban 2–10 opsi.`), { status: 400 });
    return { id, text, type, options, dimension: normDim(q.dimension), required: q.required !== false };
  });
}
function surveyFields(b, prev = {}) {
  const x = { ...prev, ...b };
  const title = String(x.title || '').trim().slice(0, 150); if (!title) throw Object.assign(new Error('Judul survei wajib diisi.'), { status: 400 });
  const sd = x.start_date || null; const ed = x.end_date || null;
  if ((sd && !V.isYmd(sd)) || (ed && !V.isYmd(ed)) || (sd && ed && ed < sd)) throw Object.assign(new Error('Periode survei tidak valid.'), { status: 400 });
  return { title, description: String(x.description || '').slice(0, 1000), questions: JSON.stringify(surveyQuestions(typeof x.questions === 'string' ? JSON.parse(x.questions) : x.questions)),
    target: 'target' in b ? AUD.validateTarget(b.target, { isSuper: true }) : prev.target ?? null, start_date: sd, end_date: ed,
    status: ['DRAF', 'TERBIT', 'SELESAI'].includes(x.status) ? x.status : 'DRAF', allow_text: x.allow_text === false || x.allow_text === 0 ? 0 : 1 };
}
const surveyOut = (s, map) => ({ ...s, questions: JSON.parse(s.questions), target: R.parseTarget(s.target), target_label: AUD.targetLabel(s, map), responses: db.get('SELECT count(*) c FROM survey_responses WHERE survey_id=?', s.id).c });
router.get('/surveys', (req, res) => { const map = AUD.unitMap(); res.json(db.all('SELECT * FROM surveys ORDER BY id DESC').map((s) => surveyOut(s, map))); });
router.post('/surveys', (req, res) => {
  try {
    const f = surveyFields(req.body || {});
    const id = Number(db.run('INSERT INTO surveys(title,description,questions,target,start_date,end_date,status,allow_text,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      f.title, f.description, f.questions, f.target, f.start_date, f.end_date, f.status, f.allow_text, req.user.id, iso(), iso()).lastInsertRowid);
    let notified = 0; if (f.status === 'TERBIT' && req.body.notify) notified = announce({ id, ...f });
    audit(req, 'SURVEY_CREATE', null, { id, status: f.status }); res.json({ ok: true, id, notified });
  } catch (e) { if (!e.status) console.error(e); bad(res, e.status ? e.message : 'Terjadi kesalahan pada server.', e.status || 500); }
});
router.put('/surveys/:id', (req, res) => {
  const s = db.get('SELECT * FROM surveys WHERE id=?', req.params.id); if (!s) return bad(res, 'Survei tidak ditemukan.', 404);
  const answered = db.get('SELECT count(*) c FROM survey_responses WHERE survey_id=?', s.id).c;
  try {
    if (answered && req.body?.questions && JSON.stringify(surveyQuestions(req.body.questions)) !== s.questions) return bad(res, 'Pertanyaan tidak dapat diubah setelah ada jawaban masuk. Buat survei baru.', 409);
    const f = surveyFields(req.body || {}, { ...s, questions: JSON.parse(s.questions) });
    db.run('UPDATE surveys SET title=?,description=?,questions=?,target=?,start_date=?,end_date=?,status=?,allow_text=?,updated_at=? WHERE id=?', f.title, f.description, f.questions, f.target, f.start_date, f.end_date, f.status, f.allow_text, iso(), s.id);
    let notified = 0; if (f.status === 'TERBIT' && s.status !== 'TERBIT' && req.body.notify) notified = announce({ id: s.id, ...f });
    audit(req, 'SURVEY_UPDATE', null, { id: s.id, status: f.status }); res.json({ ok: true, notified });
  } catch (e) { if (!e.status) console.error(e); bad(res, e.status ? e.message : 'Terjadi kesalahan pada server.', e.status || 500); }
});
router.delete('/surveys/:id', (req, res) => {
  const s = db.get('SELECT * FROM surveys WHERE id=?', req.params.id); if (!s) return bad(res, 'Survei tidak ditemukan.', 404);
  if (db.get('SELECT 1 FROM survey_responses WHERE survey_id=? LIMIT 1', s.id)) return bad(res, 'Survei yang sudah memiliki jawaban tidak dapat dihapus — tutup (SELESAI) saja.', 409);
  db.run('DELETE FROM surveys WHERE id=?', s.id); audit(req, 'SURVEY_DELETE', null, { id: s.id }); res.json({ ok: true });
});
function announce(s) {
  const users = AUD.audienceUsers({ ro_id: null, target: s.target });
  for (const u of users) notify(u.id, { type: 'INFO', title: `Survei baru: ${s.title}`, body: 'Bantu kami mengenal kebutuhanmu. Jawaban bersifat anonim dan hanya dilaporkan secara agregat.', link: `#/survey/${s.id}`, key: `survey:${s.id}:${u.id}` });
  return users.length;
}
router.get('/surveys/:id/results', (req, res) => {
  const s = db.get('SELECT * FROM surveys WHERE id=?', req.params.id); if (!s) return bad(res, 'Survei tidak ditemukan.', 404);
  const out = A.surveyResults({ ...s, questions: JSON.parse(s.questions) });
  audit(req, 'SURVEY_RESULTS', null, { id: s.id });
  res.json({ survey: surveyOut(s, AUD.unitMap()), ...out });
});

// ---------- Hasil piloting (agregat) ----------
const pilotMeta = (r) => ({ id: r.id, title: r.title, periodLabel: r.period_label, n: r.n, isActive: !!r.is_active, createdAt: r.created_at, createdBy: r.created_by_name || null });
router.get('/pilots', (req, res) => {
  res.json({ minN: params.num('anonymity_min_n'), schema: PILOT.SCHEMA, datasets: db.all('SELECT p.id, p.title, p.period_label, p.n, p.is_active, p.created_at, u.name created_by_name FROM pilot_datasets p LEFT JOIN users u ON u.id=p.created_by ORDER BY p.created_at DESC, p.id DESC').map(pilotMeta) });
});
router.get('/pilots/:id', (req, res) => {
  const id = V.intIn(req.params.id, 1, 1e9); if (!id) return bad(res, 'ID tidak valid.');
  const r = db.get('SELECT * FROM pilot_datasets WHERE id=?', id); if (!r) return bad(res, 'Dataset tidak ditemukan.', 404);
  let data; try { data = JSON.parse(r.data); } catch { return bad(res, 'Dataset rusak.', 422); }
  // Tegakkan ulang ambang anonimitas yang berlaku saat ini (bisa lebih ketat dari saat unggah).
  const minN = params.num('anonymity_min_n');
  if (minN > (data.minN || 0)) { try { data = PILOT.sanitize({ ...data }, minN); } catch { return bad(res, `Dataset tidak memenuhi ambang anonimitas ${minN}.`, 422); } }
  audit(req, 'PILOT_VIEW', null, { id });
  res.json({ ...pilotMeta(r), data });
});
router.post('/pilots', (req, res) => {
  let data; try { data = PILOT.sanitize(req.body, params.num('anonymity_min_n')); } catch (e) { if (e instanceof PILOT.PilotError) return bad(res, e.message); throw e; }
  const id = Number(db.run('INSERT INTO pilot_datasets(title,period_label,n,data,created_by,created_at) VALUES(?,?,?,?,?,?)', data.title, data.periodLabel || null, data.n, JSON.stringify(data), req.user.id, iso()).lastInsertRowid);
  audit(req, 'PILOT_UPLOAD', null, { id, n: data.n, units: data.units.length });
  res.json({ ok: true, id, n: data.n, units: data.units.length, unitsHidden: data.unitsHidden });
});
const PILOT_CARDS = ['story', 'kpi', 'aspects', 'facets', 'kpidist', 'quad', 'units', 'groups', 'heatg', 'heatu', 'items', 'psy', 'xlsx'];
router.post('/pilots/:id/export-log', (req, res) => {
  const id = V.intIn(req.params.id, 1, 1e9); const card = String(req.body?.card || '');
  if (!id || !PILOT_CARDS.includes(card)) return bad(res, 'Permintaan tidak valid.');
  if (!db.get('SELECT id FROM pilot_datasets WHERE id=?', id)) return bad(res, 'Dataset tidak ditemukan.', 404);
  audit(req, 'PILOT_EXPORT', null, { id, card }); res.json({ ok: true });
});
router.delete('/pilots/:id', (req, res) => {
  const id = V.intIn(req.params.id, 1, 1e9); if (!id) return bad(res, 'ID tidak valid.');
  const r = db.get('SELECT id, title FROM pilot_datasets WHERE id=?', id); if (!r) return bad(res, 'Dataset tidak ditemukan.', 404);
  db.run('DELETE FROM pilot_datasets WHERE id=?', id); audit(req, 'PILOT_DELETE', null, { id, title: r.title }); res.json({ ok: true });
});

module.exports = router;
