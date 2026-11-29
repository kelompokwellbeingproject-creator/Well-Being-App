'use strict';
// Statistik psikometri untuk Mode Piloting/Riset (uji reliabilitas instrumen).
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const variance = (a) => { const m = mean(a); return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1); };
function corr(a, b) {
  const ma = mean(a), mb = mean(b);
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return da && db ? num / Math.sqrt(da * db) : 0;
}
/** Cronbach's alpha. matrix: baris = responden, kolom = item (sudah di-reverse). */
function cronbachAlpha(matrix) {
  const k = matrix[0]?.length || 0;
  if (k < 2 || matrix.length < 3) return null;
  const itemVars = [...Array(k)].map((_, j) => variance(matrix.map((r) => r[j])));
  const totalVar = variance(matrix.map((r) => r.reduce((s, x) => s + x, 0)));
  if (!totalVar) return null;
  return (k / (k - 1)) * (1 - itemVars.reduce((s, x) => s + x, 0) / totalVar);
}
/** Statistik per item: mean, SD, korelasi item-total terkoreksi, alpha jika item dihapus. */
function itemAnalysis(matrix) {
  const k = matrix[0]?.length || 0;
  return [...Array(k)].map((_, j) => {
    const col = matrix.map((r) => r[j]);
    const rest = matrix.map((r) => r.reduce((s, x, i) => (i === j ? s : s + x), 0));
    const without = matrix.map((r) => r.filter((_, i) => i !== j));
    return { mean: mean(col), sd: Math.sqrt(variance(col)), citc: corr(col, rest), alphaIfDeleted: k > 2 ? cronbachAlpha(without) : null };
  });
}
const r3 = (x) => (x == null || Number.isNaN(x) ? null : Math.round(x * 1000) / 1000);
module.exports = { mean, variance, corr, cronbachAlpha, itemAnalysis, r3 };
