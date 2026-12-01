'use strict';
// Uji regresi hasil audit keamanan (setiap temuan yang diperbaiki punya uji di sini).
process.env.TZ = 'Asia/Jakarta';
const path = require('node:path'); const fs = require('node:fs'); const os = require('node:os');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-sec-'));
process.env.WB_DATA_DIR = dir; process.env.WB_DB_FILE = path.join(dir, 't.db');
const test = require('node:test'); const assert = require('node:assert');
const { seed } = require('../server/seed'); const { createApp } = require('../server/index');
const V = require('../server/lib/validate');

let server, base;
test.before(async () => { seed(); server = createApp().listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const H = { 'Content-Type': 'application/json', 'X-Requested-With': 'wellbeing-hub' };
async function login(pn) {
  const r = await fetch(base + '/api/auth/login', { method: 'POST', headers: H, body: JSON.stringify({ pn, password: 'Wellbeing@2026' }) });
  assert.equal(r.status, 200); const cookie = r.headers.get('set-cookie').split(';')[0];
  const call = async (method, url, body) => { const x = await fetch(base + url, { method, headers: { ...H, cookie }, body: body ? JSON.stringify(body) : undefined }); return { status: x.status, body: await x.json().catch(() => null), text: x.headers.get('content-type')?.includes('csv') ? null : undefined }; };
  return { get: (u) => call('GET', u), post: (u, b) => call('POST', u, b || {}), put: (u, b) => call('PUT', u, b || {}), del: (u) => call('DELETE', u) };
}

test('safeLink hanya menerima #/ dan https://', () => {
  assert.equal(V.safeLink('#/calendar?program=ARTJ'), '#/calendar?program=ARTJ');
  assert.equal(V.safeLink('https://bri.co.id/x'), 'https://bri.co.id/x');
  for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,<script>', '//evil.com', 'http://x', '#/"><img src=x onerror=1>']) assert.equal(V.safeLink(bad), null, bad);
});
test('csvCell mencegah formula injection', () => {
  assert.equal(V.csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(V.csvCell('KC Jakarta, Sudirman'), '"KC Jakarta, Sudirman"');
  assert.equal(V.csvCell(-12.5), '-12.5');
});

test('[TINGGI] Stored XSS: program dengan tautan javascript: ditolak', async () => {
  const ro = await login('90000002');
  const r = await ro.post('/api/admin/programs', { code: 'XSS1', name: 'Tes', dimension: 'SOUL', action: 'javascript:alert(document.cookie)' });
  assert.equal(r.status, 400);
  const ok = await ro.post('/api/admin/programs', { code: 'YOGA-RO', name: 'Yoga RO', dimension: 'PHYSIC' });
  assert.equal(ok.status, 200);
});
test('[TINGGI] Stored XSS: siaran dengan link javascript: ditolak', async () => {
  const ro = await login('90000002');
  assert.equal((await ro.post('/api/admin/broadcast', { title: 'a', body: 'b', link: 'javascript:alert(1)', notify: true })).status, 400);
  assert.equal((await ro.post('/api/admin/broadcast', { title: 'a', body: 'b', dimension: '<img>' })).status, 400);
});
test('[TINGGI] Booking dengan slot milik jenis layanan lain ditolak', async () => {
  const e = await login('12345678');
  const cfp = (await e.get('/api/booking/CFP')).body.providers[0].slots[0];
  const r = await e.post('/api/bookings', { type: 'HSC', slotId: cfp.id });
  assert.equal(r.status, 400);
  assert.equal((await e.post('/api/bookings', { type: 'CFP', slotId: cfp.id })).status, 200);
  assert.equal((await e.post('/api/bookings', { type: 'CFP', slotId: cfp.id })).status, 409, 'slot tidak bisa dibooking dua kali');
});
test('[TINGGI] Parameter: anonimitas tidak bisa < 5 dan nilai tidak valid tidak tersimpan sebagian', async () => {
  const c = await login('90000001');
  assert.equal((await c.put('/api/admin/params', { anonymity_min_n: '2' })).status, 400);
  assert.equal((await c.put('/api/admin/params', { max_recommendations: '3', cutoff_penguatan: '90' })).status, 400);
  const p = (await c.get('/api/admin/params')).body;
  assert.equal(p.find((x) => x.key === 'anonymity_min_n').value, '5');
  assert.equal(p.find((x) => x.key === 'max_recommendations').value, '5', 'perubahan lain dalam request gagal tidak ikut tersimpan');
  assert.equal(p.find((x) => x.key === 'cutoff_penguatan').value, '50');
});
test('[SEDANG] Leaderboard: kalori/jarak tidak wajar & backdate ditolak', async () => {
  const e = await login('12345678');
  assert.equal((await e.post('/api/challenges/WAM/log', { minutes: 30, kcal: 999999 })).status, 400);
  assert.equal((await e.post('/api/challenges/WAM/log', { minutes: 30, km: 500 })).status, 400);
  assert.equal((await e.post('/api/challenges/WAM/log', { minutes: 30, date: '2020-01-01' })).status, 400);
  assert.equal((await e.post('/api/challenges/WAM/log', { minutes: 30, kcal: 200 })).status, 200);
  assert.equal((await e.post('/api/challenges/WAM/log', { minutes: 590 })).status, 400, 'total per hari > 600 menit');
});
test('[SEDANG] Instrumen FINAL tidak bisa dikembalikan ke PILOT', async () => {
  const c = await login('90000001');
  const ins = (await c.get('/api/admin/instruments')).body.find((i) => i.code === 'WB-MINI');
  assert.equal((await c.put(`/api/admin/instruments/${ins.id}`, { status: 'FINAL' })).status, 200);
  assert.equal((await c.put(`/api/admin/instruments/${ins.id}`, { status: 'PILOT' })).status, 409);
  assert.equal((await c.put(`/api/admin/items/${ins.items[0].id}`, { text: 'ubah' })).status, 409);
});
test('[SEDANG] Izin akses hanya untuk RHCBP; role Atasan wajib unit valid', async () => {
  const c = await login('90000001');
  const users = (await c.get('/api/admin/users?q=12345678')).body.users;
  assert.equal((await c.post('/api/admin/grants', { grantee_id: users[0].id, days: 7, reason: 'x' })).status, 400);
  assert.equal((await c.put(`/api/admin/users/${users[0].id}`, { roles: ['PEKERJA', 'ATASAN'], leads_unit_id: 'TIDAK-ADA' })).status, 400);
});
test('[RENDAH] Input tidak valid tidak menyebabkan error 500', async () => {
  const e = await login('12345678');
  assert.equal((await e.get('/api/events?from=bukan-tanggal&to=xx')).status, 200);
  assert.equal((await e.post('/api/posts/999999/like')).status, 404);
  assert.equal((await e.put('/api/profile/prefs', { textSize: '<script>' })).status, 400);
  const ro = await login('90000002');
  assert.equal((await ro.post('/api/admin/events', { title: 'x', start_at: 'bukan tanggal' })).status, 400);
  const c = await login('90000001');
  assert.equal((await c.get('/api/analytics/overview?view=ctr&unit=TIDAK-ADA')).status, 403);
});
test('[RENDAH] Login PN tidak terdaftar & PN terdaftar memberi pesan sama', async () => {
  const a = await fetch(base + '/api/auth/login', { method: 'POST', headers: H, body: JSON.stringify({ pn: '99999998', password: 'salah' }) });
  const b = await fetch(base + '/api/auth/login', { method: 'POST', headers: H, body: JSON.stringify({ pn: '90000006', password: 'salah' }) });
  assert.equal(a.status, 401); assert.equal(b.status, 401);
  assert.equal((await a.json()).error, (await b.json()).error);
});

test('[TINGGI] Audit log tidak membocorkan identitas pegawai dengan rujukan risiko ke CTR (BR-10)', async () => {
  const db = require('../server/db');
  const u = db.get("SELECT pn, name FROM users WHERE unit_id='GRP-RMG' LIMIT 1");
  db.run("INSERT INTO audit_logs(actor_id,actor_pn,action,target_user_id,detail,created_at) SELECT id, pn, 'REFERRAL_CONSENT_YES', id, '{\"referral\":1}', '2026-12-01T00:00:00Z' FROM users WHERE pn=?", u.pn);
  const c = await login('90000001');
  const all = JSON.stringify((await c.get('/api/admin/audit')).body);
  assert.ok(!all.includes(u.name), 'nama pegawai tidak boleh muncul pada entri rujukan');
  const byName = (await c.get(`/api/admin/audit?q=${encodeURIComponent(u.name)}`)).body;
  assert.ok(!byName.some((a) => a.action.startsWith('REFERRAL')), 'pencarian nama tidak boleh menemukan entri rujukan');
});
