'use strict';
const test = require('node:test');
const assert = require('node:assert');
test('Kalkulator finansial', async () => {
  const F = await import('../public/js/fincalc.js');
  const d = F.darurat({ pengeluaran: 5e6, status: 'menikah', dimiliki: 10e6, bulan: 10 });
  assert.equal(d.target, 45e6); assert.equal(d.perBulan, 3.5e6);
  assert.equal(F.cicilan({ penghasilan: 10e6, cicilan: 4e6 }).status, 'BERISIKO');
  assert.equal(Math.round(F.tabungan({ target: 12e6, bulan: 12 }).perBulan), 1e6);
  const inv = F.investasi({ awal: 0, bulanan: 1e6, returnPct: 0, tahun: 2 }); assert.equal(inv.nilaiAkhir, 24e6);
  const p = F.pensiun({ usia: 46, pengeluaran: 10e6 }); assert.ok(p.kebutuhan > p.pengeluaranSaatPensiun * 12 * 10);
  const b = F.budget({ penghasilan: 10e6, kebutuhan: 5e6, keinginan: 2e6, tabungan: 2e6 }); assert.equal(b.status, 'SEHAT'); assert.equal(b.sisa, 1e6);
  assert.equal(F.budget({ penghasilan: 5e6, kebutuhan: 4e6, keinginan: 2e6 }).status, 'DEFISIT');
  assert.equal(F.utang({ saldo: 12e6, bungaPct: 0, cicilan: 1e6 }).bulan, 12);
  assert.equal(F.utang({ saldo: 100e6, bungaPct: 24, cicilan: 1e6 }).lunas, false, 'cicilan ≤ bunga → tidak pernah lunas');
  assert.ok(F.utang({ saldo: 10e6, bungaPct: 12, cicilan: 1e6 }).totalBunga > 0);
  assert.ok(F.arusKas({ dana: 1e9, penarikan: 10e6, returnPct: 0, inflasiPct: 0 }).tahun <= 8.4);
});
