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
  const ro = await login('81000006');
  const r = await ro.post('/api/admin/programs', { code: 'XSS1', name: 'Tes', dimension: 'SOUL', action: 'javascript:alert(document.cookie)' });
  assert.equal(r.status, 400);
  const ok = await ro.post('/api/admin/programs', { code: 'YOGA-RO', name: 'Yoga RO', dimension: 'PHYSIC' });
  assert.equal(ok.status, 200);
});
test('[TINGGI] Stored XSS: siaran dengan link javascript: ditolak', async () => {
  const ro = await login('81000006');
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
  const c = await login('80000001');
  assert.equal((await c.put('/api/admin/params', { anonymity_min_n: '2' })).status, 400);
  assert.equal((await c.put('/api/admin/params', { max_recommendations: '3', cutoff_penguatan: '90' })).status, 400);
  const p = (await c.get('/api/admin/params')).body;
  assert.equal(p.find((x) => x.key === 'anonymity_min_n').value, '5');
  assert.equal(p.find((x) => x.key === 'max_recommendations').value, '5', 'perubahan lain dalam request gagal tidak ikut tersimpan');
  assert.equal(p.find((x) => x.key === 'cutoff_penguatan').value, '33.3');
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
  const c = await login('80000001');
  const ins = (await c.get('/api/admin/instruments')).body.find((i) => i.code === 'WB-MINI');
  assert.equal((await c.put(`/api/admin/instruments/${ins.id}`, { status: 'FINAL' })).status, 200);
  assert.equal((await c.put(`/api/admin/instruments/${ins.id}`, { status: 'PILOT' })).status, 409);
  assert.equal((await c.put(`/api/admin/items/${ins.items[0].id}`, { text: 'ubah' })).status, 409);
});
test('[SEDANG] Izin akses hanya untuk RHCBP; role Atasan wajib unit valid', async () => {
  const c = await login('80000001');
  const users = (await c.get('/api/admin/users?q=12345678')).body.users;
  assert.equal((await c.post('/api/admin/grants', { grantee_id: users[0].id, days: 7, reason: 'x' })).status, 400);
  assert.equal((await c.put(`/api/admin/users/${users[0].id}`, { roles: ['PEKERJA', 'ATASAN'], leads_unit_id: 'TIDAK-ADA' })).status, 400);
});
test('[RENDAH] Input tidak valid tidak menyebabkan error 500', async () => {
  const e = await login('12345678');
  assert.equal((await e.get('/api/events?from=bukan-tanggal&to=xx')).status, 200);
  assert.equal((await e.post('/api/posts/999999/like')).status, 404);
  assert.equal((await e.put('/api/profile/prefs', { textSize: '<script>' })).status, 400);
  const ro = await login('81000006');
  assert.equal((await ro.post('/api/admin/events', { title: 'x', start_at: 'bukan tanggal' })).status, 400);
  const c = await login('80000001');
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
  const c = await login('80000001');
  const all = JSON.stringify((await c.get('/api/admin/audit')).body);
  assert.ok(!all.includes(u.name), 'nama pegawai tidak boleh muncul pada entri rujukan');
  const byName = (await c.get(`/api/admin/audit?q=${encodeURIComponent(u.name)}`)).body;
  assert.ok(!byName.some((a) => a.action.startsWith('REFERRAL')), 'pencarian nama tidak boleh menemukan entri rujukan');
});

// ---------- Siklus monitoring (matriks kewenangan CTR → RO → UKO) ----------
test('[MONITORING] Admin RO hanya dapat membuka & mengubah kasus wilayahnya; kolom CTR terkunci', async () => {
  const ro = await login('81000006');
  const d = (await ro.get('/api/monitoring/case')).body;
  assert.equal(d.ro.id, 'RO-JKT1'); assert.equal(d.role, 'RO');
  assert.ok(!JSON.stringify(d).includes('"user_id"'), 'tidak ada data individu');
  assert.equal((await ro.get('/api/monitoring/case?ro=RO-MDN')).status, 403);
  assert.equal((await ro.put(`/api/monitoring/case/${d.case.id}`, { priority: true })).status, 403, 'RO tidak boleh menetapkan perhatian khusus');
  assert.equal((await ro.put(`/api/monitoring/case/${d.case.id}`, { ctr_validation: 'VALID' })).status, 403);
  assert.equal((await ro.put(`/api/monitoring/case/${d.case.id}`, { ro_conclusion: 'Kesimpulan uji' })).status, 200);
  assert.equal((await ro.get('/api/analytics/overview?view=ro&unit=RO-MDN-KC1')).status, 403, 'drill-down di luar wilayah ditolak');
  assert.equal((await ro.get('/api/analytics/overview?view=ro&unit=RO-JKT1-KC1&groupBy=ukotype')).status, 200);
  assert.equal((await ro.get('/api/monitoring/board')).status, 403);
});
test('[MONITORING] Alur tahap: RO 1→2→3, CTR validasi 3→4; RO tidak bisa melompat ke 4', async () => {
  const ro = await login('81000006'); const ctr = await login('80000001');
  const bdg = (await ctr.get('/api/monitoring/case?ro=RO-BDG')).body;
  assert.equal(bdg.case.stage, 2);
  const roB = (await ro.get('/api/monitoring/case')).body; // JKT1 tahap 4
  assert.equal((await ro.put(`/api/monitoring/case/${roB.case.id}`, { stage: 6 })).status, 403);
  assert.equal((await ctr.put(`/api/monitoring/case/${bdg.case.id}`, { stage: 4 })).status, 400, 'tanpa validasi VALID tidak bisa ke tindak lanjut');
  assert.equal((await ctr.put(`/api/monitoring/case/${bdg.case.id}`, { ctr_validation: 'VALID', priority: true, priority_reason: 'Uji', stage: 4 })).status, 200);
});
test('[MONITORING] Pimpinan UKO hanya memperbarui laporan action plan unitnya', async () => {
  const kc = await login('90000009'); const ro = await login('81000006');
  const mine = (await kc.get('/api/monitoring/my-plans')).body;
  assert.ok(mine.plans.length >= 1); assert.ok(mine.plans.every((p) => p.unit_id.startsWith('RO-JKT1-KC1')));
  const p = mine.plans[0];
  assert.equal((await kc.put(`/api/monitoring/plans/${p.id}`, { progress: 70, report: 'Lanjut' })).status, 200);
  assert.equal((await kc.put(`/api/monitoring/plans/${p.id}`, { title: 'Ganti judul' })).status, 403, 'UKO tidak boleh mengubah judul/target');
  const all = (await ro.get('/api/monitoring/case')).body.plans;
  const other = all.find((x) => !x.unit_id.startsWith('RO-JKT1-KC1'));
  assert.equal((await kc.put(`/api/monitoring/plans/${other.id}`, { progress: 10 })).status, 403);
  assert.equal((await kc.post(`/api/monitoring/case/${mine.case.id}/notes`, { kind: 'ARAHAN', body: 'x' })).status, 400, 'UKO tidak dapat memberi arahan');
  assert.equal((await kc.post(`/api/monitoring/case/${mine.case.id}/notes`, { kind: 'EVIDENCE', body: 'Data lokal' })).status, 200);
});
test('[MONITORING] Pengingat unit kecil tidak membuka jumlah pegawai yang belum mengisi', async () => {
  const ro = await login('81000006');
  const r = (await ro.post('/api/monitoring/remind', { unit_id: 'RO-JKT1-KC1-KK1' })).body;
  assert.equal(r.sent, null);
  assert.equal((await ro.post('/api/monitoring/remind', { unit_id: 'RO-MDN-KC1' })).status, 403);
});
test('[MONITORING] Tabel UKO & rincian dashboard menyupresi unit yang sama (tanpa celah selisih)', async () => {
  const ro = await login('81000006');
  const d = (await ro.get('/api/monitoring/case')).body;
  const ov = (await ro.get(`/api/analytics/overview?view=ro&unit=RO-JKT1-KC1&groupBy=unit&period=${d.period}`)).body;
  for (const r of ov.breakdown.filter((x) => !String(x.id).includes(':'))) {
    const t = d.table.rows.find((x) => x.id === r.id);
    assert.equal(!!(t.hidden || t.suppressed), !!r.suppressed, r.name);
  }
});

test('[LAPORAN] Unduhan laporan PowerPoint/PDF: hak akses per wilayah & tercatat di audit', async () => {
  const ro = await login('81000006'); // Admin RO Jakarta 1
  assert.equal((await ro.post('/api/monitoring/report-export', { format: 'PPTX', ro: 'RO-JKT1' })).status, 200);
  assert.equal((await ro.post('/api/monitoring/report-export', { format: 'PPTX', ro: 'RO-MDN' })).status, 403);
  assert.equal((await ro.post('/api/monitoring/report-export', { format: 'PPTX', ro: 'NASIONAL' })).status, 403);
  assert.equal((await ro.post('/api/monitoring/report-export', { format: 'EXE', ro: 'RO-JKT1' })).status, 400);
  assert.equal((await ro.post('/api/monitoring/report-export', { format: 'PPTX', ro: 'KC-TIDAK-ADA' })).status, 404);
  const emp = await login('12345678');
  assert.equal((await emp.post('/api/monitoring/report-export', { format: 'PPTX', ro: 'RO-JKT1' })).status, 403);
  const ctr = await login('80000001');
  assert.equal((await ctr.post('/api/monitoring/report-export', { format: 'PDF', ro: 'NASIONAL' })).status, 200);
  const logs = await ctr.get('/api/admin/audit?q=report_export');
  const rows = (logs.body.rows || logs.body).filter((r) => r.action === 'REPORT_EXPORT');
  assert.ok(rows.length >= 2, 'unduhan laporan tercatat di audit');
});

test('[AKUN] Peran admin hanya pada akun fungsional; akun fungsional tanpa data pribadi', async () => {
  const ctr = await login('80000001');
  const list = (await ctr.get('/api/admin/users?q=9000000')).body.users;
  const rizal = list.find((u) => u.pn === '90000002');
  assert.ok(!rizal.roles.includes('ADMIN_RO'), 'akun pribadi tidak lagi memegang Admin RO');
  assert.equal((await ctr.put(`/api/admin/users/${rizal.id}`, { roles: ['PEKERJA', 'ADMIN_RO'] })).status, 400);
  const fn = (await ctr.get('/api/admin/users?q=81000006')).body.users[0];
  assert.equal(fn.account_type, 'FUNGSIONAL');
  assert.equal((await ctr.put(`/api/admin/users/${fn.id}`, { roles: ['ADMIN_RO', 'PEKERJA'] })).status, 400);
  const ro = await login('81000006');
  const me = (await ro.get('/api/me')).body;
  assert.equal(me.user.unit_id, null); assert.equal(me.user.birth_date, null);
  assert.deepEqual(me.user.roles, ['ADMIN_RO']);
  // Akun fungsional tidak ikut dihitung dalam populasi pegawai.
  const ov = (await ctr.get('/api/analytics/overview?view=ctr')).body;
  assert.ok(ov.population < 1600, 'populasi tidak memuat 37 akun fungsional');
});

test('[LAPORAN TW] RO hanya wilayahnya per TW; CTR semua RO + nasional; data agregat & TW valid', async () => {
  const TW = require('../server/lib/rules').twOf(new Date()); // TW berjalan: uji tetap berlaku kapan pun dijalankan
  const ro = await login('81000006'); const ctr = await login('80000001'); const kc = await login('90000009'); const emp = await login('12345678');
  const opt = (await ro.get('/api/monitoring/report-options')).body;
  assert.deepEqual(opt.scopes.map((x) => x.id), ['RO-JKT1']);
  assert.ok(opt.tws.length >= 4 && opt.tws[0].current);
  assert.equal((await ro.get(`/api/monitoring/report?ro=RO-JKT1&tw=${TW}`)).status, 200);
  assert.equal((await ro.get(`/api/monitoring/report?ro=RO-MDN&tw=${TW}`)).status, 403);
  assert.equal((await ro.get(`/api/monitoring/report?ro=NASIONAL&tw=${TW}`)).status, 403);
  assert.equal((await ro.get('/api/monitoring/report?ro=RO-JKT1&tw=2026-Q9')).status, 400);
  assert.equal((await ro.get('/api/monitoring/report?ro=RO-JKT1&tw=2099-Q1')).status, 404);
  assert.equal((await kc.get(`/api/monitoring/report?ro=RO-JKT1&tw=${TW}`)).status, 403, 'pimpinan UKO tidak membuka laporan RO');
  assert.equal((await emp.get('/api/monitoring/report-options')).status, 403);
  const c = (await ctr.get('/api/monitoring/report-options')).body;
  assert.equal(c.scopes.length, 37);
  const n = await ctr.get(`/api/monitoring/report?ro=NASIONAL&tw=${TW}`);
  assert.equal(n.status, 200); assert.equal(n.body.cases.length, 36);
  const r = (await ctr.get(`/api/monitoring/report?ro=RO-MDN&tw=${TW}`)).body;
  assert.ok(!JSON.stringify(r).match(/"(user_id|pn|birth_date|answers)"/), 'tidak ada data individu');
  assert.ok(r.plans.every((p) => p.updated_by_name === undefined), 'nama pengubah action plan tidak disertakan');
  const s1 = (await ctr.get('/api/monitoring/report-stamp')).body.stamp;
  assert.equal((await ro.post('/api/mood', { mood: 'CERAH' })).status, 403, 'akun fungsional tidak punya data wellbeing pribadi');
  await emp.post('/api/mood', { mood: 'CERAH' });
  const s2 = (await ctr.get('/api/monitoring/report-stamp')).body.stamp;
  assert.notEqual(s1, s2, 'tanda tangan data berubah ketika ada data baru');
});

test('[KALENDER] Target audiens: CTR hingga BRI Unit, RO hanya unit di wilayahnya; pegawai hanya melihat agenda untuknya', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006');
  const rina = await login('12345678'); // Kantor Pusat (Desk Digital Channel)
  const bima = await login('23456789'); // KC Jakarta Kelapa Gading
  const at = new Date(Date.now() + 5 * 864e5).toISOString();
  // Akun fungsional dapat membuka kalender (komunitas & daftar agenda)
  assert.equal((await ctr.get('/api/communities')).status, 200);
  const evs = (await ro.get('/api/admin/events')).body;
  assert.ok(evs.some((e) => e.scope === 'NASIONAL' && !e.editable), 'RO melihat agenda nasional (lihat saja)');
  assert.ok(evs.every((e) => e.scope === 'NASIONAL' || e.ro_id === 'RO-JKT1'));
  // Validasi kewenangan target
  assert.equal((await ro.post('/api/admin/events', { title: 'X', start_at: at, target: { units: ['RO-MDN-KC1'] } })).status, 403);
  assert.equal((await ro.post('/api/admin/events', { title: 'X', start_at: at, target: { types: ['KP'] } })).status, 403);
  assert.equal((await ro.post('/api/admin/events', { title: 'X', start_at: at, target: { types: ['NGAWUR'] } })).status, 400);
  const a = await ro.post('/api/admin/events', { title: 'Khusus KC1 JKT1', start_at: at, target: { units: ['RO-JKT1-KC1'] } });
  assert.equal(a.status, 200); assert.ok(a.body.audience > 0);
  const b = await ctr.post('/api/admin/events', { title: 'Khusus BRI Unit Nasional', start_at: at, target: { types: ['UNIT'] } });
  assert.equal(b.status, 200);
  const from = new Date().toISOString().slice(0, 10); const to = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
  const seeR = (await rina.get(`/api/events?from=${from}&to=${to}`)).body.map((e) => e.id);
  const seeB = (await bima.get(`/api/events?from=${from}&to=${to}`)).body.map((e) => e.id);
  assert.ok(!seeR.includes(a.body.id) && !seeR.includes(b.body.id), 'pegawai Kantor Pusat tidak melihat agenda KC/BRI Unit');
  assert.ok(seeB.includes(a.body.id), 'pegawai KC1 JKT1 melihat agenda untuk unitnya');
  assert.ok(!seeB.includes(b.body.id), 'pegawai KC tidak termasuk target BRI Unit');
  assert.equal((await rina.post(`/api/events/${a.body.id}/register`)).status, 404, 'tidak bisa mendaftar agenda di luar target');
  // RO tidak dapat mengubah agenda nasional
  assert.equal((await ro.put(`/api/admin/events/${b.body.id}`, { title: 'Ubah', start_at: at })).status, 404);
});

test('[PROGRAM] Atur urutan/unggulan/aktif: CTR untuk semua, RO hanya program wilayahnya; urutan tampil di pegawai', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006'); const emp = await login('12345678');
  const list = (await ctr.get('/api/admin/programs')).body;
  const soul = list.filter((p) => p.dimension === 'SOUL' && !p.ro_id && p.is_active);
  assert.ok(soul.length >= 3);
  assert.ok(list.every((p) => p.participants === null || p.participants >= 5), 'jumlah peserta disupresi bila < n minimal');
  // RO tidak boleh mengatur program nasional
  assert.equal((await ro.post(`/api/admin/programs/${soul[1].id}/move`, { dir: -1 })).status, 404);
  assert.equal((await ro.put(`/api/admin/programs/${soul[1].id}/feature`, { featured: true })).status, 404);
  assert.equal((await ctr.post(`/api/admin/programs/${soul[1].id}/move`, { dir: 5 })).status, 400);
  // CTR menaikkan program ke-2 → menjadi pertama di aplikasi pegawai
  assert.equal((await ctr.post(`/api/admin/programs/${soul[1].id}/move`, { dir: -1 })).status, 200);
  let seen = (await emp.get('/api/programs?dim=SOUL')).body.map((p) => p.id);
  assert.equal(seen[0], soul[1].id);
  // Unggulan tampil paling atas
  const last = soul[soul.length - 1];
  await ctr.put(`/api/admin/programs/${last.id}/feature`, { featured: true });
  seen = (await emp.get('/api/programs?dim=SOUL')).body.map((p) => p.id);
  assert.equal(seen[0], last.id);
  // Nonaktif → hilang dari pegawai
  await ctr.put(`/api/admin/programs/${last.id}`, { is_active: false });
  seen = (await emp.get('/api/programs?dim=SOUL')).body.map((p) => p.id);
  assert.ok(!seen.includes(last.id));
  await ctr.put(`/api/admin/programs/${last.id}`, { is_active: true });
  await ctr.put(`/api/admin/programs/${last.id}/feature`, { featured: false });
});

test('[PROGRAM BUILDER] Blok tervalidasi, draf tersembunyi, target unit/tahap karier & periode berlaku', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006');
  const rina = await login('12345678'); const bima = await login('23456789'); // KP (Mid) · KC JKT1 (Early/BFLP)
  const base = { name: 'Uji Builder', dimension: 'SOUL', kind: 'EVENT' };
  // Validasi blok
  assert.equal((await ctr.post('/api/admin/programs', { ...base, code: 'UJI-X1', config: { blocks: [{ type: 'tautan', url: 'javascript:alert(1)' }] } })).status, 400);
  assert.equal((await ctr.post('/api/admin/programs', { ...base, code: 'UJI-X2', config: { blocks: [{ type: 'skrip' }] } })).status, 400);
  assert.equal((await ctr.post('/api/admin/programs', { ...base, code: 'UJI-X3', config: { blocks: [{ type: 'layanan', service: 'DUKUN' }] } })).status, 400);
  assert.equal((await ctr.post('/api/admin/programs', { ...base, code: 'UJI-X4', start_date: '2026-12-10', end_date: '2026-12-01' })).status, 400);
  // RO tidak bisa menargetkan unit di luar wilayah
  assert.equal((await ro.post('/api/admin/programs', { ...base, code: 'UJI-RO1', target: { units: ['RO-MDN-KC1'] } })).status, 403);
  const cfg = { template: 'EVENT', blocks: [{ type: 'teks', title: 'Halo', body: '- satu\n- dua' }, { type: 'ikut', mode: 'DAFTAR' }, { type: 'faq', items: [{ q: 'Gratis?', a: 'Ya' }] }] };
  // Draf → belum tampil
  assert.equal((await ctr.post('/api/admin/programs', { ...base, code: 'UJI-DRAF', status: 'DRAF', config: cfg })).status, 200);
  assert.equal((await rina.get('/api/programs/UJI-DRAF')).status, 404);
  // Terbit + target KC (Bima) saja
  assert.equal((await ctr.post('/api/admin/programs', { ...base, code: 'UJI-KC', status: 'TERBIT', config: cfg, target: { types: ['KC'] } })).status, 200);
  assert.equal((await rina.get('/api/programs/UJI-KC')).status, 404, 'pegawai KP bukan target');
  const pg = await bima.get('/api/programs/UJI-KC');
  assert.equal(pg.status, 200); assert.equal(pg.body.config.blocks[1].mode, 'DAFTAR'); assert.equal(pg.body.target, undefined);
  assert.ok((await bima.get('/api/programs?dim=SOUL')).body.some((p) => p.code === 'UJI-KC'));
  assert.equal((await rina.post('/api/programs/UJI-KC/join')).status, 404);
  // Target tahap karier: hanya Pre-retirement → Rina (Mid) tidak melihat
  assert.equal((await ctr.post('/api/admin/programs', { ...base, code: 'UJI-PRE', status: 'TERBIT', config: cfg, target: { stages: ['PRE'] } })).status, 200);
  assert.equal((await rina.get('/api/programs/UJI-PRE')).status, 404);
  // Periode berakhir → tersembunyi
  assert.equal((await ctr.post('/api/admin/programs', { ...base, code: 'UJI-OLD', status: 'TERBIT', config: cfg, start_date: '2025-01-01', end_date: '2025-02-01' })).status, 200);
  assert.equal((await rina.get('/api/programs/UJI-OLD')).status, 404);
  // Edit cepat tidak menghapus susunan blok
  const p = (await ctr.get('/api/admin/programs')).body.find((x) => x.code === 'UJI-KC');
  await ctr.put(`/api/admin/programs/${p.id}`, { is_active: true });
  assert.equal((await bima.get('/api/programs/UJI-KC')).body.config.blocks.length, 3);
});

test('[INSTRUMEN] Impor butir: validasi per baris, dry-run, FINAL terkunci, versi baru, subdimensi & skala 4 poin, hanya CTR', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006');
  const fin = (await ctr.get('/api/admin/instruments')).body.find((i) => i.code === 'WBA-34');
  assert.equal(fin.status, 'FINAL'); assert.equal(fin.items.length, 34, 'instrumen triwulanan = 34 butir hasil piloting');
  assert.ok(!fin.items.some((i) => ['SC_8', 'FS_6_R', 'X_1'].includes(i.code)), 'butir yang dibuang hasil uji tidak dipakai');
  assert.equal((await ctr.post(`/api/admin/lab/instruments/${fin.id}/items/import`, { rows: [{ code: 'Z1', dimension: 'SOUL', text: 'x' }] })).status, 409, 'FINAL terkunci');
  const v = await ctr.post(`/api/admin/lab/instruments/${fin.id}/version`, { version: '1.1' });
  assert.equal(v.status, 200);
  let list = (await ctr.get('/api/admin/instruments')).body; const ins = list.find((i) => i.code === v.body.code);
  assert.equal(ins.status, 'DRAFT'); assert.equal(ins.items.length, 34);
  assert.ok(ins.items.every((i) => i.answer_type && (i.facet || i.dimension)), 'versi baru menyalin subdimensi & skala');
  const rows = [{ code: 'PS_3', facet: 'Psychological Safety', text: 'Tim saya aman untuk mengakui kesalahan.', reverse: 'positif', scale: 'AGREE4', indicator: 'Aman mengakui kesalahan' },
    { code: 'T2', dimension: 'keuangan', text: 'Cicilan saya berat.', reverse: 'REVERSE', scale: 'AGREE4', red_flag_threshold: '5' },
    { code: 'T3', dimension: 'X', text: '' }, { code: 'WD_5_R', dimension: 'Konteks Kerja', text: 'Beban kerja saya berlebihan.', reverse: 'R', scale: 'AGREE4' },
    { code: 'T5', facet: 'EH', dimension: 'FINANCIAL', text: 'x', scale: 'AGREE4' }];
  const dry = await ctr.post(`/api/admin/lab/instruments/${ins.id}/items/import`, { rows, dryRun: true });
  assert.equal(dry.status, 200); assert.equal(dry.body.errors.length, 4, dry.body.errors.join(' | '));
  assert.equal(dry.body.preview[0].dimension, 'SOCIAL'); assert.equal(dry.body.preview[0].facet, 'PS'); assert.equal(dry.body.preview[0].answer_type, 'AGREE4');
  assert.ok(dry.body.errors.some((e) => /1–4/.test(e)), 'ambang red flag dibatasi skala 4 poin');
  assert.ok(dry.body.errors.some((e) => /WDD\/WDR/.test(e)), 'butir konteks kerja wajib subdimensi');
  assert.equal((await ctr.post(`/api/admin/lab/instruments/${ins.id}/items/import`, { rows })).status, 400, 'tidak menyimpan bila ada baris salah');
  assert.equal((await ro.post(`/api/admin/lab/instruments/${ins.id}/items/import`, { rows: rows.slice(0, 1) })).status, 403);
  const ok = await ctr.post(`/api/admin/lab/instruments/${ins.id}/items/import`, { rows: rows.slice(0, 1) });
  assert.equal(ok.body.created, 1);
  assert.equal((await ctr.post(`/api/admin/lab/instruments/${ins.id}/items/import`, { rows: rows.slice(0, 1) })).status, 400, 'kode ganda di mode tambah');
  assert.equal((await ctr.post(`/api/admin/lab/instruments/${ins.id}/items/import`, { rows: [{ ...rows[0], text: 'Saya aman mengakui kesalahan di tim.' }], mode: 'upsert' })).body.updated, 1);
  list = (await ctr.get('/api/admin/instruments')).body;
  assert.equal(list.find((i) => i.id === ins.id).items.find((i) => i.code === 'PS_3').facet, 'PS');
  const p = (await ctr.get('/api/admin/params')).body.find((x) => x.key === 'cutoff_baik');
  assert.ok(p.help && p.def === '66.7' && p.min === 1, 'parameter dilengkapi penjelasan & nilai bawaan (cut-off hasil piloting)');
});

test('[SURVEI] Target, satu kali jawab, hasil agregat tersupresi < n minimal, jawaban divalidasi', async () => {
  const ctr = await login('80000001'); const rina = await login('12345678'); const bima = await login('23456789');
  const q = [{ text: 'Saya cukup istirahat', type: 'LIKERT5' }, { text: 'Butuh apa?', type: 'PILIHAN', options: ['A', 'B'] }, { text: 'Saran', type: 'TEKS', required: false }];
  assert.equal((await ctr.post('/api/admin/lab/surveys', { title: 'X', questions: [{ text: 'a', type: 'PILIHAN', options: ['satu'] }] })).status, 400);
  const s = await ctr.post('/api/admin/lab/surveys', { title: 'Uji survei KC', status: 'TERBIT', questions: q, target: { types: ['KC'] } });
  assert.equal(s.status, 200);
  assert.ok(!(await rina.get('/api/surveys')).body.some((x) => x.id === s.body.id), 'pegawai KP bukan target');
  assert.equal((await rina.post(`/api/surveys/${s.body.id}/respond`, { answers: {} })).status, 404);
  assert.ok((await bima.get('/api/surveys')).body.some((x) => x.id === s.body.id));
  assert.equal((await bima.post(`/api/surveys/${s.body.id}/respond`, { answers: { q1: 9, q2: 'A' } })).status, 400);
  assert.equal((await bima.post(`/api/surveys/${s.body.id}/respond`, { answers: { q1: 4, q2: 'Z' } })).status, 400);
  assert.equal((await bima.post(`/api/surveys/${s.body.id}/respond`, { answers: { q1: 4, q2: 'A', q3: 'Rapat lebih singkat' } })).status, 200);
  assert.equal((await bima.post(`/api/surveys/${s.body.id}/respond`, { answers: { q1: 4, q2: 'A' } })).status, 409);
  const r = (await ctr.get(`/api/admin/lab/surveys/${s.body.id}/results`)).body;
  assert.equal(r.suppressed, true); assert.equal(r.n, null);
  assert.equal((await ctr.put(`/api/admin/lab/surveys/${s.body.id}`, { questions: [{ text: 'ganti', type: 'LIKERT5' }] })).status, 409, 'pertanyaan terkunci setelah ada jawaban');
  assert.equal((await ctr.del(`/api/admin/lab/surveys/${s.body.id}`)).status, 409);
  const seeded = (await ctr.get('/api/admin/lab/surveys')).body.find((x) => x.title.startsWith('Pulse Survey'));
  const sr = (await ctr.get(`/api/admin/lab/surveys/${seeded.id}/results`)).body;
  assert.equal(sr.suppressed, false); assert.ok(sr.n >= 5);
  assert.ok(!JSON.stringify(sr).match(/user_id|"pn"/), 'hasil survei tanpa identitas');
});

test('[LAPORAN PRIBADI] Hanya data milik sendiri, lengkap dengan saran & rencana; akun fungsional ditolak', async () => {
  const rina = await login('12345678'); const ro = await login('81000006');
  const r = await rina.get('/api/my-report');
  assert.equal(r.status, 200);
  assert.equal(r.body.user.name, 'Rina Anggraini');
  assert.equal(r.body.aspects.length, 4);
  assert.ok(r.body.aspects.every((a) => !a.assessed || (a.makna && a.psikologis.length && a.kebiasaan.length)));
  assert.equal(r.body.plan.length, 4); assert.ok(r.body.support.emergency);
  assert.equal((await ro.get('/api/my-report')).status, 403);
});

test('[DASHBOARD CERITA] Cakupan ditegakkan per role, hanya agregat, supresi < n minimal, log unduhan tervalidasi', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006'); const dewi = await login('90000001'); const rizal = await login('90000002');
  const n = (await ctr.get('/api/analytics/story?view=ctr&groupBy=ro')).body;
  assert.ok(n.tw && n.tws.length && n.twTrend.length && n.current.overall != null);
  assert.ok(n.hsc && typeof n.hsc.total === 'number');
  const txt = JSON.stringify(n);
  assert.ok(!/user_id|"pn"|"answers"|risk_level/.test(txt), 'tanpa data individu');
  for (const r of n.current.breakdown) if (r.suppressed) assert.equal(r.overall ?? null, null);
  for (const p of n.programTrend.programs) for (const v of p.series) assert.ok(v == null || v >= n.minN);
  for (const t of n.twTrend) if (!t.suppressed) assert.ok(t.overall != null);
  // RO hanya wilayahnya; drill-down ke unit luar wilayah ditolak; demografi butuh izin CTR
  const r1 = await ro.get('/api/analytics/story?view=ro&groupBy=uko');
  assert.equal(r1.status, 200); assert.equal(r1.body.hsc, undefined);
  assert.equal((await ro.get('/api/analytics/story?view=ctr')).status, 403);
  assert.equal((await ro.get('/api/analytics/story?view=ro&unit=RO-SBY')).status, 403);
  assert.equal((await ro.get('/api/analytics/story?view=ro&groupBy=gender')).status, 403);
  // Atasan hanya unit yang dipimpin; pegawai biasa ditolak
  assert.equal((await dewi.get('/api/analytics/story?view=unit')).status, 200);
  assert.equal((await rizal.get('/api/analytics/story?view=unit')).status, 403);
  // TW tak dikenal → kembali ke TW berjalan
  assert.equal((await ctr.get('/api/analytics/story?view=ctr&tw=2099-Q9')).body.tw.code, (await ctr.get('/api/analytics/story?view=ctr')).body.tw.code);
  // Log unduhan
  assert.equal((await ro.post('/api/analytics/export-log', { card: 'units', view: 'ro' })).status, 200);
  assert.equal((await ro.post('/api/analytics/export-log', { card: '<script>', view: 'ro' })).status, 400);
  assert.equal((await ro.post('/api/analytics/export-log', { card: 'units', view: 'ctr' })).status, 403);

  // Dashboard HC 4 tab: corong kegiatan & peserta-vs-bukan-peserta hanya agregat; perbandingan program khusus CTR, kedua kelompok ≥ n minimal
  const fn = n.eventFunnel; assert.ok(fn && fn.registered >= n.minN);
  for (const v of [fn.attended, fn.reviewed]) assert.ok(v == null || v >= n.minN);
  assert.ok(Array.isArray(n.programImpact));
  for (const p of n.programImpact) { assert.ok(p.participants.n >= n.minN && p.others.n >= n.minN); assert.deepEqual(Object.keys(p).sort(), ['dimension', 'name', 'others', 'participants']); }
  assert.equal(r1.body.programImpact, null, 'Admin RO tidak menerima perbandingan peserta vs bukan peserta');
  assert.equal((await dewi.get('/api/analytics/story?view=unit')).body.programImpact, null);
  assert.equal((await ro.post('/api/analytics/export-log', { card: 'movers', view: 'ro' })).status, 200);
});

test('[PILOTING] Dataset hasil piloting: hanya CTR, hanya agregat, n minimal & supresi komplementer ditegakkan server', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006'); const emp = await login('12345678');
  // Hanya Super Admin (CTR)
  assert.equal((await ro.get('/api/admin/lab/pilots')).status, 403);
  assert.equal((await emp.get('/api/admin/lab/pilots')).status, 403);
  const list = (await ctr.get('/api/admin/lab/pilots')).body;
  assert.ok(list.datasets.length >= 1 && list.minN >= 5);
  const seeded = (await ctr.get(`/api/admin/lab/pilots/${list.datasets[0].id}`)).body.data;
  assert.equal(seeded.n, 915);
  for (const u of seeded.units) assert.ok(u.n >= seeded.minN);
  for (const g of seeded.groups) for (const r of g.rows) assert.ok(r.n >= seeded.minN);
  assert.ok(!/Data_Responden|"pn"|"answers"|user_id/.test(JSON.stringify(seeded)), 'tanpa data individu');
  assert.equal((await ctr.get('/api/admin/lab/pilots/abc')).status, 400);
  assert.equal((await ctr.get('/api/admin/lab/pilots/99999')).status, 404);
  // Validasi unggahan
  assert.equal((await ctr.post('/api/admin/lab/pilots', { ...seeded, schema: 'X' })).status, 400);
  assert.equal((await ctr.post('/api/admin/lab/pilots', { ...seeded, overall: { ...seeded.overall, n: 3 } })).status, 400);
  assert.equal((await ctr.post('/api/admin/lab/pilots', { ...seeded, items: 'bukan-array' })).status, 400);
  assert.equal((await ro.post('/api/admin/lab/pilots', seeded)).status, 403);
  // Klien nakal mengirim kelompok kecil → server membuang (n < minN) + baris terkecil berikutnya (supresi komplementer)
  const p = seeded.overall; const row = (group, n) => ({ group, n, facets: p.facets, pillars: p.pillars, index: 70, noPerhatianPct: 90, allBaikPct: 20 });
  const evil = { ...seeded, title: '<img src=x onerror=alert(1)>', groups: [{ variable: 'Uji', hidden: 0, rows: [row('A', 600), row('B', 312), row('C', 3)] }],
    units: [{ name: 'Unit Kecil', type: 'KC', ...row('x', 2) }, { name: 'Unit Besar', type: 'KC', ...row('y', 40) }], facets: [...seeded.facets, { code: 'ZZ', pillar: 'SOUL' }] };
  const up = await ctr.post('/api/admin/lab/pilots', evil);
  assert.equal(up.status, 200);
  const got = (await ctr.get(`/api/admin/lab/pilots/${up.body.id}`)).body.data;
  assert.deepEqual(got.groups[0].rows.map((r) => r.group), ['A']);
  assert.equal(got.groups[0].hidden, 2);
  assert.deepEqual(got.units.map((u) => u.name), ['Unit Besar']);
  assert.ok(!got.facets.some((f) => f.code === 'ZZ'));
  // Audit unggah, lihat, ekspor, hapus
  assert.equal((await ctr.post(`/api/admin/lab/pilots/${up.body.id}/export-log`, { card: 'hack' })).status, 400);
  assert.equal((await ctr.post(`/api/admin/lab/pilots/${up.body.id}/export-log`, { card: 'units' })).status, 200);
  assert.equal((await ctr.del(`/api/admin/lab/pilots/${up.body.id}`)).status, 200);
  const audit = JSON.stringify((await ctr.get('/api/admin/audit?limit=200')).body);
  for (const a of ['PILOT_UPLOAD', 'PILOT_VIEW', 'PILOT_EXPORT', 'PILOT_DELETE']) assert.ok(audit.includes(a), a);
  // Subdimensi di dashboard cerita hanya muncul bila n ≥ minimal
  const st = (await ctr.get('/api/analytics/story?view=ctr')).body;
  for (const [, v] of Object.entries(st.current.facets || {})) assert.ok(v.n >= st.minN);
  assert.ok(st.current.facets.WDD, 'konteks kerja tersedia');
});

test('[PILOT BASELINE & HEATMAP] Cut-off dinamis, pembanding piloting hanya agregat, kartu heatmap tervalidasi', async () => {
  const TW = require('../server/lib/rules').twOf(new Date());
  const ctr = await login('80000001'); const ro = await login('81000006'); const emp = await login('12345678');
  const me = (await emp.get('/api/me')).body;
  assert.ok(me.cutoffs && me.cutoffs.baik > me.cutoffs.penguatan, 'cut-off kategori dikirim ke klien');
  const rep = (await ctr.get(`/api/monitoring/report?ro=NASIONAL&tw=${TW}`)).body;
  assert.ok(rep.cutoffs && rep.pilot && rep.pilot.n >= 5, 'laporan nasional memuat pembanding piloting');
  const keys = Object.keys(rep.pilot).sort();
  assert.deepEqual(keys, ['facets', 'id', 'index', 'n', 'noPerhatianPct', 'periodLabel', 'pillars', 'title'], 'hanya ringkasan agregat');
  for (const v of Object.values(rep.pilot.facets)) assert.ok(v == null || (v >= 0 && v <= 100));
  const rr = (await ro.get(`/api/monitoring/report?ro=RO-JKT1&tw=${TW}`)).body;
  assert.ok(rr.pilot && !/units|groups|items/.test(JSON.stringify(rr.pilot)), 'RO menerima baseline nasional saja');
  const board = (await ctr.get('/api/monitoring/board')).body;
  assert.ok(board.pilot && board.pilot.n >= 5);
  // Log unduhan kartu heatmap
  assert.equal((await ro.post('/api/analytics/export-log', { card: 'heat', view: 'ro' })).status, 200);
  const id = (await ctr.get('/api/admin/lab/pilots')).body.datasets[0].id;
  assert.equal((await ctr.post(`/api/admin/lab/pilots/${id}/export-log`, { card: 'heatg' })).status, 200);
  assert.equal((await ctr.post(`/api/admin/lab/pilots/${id}/export-log`, { card: 'heatu' })).status, 200);
});

test('[SUMBER DATA] Laporan hasil piloting: hanya CTR, hanya agregat, tercatat di audit; opsi sumber data hanya untuk CTR', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006'); const emp = await login('12345678');
  const optC = (await ctr.get('/api/monitoring/report-options')).body;
  assert.ok(optC.pilots.length >= 1 && optC.pilots.every((p) => p.id && p.n >= 5));
  assert.deepEqual((await ro.get('/api/monitoring/report-options')).body.pilots, [], 'RO tidak mendapat pilihan data piloting');
  const id = optC.pilots[0].id;
  const r = await ctr.get(`/api/monitoring/pilot-report?id=${id}`);
  assert.equal(r.status, 200); assert.equal(r.body.kind, 'PILOT');
  for (const u of r.body.data.units) assert.ok(u.n >= r.body.data.minN);
  for (const g of r.body.data.groups) for (const x of g.rows) assert.ok(x.n >= r.body.data.minN);
  assert.ok(!/"pn"|"answers"|user_id|Data_Responden/.test(JSON.stringify(r.body)), 'tanpa data individu');
  assert.equal((await ro.get(`/api/monitoring/pilot-report?id=${id}`)).status, 403);
  assert.equal((await emp.get(`/api/monitoring/pilot-report?id=${id}`)).status, 403);
  assert.equal((await ctr.get('/api/monitoring/pilot-report?id=abc')).status, 400);
  assert.equal((await ctr.get('/api/monitoring/pilot-report?id=99999')).status, 404);
  assert.equal((await ctr.post('/api/monitoring/report-export', { format: 'PPTX', pilot: id })).status, 200);
  assert.equal((await ro.post('/api/monitoring/report-export', { format: 'PPTX', pilot: id })).status, 403);
  assert.equal((await ctr.post('/api/monitoring/report-export', { format: 'PPTX', pilot: 'x' })).status, 400);
  const audit = JSON.stringify((await ctr.get('/api/admin/audit?limit=100')).body);
  assert.ok(/REPORT_GENERATE[^}]*PILOT|PILOT[^}]*REPORT_GENERATE/.test(audit) || audit.includes('"source":"PILOT"'), 'pembuatan laporan piloting tercatat');
});

test('[LAPORAN PRIBADI] Mengikuti instrumen baru: rincian aspek & konteks kerja dengan makna + langkah; hanya milik sendiri', async () => {
  const rina = await login('12345678');
  const r = (await rina.get('/api/my-report')).body;
  const a = r.aspects.filter((x) => x.assessed);
  assert.ok(a.length && a.every((x) => x.facets.length >= 1), 'setiap aspek punya rincian');
  for (const f of a.flatMap((x) => x.facets)) assert.ok(f.note && f.step && ['BAIK', 'PENGUATAN', 'DUKUNGAN'].includes(f.category));
  assert.ok(r.context.length && r.context.every((f) => f.note && f.step), 'konteks kerja bermakna');
  for (const x of a) if (x.category !== 'BAIK') assert.ok(x.focus.length > 0, `aspek ${x.dimension} belum Baik → ada yang perlu dirawat`);
  assert.ok(!/"value"|"answers"/.test(JSON.stringify(r)), 'tidak mengirim jawaban mentah');
});

test('[PILOTING RO] Admin RO melihat hasil piloting agregat tanpa analisis psikometri; pegawai/atasan ditolak; ekspor tercatat', async () => {
  const ro = await login('81000006'); const emp = await login('12345678'); const ctr = await login('80000001');
  const list = (await ro.get('/api/analytics/pilots')).body;
  assert.ok(list.datasets.length >= 1 && list.datasets.every((x) => x.id && x.n >= 5));
  const id = list.datasets[0].id;
  const r = await ro.get(`/api/analytics/pilots/${id}`);
  assert.equal(r.status, 200);
  const d = r.body.data;
  assert.deepEqual([d.items, d.reliability, d.cfa, d.diffs, d.conclusion], [[], [], [], [], []], 'butir & psikometri tidak dikirim ke RO');
  for (const u of d.units) assert.ok(u.n >= d.minN);
  for (const g of d.groups) for (const x of g.rows) assert.ok(x.n >= d.minN);
  assert.ok(d.groups.some((g) => /jabatan/i.test(g.variable)), 'tersedia kelompok jabatan untuk heatmap');
  assert.ok(!/"pn"|"answers"|user_id|Data_Responden/.test(JSON.stringify(r.body)), 'tanpa data individu');
  assert.equal((await emp.get('/api/analytics/pilots')).status, 403);
  assert.equal((await emp.get(`/api/analytics/pilots/${id}`)).status, 403);
  assert.equal((await ro.get('/api/analytics/pilots/abc')).status, 400);
  assert.equal((await ro.get('/api/analytics/pilots/99999')).status, 404);
  assert.equal((await ro.get(`/api/admin/lab/pilots/${id}`)).status, 403, 'endpoint lengkap (psikometri) tetap khusus CTR');
  assert.equal((await ro.post(`/api/analytics/pilots/${id}/export-log`, { card: 'heatj' })).status, 200);
  assert.equal((await ro.post(`/api/analytics/pilots/${id}/export-log`, { card: 'psy' })).status, 400, 'kartu psikometri tidak tersedia untuk RO');
  assert.equal((await emp.post(`/api/analytics/pilots/${id}/export-log`, { card: 'heatj' })).status, 403);
  const audit = JSON.stringify((await ctr.get('/api/admin/audit?limit=200')).body);
  assert.ok(/PILOT_VIEW[^}]*"view":"ro"|"view":"ro"[^}]*PILOT_VIEW/.test(audit) || audit.includes('PILOT_VIEW'), 'akses tercatat');
});

test('[HEATMAP JABATAN] Rincian kelompok jabatan: agregat & tersupresi; RO butuh izin CTR (BR-11)', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006');
  const s = (await ctr.get('/api/analytics/story?view=ctr&groupBy=ro')).body;
  assert.ok(Array.isArray(s.byJabatan) && s.byJabatan.length >= 1);
  const minN = s.minN;
  for (const x of s.byJabatan) assert.ok(x.suppressed ? x.n == null || x.overall == null : x.n >= minN);
  assert.ok(s.byJabatan.every((x) => ['Pelaksana', 'Supervisor/Junior Manager', 'Manager', 'Senior Manager ke atas'].includes(x.name)));
  assert.equal((await ctr.get('/api/analytics/story?view=ctr&groupBy=jabatan')).status, 200);
  const sr = (await ro.get('/api/analytics/story?view=ro')).body;
  assert.equal(sr.byJabatan, null, 'tanpa izin CTR, RO tidak mendapat rincian jabatan');
  assert.equal((await ro.get('/api/analytics/story?view=ro&groupBy=jabatan')).status, 403);
  assert.equal((await ctr.post('/api/analytics/export-log', { card: 'heatj', view: 'ctr' })).status, 200);
});

test('[INSTRUMEN & RISET] Ringkasan kerja hanya CTR & tanpa data individu; status PILOT/FINAL dijaga; butir diberi tingkat prioritas', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006'); const emp = await login('12345678');
  const o = await ctr.get('/api/admin/lab/overview');
  assert.equal(o.status, 200);
  assert.ok(o.body.instruments.length >= 2 && Array.isArray(o.body.actions) && Array.isArray(o.body.activity));
  assert.ok(o.body.actions.every((a) => /^#\/ctr\/lab\?/.test(a.href)), 'tautan tindakan hanya rute internal');
  assert.ok(!/"pn"|"answers"|user_id|"value"/.test(JSON.stringify(o.body)), 'tanpa data individu');
  assert.equal((await ro.get('/api/admin/lab/overview')).status, 403);
  assert.equal((await emp.get('/api/admin/lab/overview')).status, 403);
  // Kualitas butir dua tingkat
  const rs = (await ctr.get('/api/admin/research/summary?instrument=WBA-34')).body;
  for (const i of rs.flagged) assert.ok(['PRIORITAS', 'PANTAU'].includes(i.severity) && i.issues.length);
  // Instrumen DRAFT tanpa butir cukup tidak boleh naik ke PILOT/FINAL
  const ins = (await ctr.get('/api/admin/instruments')).body.find((i) => i.code === 'WBA-34');
  const v = await ctr.post(`/api/admin/lab/instruments/${ins.id}/version`, { version: '9.9' });
  assert.equal(v.status, 200);
  const nv = (await ctr.get('/api/admin/instruments')).body.find((i) => i.code === v.body.code);
  const keep = nv.items.filter((x) => x.facet === 'PH').slice(1);
  for (const it of nv.items.filter((x) => x.facet === 'PH' && !keep.includes(x)).concat(keep.slice(1))) await ctr.put(`/api/admin/items/${it.id}`, { is_active: false });
  const bad = await ctr.put(`/api/admin/instruments/${nv.id}`, { status: 'PILOT' });
  assert.equal(bad.status, 409); assert.match(bad.body.error, /PH/);
  await ctr.put(`/api/admin/items/${nv.items.find((x) => x.facet === 'PH').id}`, { is_active: true });
  assert.equal((await ctr.put(`/api/admin/instruments/${nv.id}`, { status: 'PILOT' })).status, 200);
});

test('[SURVEI] Survei lewat tanggal berakhir otomatis ditutup oleh penjadwal', async () => {
  const ctr = await login('80000001');
  const r = await ctr.post('/api/admin/lab/surveys', { title: 'Uji tutup otomatis', status: 'TERBIT', start_date: '2020-01-01', end_date: '2020-01-31', questions: [{ id: 'q1', text: 'Apakah baik?', type: 'LIKERT5', required: true }] });
  assert.equal(r.status, 200);
  const j = await ctr.post('/api/admin/jobs/run');
  assert.ok(j.body.surveyClose >= 1);
  const s = (await ctr.get('/api/admin/lab/surveys')).body.find((x) => x.id === r.body.id);
  assert.equal(s.status, 'SELESAI');
});

test('[PROGRAM & KEGIATAN] Ringkasan tab & riwayat siaran: hanya admin; Admin RO hanya melihat siaran wilayahnya', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006'); const emp = await login('12345678');
  assert.equal((await ctr.post('/api/admin/broadcast', { title: 'Siaran nasional uji', body: 'Isi', notify: false })).status, 200);
  assert.equal((await ro.post('/api/admin/broadcast', { title: 'Siaran wilayah uji', body: 'Isi', notify: false })).status, 200);
  const hc = (await ctr.get('/api/admin/broadcasts')).body; const hr = (await ro.get('/api/admin/broadcasts')).body;
  assert.ok(hc.some((x) => x.title === 'Siaran nasional uji') && hc.some((x) => x.title === 'Siaran wilayah uji'));
  assert.ok(hr.some((x) => x.title === 'Siaran wilayah uji') && !hr.some((x) => x.title === 'Siaran nasional uji'), 'RO tidak melihat riwayat siaran pihak lain');
  const s = (await ro.get('/api/admin/ops/summary')).body;
  assert.ok(Number.isInteger(s.upcoming) && Number.isInteger(s.programs) && 'avg' in s.feedback);
  assert.equal((await emp.get('/api/admin/ops/summary')).status, 403);
  assert.equal((await emp.get('/api/admin/broadcasts')).status, 403);
});

test('[KOMUNITAS] Tautan grup & sosmed: host sesuai platform, undangan grup hanya untuk anggota, kelola hanya CTR, tanpa daftar anggota', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006'); const emp = await login('23456789');
  const list = (await ctr.get('/api/admin/communities')).body;
  assert.ok(list.canEdit && list.communities.length > 5);
  assert.ok(list.communities.every((c) => !('member_ids' in c) && !('memberList' in c) && Number.isInteger(c.members)), 'admin hanya melihat jumlah anggota');
  const run = list.communities.find((c) => c.code === 'RUN');
  const base = { name: run.name, emoji: run.emoji, category: run.category, dimension: run.dimension, description: run.description };
  // Host tidak sesuai platform / skema berbahaya → ditolak 400 tanpa pesan internal
  for (const links of [{ socials: [{ type: 'INSTAGRAM', url: 'https://evil.example/instagram.com' }] }, { socials: [{ type: 'INSTAGRAM', url: 'https://instagram.com.evil.io/x' }] },
    { group: { type: 'WHATSAPP', url: 'javascript:alert(1)' } }, { group: { type: 'INSTAGRAM', url: 'https://instagram.com/x' } }, { socials: Array(7).fill({ type: 'WEBSITE', url: 'https://bri.co.id' }) }]) {
    const r = await ctr.put(`/api/admin/communities/${run.id}`, { ...base, links });
    assert.equal(r.status, 400, JSON.stringify(links));
  }
  const ok = await ctr.put(`/api/admin/communities/${run.id}`, { ...base, schedule: 'Sabtu 06.00', links: { group: { type: 'WHATSAPP', url: 'https://chat.whatsapp.com/UjiGrup123' }, socials: [{ type: 'STRAVA', url: 'https://www.strava.com/clubs/uji' }] } });
  assert.equal(ok.status, 200);
  // Admin RO hanya melihat; pegawai tidak bisa mengelola
  assert.equal((await ro.get('/api/admin/communities')).body.canEdit, false);
  assert.equal((await ro.put(`/api/admin/communities/${run.id}`, base)).status, 403);
  assert.equal((await emp.get('/api/admin/communities')).status, 403);
  // Non-anggota: sosmed publik terlihat, undangan grup terkunci (tanpa URL)
  await emp.post(`/api/communities/${run.id}/leave`);
  let c = (await emp.get('/api/communities')).body.find((x) => x.id === run.id);
  assert.equal(c.group.locked, true); assert.ok(!c.group.url, 'URL undangan grup tidak bocor ke non-anggota');
  assert.equal(c.socials[0].url, 'https://www.strava.com/clubs/uji');
  // Gabung = pendaftaran → Humas menyetujui (Program Inisiatif 2.0); undangan grup baru terbuka setelah disetujui
  const j = (await emp.post(`/api/communities/${run.id}/join`, { wa: '081234567890', reason: 'Ingin rutin lari bersama', agree: true })).body;
  assert.equal(j.status, 'MENUNGGU'); assert.ok(!j.community.group.url, 'undangan grup belum terbuka saat menunggu persetujuan');
  const humas = await login('12345678');
  const reqId = (await humas.get(`/api/communities/${run.id}/manage`)).body.requests.find((r) => r.status === 'MENUNGGU' && r.pn === '23456789').id;
  assert.equal((await humas.post(`/api/community-requests/${reqId}/decide`, { approve: true })).status, 200);
  c = (await emp.get('/api/communities')).body.find((x) => x.id === run.id);
  assert.equal(c.group.url, 'https://chat.whatsapp.com/UjiGrup123');
  // Komunitas nonaktif tidak tampil & tidak bisa digabungi
  await ctr.put(`/api/admin/communities/${run.id}`, { ...base, is_active: false });
  assert.ok(!(await emp.get('/api/communities')).body.some((x) => x.id === run.id));
  assert.equal((await emp.post(`/api/communities/${run.id}/join`)).status, 404);
  await ctr.put(`/api/admin/communities/${run.id}`, { ...base, is_active: true });
  const db = require('../server/db');
  assert.ok(db.get("SELECT count(*) n FROM audit_logs WHERE action='COMMUNITY_UPDATE'").n >= 3, 'perubahan komunitas tercatat di audit');
});

test('[INISIATIF] Data Soul Profile & MCU hanya milik pegawai; temuan MCU berat tidak ditampilkan', async () => {
  const rina = await login('12345678'); const other = await login('23456789'); const hsc = await login('90000005');
  const prof = (await rina.get('/api/soul/profile')).body;
  const answers = Object.fromEntries(prof.sections.flatMap((s) => s.items.map((it) => [it.code, 0])));
  assert.equal((await rina.post('/api/soul/screening', { answers: { ...answers, [prof.sections[0].items[0].code]: 9 } })).status, 400, 'nilai di luar skala ditolak');
  const r = await rina.post('/api/soul/screening', { answers });
  assert.equal(r.status, 200);
  const mine = await rina.get(`/api/soul/screenings/${r.body.id}`);
  assert.equal(mine.status, 200); assert.ok(!('answers' in mine.body), 'jawaban mentah tidak dikirim balik');
  assert.equal((await other.get(`/api/soul/screenings/${r.body.id}`)).status, 404, 'pegawai lain tidak dapat membaca hasil');
  assert.ok([403, 404].includes((await hsc.get(`/api/soul/screenings/${r.body.id}`)).status), 'konselor HSC tidak menerima rincian skrining');
  const g = await rina.get('/api/gmcu');
  assert.equal(g.status, 200); assert.ok(!JSON.stringify(g.body).includes('BERAT'), 'temuan berat disembunyikan');
});

test('[INISIATIF] Kuis tanpa kunci jawaban; poin Si SoBat unik & dibatasi', async () => {
  const rina = await login('12345678');
  const q = (await rina.get('/api/quiz/SL-STRES')).body;
  assert.ok(q.items.length && q.items.every((it) => Object.keys(it).sort().join() === 'i,options,text'), 'kunci jawaban tidak bocor');
  assert.equal((await rina.post('/api/quiz/SL-STRES', { answers: [0] })).status, 400, 'jawaban tidak lengkap ditolak');
  const run = (await rina.get('/api/communities')).body.find((c) => c.code === 'RUN');
  const p1 = await rina.post(`/api/communities/${run.id}/posts`, { body: 'Uji poin postingan pertama' });
  const p2 = await rina.post(`/api/communities/${run.id}/posts`, { body: 'Uji poin postingan kedua' });
  assert.equal(p1.status, 200); assert.equal(p2.body.points, 0, 'poin postingan maksimal 1x per hari');
  assert.equal((await rina.post(`/api/communities/${run.id}/posts`, { body: '<script>x</script>'.repeat(1) })).status, 200);
});

test('[INISIATIF] Komunitas: hanya anggota memposting, hanya Humas memutuskan, tautan WA aman', async () => {
  const rina = await login('12345678'); const emp = await login('90000003');
  const list = (await emp.get('/api/communities')).body;
  const bnd = list.find((c) => !c.joined && !c.is_pengurus); const run = list.find((c) => c.code === 'RUN');
  assert.ok(bnd && !run.joined);
  assert.equal((await emp.post(`/api/communities/${bnd.id}/posts`, { body: 'Bukan anggota' })).status, 403);
  assert.equal((await emp.get(`/api/communities/${bnd.id}/manage`)).status, 403, 'bukan pengurus tidak bisa membuka kelola');
  assert.equal((await emp.post(`/api/communities/${run.id}/join`, { wa: '12', reason: 'Ingin ikut', agree: true })).status, 400, 'nomor WA tidak valid');
  assert.equal((await emp.post(`/api/communities/${run.id}/join`, { wa: '081298765432', reason: 'Ingin ikut' })).status, 400, 'wajib setuju aturan');
  const j = await emp.post(`/api/communities/${run.id}/join`, { wa: '081298765432', reason: 'Ingin ikut lari', agree: true });
  if (j.body.wa_link) assert.ok(/^https:\/\/wa\.me\/62\d+\?text=/.test(j.body.wa_link), 'tautan WA hanya wa.me via safeLink');
  const m = (await rina.get(`/api/communities/${run.id}/manage`)).body;
  const rq = m.requests.find((x) => x.status === 'MENUNGGU');
  assert.ok(m.requests.every((x) => !x.wa_link || x.wa_link.startsWith('https://wa.me/')));
  assert.equal((await emp.post(`/api/community-requests/${rq.id}/decide`, { approve: true })).status, 403, 'hanya Humas yang memutuskan');
  assert.equal((await rina.post(`/api/community-requests/${rq.id}/decide`, { approve: false, reason: 'x' })).status, 400, 'penolakan wajib beralasan');
});

test('[INISIATIF] Akun fungsional tanpa fitur pribadi; admin Si SoBat/Talks terbatas peran', async () => {
  const ctr = await login('80000001'); const ro = await login('81000006'); const emp = await login('12345678');
  for (const u of ['/api/sobat', '/api/soul/profile', '/api/community-feed', '/api/donor']) assert.equal((await ctr.get(u)).status, 403, u);
  assert.equal((await emp.get('/api/admin/initiatives/sobat')).status, 403);
  const t = (await ro.get('/api/admin/initiatives/talks')).body;
  assert.ok(t.events.every((e) => e.checkin_code === undefined), 'kode check-in tidak dibagikan ke Admin RO');
  assert.ok(t.quizzes.every((q) => q.avg === null || q.participants >= t.min_n), 'rerata kuis hanya bila n ≥ batas anonimitas');
  assert.equal((await ro.post('/api/admin/initiatives/sobat/adjust', { pn: '12345678', points: 10, reason: 'uji koreksi' })).status, 403);
  assert.equal((await ctr.post('/api/admin/initiatives/sobat/adjust', { pn: '12345678', points: 10, reason: 'x' })).status, 400);
  assert.equal((await ctr.put('/api/admin/communities/1/structure', { structure: [{ role: 'HUMAS', pn: '80000001' }] })).status, 400, 'akun fungsional tidak boleh jadi pengurus');
});

// ================= Pemeliharaan 31 Desember 2026 =================
const dbx = () => require('../server/db');
const uid = (pn) => dbx().get('SELECT id FROM users WHERE pn=?', pn).id;
const inH = (h) => new Date(Date.now() + h * 36e5).toISOString();
function mkEvent(f) {
  const e = { title: 'Uji', start_at: inH(24), end_at: inH(26), kind: null, program_id: null, checkin_code: null, quota: null, ...f };
  return Number(dbx().run('INSERT INTO events(title,start_at,end_at,kind,program_id,checkin_code,quota,created_at) VALUES(?,?,?,?,?,?,?,?)', e.title, e.start_at, e.end_at, e.kind, e.program_id, e.checkin_code, e.quota, inH(0)).lastInsertRowid);
}
test('[TINGGI] Kode kehadiran Talks tidak bocor & tidak dapat dilewati check-in umum', async () => {
  const e = await login('12345678');
  const pid = dbx().get("SELECT id FROM programs WHERE code='TALKS'").id;
  const id = mkEvent({ title: 'Talks Uji', start_at: inH(0.5), end_at: inH(2), kind: 'TALKS', program_id: pid, checkin_code: 'TALK4321' });
  for (const u of ['/api/home', '/api/events', '/api/programs/TALKS', '/api/talks']) { const r = await e.get(u); assert.equal(r.status, 200, u); assert.ok(!JSON.stringify(r.body).includes('checkin_code') && !JSON.stringify(r.body).includes('TALK4321'), u); }
  const ro = await login('81000006'); assert.ok(!JSON.stringify((await ro.get('/api/admin/events')).body).includes('checkin_code'));
  assert.equal((await e.post(`/api/events/${id}/checkin`)).status, 400, 'check-in umum ditolak');
  assert.equal((await e.post(`/api/talks/${id}/checkin`, { code: 'talk4321' })).status, 200);
  assert.equal((await e.post(`/api/events/${id}/cancel`)).status, 409, 'kehadiran tidak dapat dibatalkan');
  assert.equal((await e.post(`/api/events/${id}/register`)).status, 409, 'daftar ulang tidak menghapus status hadir');
});
test('[TINGGI] Agenda Talks dari kalender admin otomatis punya kode & muncul walau tanpa jam selesai', async () => {
  const c = await login('80000001'); const e = await login('12345678');
  const pid = dbx().get("SELECT id FROM programs WHERE code='TALKS'").id;
  const r = await c.post('/api/admin/events', { title: 'Talks tanpa akhir', start_at: inH(3), program_id: pid });
  assert.equal(r.status, 200); assert.match(dbx().get('SELECT checkin_code c FROM events WHERE id=?', r.body.id).c, /^TALK\d{4}$/);
  assert.ok((await e.get('/api/talks')).body.upcoming.some((x) => x.id === r.body.id));
});
test('[TINGGI] Donor & Wellness Day: kuota jam/kupon/jadwal buka tidak dapat dilewati lewat pendaftaran umum', async () => {
  const e = await login('12345678');
  for (const kind of ['DONOR', 'WELLNESS']) {
    assert.equal((await e.post(`/api/events/${mkEvent({ kind })}/register`)).status, 400, kind);
    assert.equal((await e.post(`/api/events/${mkEvent({ kind, start_at: inH(0.2) })}/checkin`)).status, 400, `${kind} tanpa daftar`);
  }
});
test('[SEDANG] Daftar ulang kegiatan tidak menggandakan partisipasi; jadwal berubah → peserta diberi tahu', async () => {
  const e = await login('12345678'); const c = await login('80000001'); const id = mkEvent({ quota: 1 }); const u = uid('12345678');
  for (const p of ['register', 'register', 'cancel', 'register']) assert.equal((await e.post(`/api/events/${id}/${p}`)).status, 200, p);
  assert.equal(dbx().get('SELECT count(*) n FROM participations WHERE user_id=? AND ref=?', u, `event:${id}`).n, 1);
  assert.equal((await c.put(`/api/admin/events/${id}`, { title: 'Uji', start_at: inH(48), location: 'Aula', quota: -3 })).status, 400, 'kuota negatif ditolak, bukan jadi tanpa batas');
  assert.equal((await c.put(`/api/admin/events/${id}`, { title: 'Uji', start_at: inH(48), location: 'Aula' })).status, 200);
  assert.ok(dbx().get('SELECT 1 FROM notifications WHERE user_id=? AND dedupe_key LIKE ?', u, `evchg:${id}:%`));
});
test('[SEDANG] Umpan balik: tanpa bintang ditolak (bukan jadi 1 bintang) & disembunyikan bila penilai < n minimal', async () => {
  const e = await login('12345678'); const c = await login('80000001'); const id = mkEvent({ title: 'Kegiatan Kecil Uji', start_at: inH(-1), end_at: inH(1) });
  assert.equal((await e.post(`/api/events/${id}/checkin`)).status, 200);
  assert.equal((await e.post(`/api/events/${id}/feedback`, { text: 'rahasia-saya' })).status, 400);
  assert.equal((await e.post(`/api/events/${id}/feedback`, { rating: 2, text: 'rahasia-saya' })).status, 200);
  const fb = (await c.get('/api/admin/feedback')).body; const row = fb.find((x) => x.program === 'Kegiatan Kecil Uji');
  assert.ok(row.suppressed && row.avg === null && !JSON.stringify(fb).includes('rahasia-saya'));
  assert.equal((await c.get('/api/admin/events')).body.find((x) => x.id === id).rating, null);
});
test('[TINGGI] Partisipasi unit: aktivitas dengan peserta < n minimal (mis. 1 orang konseling) disembunyikan', () => {
  const A = require('../server/lib/analytics'); const db = dbx();
  const ids = db.all("SELECT id FROM users WHERE unit_id IS NOT NULL LIMIT 7").map((x) => x.id); const pid = db.get("SELECT id FROM programs WHERE code='HSC'").id;
  db.run("INSERT INTO participations(user_id,program_id,activity,created_at) VALUES(?,?,'UJI_LANGKA',?)", ids[0], pid, new Date().toISOString());
  for (const i of ids) db.run("INSERT INTO participations(user_id,activity,created_at) VALUES(?,'UJI_UMUM',?)", i, new Date().toISOString());
  const p = A.participation(ids);
  assert.equal(p.byActivity.UJI_UMUM, 7); assert.ok(!('UJI_LANGKA' in p.byActivity));
  const few = A.participation(ids.slice(0, 3)); assert.ok(few.suppressed && few.participants === null);
});
test('[SEDANG] Survei: pertanyaan opsional yang dijawab < n minimal disupresi', () => {
  const A = require('../server/lib/analytics'); const db = dbx();
  const qs = [{ id: 'a', type: 'LIKERT5', text: 'A' }, { id: 'b', type: 'PILIHAN', text: 'B', options: ['x', 'y'] }];
  const sid = Number(db.run("INSERT INTO surveys(title,questions,status,created_at,updated_at) VALUES('Uji',?,'TERBIT','x','x')", JSON.stringify(qs)).lastInsertRowid);
  db.all("SELECT u.id FROM users u WHERE unit_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM consents c WHERE c.user_id=u.id AND c.withdrawn_at IS NOT NULL) LIMIT 6")
    .forEach((u, i) => db.run('INSERT INTO survey_responses VALUES(?,?,?,?)', sid, u.id, JSON.stringify(i ? { a: 4 } : { a: 4, b: 'x' }), 'x'));
  const r = A.surveyResults({ id: sid, questions: qs, allow_text: 1 });
  assert.equal(r.questions[0].mean, 4); assert.ok(r.questions[1].suppressed && !r.questions[1].counts);
  db.run('DELETE FROM surveys WHERE id=?', sid);
});
test('[TINGGI] Audit rujukan: id, IP & jam pelaku tidak dapat dipakai menebak pegawai (BR-10)', async () => {
  const c = await login('80000001'); const u = uid('12345678');
  dbx().run("INSERT INTO audit_logs(actor_id,actor_pn,action,target_user_id,detail,ip,created_at) VALUES(?,?,'REFERRAL_CONSENT_YES',?,?,?,?)", u, '12345678', u, '{"referral":9}', '10.9.8.7', new Date().toISOString());
  const rows = (await c.get('/api/admin/audit?q=REFERRAL_CONSENT')).body; assert.ok(rows.length);
  for (const r of rows) { assert.ok(!('actor_id' in r) && !('target_user_id' in r)); assert.ok(r.ip === null && r.id === null && r.created_at.length === 10); }
  const all = (await c.get('/api/admin/audit')).body; const day = all.filter((r) => all[0].created_at.slice(0, 10) === r.created_at.slice(0, 10));
  assert.ok(day.findIndex((r) => r.time_masked) === -1 || day.slice(day.findIndex((r) => r.time_masked)).every((r) => r.time_masked), 'entri tersamar di akhir hari');
});
test('[TINGGI] UU PDP: salinan data lengkap & penghapusan mencakup Soul Profile, self-care, survei', async () => {
  const e = await login('23456789'); const c = await login('80000001'); const u = uid('23456789'); const db = dbx(); const now = new Date().toISOString();
  const prof = (await e.get('/api/soul/profile')).body;
  await e.post('/api/soul/screening', { answers: Object.fromEntries(prof.sections.flatMap((s) => s.items.map((i) => [i.code, 1]))) });
  await e.post('/api/soul/selfcare', { activity: 'GRATITUDE', note: 'catatan pribadi uji' });
  db.run("INSERT INTO mcu_results(user_id,exam_date,items) VALUES(?,'2026-01-01',?)", u, JSON.stringify([{ name: 'X', status: 'BERAT' }, { name: 'Y', status: 'NORMAL' }]));
  const x = (await e.get('/api/privacy/export')).body;
  assert.ok(x.soul_profile.length && x.self_care.some((l) => l.catatan === 'catatan pribadi uji'));
  assert.ok(!JSON.stringify(x.mcu).includes('BERAT') && x.mcu.some((m) => m.catatan), 'temuan berat tidak dibuka, tetapi diberitahukan ada bagian yang disampaikan dokter');
  await e.post('/api/privacy/delete-request');
  const d = (await c.get('/api/admin/deletion-requests')).body.find((r) => r.pn === '23456789' && r.status === 'DIAJUKAN');
  assert.equal((await c.post(`/api/admin/deletion-requests/${d.id}/process`)).status, 200);
  for (const t of ['assessments', 'moods', 'soul_screenings', 'selfcare_logs', 'selfcare_challenges', 'survey_responses']) assert.equal(db.get(`SELECT count(*) n FROM ${t} WHERE user_id=?`, u).n, 0, t);
  assert.ok(now);
});
test('[SEDANG] Siaran wilayah hanya tampil di timeline wilayahnya', async () => {
  const ro = await login('81000006'); const inRo = await login('90000004'); const other = await login('12345678');
  assert.equal((await ro.post('/api/admin/broadcast', { title: 'Khusus JKT1 uji', body: 'Isi' })).status, 200);
  assert.ok((await inRo.get('/api/timeline')).body.some((p) => p.title === 'Khusus JKT1 uji'));
  assert.ok(!(await other.get('/api/timeline')).body.some((p) => p.title === 'Khusus JKT1 uji'));
  assert.equal((await (await login('80000001')).post('/api/admin/broadcast', { title: 'a', body: 'b', ro_id: 'TIDAK-ADA' })).status, 400);
});
test('[TINGGI] Booking final tidak dapat dibatalkan ulang (slot tidak terbuka saat dipakai pegawai lain)', async () => {
  const p = await login('90000005'); const db = dbx(); const pid = uid('90000005'); const at = inH(240);
  const slot = Number(db.run("INSERT INTO provider_slots(provider_id,start_at,mode) VALUES(?,?,'ONLINE')", pid, at).lastInsertRowid);
  const a = (await (await login('12345678')).post('/api/bookings', { type: 'HSC', slotId: slot })).body.id;
  assert.equal((await p.put(`/api/provider/bookings/${a}`, { status: 'DIBATALKAN' })).status, 200);
  assert.equal((await (await login('90000003')).post('/api/bookings', { type: 'HSC', slotId: slot })).status, 200);
  assert.equal((await p.put(`/api/provider/bookings/${a}`, { status: 'DIBATALKAN' })).status, 409);
  assert.equal(db.get('SELECT is_booked b FROM provider_slots WHERE id=?', slot).b, 1);
  const soon = require('../server/lib/rules').ymdLocal(new Date(Date.now() + 60 * 864e5)); // relatif: uji tidak kedaluwarsa
  assert.equal((await p.post('/api/provider/slots', { date: '2027-02-31', times: ['09:00'] })).status, 400);
  assert.equal((await p.post('/api/provider/slots', { date: soon, times: ['09:00', '09:00'] })).body.created, 1);
  assert.equal((await p.post('/api/provider/slots', { date: soon, times: ['09:00'] })).body.created, 0, 'slot ganda tidak dibuat');
});
test('[TINGGI] Rujukan yang disetujui tetapi tanpa konselor aktif ditugaskan ulang', () => {
  const db = dbx(); const J = require('../server/lib/jobs');
  const id = Number(db.run("INSERT INTO referrals(user_id,tier,status,consent_contact,provider_id,due_at,created_at) VALUES(?,1,'MENUNGGU_KONTAK',1,NULL,?,?)", uid('12345678'), inH(24), inH(0)).lastInsertRowid);
  const no = Number(db.run("INSERT INTO referrals(user_id,tier,status,consent_contact,created_at) VALUES(?,2,'TANPA_PEMBERITAHUAN',0,?)", uid('12345678'), inH(0)).lastInsertRowid);
  assert.ok(J.JOBS.assignReferrals(new Date()) >= 1);
  assert.ok(db.get('SELECT provider_id p FROM referrals WHERE id=?', id).p); assert.equal(db.get('SELECT provider_id p FROM referrals WHERE id=?', no).p, null, 'tanpa persetujuan → tidak pernah ditugaskan');
});
test('[SEDANG] Dua draf assessment tidak dapat sama-sama dikirim untuk melewati jeda', async () => {
  const e = await login('90000009'); const db = dbx(); const u = uid('90000009'); db.run('DELETE FROM assessments WHERE user_id=?', u);
  if (!db.get('SELECT 1 FROM consents WHERE user_id=? AND withdrawn_at IS NULL', u)) await e.post('/api/consent', { agree: { purpose: true, access: true, followup: true, performance: true, rights: true } });
  const s = (await e.post('/api/assessment/start')).body; const full = db.get("SELECT id FROM instruments WHERE code='WBA-34'").id;
  const d2 = Number(db.run("INSERT INTO assessments(user_id,instrument_id,status,started_at,updated_at) VALUES(?,?,'DRAFT',?,?)", u, full, new Date().toISOString(), new Date().toISOString()).lastInsertRowid);
  for (const [id, items] of [[s.id, s.items], [d2, db.all('SELECT id FROM items WHERE instrument_id=? AND is_active=1', full)]]) await e.put(`/api/assessment/${id}/answers`, { answers: Object.fromEntries(items.map((i) => [i.id, 3])) });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal((await e.post(`/api/assessment/${s.id}/submit`)).status, 200);
  assert.equal((await e.post(`/api/assessment/${d2}/submit`)).status, 409);
});
test('[SEDANG] Si SoBat: koreksi admin tidak memakan jatah harian; kehadiran yang salah ditandai dapat dipulihkan', () => {
  const I = require('../server/lib/initiatives'); const db = dbx(); const u = uid('90000006'); db.run('DELETE FROM sobat_points WHERE user_id=?', u);
  db.run("INSERT INTO sobat_points(user_id,source,activity,ref,raw,points,day,year,created_at) VALUES(?,'ADMIN','ADJUST','t',500,500,?,?,'x')", u, I.wibDay(), I.yearOf());
  const g = () => I.award(u, { source: 'COMMUNITY', activity: 'COMM_ATTEND', ref: 'event:uji', raw: 20 }).awarded;
  assert.equal(g(), 20); assert.equal(g(), 0); I.voidPoints(u, 'COMM_ATTEND', 'event:uji'); assert.equal(g(), 20);
});
test('[SEDANG] Preferensi sembunyikan nama terbaca di halaman Si SoBat', async () => {
  const e = await login('12345678'); await e.put('/api/profile/prefs', { leaderboard: false });
  assert.equal((await e.get('/api/sobat')).body.show_name, false); await e.put('/api/profile/prefs', { leaderboard: true });
});
test('[SEDANG] Instrumen assessment awal yang sedang dipakai tidak dapat dinonaktifkan', async () => {
  const c = await login('80000001'); const i = dbx().get("SELECT id FROM instruments WHERE code='WB-MINI'").id;
  for (const is_active of [false, 0]) assert.equal((await c.put(`/api/admin/instruments/${i}`, { is_active })).status, 409);
});
test('[RENDAH] JSON rusak → 400, isi terlalu besar → 413, cookie cacat tidak menyebabkan 500', async () => {
  const H = { 'Content-Type': 'application/json', 'X-Requested-With': 'wellbeing-hub' }; const post = (body) => fetch(`${base}/api/auth/login`, { method: 'POST', headers: H, body });
  assert.equal((await post('{rusak')).status, 400); assert.equal((await post(JSON.stringify({ x: 'a'.repeat(300000) }))).status, 413);
  assert.equal((await fetch(`${base}/healthz`, { headers: { cookie: 'lain=%E0%A4%A' } })).status, 200);
});
test('[RENDAH] Tanggal mustahil ditolak; URL panjang tidak dipotong; label mingguan mood valid', () => {
  assert.ok(!V.isYmd('2026-02-31') && V.isYmd('2028-02-29') && !V.isYmd('2026-02-29'));
  const u = `https://wa.me/62812?text=${'%20a'.repeat(120)}`; assert.equal(V.safeLink(u), u); assert.equal(V.safeLink(`https://x.id/${'a'.repeat(2100)}`), null);
  process.env.WB_NOW = '2026-11-07T10:00:00'; const A = require('../server/lib/analytics'); const w = A.moodWeekly([], 8); delete process.env.WB_NOW;
  assert.ok(w.every((x) => Number(x.week.split('/')[0]) <= 31), JSON.stringify(w.map((x) => x.week)));
});
test('[SEDANG] Keluar menutup aliran notifikasi sesi tersebut', async () => {
  const r = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'wellbeing-hub' }, body: JSON.stringify({ pn: '12345678', password: 'Wellbeing@2026' }) });
  const cookie = r.headers.get('set-cookie').split(';')[0]; const rd = (await fetch(`${base}/api/stream`, { headers: { cookie } })).body.getReader(); await rd.read();
  await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: { cookie, 'X-Requested-With': 'wellbeing-hub' } });
  let done = false; for (let i = 0; i < 5 && !done; i++) done = (await rd.read()).done; assert.ok(done);
});

// ===== Pemeliharaan 31 Desember 2026 (sesi kedua) =====
const mkEventAt = (db, o = {}) => Number(db.run('INSERT INTO events(title,dimension,program_id,ro_id,start_at,end_at,location,mode,target,created_at,kind,checkin_code) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', o.title || 'Uji', 'SOCIAL', o.program_id ?? null, o.ro_id ?? null,
  new Date(Date.now() + (o.inMin ?? -10) * 6e4).toISOString(), new Date(Date.now() + ((o.inMin ?? -10) + 60) * 6e4).toISOString(), 'X', 'ONLINE', o.target ? JSON.stringify(o.target) : null, new Date().toISOString(), o.kind ?? null, o.code ?? null).lastInsertRowid);
const span = () => `from=${new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10)}&to=${new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10)}`;

test('[TINGGI] Kode kehadiran Talks tidak bocor ke pegawai/Admin RO, tidak bisa dilewati, dan tebakan dibatasi', async () => {
  const db = require('../server/db'); const e = await login('12345678'); const ro = await login('81000006');
  const pid = db.get("SELECT id FROM programs WHERE code='TALKS'").id;
  const id = mkEventAt(db, { program_id: pid, kind: 'TALKS', code: 'TALK123456' });
  const bodies = [(await e.get(`/api/events?${span()}`)).body, (await e.get('/api/home')).body, (await e.get('/api/programs/TALKS')).body, (await e.get('/api/talks')).body, (await ro.get('/api/admin/events')).body];
  assert.ok(bodies[0].some((x) => x.id === id && x.needs_code === true));
  for (const b of bodies) assert.ok(!JSON.stringify(b).includes('checkin_code'));
  assert.equal((await e.post(`/api/events/${id}/checkin`)).status, 400, 'check-in umum tidak boleh melewati kode');
  for (let i = 0; i < 5; i++) assert.equal((await e.post(`/api/talks/${id}/checkin`, { code: `SALAH${i}` })).status, 400);
  assert.equal((await e.post(`/api/talks/${id}/checkin`, { code: 'TALK123456' })).status, 429);
  assert.equal((await ro.post('/api/events/1/checkin')).status, 403);
  const other = await login('90000003'); assert.equal((await other.post(`/api/talks/${id}/checkin`, { code: 'talk123456' })).status, 200);
});
test('[SEDANG] Pendaftaran kegiatan: donor/Wellness lewat alurnya, status hadir tidak turun, partisipasi tidak ganda', async () => {
  const db = require('../server/db'); const e = await login('12345678'); const uid = db.get("SELECT id FROM users WHERE pn='12345678'").id;
  for (const kind of ['DONOR', 'WELLNESS']) {
    const id = mkEventAt(db, { kind, inMin: 30 });
    assert.equal((await e.post(`/api/events/${id}/register`)).status, 400, kind); assert.equal((await e.post(`/api/events/${id}/checkin`)).status, 400, kind);
  }
  const id = mkEventAt(db, { inMin: 30 });
  for (const act of ['register', 'cancel', 'register', 'register', 'checkin', 'checkin']) assert.equal((await e.post(`/api/events/${id}/${act}`)).status, 200, act);
  for (const act of ['register', 'cancel']) assert.equal((await e.post(`/api/events/${id}/${act}`)).status, 409, `${act} setelah hadir`);
  assert.equal(db.get('SELECT status FROM event_regs WHERE event_id=? AND user_id=?', id, uid).status, 'HADIR');
  assert.equal(db.get('SELECT count(*) n FROM participations WHERE user_id=? AND ref=?', uid, `event:${id}`).n, 2, 'satu daftar + satu check-in');
  assert.equal((await e.post(`/api/events/${id}/feedback`, { text: 'tanpa bintang' })).status, 400, 'tanpa rating tidak dicatat sebagai bintang 1');
  assert.equal((await e.post(`/api/events/${id}/feedback`, { rating: 4 })).status, 200);
});
test('[TINGGI] Umpan balik kegiatan disembunyikan bila penilai < n minimal; penarik persetujuan dikecualikan', async () => {
  const db = require('../server/db'); const c = await login('80000001');
  const id = mkEventAt(db, { title: 'Uji Umpan Balik' }); const us = db.all("SELECT id FROM users WHERE account_type='PERSONAL' AND id IN (SELECT user_id FROM consents WHERE withdrawn_at IS NULL) LIMIT 5").map((u) => u.id);
  const add = (u) => db.run("INSERT INTO event_regs(event_id,user_id,status,registered_at,feedback_rating,feedback_text) VALUES(?,?,'HADIR',?,2,?)", id, u, new Date().toISOString(), `komentar rahasia ${u}`);
  us.slice(0, 4).forEach(add);
  const row = async () => (await c.get('/api/admin/feedback')).body.find((x) => x.program === 'Uji Umpan Balik');
  let r = await row(); assert.ok(r.suppressed); assert.deepEqual([r.n, r.avg, r.comments.length], [null, null, 0]);
  const evRating = async () => (await c.get('/api/admin/events')).body.find((x) => x.id === id).rating;
  assert.equal(await evRating(), null);
  add(us[4]); r = await row(); assert.equal(r.n, 5); assert.equal(r.avg, 2); assert.equal(await evRating(), 2);
  const cid = db.get('SELECT max(id) id FROM consents WHERE user_id=?', us[0]).id; db.run('UPDATE consents SET withdrawn_at=? WHERE id=?', new Date().toISOString(), cid);
  assert.ok((await row()).suppressed); db.run('UPDATE consents SET withdrawn_at=NULL WHERE id=?', cid);
});
test('[TINGGI] Siaran Admin RO hanya tampil di timeline wilayahnya', async () => {
  const ro = await login('81000006'); assert.equal((await ro.post('/api/admin/broadcast', { title: 'Khusus RO JKT1', body: 'uji' })).status, 200);
  const sees = async (pn) => (await (await login(pn)).get('/api/timeline')).body.find((p) => p.title === 'Khusus RO JKT1');
  const p = await sees('90000004'); assert.ok(p, 'pegawai di wilayah melihat'); assert.ok(!(await sees('12345678')), 'pegawai Kantor Pusat tidak melihat'); assert.ok(await sees('80000001'));
  assert.equal((await (await login('12345678')).post(`/api/posts/${p.id}/like`)).status, 404);
});
test('[TINGGI] Audit tersamar tidak menyisakan ID/IP pegawai yang dapat dicocokkan ulang (BR-10)', async () => {
  const db = require('../server/db'); const uid = db.get("SELECT id FROM users WHERE pn='12345678'").id;
  db.run("INSERT INTO audit_logs(actor_id,actor_pn,action,target_user_id,ip,created_at) VALUES(?,'12345678','REFERRAL_CONSENT_YES',?,'10.9.8.7',?)", uid, uid, new Date().toISOString());
  const rows = (await (await login('80000001')).get('/api/admin/audit?q=REFERRAL_CONSENT')).body;
  assert.ok(rows.length); for (const a of rows) for (const k of ['actor_id', 'actor_pn', 'target_user_id', 'ip', 'detail']) assert.ok(a[k] == null, k);
});
test('[TINGGI] Hak subjek data mencakup Soul Profile, self-care, MCU & survei: salinan lengkap dan terhapus saat diproses', async () => {
  const db = require('../server/db'); const e = await login('12345678'); const c = await login('80000001'); const uid = db.get("SELECT id FROM users WHERE pn='12345678'").id;
  const x = (await e.get('/api/privacy/export')).body;
  for (const k of ['soul_profile', 'self_care', 'mcu', 'survei', 'komunitas', 'poin_sobat']) assert.ok(Array.isArray(x[k]), k);
  assert.ok(x.soul_profile.length && x.self_care.length); assert.ok(!JSON.stringify(x).includes('_enc')); assert.ok(x.mcu.every((m) => m.hasil.every((h) => h.status !== 'BERAT')));
  assert.equal((await e.post('/api/privacy/delete-request', {})).status, 200);
  const d = (await c.get('/api/admin/deletion-requests')).body.find((r) => r.user_id === uid && r.status === 'DIAJUKAN');
  assert.equal((await c.post(`/api/admin/deletion-requests/${d.id}/process`)).status, 200);
  for (const t of ['assessments', 'moods', 'soul_screenings', 'selfcare_logs', 'survey_responses']) assert.equal(db.get(`SELECT count(*) n FROM ${t} WHERE user_id=?`, uid).n, 0, t);
  assert.equal(db.get('SELECT count(*) n FROM bookings WHERE user_id=? AND status!=? AND (notes_enc IS NOT NULL OR topic IS NOT NULL)', uid, 'DIJADWALKAN').n, 0);
  // Catatan sesi mendatang masih diperlukan konselor; dibersihkan penjadwal begitu sesinya final.
  db.run("INSERT INTO bookings(user_id,type,start_at,status,topic,notes_enc,created_at) VALUES(?,'HSC','2026-01-02','SELESAI','uji','x','2026-01-01')", uid); require('../server/lib/jobs').JOBS.deletionFollowUp();
  assert.equal(db.get("SELECT count(*) n FROM bookings WHERE user_id=? AND status!='DIJADWALKAN' AND (notes_enc IS NOT NULL OR topic IS NOT NULL)", uid).n, 0);
});
test('[SEDANG] Penyedia tidak dapat mengubah booking final (slot tidak terbuka dua kali); slot divalidasi', async () => {
  const db = require('../server/db'); const a = await login('90000003'); const b = await login('90000002'); const cfp = await login('90000006'); const pid = db.get("SELECT id FROM users WHERE pn='90000006'").id;
  const slot = Number(db.run('INSERT INTO provider_slots(provider_id,start_at,mode) VALUES(?,?,?)', pid, new Date(Date.now() + 9e8).toISOString(), 'ONLINE').lastInsertRowid);
  const bk = (await a.post('/api/bookings', { type: 'CFP', slotId: slot })).body.id; assert.equal((await a.post(`/api/bookings/${bk}/cancel`)).status, 200);
  assert.equal((await b.post('/api/bookings', { type: 'CFP', slotId: slot })).status, 200);
  assert.equal((await cfp.put(`/api/provider/bookings/${bk}`, { status: 'DIBATALKAN' })).status, 409);
  assert.equal(db.get('SELECT is_booked b FROM provider_slots WHERE id=?', slot).b, 1);
  assert.equal((await cfp.post('/api/provider/slots', { date: '2030-01-07', times: ['09:00'], mode: '<b>' })).status, 400);
  assert.equal((await cfp.post('/api/provider/slots', { date: '2030-13-99', times: ['09:00'] })).status, 400);
  assert.equal((await cfp.post('/api/provider/slots', { date: '2030-01-07', times: ['09:00', '09:00'] })).body.created, 1);
  assert.equal((await cfp.post('/api/provider/slots', { date: '2030-01-07', times: ['09:00'] })).body.created, 0, 'slot ganda diabaikan');
});
test('[SEDANG] Pesan chat komunitas tidak terlihat oleh non-anggota; pilihan sembunyikan nama dihormati', async () => {
  const e = await login('12345678'); const list = (await e.get('/api/communities')).body;
  assert.ok(list.some((c) => c.joined && c.last_message)); assert.ok(list.filter((c) => !c.joined).every((c) => !c.last_message));
  await e.put('/api/profile/prefs', { leaderboard: false }); assert.equal((await e.get('/api/sobat')).body.show_name, false);
});
test('[SEDANG] BR-18: draf instrumen kedua tidak dapat dikirim sebelum jeda berlalu', async () => {
  const db = require('../server/db');
  const u = db.get("SELECT u.id, u.pn FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='PEKERJA' WHERE u.unit_id IS NOT NULL AND u.onboarded_at IS NOT NULL AND u.pn NOT LIKE '9%' AND u.pn!='12345678' AND (SELECT count(*) FROM assessments a WHERE a.user_id=u.id AND a.status='SUBMITTED')>0 AND (SELECT withdrawn_at IS NULL FROM consents c WHERE c.user_id=u.id ORDER BY id DESC LIMIT 1)=1 LIMIT 1");
  db.run("UPDATE assessments SET submitted_at='2026-01-01T00:00:00.000Z', period_code='2025-DES' WHERE user_id=?", u.id);
  const e = await login(u.pn); const st = {};
  for (const code of ['WB-MINI', 'WBA-34']) { const a = (await e.post('/api/assessment/start', { code })).body; assert.ok(a.id); await e.put(`/api/assessment/${a.id}/answers`, { answers: Object.fromEntries(a.items.map((i) => [i.id, 3])) }); st[code] = a.id; }
  assert.equal((await e.post(`/api/assessment/${st['WB-MINI']}/submit`)).status, 200);
  assert.equal((await e.post(`/api/assessment/${st['WBA-34']}/submit`)).status, 409);
});
test('[RENDAH] Cookie/JSON rusak bukan error 500; partisipasi program disupresi per program; sesi kedaluwarsa dibersihkan', async () => {
  assert.equal((await fetch(base + '/healthz', { headers: { cookie: 'x=%E0%A4%A' } })).status, 200);
  assert.equal((await fetch(base + '/api/auth/login', { method: 'POST', headers: H, body: '{rusak' })).status, 400);
  assert.equal((await fetch(base + '/api/auth/login', { method: 'POST', headers: H, body: JSON.stringify({ pn: 'x'.repeat(300000) }) })).status, 413);
  const db = require('../server/db'); const A = require('../server/lib/analytics');
  const ids = db.all("SELECT id FROM users WHERE account_type='PERSONAL' LIMIT 40").map((x) => x.id); const pr = db.get("SELECT id, name FROM programs WHERE code='HSC'");
  const p0 = db.all('SELECT DISTINCT user_id FROM participations WHERE program_id=?', pr.id).map((x) => x.user_id);
  const few = ids.filter((i) => !p0.includes(i)); assert.equal(A.participation(few.slice(0, 4)).suppressed, true, '< 5 peserta → tidak ditampilkan');
  db.run('INSERT INTO participations(user_id,program_id,activity,created_at) VALUES(?,?,?,?)', few[0], pr.id, 'BOOKING', new Date().toISOString());
  assert.ok(!JSON.stringify(A.participation(few)?.topPrograms || []).includes(pr.name), 'konseling oleh 1 orang tidak muncul');
  db.run("INSERT INTO sessions VALUES('basi',1,'2020-01-01','2020-01-01','2020-01-01')"); require('../server/lib/jobs').JOBS.sessionCleanup(); assert.ok(!db.get("SELECT 1 FROM sessions WHERE token_hash='basi'"));
});

// ===== Pemeliharaan 1 Januari 2027 =====
test('[SEDANG] Data contoh tetap lengkap di semua bulan, termasuk pergantian tahun', () => {
  const { demoPeriods, demoCycle } = require('../server/seed'); const R = require('../server/lib/rules'); const M = [3, 6, 9, 12];
  for (let m = 0; m < 24; m++) for (const day of [1, 15, 28]) {
    const now = new Date(2026, m, day, 9); const label = R.ymdLocal(now); const ps = demoPeriods(now, M);
    assert.ok(ps.filter((p) => p.inst === 'WBA-34').length >= 3, `${label}: minimal 3 assessment lengkap`);
    assert.ok(ps.every((p) => new Date(`${p.date}01T00:00:00`) <= now), `${label}: tidak ada periode di masa depan`);
    assert.equal(new Set(ps.map((p) => p.code)).size, ps.length); assert.deepEqual(ps.map((p) => p.date), ps.map((p) => p.date).sort());
    const c = demoCycle(now, M); assert.ok(c.start <= label && label <= c.end, `${label}: siklus ${c.start}–${c.end} sedang berjalan`);
    assert.ok(ps.some((p) => p.code === c.period), `${label}: periode siklus ${c.period} punya data`); assert.ok(c.plan.every((x) => x.date >= c.start && x.date <= c.end));
  }
  assert.deepEqual(demoPeriods(new Date(2027, 0, 1, 9), M).map((p) => p.code), ['2026-MAR', '2026-JUN', '2026-SEP', '2026-DES']);
});
test('[SEDANG] Pemenang Si SoBat: tahun tanpa poin ditolak dan pengumuman lama tidak terhapus', async () => {
  const db = require('../server/db'); const ctr = await login('80000001'); const y = new Date().getFullYear(); const u = db.get("SELECT id FROM users WHERE pn='12345678'").id;
  db.run('INSERT INTO sobat_winners VALUES(?,?,?,?,?,?)', 2024, 'NASIONAL', 1, u, 10, new Date().toISOString());
  assert.equal((await ctr.post('/api/admin/initiatives/sobat/winners', { year: 2024 })).status, 400);
  assert.ok(db.get('SELECT 1 FROM sobat_winners WHERE year=2024'), 'pengumuman lama tetap ada');
  assert.equal((await ctr.post('/api/admin/initiatives/sobat/winners', { year: y + 1 })).status, 400);
});
test('[SEDANG] Dashboard: data assessment tidak dilabeli triwulan yang belum punya assessment; TW berjalan diberi keterangan', async () => {
  const R = require('../server/lib/rules'); const ctr = await login('80000001'); const s = (await ctr.get('/api/analytics/story?view=ctr')).body;
  const [y, mc] = s.period.split('-'); const month = { MAR: 1, JUN: 2, SEP: 3, DES: 4 }[mc];
  assert.equal(s.tw.code, `${y}-Q${month}`, 'TW bawaan = TW assessment terakhir'); assert.equal(s.carried, false);
  const cur = (await ctr.get(`/api/analytics/story?view=ctr&tw=${R.twOf(new Date())}`)).body;
  assert.equal(cur.carried, cur.tw.code !== s.tw.code); assert.equal(cur.period, s.period);
});

// ===== Pemeliharaan 2 Januari 2027 =====
test('[TINGGI] Supresi komplementer: sisa (total − baris tampil) tidak pernah berisi 1 s.d. n minimal − 1 orang', () => {
  const db = require('../server/db'); const R = require('../server/lib/rules'); const A = require('../server/lib/analytics'); const M = require('../server/lib/monitoring');
  const out = R.suppress([{ id: 1, name: 'a', n: 1 }, { id: 2, name: 'b', n: 2 }, { id: 3, name: 'c', n: 9 }, { id: 4, name: 'd', n: 20 }], 5);
  assert.deepEqual(out.map((r) => r.suppressed), [true, true, true, false], 'dua baris kecil (1+2) tidak cukup saling menyamarkan');
  assert.equal(R.suppress([{ id: 1, name: 'a', n: 10 }, { id: 2, name: 'b', n: 20 }], 5, { total: 33 })[0].suppressed, true, '3 orang tanpa kelompok tidak dapat dihitung balik');
  const safe = (rest, msg) => assert.ok(rest === 0 || rest >= 5, `${msg}: sisa ${rest}`);
  const period = M.latestPeriod(); const ros = db.all("SELECT * FROM units WHERE type IN ('RO','RAO')");
  for (const g of ['gender', 'age', 'tenure', 'jabatan', 'employment', 'ro', 'ukotype']) for (const scope of [{}, ...ros.map((r) => ({ roId: r.id }))]) {
    const o = A.overview({ label: '', scope, groupBy: g, period }); if (!o.suppressed) safe(o.n - o.breakdown.reduce((a, r) => a + (r.n || 0), 0), `${g} ${scope.roId || 'nasional'}`);
  }
  for (const ro of ros) { // tabel monitoring: pegawai yang langsung bekerja di induk juga tidak boleh terhitung balik
    const rows = M.unitTable(ro, period).rows;
    for (const p of rows) { const kids = rows.filter((r) => r.parent_id === p.id); if (kids.length && p.dims) safe(p.respondents - kids.filter((k) => k.dims).reduce((a, k) => a + k.respondents, 0), p.name); }
  }
});
test('[SEDANG] Agregat aktivitas: jumlah aktivitas & corong kegiatan memakai pegawai unik ≥ n minimal', () => {
  const db = require('../server/db'); const A = require('../server/lib/analytics'); const u = db.get("SELECT id, unit_id FROM users WHERE pn='90000003'");
  db.run("INSERT INTO participations(user_id,activity,created_at) VALUES(?,'BOOKING','2019-05-05T05:00:00.000Z')", u.id);
  assert.deepEqual(A.activity({}, '2019-05-01', '2019-05-31').participation, { suppressed: true, participants: null, activities: null });
  const path_ = '/KP/UJI-CORONG/'; db.run("INSERT INTO units(id,name,type,parent_id,ro_id,path) VALUES('UJI-CORONG','Uji','GROUP','KP','KP',?)", path_); db.run("UPDATE users SET unit_id='UJI-CORONG' WHERE id=?", u.id);
  for (let i = 0; i < 6; i++) db.run("INSERT INTO event_regs(event_id,user_id,status,registered_at) VALUES(?,?,'HADIR',?)", mkEventAt(db, { inMin: -60 * (i + 3) }), u.id, new Date().toISOString());
  assert.equal(A.story({ label: '', scope: { unitPath: path_ }, tw: '' }).eventFunnel, null, 'satu orang di 6 kegiatan bukan 6 peserta');
  db.run('UPDATE users SET unit_id=? WHERE id=?', u.unit_id, u.id); db.run("DELETE FROM units WHERE id='UJI-CORONG'");
});
test('[SEDANG] Booking: jam bentrok ditolak, slot bekas batal dapat dihapus, sesi lewat & akun nonaktif ditangani', async () => {
  const db = require('../server/db'); const e = await login('90000003'); const cfp = await login('90000006'); const id = (pn) => db.get('SELECT id FROM users WHERE pn=?', pn).id;
  const at = new Date(Date.now() + 8e8).toISOString(); const mk = (pid, t = at) => Number(db.run("INSERT INTO provider_slots(provider_id,start_at,mode) VALUES(?,?,'ONLINE')", pid, t).lastInsertRowid);
  const s1 = mk(id('90000006')), s2 = mk(id('90000005'));
  const bk = (await e.post('/api/bookings', { type: 'CFP', slotId: s1 })).body.id; assert.ok(bk);
  assert.equal((await e.post('/api/bookings', { type: 'HSC', slotId: s2 })).status, 409); assert.equal(db.get('SELECT is_booked b FROM provider_slots WHERE id=?', s2).b, 0);
  assert.equal((await cfp.del(`/api/provider/slots/${s1}`)).status, 409, 'slot terisi tidak dapat dihapus');
  assert.equal((await e.post(`/api/bookings/${bk}/cancel`)).status, 200); assert.equal((await cfp.del(`/api/provider/slots/${s1}`)).status, 200);
  assert.equal(db.get('SELECT status FROM bookings WHERE id=?', bk).status, 'DIBATALKAN', 'riwayat booking tetap ada');
  assert.equal((await cfp.del(`/api/provider/slots/${s2}`)).status, 404, 'slot penyedia lain');
  const past = Number(db.run("INSERT INTO bookings(user_id,type,start_at,status,created_at) VALUES(?,'CFP',?,'DIJADWALKAN',?)", id('90000003'), new Date(Date.now() - 36e5).toISOString(), at).lastInsertRowid);
  assert.equal((await e.post(`/api/bookings/${past}/cancel`)).status, 409);
  const ro = id('81000006'); const s3 = mk(ro, new Date(Date.now() + 8.1e8).toISOString()); db.run('UPDATE users SET is_active=0 WHERE id=?', ro);
  assert.ok(!(await e.get('/api/booking/RHCBP')).body.providers.some((p) => p.id === ro)); assert.equal((await e.post('/api/bookings', { type: 'RHCBP', slotId: s3 })).status, 400);
  db.run('UPDATE users SET is_active=1 WHERE id=?', ro);
});
test('[RENDAH] Masukan berbentuk objek/array & nama bawaan JavaScript ditolak dengan pesan, bukan error 500', async () => {
  const e = await login('90000003'); const c = await login('80000001');
  for (const [u, m, url, b] of [[e, 'post', '/api/bookings', { type: 'HSC', slotId: { a: 1 } }], [e, 'get', '/api/quiz/constructor'], [e, 'post', '/api/quiz/constructor', { answers: [] }], [e, 'get', '/api/booking/constructor'],
    [c, 'put', '/api/admin/users/3', { roles: 'x' }], [c, 'post', '/api/admin/events', { title: 'a', start_at: '2030-05-01T10:00', program_id: { a: 1 } }], [c, 'get', '/api/admin/research/summary?instrument=a&instrument=b'],
    [c, 'get', '/api/analytics/overview?view=ctr&unit=a&unit=b'], [c, 'get', '/api/monitoring/case?ro=a&ro=b'], [c, 'post', '/api/admin/lab/surveys', { title: 'x', questions: '{' }],
    [c, 'post', '/api/admin/programs', { code: 'PROTO', name: 'x', dimension: 'SOUL', config: { blocks: [{ type: 'constructor' }] } }]]) {
    const r = await u[m](url, b); assert.ok(r.status >= 400 && r.status < 500, `${m} ${url}: ${r.status}`);
  }
});
test('[SEDANG] Alur pegawai: catatan mood, challenge berjalan, dan jadwal ulang kegiatan tidak kehilangan data/pengingat', async () => {
  const db = require('../server/db'); const J = require('../server/lib/jobs').JOBS; const e = await login('90000003'); const uid = db.get("SELECT id FROM users WHERE pn='90000003'").id;
  await e.post('/api/mood', { mood: 'HUJAN', note: 'catatanku' }); await e.post('/api/mood', { mood: 'CERAH', note: '' });
  const m = (await e.get('/api/privacy/export')).body; assert.deepEqual([m.mood.at(-1).mood, m.mood.at(-1).catatan], ['CERAH', 'catatanku']);
  for (const k of ['kegiatan', 'pesan_komunitas', 'postingan_komunitas', 'pendaftaran_komunitas', 'kuis', 'refleksi_talks', 'dukungan_hsc']) assert.ok(Array.isArray(m[k]), k);
  db.run("INSERT INTO selfcare_challenges VALUES(?,'MINDFUL7','2026-12-30T02:00:00.000Z') ON CONFLICT(user_id,code) DO UPDATE SET started_at=excluded.started_at", uid);
  assert.equal((await e.post('/api/soul/challenges/MINDFUL7/start')).status, 200); assert.equal(db.get("SELECT started_at s FROM selfcare_challenges WHERE user_id=? AND code='MINDFUL7'", uid).s, '2026-12-30T02:00:00.000Z', 'tidak diulang dari nol');
  const id = mkEventAt(db, {}); db.run("INSERT INTO event_regs(event_id,user_id,status,registered_at) VALUES(?,?,'TERDAFTAR',?)", id, uid, new Date().toISOString());
  const cnt = () => db.get("SELECT count(*) n FROM notifications WHERE user_id=? AND dedupe_key LIKE ?", uid, `h1:${id}:%`).n;
  for (const [day, want] of [[10, 1], [10, 1], [20, 2]]) { db.run('UPDATE events SET start_at=? WHERE id=?', new Date(2030, 0, day, 9).toISOString(), id); J.eventReminders(new Date(2030, 0, day - 1, 8)); assert.equal(cnt(), want, `H-1 tanggal ${day}`); }
});
test('[SEDANG] Agenda Talks yang sedang berlangsung tidak tampil ganda; hanya satu siklus monitoring berjalan', async () => {
  const db = require('../server/db'); const e = await login('90000003'); const c = await login('80000001'); const id = mkEventAt(db, { program_id: db.get("SELECT id FROM programs WHERE code='TALKS'").id, kind: 'TALKS', inMin: -10 });
  db.run('UPDATE events SET end_at=? WHERE id=?', new Date(Date.now() + 36e5).toISOString(), id);
  const t = (await e.get('/api/talks')).body; assert.equal([...t.upcoming, ...t.past].filter((x) => x.id === id).length, 1);
  const first = (await c.get('/api/monitoring/cycles')).body[0].id;
  await c.post('/api/monitoring/cycles', { title: 'Uji', period_code: '2026-DES', start_date: '2027-01-01', end_date: '2027-03-31' });
  assert.equal((await c.put(`/api/monitoring/cycles/${first}`, { status: 'AKTIF' })).status, 200); assert.deepEqual(db.all("SELECT id FROM monitoring_cycles WHERE status='AKTIF'").map((x) => x.id), [first]);
});
