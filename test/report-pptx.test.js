'use strict';
// Laporan PowerPoint format resmi (Format Laporan KP & RO): struktur paket, escaping, dan data agregat saja.
process.env.TZ = 'Asia/Jakarta';
const path = require('node:path'); const fs = require('node:fs'); const os = require('node:os');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-pptx-'));
process.env.WB_DATA_DIR = dir; process.env.WB_DB_FILE = path.join(dir, 't.db');
const test = require('node:test'); const assert = require('node:assert');
const { seed } = require('../server/seed'); const { createApp } = require('../server/index');

const R = require('../server/lib/rules'); const { demoCycle } = require('../server/seed');
// TW dihitung dari tanggal hari ini agar uji tidak kedaluwarsa saat triwulan/tahun berganti.
const CY = demoCycle(new Date(), [3, 6, 9, 12]);
const TW = R.twInfo(R.twOf(new Date())), TW_BEFORE = R.twInfo(R.prevTw(R.twOf(new Date(`${CY.start}T12:00:00`))));
const TEMPLATE = fs.readFileSync(path.join(__dirname, '../public/assets/laporan-template.pptx'));
const DIM = { PHYSIC: { label: 'Physic', happy: 'Happy Physic', color: '#307FE2' }, SOUL: { label: 'Soul', happy: 'Happy Soul', color: '#E8578A' }, SOCIAL: { label: 'Social', happy: 'Happy Social', color: '#22A447' }, FINANCIAL: { label: 'Financial', happy: 'Happy Financial', color: '#E59A12' } };
const ctx = { DIM, DIMS: Object.keys(DIM), fmtNum: (v, d = 1) => (v == null ? '-' : Number(v).toFixed(d)), fmtDate: (d) => String(d).slice(0, 10), printedBy: 'Penguji', printedUnit: 'Unit Uji', now: new Date('2026-12-02T03:00:00Z'), autoText: 'Ringkasan nasional uji.' };

let server, base;
test.before(async () => { seed(); server = createApp().listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const H = { 'Content-Type': 'application/json', 'X-Requested-With': 'wellbeing-hub' };
async function as(pn) {
  const r = await fetch(base + '/api/auth/login', { method: 'POST', headers: H, body: JSON.stringify({ pn, password: 'Wellbeing@2026' }) });
  const cookie = r.headers.get('set-cookie').split(';')[0];
  return async (url) => (await fetch(base + url, { headers: { ...H, cookie } })).json();
}

/** Pemeriksa keseimbangan tag XML sederhana (tanpa dependensi). */
function wellFormed(xml) {
  const body = xml.replace(/<\?xml[^>]*\?>/, '');
  const stack = [];
  for (const m of body.matchAll(/<(\/?)([A-Za-z][\w:.-]*)([^>]*?)(\/?)>/g)) {
    if (m[4] === '/') continue;
    if (m[1]) { if (stack.pop() !== m[2]) return false; } else stack.push(m[2]);
  }
  return stack.length === 0 && !/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(body);
}

test('ZIP: tulis lalu baca kembali identik (stored & deflate)', async () => {
  const { writeZip, readZip } = await import('../public/js/pptx.js');
  const files = new Map([['a.xml', '<a>' + 'x'.repeat(5000) + '</a>'], ['b.bin', new Uint8Array([1, 2, 3, 250])]]);
  const back = await readZip(await writeZip(files));
  assert.equal(new TextDecoder().decode(back.get('a.xml')), files.get('a.xml'));
  assert.deepEqual([...back.get('b.bin')], [1, 2, 3, 250]);
});

test('Laporan RO: memakai layout template resmi, XML valid, teks berbahaya di-escape', async () => {
  const { buildReportPptx } = await import('../public/js/report-pptx.js');
  const { readZip } = await import('../public/js/pptx.js');
  const get = await as('80000001');
  const d = await get(`/api/monitoring/report?ro=RO-JKT1&tw=${TW.code}`);
  d.case.ro_analysis = 'Uji <script>alert(1)</script> & "kutip" \u0001';
  const out = await buildReportPptx(TEMPLATE, 'RO', d, ctx);
  assert.ok(out.filename.startsWith(`Laporan-Wellbeing-${TW.label.replaceAll(' ', '-')}-RO-Jakarta-1-`) && out.filename.endsWith('.pptx'), out.filename);
  const z = await readZip(out.bytes);
  const txt = (n) => new TextDecoder().decode(z.get(n));
  const slides = [...z.keys()].filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  assert.equal(slides.length, out.slides);
  assert.equal((txt('ppt/presentation.xml').match(/<p:sldId /g) || []).length, out.slides);
  for (const n of slides) {
    assert.ok(wellFormed(txt(n)), `${n} well-formed`);
    assert.ok(txt('[Content_Types].xml').includes(`/${n}"`), `${n} terdaftar di content types`);
  }
  // Urutan layout: cover → daftar isi → isi … → penutup
  const layoutOf = (i) => txt(`ppt/slides/_rels/slide${i}.xml.rels`).match(/slideLayout(\d+)\.xml/)[1];
  assert.equal(layoutOf(1), '1'); assert.equal(layoutOf(2), '14'); assert.equal(layoutOf(3), '7'); assert.equal(layoutOf(out.slides), '12');
  const all = slides.map(txt).join('');
  assert.ok(all.includes('Uji &lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;kutip&quot;'));
  assert.ok(!all.includes('<script>'));
  assert.ok(all.includes('Regional Office Jakarta 1'));
  // Hanya agregat: tidak ada nama pegawai individu (contoh: pekerja demo).
  assert.ok(!all.includes('Rina'), 'tidak memuat nama pegawai');
});

test('Laporan TW tanpa siklus monitoring (TW sebelum siklus) tetap tersusun', async () => {
  const { buildReportPptx } = await import('../public/js/report-pptx.js');
  const get = await as('81000006');
  const d = await get(`/api/monitoring/report?ro=RO-JKT1&tw=${TW_BEFORE.code}`);
  assert.equal(d.cycle, null); assert.equal(d.case, null); assert.equal(d.periodLabel, R.periodLabel(CY.period)); // assessment triwulanan: memakai jendela pada akhir TW tersebut
  const out = await buildReportPptx(TEMPLATE, 'RO', d, ctx);
  assert.ok(out.slides >= 10);
  const n = await (await as('80000001'))(`/api/monitoring/report?ro=NASIONAL&tw=${TW_BEFORE.code}`);
  assert.equal(n.cycle, null);
  assert.ok((await buildReportPptx(TEMPLATE, 'NASIONAL', n, ctx)).slides >= 8);
});

test('Laporan Nasional: tabel 36 RO/RAO terbagi beberapa slide', async () => {
  const { buildReportPptx } = await import('../public/js/report-pptx.js');
  const { readZip } = await import('../public/js/pptx.js');
  const get = await as('80000001');
  const b = await get(`/api/monitoring/report?ro=NASIONAL&tw=${TW.code}`);
  const out = await buildReportPptx(TEMPLATE, 'NASIONAL', b, ctx);
  const z = await readZip(out.bytes);
  const all = [...z.keys()].filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).map((n) => new TextDecoder().decode(z.get(n))).join('');
  assert.ok(all.includes('Status Siklus per RO/RAO (lanjutan)'));
  for (const c of b.cases) assert.ok(all.includes(c.ro_name.replace('Regional Office ', 'RO ').replace('Regional Audit Office ', 'RAO ')), c.ro_name);
});
