// Rumus kalkulator finansial (fungsi murni — diuji oleh test/finance.test.js).
// Asumsi default mengikuti praktik perencanaan keuangan umum; dapat disesuaikan pengguna.
const mRate = (annualPct) => Math.pow(1 + annualPct / 100, 1 / 12) - 1;
/** Setoran bulanan untuk mencapai nilai masa depan `fv` dalam `n` bulan. */
export function pmtForFv(fv, n, annualPct = 0) {
  if (fv <= 0) return 0;
  const r = mRate(annualPct);
  return r === 0 ? fv / n : (fv * r) / (Math.pow(1 + r, n) - 1);
}
export function fvOf(pv, monthly, n, annualPct = 0) {
  const r = mRate(annualPct);
  if (r === 0) return pv + monthly * n;
  return pv * Math.pow(1 + r, n) + monthly * ((Math.pow(1 + r, n) - 1) / r);
}

export function darurat({ pengeluaran, status = 'lajang', dimiliki = 0, bulan = 12 }) {
  const k = { lajang: [3, 6], menikah: [6, 9], anak: [9, 12] }[status] || [3, 6];
  const target = pengeluaran * k[1];
  const kurang = Math.max(0, target - dimiliki);
  return { kelipatan: k, minimal: pengeluaran * k[0], target, kurang, perBulan: kurang / Math.max(1, bulan), progress: Math.min(100, (dimiliki / target) * 100) };
}
export function tabungan({ target, bulan, dimiliki = 0, returnPct = 0 }) {
  const fvDimiliki = dimiliki * Math.pow(1 + mRate(returnPct), bulan);
  return { perBulan: pmtForFv(Math.max(0, target - fvDimiliki), bulan, returnPct), fvDimiliki };
}
export function cicilan({ penghasilan, cicilan }) {
  const rasio = penghasilan > 0 ? (cicilan / penghasilan) * 100 : 0;
  const status = rasio <= 30 ? 'SEHAT' : rasio <= 35 ? 'WASPADA' : 'BERISIKO';
  return { rasio, status, maksSehat: penghasilan * 0.3, sisa: penghasilan - cicilan };
}
export function pendidikan({ biaya, tahun, inflasiPct = 10, returnPct = 7, dimiliki = 0 }) {
  const biayaNanti = biaya * Math.pow(1 + inflasiPct / 100, tahun);
  const n = tahun * 12;
  const fvDimiliki = dimiliki * Math.pow(1 + mRate(returnPct), n);
  return { biayaNanti, perBulan: pmtForFv(Math.max(0, biayaNanti - fvDimiliki), n, returnPct) };
}
export function asuransi({ pengeluaranBulanan, tahunTanggungan, utang = 0, aset = 0, asuransiAda = 0 }) {
  const kebutuhan = pengeluaranBulanan * 12 * tahunTanggungan + utang;
  return { kebutuhan, kurang: Math.max(0, kebutuhan - aset - asuransiAda) };
}
export function investasi({ awal = 0, bulanan, returnPct, tahun }) {
  const series = [];
  for (let y = 0; y <= tahun; y++) series.push({ tahun: y, nilai: fvOf(awal, bulanan, y * 12, returnPct), setoran: awal + bulanan * y * 12 });
  const akhir = series[series.length - 1];
  return { nilaiAkhir: akhir.nilai, totalSetoran: akhir.setoran, imbalHasil: akhir.nilai - akhir.setoran, series };
}
/**
 * Dana pensiun: kebutuhan = nilai kini (saat pensiun) dari pengeluaran yang tumbuh sesuai inflasi
 * selama masa pensiun, didiskonto imbal hasil pasca-pensiun (rate riil).
 */
export function pensiun({ usia, usiaPensiun = 56, harapanHidup = 75, pengeluaran, inflasiPct = 4, returnPraPct = 8, returnPascaPct = 5, dimiliki = 0 }) {
  const tahunMenuju = Math.max(0, usiaPensiun - usia);
  const tahunPensiun = Math.max(1, harapanHidup - usiaPensiun);
  const pengeluaranSaatPensiun = pengeluaran * Math.pow(1 + inflasiPct / 100, tahunMenuju);
  const realM = Math.pow((1 + returnPascaPct / 100) / (1 + inflasiPct / 100), 1 / 12) - 1;
  const m = tahunPensiun * 12;
  const kebutuhan = realM === 0 ? pengeluaranSaatPensiun * m : pengeluaranSaatPensiun * ((1 - Math.pow(1 + realM, -m)) / realM) * (1 + realM);
  const n = tahunMenuju * 12;
  const fvDimiliki = dimiliki * Math.pow(1 + mRate(returnPraPct), n);
  const kurang = Math.max(0, kebutuhan - fvDimiliki);
  return { tahunMenuju, tahunPensiun, pengeluaranSaatPensiun, kebutuhan, fvDimiliki, kurang, perBulan: n ? pmtForFv(kurang, n, returnPraPct) : kurang };
}
/** Arus kas pensiun: berapa lama dana bertahan dengan penarikan bulanan yang naik sesuai inflasi. */
export function arusKas({ dana, penarikan, returnPct = 5, inflasiPct = 4, maxTahun = 50 }) {
  let saldo = dana, w = penarikan; const r = mRate(returnPct); const series = [{ tahun: 0, saldo }];
  let bulan = 0;
  while (saldo > 0 && bulan < maxTahun * 12) {
    saldo = saldo * (1 + r) - w; bulan++;
    if (bulan % 12 === 0) { w *= 1 + inflasiPct / 100; series.push({ tahun: bulan / 12, saldo: Math.max(0, saldo) }); }
  }
  return { bulan, tahun: bulan / 12, habis: saldo <= 0, series };
}
/** Budget: bandingkan alokasi aktual dengan pola 50/30/20 (kebutuhan/keinginan/tabungan & investasi). */
export function budget({ penghasilan, kebutuhan = 0, keinginan = 0, tabungan = 0 }) {
  const inc = Math.max(0, Number(penghasilan) || 0);
  const pct = (x) => (inc ? (x / inc) * 100 : 0);
  const ideal = { kebutuhan: inc * 0.5, keinginan: inc * 0.3, tabungan: inc * 0.2 };
  const sisa = inc - kebutuhan - keinginan - tabungan;
  const status = sisa < 0 ? 'DEFISIT' : pct(tabungan) >= 20 && pct(kebutuhan) <= 50 ? 'SEHAT' : 'PERLU_PENYESUAIAN';
  return { ideal, aktual: { kebutuhan: pct(kebutuhan), keinginan: pct(keinginan), tabungan: pct(tabungan) }, sisa, status };
}
/** Utang: estimasi lama pelunasan & total bunga (anuitas, bunga efektif per tahun). */
export function utang({ saldo, bungaPct = 12, cicilan, penghasilan = 0, maxBulan = 600 }) {
  const r = Math.max(0, bungaPct) / 100 / 12;
  let s = Math.max(0, saldo), bulan = 0, bunga = 0;
  if (cicilan <= s * r) return { lunas: false, bulan: null, totalBunga: null, minimal: Math.ceil(s * r) + 1, rasio: penghasilan ? (cicilan / penghasilan) * 100 : null };
  while (s > 0.5 && bulan < maxBulan) { const i = s * r; bunga += i; s = s + i - cicilan; bulan++; }
  return { lunas: s <= 0.5, bulan, tahun: bulan / 12, totalBunga: bunga, totalBayar: saldo + bunga, rasio: penghasilan ? (cicilan / penghasilan) * 100 : null };
}
