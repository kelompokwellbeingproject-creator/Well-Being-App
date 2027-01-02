// Dataset hasil piloting (agregat saja). Workbook diolah di peramban; server HANYA menerima agregat,
// memvalidasi ulang seluruh struktur (whitelist field, angka berhingga dalam rentang, teks dibatasi)
// dan menegakkan kembali n ≥ anonymity_min_n + supresi komplementer — jangan percaya klien.
const R = require('./rules');

const SCHEMA = 'BRIVANA-PILOT v1';
const PILLARS = ['PHYSIC', 'SOUL', 'SOCIAL', 'FINANCIAL'];
const CATS = ['BAIK', 'PENGUATAN', 'DUKUNGAN'];
const LIMITS = { items: 80, groups: 12, groupRows: 30, units: 400, reliability: 40, cfa: 20, diffs: 200, conclusion: 20, points: 20 };

class PilotError extends Error {}
const fail = (m) => { throw new PilotError(m); };
const str = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const num = (v, min = -1e6, max = 1e6) => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 1000) / 1000 : null; };
const int = (v, min, max) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };
const arr = (v, max, what) => { if (v == null) return []; if (!Array.isArray(v)) fail(`Bagian ${what} tidak valid.`); if (v.length > max) fail(`Bagian ${what} melebihi ${max} baris.`); return v; };

function stat(s) {
  if (!s || typeof s !== 'object') return null;
  const pct = Object.fromEntries(CATS.map((c) => [c, num(s.pct?.[c], 0, 100) ?? 0]));
  const score = num(s.score, 0, 100); if (score == null) return null;
  return { mean: num(s.mean, 1, 5), sd: num(s.sd, 0, 5), score, pct };
}
function profile(p, minN) {
  const n = int(p?.n, 0, 1e6); if (n == null) fail('Jumlah responden (n) tidak valid.');
  if (n < minN) return null;
  const facets = {}; for (const f of R.FACET_CODES) { const s = stat(p.facets?.[f]); if (s) facets[f] = s; }
  const pillars = {}; for (const k of PILLARS) { const s = stat(p.pillars?.[k]); if (s) pillars[k] = s; }
  return { n, facets, pillars, index: num(p.index, 0, 100), noPerhatianPct: num(p.noPerhatianPct, 0, 100), allBaikPct: num(p.allBaikPct, 0, 100) };
}
/** Buang baris n < minN; bila tepat satu kelompok tersisa tersembunyi dapat dihitung balik (selisih dari total), sembunyikan baris terkecil berikutnya. */
function suppress(rows, minN, total) {
  const shown = rows.filter((r) => r.n >= minN).sort((a, b) => b.n - a.n);
  let hidden = rows.length - shown.length;
  const hiddenN = total != null ? total - shown.reduce((a, r) => a + r.n, 0) : null;
  if (shown.length > 1 && (hidden === 1 || (hiddenN != null && hiddenN > 0 && hiddenN < minN))) { shown.pop(); hidden += 1; }
  return { shown, hidden };
}

/** @returns {object} dataset bersih siap disimpan */
function sanitize(body, minN) {
  if (!body || typeof body !== 'object') fail('Data piloting kosong.');
  if (body.schema !== SCHEMA) fail(`Format data tidak dikenal (harus ${SCHEMA}). Muat ulang halaman lalu unggah ulang workbook.`);
  const title = str(body.title, 120); if (!title) fail('Judul dataset wajib diisi.');
  const overall = profile(body.overall, minN); if (!overall) fail(`Jumlah responden kurang dari ${minN} — dataset tidak dapat disimpan.`);
  const n = overall.n;
  const facetInfo = arr(body.facets, 12, 'subdimensi').map((f) => ({ code: str(f.code, 6).toUpperCase(), src: str(f.src, 20), pillar: str(f.pillar, 12), name: str(f.name, 60), label: str(f.label, 60), items: arr(f.items, 20, 'butir subdimensi').map((x) => str(x, 12)), direction: str(f.direction, 80) }))
    .filter((f) => R.FACETS[f.code] && R.FACETS[f.code].pillar === f.pillar);
  if (!facetInfo.length) fail('Data subdimensi tidak ditemukan.');
  const items = arr(body.items, LIMITS.items, 'butir').map((it) => {
    const dist = arr(it.dist, 5, 'sebaran jawaban').map((v) => num(v, 0, 100) ?? 0);
    return { code: str(it.code, 12), text: str(it.text, 400), design: str(it.design, 20), facet: R.FACETS[it.facet] ? it.facet : null, pillar: [...PILLARS, 'CONTEXT'].includes(it.pillar) ? it.pillar : null,
      scale: ['AGREE4', 'FREQ4', 'LIKERT5'].includes(it.scale) ? it.scale : 'AGREE4', reverse: !!it.reverse, used: !!it.used, mean: num(it.mean, 1, 5), sd: num(it.sd, 0, 5), citc: num(it.citc, -1, 1),
      alphaIfDeleted: num(it.alphaIfDeleted, -1, 1), loading: num(it.loading, -2, 2), rec: str(it.rec, 160), dist };
  }).filter((it) => it.code);
  const groups = arr(body.groups, LIMITS.groups, 'kelompok').map((g) => {
    const rows = arr(g.rows, LIMITS.groupRows, 'baris kelompok').map((r) => ({ group: str(r.group, 60), p: profile(r, 0) })).filter((r) => r.group).map((r) => ({ group: r.group, ...r.p }));
    const { shown, hidden } = suppress(rows, minN, n);
    return { variable: str(g.variable, 60), hidden: Math.max(hidden, int(g.hidden, 0, 1000) ?? 0), rows: shown };
  }).filter((g) => g.variable && g.rows.length);
  const unitRows = arr(body.units, LIMITS.units, 'unit').map((u) => ({ name: str(u.name, 80), type: str(u.type, 60) || '-', p: profile(u, 0) })).filter((u) => u.name).map((u) => ({ name: u.name, type: u.type, ...u.p }));
  const us = suppress(unitRows, minN, n); // sisa (total − unit tampil) tidak boleh 1 s.d. n minimal − 1 orang
  const pctObj = (o, keys) => Object.fromEntries(keys.map((k) => [k, num(o?.[k], 0, 100) ?? 0]));
  return {
    schema: SCHEMA, title, periodLabel: str(body.periodLabel, 40), minN, n,
    scale: { points: int(body.scale?.points, 2, 7) || 4, baik: num(body.scale?.baik, 0, 100) ?? 66.7, penguatan: num(body.scale?.penguatan, 0, 100) ?? 33.3, note: str(body.scale?.note, 300) },
    facets: facetInfo, items, overall, groups, units: us.shown,
    unitsHidden: (int(body.unitsHidden, 0, 1e6) ?? 0) + unitRows.filter((u) => !us.shown.includes(u)).reduce((a, u) => a + u.n, 0),
    kpi: { perhatian: pctObj(body.kpi?.perhatian, ['k0', 'k1', 'k2']), belumBaik: pctObj(body.kpi?.belumBaik, ['k0', 'k1', 'k2', 'k3']) },
    quality: { short: int(body.quality?.short, 0, 1e6) ?? 0, straight: int(body.quality?.straight, 0, 1e6) ?? 0 },
    reliability: arr(body.reliability, LIMITS.reliability, 'reliabilitas').map((r) => ({ facet: str(r.facet, 20), version: str(r.version, 60), k: int(r.k, 0, 100), alpha: num(r.alpha, -1, 1), alphaOrdinal: num(r.alphaOrdinal, -1, 1), ave: num(r.ave, 0, 1), omega: num(r.omega, -1, 1) })),
    cfa: arr(body.cfa, LIMITS.cfa, 'CFA').map((r) => ({ model: str(r.model, 80), chi2df: num(r.chi2df, 0, 1e4), cfi: num(r.cfi, 0, 1), tli: num(r.tli, -1, 2), rmsea: num(r.rmsea, 0, 1), srmr: num(r.srmr, 0, 1), bic: num(r.bic, -1e7, 1e7) })),
    diffs: arr(body.diffs, LIMITS.diffs, 'uji beda').map((r) => ({ variable: str(r.variable, 60), facet: str(r.facet, 20), test: str(r.test, 40), pHolm: num(r.pHolm, 0, 1), effect: num(r.effect, -10, 10), size: str(r.size, 30), signif: !!r.signif, means: str(r.means, 300) })),
    conclusion: arr(body.conclusion, LIMITS.conclusion, 'kesimpulan').map((c) => ({ title: str(c.title, 120), points: arr(c.points, LIMITS.points, 'poin kesimpulan').map((p) => str(p, 600)).filter(Boolean) })).filter((c) => c.title),
  };
}

/** Ringkasan nasional dataset piloting terbaru (agregat, sebagai baseline laporan & monitoring). */
function latestSummary() {
  const db = require('../db');
  const r = db.get('SELECT id, title, period_label, n, data FROM pilot_datasets WHERE is_active=1 ORDER BY created_at DESC, id DESC LIMIT 1');
  if (!r) return null;
  let d; try { d = JSON.parse(r.data); } catch { return null; }
  const o = d.overall || {};
  const sc = (x) => Object.fromEntries(Object.entries(x || {}).map(([k, v]) => [k, v?.score ?? null]));
  return { id: r.id, title: r.title, periodLabel: r.period_label, n: r.n, index: o.index ?? null, pillars: sc(o.pillars), facets: sc(o.facets), noPerhatianPct: d.kpi?.perhatian?.k0 ?? null };
}

/** Muat dataset dan tegakkan ulang ambang anonimitas yang berlaku saat ini. @returns {{row, data}|{error, status}} */
function loadDataset(id, minN) {
  const db = require('../db');
  const row = db.get('SELECT * FROM pilot_datasets WHERE id=?', id); if (!row) return { error: 'Dataset tidak ditemukan.', status: 404 };
  let data; try { data = JSON.parse(row.data); } catch { return { error: 'Dataset rusak.', status: 422 }; }
  if (minN > (data.minN || 0)) { try { data = sanitize({ ...data }, minN); } catch { return { error: `Dataset tidak memenuhi ambang anonimitas ${minN}.`, status: 422 }; } }
  return { row, data };
}
const listDatasets = () => require('../db').all('SELECT id, title, period_label periodLabel, n FROM pilot_datasets ORDER BY created_at DESC, id DESC');

module.exports = { SCHEMA, sanitize, PilotError, suppress, latestSummary, loadDataset, listDatasets };
