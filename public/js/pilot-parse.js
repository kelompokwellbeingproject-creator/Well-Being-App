// Pembaca workbook "Wellbeing Assessment – Data Dashboard & Hasil Uji Psikometri" (hasil piloting).
// Dipakai di peramban (unggah CTR) dan skrip build (seed). Data individu (sheet Data_Responden) HANYA
// diolah menjadi agregat di sini; yang dikirim ke server/disimpan hanyalah agregat dengan n ≥ minN.
export const PILOT_SCHEMA = 'BRIVANA-PILOT v1';
const FACET_SRC = { EH: 'EH', PB: 'PB', FS: 'FS', PH: 'PH', SC: 'SC', PS: 'PS', WD_Demands: 'WDD', WD_Resources: 'WDR', WD: 'WD' };
export const FACET_INFO = {
  EH: ['SOUL', 'Emotional Health', 'Kesehatan emosi'], PB: ['SOUL', 'Personal Burnout', 'Bebas burnout'],
  FS: ['FINANCIAL', 'Financial Security', 'Keamanan finansial'], PH: ['PHYSIC', 'Physical Health', 'Kesehatan fisik'],
  SC: ['SOCIAL', 'Social Connection', 'Keterhubungan sosial'], PS: ['SOCIAL', 'Psychological Safety', 'Rasa aman psikologis'],
  WDD: ['CONTEXT', 'Work Demands', 'Tuntutan kerja terkelola'], WDR: ['CONTEXT', 'Work Resources', 'Sumber daya kerja'],
};
const PILLARS = ['PHYSIC', 'SOUL', 'SOCIAL', 'FINANCIAL'];
const GROUP_VARS = ['Tipe Unit Kerja', 'Level Jabatan', 'Generasi', 'Kelompok Usia', 'Masa Kerja', 'Jenis Kelamin', 'Status Pernikahan', 'Kelompok Tanggungan'];
const num = (v) => { if (v === '' || v == null) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
const r3 = (v) => (v == null ? null : Math.round(v * 1000) / 1000);
const to100 = (m) => ((m - 1) / 3) * 100;
const catOf = (mean) => (mean >= 3 - 1e-9 ? 'BAIK' : mean >= 2 - 1e-9 ? 'PENGUATAN' : 'DUKUNGAN');

function table(sheet, headerMatch) {
  if (!sheet) return [];
  const hi = sheet.rows.findIndex((r) => r.some((c) => String(c).trim() === headerMatch));
  if (hi < 0) return [];
  const head = sheet.rows[hi].map((c) => String(c).trim());
  const out = [];
  for (const r of sheet.rows.slice(hi + 1)) {
    if (!r.some((c) => String(c).trim() !== '')) break;
    out.push(Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
  }
  return out;
}

/** sheets: [{name, rows}] dari readXlsx. Mengembalikan dataset agregat. */
export function parsePilotWorkbook(sheets, { minN = 5, title } = {}) {
  const S = Object.fromEntries(sheets.map((s) => [s.name.trim(), s]));
  const need = ['Kamus_Item', 'Kamus_Dimensi', 'Data_Responden'];
  const miss = need.filter((n) => !S[n]);
  if (miss.length) throw new Error(`Sheet wajib tidak ditemukan: ${miss.join(', ')}. Gunakan format workbook "Data Dashboard & Hasil Uji Psikometri".`);

  // ---------- Kamus ----------
  const facets = table(S.Kamus_Dimensi, 'Kode skor').map((r) => {
    const code = FACET_SRC[String(r['Kode skor']).trim()]; if (!code || !FACET_INFO[code]) return null;
    return { code, src: String(r['Kode skor']).trim(), pillar: FACET_INFO[code][0], name: FACET_INFO[code][1], label: FACET_INFO[code][2],
      items: String(r.Item || '').split(',').map((x) => x.trim()).filter(Boolean), direction: String(r.Arah || '') };
  }).filter(Boolean);
  if (!facets.length) throw new Error('Kamus_Dimensi tidak berisi dimensi yang dikenali (EH, PB, FS, PH, SC, PS, WD_Demands, WD_Resources).');

  const uji = Object.fromEntries(table(S.Uji_Item, 'Kode').map((r) => [String(r.Kode).trim(), r]));
  const loadings = Object.fromEntries(table(S.Uji_CFA, 'Kode').map((r) => [String(r.Kode).trim(), num(r['Loading CFA (model skoring)'])]));
  const dist = {};
  for (const r of table(S.Distribusi_Item, 'Kode')) { const k = String(r.Kode).trim(); (dist[k] ||= [0, 0, 0, 0])[Number(r.Skor) - 1] = num(r['%']) ?? 0; }
  const items = table(S.Kamus_Item, 'Kode').filter((r) => String(r.Kode).trim()).map((r) => {
    const code = String(r.Kode).trim(); const u = uji[code] || {};
    const sc = FACET_SRC[String(r['Dimensi skoring']).trim()] || null;
    return { code, text: String(r.Pernyataan || '').trim().slice(0, 400), design: String(r['Dimensi desain'] || '').trim(), facet: sc && FACET_INFO[sc] ? sc : null,
      pillar: sc && FACET_INFO[sc] ? FACET_INFO[sc][0] : null, scale: /frekuensi/i.test(r['Skala jawaban']) ? 'FREQ4' : 'AGREE4',
      reverse: /^ya/i.test(String(r['Item negatif (dibalik)'])), used: /^ya/i.test(String(r['Dipakai di skoring'])),
      mean: r3(num(u.Mean)), sd: r3(num(u.SD)), citc: r3(num(u['r item-total terkoreksi'])), alphaIfDeleted: r3(num(u['Alpha jika item dihapus'])),
      loading: r3(loadings[code] ?? num(u['Loading CFA (model skoring)'])), rec: String(u.Rekomendasi || '').trim().slice(0, 200) || null, dist: dist[code] || null };
  });

  // ---------- Agregasi dari data responden (tidak ada baris individu yang dikembalikan) ----------
  const dr = S.Data_Responden; const head = dr.rows[0].map((c) => String(c).trim());
  const col = (name) => head.indexOf(name);
  const fcols = facets.map((f) => ({ ...f, mean: col(`${f.src} (1-4)`), cat: col(`${f.src} Kategori`) })).filter((f) => f.mean >= 0);
  const people = [];
  for (const row of dr.rows.slice(1)) {
    if (!row.some((c) => String(c).trim() !== '')) continue;
    const fm = {};
    for (const f of fcols) { const m = num(row[f.mean]); if (m != null) fm[f.code] = m; }
    if (!Object.keys(fm).length) continue;
    const pm = {};
    for (const p of PILLARS) { const xs = fcols.filter((f) => f.pillar === p && fm[f.code] != null).map((f) => fm[f.code]); if (xs.length) pm[p] = xs.reduce((a, b) => a + b, 0) / xs.length; }
    const pv = Object.values(pm);
    const attrs = Object.fromEntries(GROUP_VARS.map((v) => [v, col(v) >= 0 ? String(row[col(v)] || '').trim() || 'Tidak diisi' : null]));
    people.push({ fm, pm, idx: pv.length ? pv.reduce((a, b) => a + b, 0) / pv.length : null, attrs, unit: String(row[col('Unit Kerja (dirapikan)')] ?? '').trim(),
      perhatian: fcols.filter((f) => fm[f.code] != null && catOf(fm[f.code]) === 'DUKUNGAN').length, cukupUp: fcols.filter((f) => fm[f.code] != null && catOf(fm[f.code]) !== 'BAIK').length,
      short: /^ya/i.test(String(row[col('Flag Pengisian < 3 menit')] ?? '')), straight: /^ya/i.test(String(row[col('Flag Straightlining')] ?? '')) });
  }
  if (people.length < minN) throw new Error(`Data responden kurang dari ${minN} orang.`);

  const sd = (xs) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1)); };
  const agg = (ps) => {
    const block = (key, get) => {
      const xs = ps.map(get).filter((v) => v != null); if (!xs.length) return null;
      const c = { BAIK: 0, PENGUATAN: 0, DUKUNGAN: 0 }; xs.forEach((m) => c[catOf(m)]++);
      const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
      return { mean: r3(mean), sd: r3(sd(xs)), score: r1(to100(mean)), pct: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, r1((v / xs.length) * 100)])) };
    };
    const fac = {}; for (const f of fcols) { const b = block(f.code, (p) => p.fm[f.code]); if (b) fac[f.code] = b; }
    const pil = {}; for (const p of PILLARS) { const b = block(p, (x) => x.pm[p]); if (b) pil[p] = b; }
    const idx = ps.map((p) => p.idx).filter((v) => v != null);
    return { n: ps.length, facets: fac, pillars: pil, index: idx.length ? r1(to100(idx.reduce((a, b) => a + b, 0) / idx.length)) : null,
      noPerhatianPct: r1((ps.filter((p) => p.perhatian === 0).length / ps.length) * 100), allBaikPct: r1((ps.filter((p) => p.cukupUp === 0).length / ps.length) * 100) };
  };
  // Supresi: kelompok < minN dibuang; bila tepat satu kelompok dalam satu variabel tersupresi, kelompok terkecil berikutnya ikut disembunyikan (supresi komplementer).
  const groupBy = (keyFn) => {
    const m = new Map(); for (const p of people) { const k = keyFn(p); if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(p); }
    let rows = [...m.entries()].map(([k, ps]) => ({ key: k, ps }));
    const small = rows.filter((r) => r.ps.length < minN);
    if (small.length === 1) { const next = rows.filter((r) => r.ps.length >= minN).sort((a, b) => a.ps.length - b.ps.length)[0]; if (next) small.push(next); }
    const hidden = new Set(small.map((r) => r.key));
    rows = rows.filter((r) => !hidden.has(r.key));
    return { rows, hidden: hidden.size };
  };
  const groups = [];
  for (const v of GROUP_VARS) {
    if (!people.some((p) => p.attrs[v])) continue;
    const g = groupBy((p) => p.attrs[v]);
    groups.push({ variable: v, hidden: g.hidden, rows: g.rows.map((r) => ({ group: r.key, ...agg(r.ps) })).sort((a, b) => b.n - a.n) });
  }
  const typeOfUnit = new Map(people.map((p) => [p.unit, p.attrs['Tipe Unit Kerja']]));
  const ug = groupBy((p) => p.unit || null);
  const units = ug.rows.map((r) => ({ name: r.key, type: typeOfUnit.get(r.key) || '-', ...agg(r.ps) })).sort((a, b) => b.n - a.n);

  // KPI yang disarankan hasil uji: jumlah dimensi Perlu Perhatian per pegawai (disajikan sebagai sebaran %, bukan individu)
  const bucket = (k) => r1((people.filter((p) => (k === 2 ? p.perhatian >= 2 : p.perhatian === k)).length / people.length) * 100);
  const bucketC = (k) => r1((people.filter((p) => (k === 3 ? p.cukupUp >= 3 : p.cukupUp === k)).length / people.length) * 100);

  // ---------- Uji psikometri ----------
  const reliability = table(S.Uji_Reliabilitas, 'Dimensi').map((r) => ({ facet: FACET_SRC[String(r.Dimensi).trim()] || String(r.Dimensi).trim(), version: String(r.Versi || ''), k: num(r['Jumlah item']),
    alpha: r3(num(r['Cronbach alpha'])), alphaOrdinal: r3(num(r['Alpha ordinal (polikorik)'])), ave: r3(num(r.AVE)), omega: r3(num(r['Omega (CFA)'])) })).filter((r) => r.alpha != null);
  const cfa = table(S.Uji_CFA, 'Model').map((r) => ({ model: String(r.Model).slice(0, 80), chi2df: r3(num(r['Chi2/df'])), cfi: r3(num(r.CFI)), tli: r3(num(r.TLI)), rmsea: r3(num(r.RMSEA)), srmr: r3(num(r.SRMR)), bic: r1(num(r.BIC)) })).filter((r) => r.cfi != null && r.srmr != null && r.bic != null);
  const diffs = table(S.Uji_Beda_Kelompok, 'Variabel').map((r) => ({ variable: String(r.Variabel), facet: FACET_SRC[String(r.Dimensi).trim()] || String(r.Dimensi), test: String(r.Uji || ''),
    pHolm: r3(num(r['p (Holm)'])), effect: r3(num(r['Effect size'])), size: String(r['Besar efek'] || ''), signif: /^ya/i.test(String(r['Signifikan (Holm < .05)'])), means: String(r['Rata-rata per kelompok (1-4)'] || '').slice(0, 200) }));
  const conclusion = [];
  for (const r of S.Kesimpulan?.rows.slice(1) || []) {
    const t = String(r[0] || '').trim(); if (!t) continue;
    if (t.startsWith('■')) conclusion.push({ title: t.replace(/^■\s*/, ''), points: [] });
    else if (conclusion.length) conclusion[conclusion.length - 1].points.push(t.slice(0, 600));
  }
  const firstLine = (S.Panduan?.rows || []).map((r) => String(r[0] || '')).find((t) => /responden/i.test(t)) || '';
  const period = /\(data piloting ([^)]+)\)/i.exec(firstLine)?.[1] || '';

  return {
    schema: PILOT_SCHEMA, title: title || `Hasil Piloting Wellbeing Assessment${period ? ' — ' + period.replace(/^data piloting\s*/i, '') : ''}`, periodLabel: period, minN,
    n: people.length, scale: { points: 4, baik: 66.7, penguatan: 33.3, note: 'Kategori hipotetik (Azwar; μ=2,5, σ=0,5): Baik ≥ 3,00 · Cukup 2,00–2,99 · Perlu Perhatian < 2,00' },
    facets: facets.map(({ code, src, pillar, name, label, items: it, direction }) => ({ code, src, pillar, name, label, items: it, direction })),
    items, overall: agg(people), groups, units, unitsHidden: ug.hidden,
    kpi: { perhatian: { k0: bucket(0), k1: bucket(1), k2: bucket(2) }, belumBaik: { k0: bucketC(0), k1: bucketC(1), k2: bucketC(2), k3: bucketC(3) } },
    quality: { short: people.filter((p) => p.short).length, straight: people.filter((p) => p.straight).length },
    reliability, cfa, diffs, conclusion,
  };
}
