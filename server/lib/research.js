'use strict';
// Analisis psikometri untuk Piloting & Riset — data dari pegawai yang memberi persetujuan saja (BR consent).
const db = require('../db');
const params = require('./params');
const R = require('./rules');
const A = require('./analytics');
const S = require('./stats');

const ITEM_EXTREME = 40; // % jawaban ekstrem per butir yang dianggap efek lantai/atap

function researchRows(code, period) {
  const ins = db.get('SELECT * FROM instruments WHERE code=?', code);
  if (!ins) return null;
  const items = db.all('SELECT * FROM items WHERE instrument_id=? ORDER BY order_no', ins.id);
  // Pegawai yang menarik persetujuan dikecualikan.
  const ass = db.all(`SELECT a.id, a.user_id, a.period_code, a.submitted_at, u.gender, u.birth_date, u.join_date, u.ro_id FROM assessments a JOIN users u ON u.id=a.user_id
    WHERE a.instrument_id=? AND a.status='SUBMITTED' ${period ? 'AND a.period_code=?' : ''}
    AND NOT EXISTS (SELECT 1 FROM consents c WHERE c.user_id=u.id AND c.id=(SELECT max(id) FROM consents WHERE user_id=u.id) AND c.withdrawn_at IS NOT NULL)`, ...[ins.id, ...(period ? [period] : [])]);
  const ans = new Map();
  for (const r of db.all(`SELECT an.* FROM answers an JOIN assessments a ON a.id=an.assessment_id WHERE a.instrument_id=? AND a.status='SUBMITTED'`, ins.id)) {
    if (!ans.has(r.assessment_id)) ans.set(r.assessment_id, {});
    ans.get(r.assessment_id)[r.item_id] = r.value;
  }
  return { ins, items, rows: ass.map((a) => ({ ...a, answers: ans.get(a.id) || {} })) };
}

/** Ringkasan riset: reliabilitas per dimensi, analisis butir (+ floor/ceiling), cakupan demografi (tersupresi), kesiapan instrumen. */
function summary(code, period, { target } = {}) {
  const d = researchRows(code, period);
  if (!d) return null;
  const minN = params.num('anonymity_min_n');
  const periods = db.all("SELECT DISTINCT period_code p FROM assessments WHERE instrument_id=? AND status='SUBMITTED'", d.ins.id).map((r) => r.p).sort();
  // Reliabilitas dihitung per skala: subdimensi (bila instrumen memakainya) atau pilar.
  const scaleOf = (i) => i.facet || i.dimension;
  const scales = [...new Set(d.items.filter((i) => i.is_active).map(scaleOf))];
  const dims = scales.map((sc) => {
    const all = d.items.filter((i) => scaleOf(i) === sc && i.is_active);
    const dim = all[0].dimension; const pts = R.pointsOf(all[0].answer_type);
    // Butir baru yang belum pernah dijawab tidak ikut perhitungan reliabilitas (ditandai noData).
    const answered = (i) => d.rows.some((r) => r.answers[i.id] != null);
    const its = all.filter(answered); const fresh = all.filter((i) => !answered(i));
    const raw = d.rows.map((r) => its.map((i) => r.answers[i.id] ?? null));
    const matrix = d.rows.map((r) => its.map((i) => (r.answers[i.id] == null ? null : R.itemValue(i, r.answers[i.id], R.pointsOf(i.answer_type))))).filter((row) => row.every((v) => v != null));
    const enough = matrix.length >= minN; // < n minimal: statistik butir = jawaban individu → tidak ditampilkan
    const stats = enough ? S.itemAnalysis(matrix) : [];
    return { dimension: dim, scale: sc, label: R.FACETS[sc] ? `${R.FACETS[sc].label} (${sc})` : R.DIM_LABEL[sc] || sc, points: pts, n: matrix.length, k: its.length, alpha: enough ? S.r3(S.cronbachAlpha(matrix)) : null,
      items: its.map((i, j) => {
        const col = raw.map((r) => r[j]).filter((v) => v != null);
        const pct = (v) => (enough && col.length ? Math.round((col.filter((x) => x === v).length / col.length) * 1000) / 10 : null);
        return { code: i.code, text: i.text, indicator: i.indicator, reverse: !!i.reverse, redFlag: i.red_flag_threshold != null, mean: S.r3(stats[j]?.mean), sd: S.r3(stats[j]?.sd), citc: S.r3(stats[j]?.citc), alphaIfDeleted: S.r3(stats[j]?.alphaIfDeleted), floor: pct(1), ceiling: pct(R.pointsOf(i.answer_type)) };
      }).concat(fresh.map((i) => ({ code: i.code, text: i.text, indicator: i.indicator, reverse: !!i.reverse, redFlag: i.red_flag_threshold != null, noData: true }))) };
  });
  // Cakupan sampel per kelompok (disupresi bila < n minimal)
  const now = params.now();
  const groupCount = (fn) => { const m = {}; d.rows.forEach((r) => { const k = fn(r); m[k] = (m[k] || 0) + 1; }); return Object.entries(m).map(([k, v]) => ({ group: k, n: v >= minN ? v : null })); };
  const coverage = {
    gender: groupCount((r) => (r.gender === 'P' ? 'Perempuan' : r.gender === 'L' ? 'Laki-laki' : '-')),
    age: groupCount((r) => A.band(A.AGE_BANDS, A.yearsSince(r.birth_date, now))),
    tenure: groupCount((r) => A.band(A.TENURE_BANDS, A.yearsSince(r.join_date, now))),
    region: groupCount((r) => (r.ro_id === 'KP' ? 'Kantor Pusat' : String(r.ro_id || '').startsWith('RAO') ? 'RAO' : 'Regional Office')),
  };
  const k = d.items.filter((i) => i.is_active).length;
  const tgt = target || Math.max(100, k * 5);
  // Kualitas butir, dua tingkat:
  //  PRIORITAS — r item-total < 0,30 atau α naik ≥ 0,01 bila butir dihapus (butir melemahkan skala).
  //  PANTAU    — > 40% responden di jawaban terendah/tertinggi (efek lantai/atap pada skala 4–5 poin).
  for (const x of dims) for (const i of x.items) {
    if (i.noData) continue;
    const iss = [];
    if (i.citc != null && i.citc < 0.3) iss.push({ code: 'CITC', label: 'r item-total < 0,30', severity: 'PRIORITAS' });
    if (i.alphaIfDeleted != null && x.alpha != null && i.alphaIfDeleted - x.alpha >= 0.01) iss.push({ code: 'ALPHA', label: 'α naik bila dihapus', severity: 'PRIORITAS' });
    if (i.floor != null && i.floor > ITEM_EXTREME) iss.push({ code: 'FLOOR', label: `lantai ${String(i.floor).replace('.', ',')}%`, severity: 'PANTAU' });
    if (i.ceiling != null && i.ceiling > ITEM_EXTREME) iss.push({ code: 'CEILING', label: `atap ${String(i.ceiling).replace('.', ',')}%`, severity: 'PANTAU' });
    i.issues = iss; i.severity = iss.some((z) => z.severity === 'PRIORITAS') ? 'PRIORITAS' : iss.length ? 'PANTAU' : null;
  }
  const flagged = dims.flatMap((x) => x.items.filter((i) => i.severity).map((i) => ({ ...i, dimension: x.dimension, scale: x.scale, scaleLabel: x.label })));
  const alphas = dims.filter((x) => x.alpha != null);
  const readiness = [
    { key: 'items', label: 'Butir per (sub)dimensi cukup (≥ 3)', ok: dims.every((x) => x.k >= 3), detail: dims.map((x) => `${x.scale} ${x.k}`).join(' · ') },
    { key: 'sample', label: `Ukuran sampel mencapai target (${tgt})`, ok: d.rows.length >= tgt, detail: `${d.rows.length} dari ${tgt} responden (${Math.min(100, Math.round((d.rows.length / tgt) * 100))}%)`, progress: Math.min(100, Math.round((d.rows.length / tgt) * 100)) },
    { key: 'alpha', label: 'Reliabilitas setiap (sub)dimensi α ≥ 0,70', ok: alphas.length === dims.length && alphas.every((x) => x.alpha >= 0.7), detail: dims.map((x) => `${x.scale} ${x.alpha ?? '-'}`).join(' · ') },
    { key: 'items-quality', label: 'Tidak ada butir prioritas revisi (r < 0,30 atau α naik bila dihapus)', ok: !flagged.some((i) => i.severity === 'PRIORITAS'), detail: flagged.length ? `${flagged.filter((i) => i.severity === 'PRIORITAS').length} prioritas · ${flagged.filter((i) => i.severity === 'PANTAU').length} dipantau` : 'Semua butir memenuhi' },
    { key: 'coverage', label: 'Cakupan kelompok merata (semua kelompok ≥ n minimal)', ok: Object.values(coverage).every((g) => g.every((x) => x.n != null)), detail: 'Lihat tabel cakupan sampel' },
    { key: 'final', label: 'Instrumen dikunci FINAL setelah expert judgement', ok: d.ins.status === 'FINAL', detail: `Status saat ini ${d.ins.status}` },
  ];
  return { instrument: { code: d.ins.code, name: d.ins.name, version: d.ins.version, status: d.ins.status }, periods, n: d.rows.length, target: tgt, minN, dims, coverage, flagged, readiness };
}

module.exports = { researchRows, summary };
