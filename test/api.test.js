'use strict';
// Uji integrasi API: hak akses role & aturan privasi (BR-10, BR-11, BR-17, BR-18, anonimitas).
process.env.TZ = 'Asia/Jakarta';
const path = require('node:path'); const fs = require('node:fs'); const os = require('node:os');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-test-'));
process.env.WB_DATA_DIR = dir; process.env.WB_DB_FILE = path.join(dir, 't.db');
const test = require('node:test'); const assert = require('node:assert');
const { seed } = require('../server/seed'); const { createApp } = require('../server/index');

let server, base;
test.before(async () => { seed(); server = createApp().listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
async function login(pn) {
  const r = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'wellbeing-hub' }, body: JSON.stringify({ pn, password: 'Wellbeing@2026' }) });
  assert.equal(r.status, 200); const cookie = r.headers.get('set-cookie').split(';')[0];
  const call = async (method, url, body) => { const x = await fetch(base + url, { method, headers: { cookie, 'Content-Type': 'application/json', 'X-Requested-With': 'wellbeing-hub' }, body: body ? JSON.stringify(body) : undefined }); return { status: x.status, body: await x.json().catch(() => null) }; };
  return { get: (u) => call('GET', u), post: (u, b) => call('POST', u, b || {}), put: (u, b) => call('PUT', u, b || {}) };
}

test('Login: PN harus 8 digit & password salah ditolak', async () => {
  const r = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'wellbeing-hub' }, body: JSON.stringify({ pn: '123', password: 'x' }) });
  assert.equal(r.status, 400);
});
test('CSRF: POST tanpa header khusus ditolak', async () => {
  const r = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 403);
});
test('Atasan hanya melihat agregat unitnya, tidak bisa dashboard CTR/RO', async () => {
  const a = await login('90000003');
  const u = await a.get('/api/analytics/overview?view=unit');
  assert.equal(u.status, 200); assert.equal(u.body.label, 'Digital Retail Banking Group');
  assert.ok(!JSON.stringify(u.body).includes('user_id'), 'tidak ada id individu');
  const small = u.body.breakdown.find((r) => r.id === 'DSK-UX'); assert.ok(small.suppressed, 'unit < 5 disupresi');
  assert.equal((await a.get('/api/analytics/overview?view=ctr')).status, 403);
  assert.equal((await a.get('/api/admin/research/summary')).status, 403);
  assert.equal((await a.get('/api/provider/overview')).status, 403);
});
test('Admin RO: rincian demografis butuh izin CTR (BR-11)', async () => {
  const ro = await login('81000006'); const ctr = await login('80000001');
  assert.equal((await ro.get('/api/analytics/overview?view=ro&groupBy=gender')).status, 403);
  const cand = (await ctr.get('/api/admin/grants')).body.candidates.find((c) => c.pn === '81000006');
  assert.equal((await ctr.post('/api/admin/grants', { grantee_id: cand.id, days: 7, reason: 'uji' })).status, 200);
  assert.equal((await ro.get('/api/analytics/overview?view=ro&groupBy=gender')).status, 200);
});
test('Alur pegawai baru: consent → mini assessment → jawaban terkunci → retake dibatasi', async () => {
  const e = await login('23456789');
  assert.equal((await e.post('/api/assessment/start')).status, 403, 'tanpa consent ditolak');
  assert.equal((await e.post('/api/consent', { agree: { purpose: true, access: true, followup: true, performance: true, rights: true }, allowTier2: true })).status, 200);
  const a = (await e.post('/api/assessment/start')).body; assert.equal(a.instrument.code, 'WB-MINI'); assert.equal(a.mode, 'ENTRANCE');
  assert.ok(!('red_flag_threshold' in a.items[0]), 'ambang red flag tidak dikirim ke klien');
  assert.equal((await e.post(`/api/assessment/${a.id}/submit`)).status, 400, 'belum lengkap');
  const answers = Object.fromEntries(a.items.map((i) => [i.id, 4]));
  await e.put(`/api/assessment/${a.id}/answers`, { answers });
  const s = await e.post(`/api/assessment/${a.id}/submit`); assert.equal(s.status, 200);
  assert.equal((await e.put(`/api/assessment/${a.id}/answers`, { answers })).status, 409, 'terkunci setelah dikirim (BR-17)');
  assert.equal((await e.post('/api/assessment/start')).status, 403, 'retake < 30 hari ditolak (BR-18)');
  const res = await e.get('/api/results/latest');
  // Mini (skala 4 poin): EH_1/EH_2 = 4 → EH 100; PB_2_R = 4 (Selalu) dibalik → PB 0; pilar Soul = rata-rata subdimensi = 50.
  assert.equal(res.body.dims.SOUL.score, 50, 'butir reverse PB_2_R dibalik & pilar = rata-rata subdimensi');
  assert.deepEqual(res.body.facets.filter((f) => f.pillar === 'SOUL').map((f) => [f.code, f.score]).sort(), [['EH', 100], ['PB', 0]]);
  assert.ok(a.items.every((i) => i.options.length === 4), 'opsi jawaban 4 poin dikirim ke klien');
  assert.ok((await e.get('/api/home')).body.recommendations.items.length <= 5);
});
test('Tingkat 1: HSC hanya diberi tahu bila pegawai setuju; atasan tidak menerima notifikasi (BR-08, BR-10)', async () => {
  const db = require('../server/db');
  const u = db.get("SELECT id, pn FROM users WHERE unit_id='DSK-DCH' AND pn NOT IN ('12345678') AND id IN (SELECT user_id FROM consents) LIMIT 1");
  db.run("UPDATE assessments SET submitted_at='2026-01-01T00:00:00.000Z' WHERE user_id=?", u.id);
  const e = await login(u.pn);
  const a = (await e.post('/api/assessment/start', { code: 'WB-MINI' })).body;
  const answers = Object.fromEntries(a.items.map((i) => [i.id, i.dimension === 'SOUL' ? (i.code === 'PB_2_R' ? 4 : 1) : 4]));
  await e.put(`/api/assessment/${a.id}/answers`, { answers });
  const s = (await e.post(`/api/assessment/${a.id}/submit`)).body; assert.equal(s.tier, 1);
  const before = db.get("SELECT count(*) c FROM notifications WHERE type='REFERRAL'").c;
  assert.equal((await e.post(`/api/support/${s.referralId}/respond`, { agree: true })).status, 200);
  assert.equal(db.get("SELECT count(*) c FROM notifications WHERE type='REFERRAL'").c, before + 1);
  const gh = db.get("SELECT id FROM users WHERE pn='90000003'").id;
  assert.equal(db.get("SELECT count(*) c FROM notifications WHERE user_id=? AND type='REFERRAL'", gh).c, 0);
  const hsc = await login('90000005'); const ov = (await hsc.get('/api/provider/overview')).body;
  const ref = ov.referrals.find((r) => r.pn === u.pn) || (await login('90000008').then((h) => h.get('/api/provider/overview'))).body.referrals.find((r) => r.pn === u.pn);
  assert.ok(ref); assert.ok(!('score' in ref) && !('answers' in ref), 'HSC tanpa rincian jawaban');
});
test('Pegawai tidak dapat membuka hasil orang lain', async () => {
  const db = require('../server/db');
  const other = db.get("SELECT a.id FROM assessments a JOIN users u ON u.id=a.user_id WHERE u.pn != '12345678' AND a.status='SUBMITTED' LIMIT 1").id;
  const e = await login('12345678');
  assert.equal((await e.get(`/api/results/${other}`)).status, 404);
});
