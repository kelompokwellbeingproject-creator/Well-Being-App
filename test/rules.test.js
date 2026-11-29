'use strict';
const test = require('node:test');
const assert = require('node:assert');
const R = require('../server/lib/rules');
const S = require('../server/lib/stats');

const cut = { baik: 70, penguatan: 50 };
const items = [
  { id: 1, code: 'S1', dimension: 'SOUL', reverse: 0 }, { id: 2, code: 'S2', dimension: 'SOUL', reverse: 1 },
  { id: 3, code: 'S8', dimension: 'SOUL', reverse: 1, red_flag_threshold: 4 }, { id: 4, code: 'P1', dimension: 'PHYSIC', reverse: 0 },
];

test('Skoring: reverse item dibalik & transformasi 0-100', () => {
  const r = R.scoreAnswers(items, { 1: 5, 2: 1, 3: 1, 4: 3 }, cut);
  assert.equal(r.dims.SOUL.score, 100); assert.equal(r.dims.SOUL.category, 'BAIK');
  assert.equal(r.dims.PHYSIC.score, 50); assert.equal(r.dims.PHYSIC.category, 'PENGUATAN');
  assert.equal(r.redFlag, false);
});
test('Red flag: item pemicu >= ambang → Tingkat 2 (BR-07)', () => {
  const r = R.scoreAnswers(items, { 1: 5, 2: 1, 3: 4, 4: 5 }, cut);
  assert.equal(r.redFlag, true); assert.equal(R.riskTier(r), 2);
});
test('Soul Perlu Dukungan tanpa pemicu → Tingkat 1', () => {
  const r = R.scoreAnswers(items, { 1: 1, 2: 5, 3: 2, 4: 5 }, cut);
  assert.equal(r.dims.SOUL.category, 'DUKUNGAN'); assert.equal(R.riskTier(r), 1);
});
test('Periode Mei/Oktober (BR-15)', () => {
  assert.equal(R.periodOf('2026-05-10'), '2026-MEI'); assert.equal(R.periodOf('2026-09-30'), '2026-MEI');
  assert.equal(R.periodOf('2026-11-29'), '2026-OKT'); assert.equal(R.periodOf('2027-02-01'), '2026-OKT');
  assert.ok(R.isWindowOpen('2026-10-01')); assert.ok(!R.isWindowOpen('2026-11-01'));
});
test('Tahap masa kerja (BR-05)', () => {
  const p = { retirement_age: 56, pre_retirement_years: 5, early_career_max_years: 4 }; const now = new Date('2026-11-29');
  assert.equal(R.careerStage({ birth_date: '2000-01-01', join_date: '2024-01-01' }, now, p), 'EARLY');
  assert.equal(R.careerStage({ birth_date: '1990-01-01', join_date: '2015-01-01' }, now, p), 'MID');
  assert.equal(R.careerStage({ birth_date: '1973-01-01', join_date: '1998-01-01' }, now, p), 'PRE');
});
test('Hari kerja melewati akhir pekan', () => {
  assert.equal(R.addWorkdays(new Date('2026-11-27T10:00:00'), 3).getDate(), 2); // Jumat + 3 hari kerja = Rabu 2 Des
});
test('Rekomendasi: urut dari dimensi terendah, maks N, tidak mengulang program yang sudah diikuti (BR-06)', () => {
  const programs = [
    { id: 1, code: 'HSC', dimension: 'SOUL', is_active: 1, recurring: 0 }, { id: 2, code: 'MHE', dimension: 'SOUL', is_active: 1, recurring: 1 },
    { id: 3, code: 'WAM', dimension: 'PHYSIC', is_active: 1, recurring: 1 }, { id: 4, code: 'MCU', dimension: 'PHYSIC', is_active: 1, recurring: 0 },
    { id: 5, code: 'CALC-DARURAT', kind: 'KALKULATOR', career_stage: 'EARLY', dimension: 'FINANCIAL', is_active: 1, recurring: 1 },
  ];
  const map = [{ dimension: 'SOUL', category: 'DUKUNGAN', program_code: 'HSC', priority: 1 }, { dimension: 'SOUL', category: 'DUKUNGAN', program_code: 'MHE', priority: 2 },
    { dimension: 'PHYSIC', category: 'PENGUATAN', program_code: 'MCU', priority: 1 }, { dimension: 'PHYSIC', category: 'PENGUATAN', program_code: 'WAM', priority: 2 },
    { dimension: 'FINANCIAL', category: 'BAIK', program_code: 'CALC', priority: 1 }];
  const dims = { SOUL: { score: 30, category: 'DUKUNGAN' }, PHYSIC: { score: 60, category: 'PENGUATAN' }, FINANCIAL: { score: 80, category: 'BAIK' } };
  const r = R.recommend({ dims, stage: 'EARLY', programs, map, participated: new Set([4]), max: 3 });
  assert.deepEqual(r.map((x) => x.code), ['HSC', 'WAM', 'CALC-DARURAT']);
  const all = R.recommend({ dims: { SOUL: { score: 90, category: 'BAIK' } }, stage: 'EARLY', programs, map, ongoing: [programs[2]], max: 5 });
  assert.deepEqual(all.map((x) => x.code), ['WAM']);
});
test('Anonimitas: n<5 disembunyikan + supresi komplementer', () => {
  const rows = R.suppress([{ id: 'a', name: 'A', n: 3 }, { id: 'b', name: 'B', n: 6 }, { id: 'c', name: 'C', n: 20 }], 5);
  assert.ok(rows[0].suppressed && rows[0].n === null); assert.ok(rows[1].suppressed && rows[1].complementary); assert.ok(!rows[2].suppressed);
});
test("Cronbach's alpha", () => {
  const m = [[1, 1, 2], [2, 2, 2], [3, 3, 4], [4, 4, 4], [5, 5, 5]];
  assert.ok(S.cronbachAlpha(m) > 0.95);
});
