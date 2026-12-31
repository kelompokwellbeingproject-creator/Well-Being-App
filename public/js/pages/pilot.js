// Dashboard Hasil Piloting (CTR) — desain "dashboard bercerita" yang sama dengan Dashboard HC,
// bersumber dari dataset AGREGAT hasil uji instrumen (bukan data individu). Unggah workbook di tab Lab.
import { api, html, $, on, chart, toast, DIM, DIMS, fmtNum, fmtDate, empty, saveFile } from '../core.js';
import { icon } from '../art.js';
import { writeXlsx } from '../xlsx.js';
import { CATL, CATC, f1, txt, tsv, csv, tools, heatmap, heatRows, heatCols, facetRows, ASPECT_FACETS, CONTEXT, aspectOf, sourceSelect } from './dash.js';

const CTX = { label: 'Konteks Kerja', happy: 'Konteks Kerja', color: '#64748B' };
const DX = (k) => DIM[k] || CTX;
const SCALE_LABEL = { AGREE4: ['STS', 'TS', 'S', 'SS'], FREQ4: ['Tidak pernah', 'Pernah', 'Sering', 'Selalu'], LIKERT5: ['1', '2', '3', '4', '5'] };
const SEQ = ['#C9DDF3', '#8DB8E6', '#3F86CF', '#0B4F94', '#082F5A'];
// Kuadran unit: Y = indeks profil, X = subdimensi konteks/pilihan. Huruf 1 = indeks (T/R), huruf 2 = sumbu X (T/R).
const QUAD = {
  TT: ['Praktik baik', 'Indeks & kondisi kerja baik — pelajari dan tularkan.', '#1E8E5A'],
  TR: ['Tangguh di bawah tekanan', 'Indeks baik namun kondisi kerja kurang — jaga sebelum menurun.', '#0A7BD8'],
  RT: ['Cari faktor lain', 'Kondisi kerja baik namun indeks rendah — telusuri aspek pribadi/finansial.', '#E0701E'],
  RR: ['Prioritas intervensi', 'Indeks & kondisi kerja rendah — prioritaskan dukungan.', '#C93C3C'],
};
const catOf = (v, c) => (v == null ? null : v >= c.baik ? 'BAIK' : v >= c.penguatan ? 'PENGUATAN' : 'DUKUNGAN');
const shortName = (s) => s.replace(/^(Bo|BO|KC|KCP|Kc|Kcp)\s+/i, '');

/** Narasi otomatis dari dataset piloting. */
export function pilotFacts(d, facetName, quadRows = []) {
  const o = d.overall; const out = [];
  out.push(['chart', html`Piloting <b>${d.periodLabel || d.title}</b> diikuti <b>${fmtNum(d.n, 0)}</b> pegawai. Indeks profil wellbeing <b>${f1(o.index)}</b>; <b>${f1(d.kpi.perhatian.k0)}%</b> pegawai tidak memiliki satu pun dimensi Perlu Perhatian dan <b>${f1(o.allBaikPct)}%</b> Baik di semua dimensi.`]);
  const fs = Object.entries(o.facets).filter(([k]) => !['WDD', 'WDR'].includes(k));
  if (fs.length) {
    const hi = [...fs].sort((a, b) => b[1].score - a[1].score)[0]; const lo = [...fs].sort((a, b) => a[1].score - b[1].score)[0];
    const sup = [...fs].sort((a, b) => b[1].pct.DUKUNGAN + b[1].pct.PENGUATAN - (a[1].pct.DUKUNGAN + a[1].pct.PENGUATAN))[0];
    out.push(['sparkle', html`Kekuatan utama: <b>${facetName(hi[0])}</b> (${f1(hi[1].score)}). Paling perlu perhatian: <b>${facetName(lo[0])}</b> (${f1(lo[1].score)}) — <b>${f1(sup[1].pct.PENGUATAN + sup[1].pct.DUKUNGAN)}%</b> pegawai belum Baik di ${facetName(sup[0])}.`]);
  }
  const wdd = o.facets.WDD; const wdr = o.facets.WDR;
  if (wdd) out.push(['briefcase', html`Konteks kerja: <b>${facetName('WDD')}</b> hanya <b>${f1(wdd.score)}</b> (${f1(wdd.pct.BAIK)}% Baik)${wdr ? html`, sementara <b>${facetName('WDR')}</b> kuat di <b>${f1(wdr.score)}</b>` : ''} — beban kerja adalah sinyal organisasi yang paling jelas dari piloting ini.`]);
  const prio = quadRows.filter((r) => r.quad === 'RR');
  if (prio.length) out.push(['shield', html`<b>${prio.length} unit</b> berada di kuadran <b style="color:${QUAD.RR[2]}">Prioritas intervensi</b>: ${prio.slice(0, 3).map((r) => r.name).join(', ')}${prio.length > 3 ? ', dll' : ''}.`]);
  const sig = d.diffs.filter((x) => x.signif);
  if (sig.length) { const top = [...sig].sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))[0]; out.push(['users', html`<b>${sig.length}</b> perbedaan kelompok signifikan (Holm). Terbesar: <b>${top.variable}</b> pada ${facetName(top.facet) || top.facet} (efek ${top.size}; ${top.means}).`]); }
  else if (d.diffs.length) out.push(['users', html`Tidak ada perbedaan antar-kelompok demografis yang signifikan setelah koreksi Holm — kondisi relatif merata.`]);
  const verdict = d.conclusion[0]?.points?.[0];
  if (verdict) out.push(['flask', html`Putusan psikometri: ${verdict}`]);
  return out;
}

/**
 * Dashboard hasil piloting.
 * opts.embed = tampil di Dashboard HC/RO (pilihan "Sumber data"): tanpa kartu butir & psikometri (tetap ada di Instrumen & Riset).
 * opts.role = 'ro' → endpoint agregat khusus Admin RO (tanpa analisis psikometri).
 */
export async function pilotDash(view, params, query, opts = {}) {
  const ro = opts.role === 'ro'; const full = !opts.embed;
  const API = ro ? '/api/analytics/pilots' : '/api/admin/lab/pilots';
  const home = ro ? '#/ro/dashboard' : '#/ctr/dashboard';
  const meta = await api.get(API);
  if (!meta.datasets.length) { view.innerHTML = html`<div class="card">${opts.embed ? html`<div class="row gap wrap mb"><span class="spacer"></span>${sourceSelect([], null)}</div>` : ''}${empty(ro ? 'Belum ada hasil piloting yang dipublikasikan CTR.' : 'Belum ada dataset hasil piloting. Unggah workbook di menu Instrumen & Riset → Hasil Piloting.')}${ro ? '' : html`<div class="center"><button type="button" class="btn primary" data-uppilot>${icon('download', 16)} Unggah hasil piloting</button></div>`}</div>`;
    on(view, 'click', '[data-uppilot]', async () => (await import('./lab.js')).pilotUploadModal(meta.minN ?? 5));
    on(view, 'change', '[data-src]', (e, s) => { if (s.value === 'sys') location.hash = home; }); return; }
  const id = meta.datasets.some((x) => x.id === Number(query.id)) ? Number(query.id) : meta.datasets[0].id;
  const r = await api.get(`${API}/${id}`);
  const d = r.data; const c = { baik: d.scale.baik, penguatan: d.scale.penguatan };
  const FN = Object.fromEntries(d.facets.map((x) => [x.code, x]));
  const facetName = (k) => FN[k]?.label || DIM[k]?.happy || k;
  const facetKeys = Object.values(ASPECT_FACETS).flat().filter((k) => FN[k] && d.overall.facets[k]);
  const metricOpts = [['index', 'Indeks profil'], ...DIMS.map((k) => [`P:${k}`, DIM[k].happy]), ...facetKeys.map((k) => [`F:${k}`, `${facetName(k)} (${k})`])];
  // Pilihan metrik dikelompokkan per aspek: aspek lalu rinciannya.
  const metricSelect = (name, val, withIndex = true) => html`<select data-f="${name}" aria-label="Pilih metrik" style="width:auto">${withIndex ? html`<option value="index" ${val === 'index' ? 'selected' : ''}>Indeks profil</option>` : ''}
    ${[...DIMS, 'CONTEXT'].map((k) => html`<optgroup label="${aspectOf(k).happy}">${k !== 'CONTEXT' && d.overall.pillars[k] ? html`<option value="P:${k}" ${val === 'P:' + k ? 'selected' : ''}>${DIM[k].happy}</option>` : ''}${ASPECT_FACETS[k].filter((x) => facetKeys.includes(x)).map((x) => html`<option value="F:${x}" ${val === 'F:' + x ? 'selected' : ''}>— ${facetName(x)} (${x})</option>`)}</optgroup>`)}</select>`;
  const metricLabel = (m) => metricOpts.find((x) => x[0] === m)?.[1] || m;
  const valOf = (p, m) => (m === 'index' ? p.index : m.startsWith('P:') ? p.pillars?.[m.slice(2)]?.score : p.facets?.[m.slice(2)]?.score) ?? null;
  const types = [...new Set(d.units.map((u) => u.type))];
  const f = { metric: 'index', cat: 'ALL', sort: 'asc', find: '', limit: 15, type: '', qx: facetKeys.includes('WDD') ? 'F:WDD' : 'P:SOUL', gvar: d.groups[0]?.variable || '', hvar: d.groups[0]?.variable || '', gmetric: 'index', ifacet: facetKeys[0] };
  const reg = {};
  const log = (card) => api.post(`${API}/${id}/export-log`, { card }).catch(() => {});
  const jab = d.groups.find((g) => /jabatan/i.test(g.variable));

  const quadRows = () => { const xAvg = valOf(d.overall, f.qx); return d.units.filter((u) => !f.type || u.type === f.type).map((u) => { const x = valOf(u, f.qx); return { ...u, x, quad: x == null || u.index == null ? null : `${u.index >= d.overall.index ? 'T' : 'R'}${x >= xAvg ? 'T' : 'R'}` }; }); };

  function render() {
    const o = d.overall; const qr = quadRows(); const facts = pilotFacts(d, facetName, qr);
    const rel = d.reliability.filter((x) => /skoring/i.test(x.version));
    const relBy = Object.fromEntries(rel.map((x) => [x.facet, x]));
    const recItems = d.items.filter((it) => !/^baik$/i.test(it.rec) || !it.used);
    view.innerHTML = html`<div class="stack dash2">
      <div class="card pad-sm dash-filter"><div class="row gap wrap">
        <div><div class="xs muted bold">HASIL PILOTING · DATA RIIL</div><b>${d.title}</b></div><span class="spacer"></span>
        ${opts.embed ? sourceSelect(meta.datasets, id) : html`<label class="small">Dataset <select data-ds style="width:auto;max-width:280px">${meta.datasets.map((x) => html`<option value="${x.id}" ${x.id === id ? 'selected' : ''}>${x.title} · n=${fmtNum(x.n, 0)}</option>`)}</select></label>`}
        ${ro ? '' : html`<a class="btn sm ghost" href="#/ctr/lab?tab=pilot">${icon('settings', 16)} Kelola dataset</a>`}
        <button class="btn sm primary" data-xlsx>${icon('download', 16)} Unduh dashboard (Excel)</button></div>
        <p class="xs muted mb0 mt">Baik ≥ ${f1(c.baik)} · Perlu Penguatan ${f1(c.penguatan)}–${f1(c.baik)} · Perlu Dukungan &lt; ${f1(c.penguatan)} · kelompok &lt; ${d.minN} orang disembunyikan.</p></div>

      <section class="card story" data-cardid="story"><div class="card-head"><h3 class="mb0">${icon('sparkle', 18)} Cerita dari data piloting</h3>${tools('story', false)}</div>
        <ol class="story-list">${facts.map(([ic, t]) => html`<li><span class="story-ico">${icon(ic, 16)}</span><span>${t}</span></li>`)}</ol></section>

      <div class="grid g4 kpi4" data-cardid="kpi">${[['Responden piloting', fmtNum(d.n, 0), `${d.units.length} unit ditampilkan`], ['Indeks profil wellbeing', f1(o.index), 'Ringkasan, bukan skor total'], ['Tanpa dimensi Perlu Perhatian', `${f1(d.kpi.perhatian.k0)}%`, 'KPI utama yang direkomendasikan'], ['Baik di semua dimensi', `${f1(o.allBaikPct)}%`, `${f1(d.kpi.belumBaik.k3)}% belum Baik di ≥ 3 dimensi`]]
        .map(([l, v, s]) => html`<div class="card stat"><div class="l">${l}</div><div class="v">${v}</div><div class="xs muted">${s}</div></div>`)}</div>

      <section class="card" data-cardid="aspects"><div class="card-head"><div><h3 class="mb0">Hasil per aspek wellbeing</h3><p class="xs muted mb0">Skor 0–100 dan sebaran kategori per aspek, beserta rinciannya.</p></div>${tools('aspects', false)}</div>
        <div class="grid g4">${DIMS.filter((k) => o.pillars[k]).map((k) => aspCard(DIM[k].happy, DIM[k].color, o.pillars[k], facetRows(ASPECT_FACETS[k].filter((x) => facetKeys.includes(x)), (x) => o.facets[x])))}</div>
        ${ASPECT_FACETS.CONTEXT.some((x) => o.facets[x]) ? html`<div class="asp-ctx"><div><b style="color:${CONTEXT.color}">${CONTEXT.label}</b><div class="xs muted">Tidak masuk indeks · menjelaskan kondisi kerja</div></div>${facetRows(ASPECT_FACETS.CONTEXT, (x) => o.facets[x])}</div>` : ''}</section>

      <div class="grid g2">
        <section class="card" data-cardid="kpidist"><div class="card-head"><div><h3 class="mb0">Jumlah dimensi Perlu Perhatian</h3><p class="xs muted mb0">Persentase pegawai menurut jumlah dimensi yang Perlu Dukungan / belum Baik.</p></div>${tools('kpidist')}</div>
          <div class="chart-box lg"><canvas id="p-kpi"></canvas></div></section>
        <section class="card" data-cardid="quad"><div class="card-head"><div><h3 class="mb0">Kuadran unit kerja</h3><p class="xs muted mb0">Y: indeks profil · X: ${metricSelect('qx', f.qx, false)} · garis = rata-rata piloting.</p></div>${tools('quad')}</div>
          <div class="chart-box lg"><canvas id="p-quad"></canvas></div>
          <div class="quad-legend">${Object.entries(QUAD).map(([k, [t, x, col]]) => html`<div><b style="color:${col}">${t} · ${qr.filter((u) => u.quad === k).length}</b><span class="xs muted">${x}</span></div>`)}</div></section></div>

      <section class="card" data-cardid="units"><div class="card-head"><div><h3 class="mb0">Rincian unit kerja</h3><p class="xs muted mb0">Unit dengan ≥ ${d.minN} responden.</p></div>${tools('units')}</div>
        <div class="row gap wrap mb unit-filter">
          <label class="small">Tipe unit <select data-f="type" style="width:auto"><option value="">Semua</option>${types.map((t) => html`<option ${f.type === t ? 'selected' : ''}>${t}</option>`)}</select></label>
          <label class="small">Metrik ${metricSelect('metric', f.metric)}</label>
          <label class="small">Kategori <select data-f="cat" style="width:auto">${[['ALL', 'Semua'], ['BAIK', 'Baik'], ['PENGUATAN', 'Perlu Penguatan'], ['DUKUNGAN', 'Perlu Dukungan']].map(([v, l]) => html`<option value="${v}" ${f.cat === v ? 'selected' : ''}>${l}</option>`)}</select></label>
          <label class="small">Urutkan <select data-f="sort" style="width:auto">${[['asc', 'Terendah'], ['desc', 'Tertinggi'], ['n', 'Responden'], ['name', 'Nama']].map(([v, l]) => html`<option value="${v}" ${f.sort === v ? 'selected' : ''}>${l}</option>`)}</select></label>
          <label class="small">Tampilkan <select data-f="limit" style="width:auto">${[10, 15, 25, 50].map((n) => html`<option ${f.limit === n ? 'selected' : ''}>${n}</option>`)}</select></label>
          <input data-f="find" aria-label="Cari unit" placeholder="Cari unit…" value="${f.find}" style="width:170px"></div>
        <div data-unitchart></div>
      </section>

      <section class="card" data-cardid="groups"><div class="card-head"><div><h3 class="mb0">Perbandingan kelompok demografis</h3></div>${tools('groups')}</div>
        <div class="row gap wrap mb unit-filter">
          <label class="small">Variabel <select data-f="gvar" style="width:auto">${d.groups.map((g) => html`<option ${f.gvar === g.variable ? 'selected' : ''}>${g.variable}</option>`)}</select></label>
          <label class="small">Metrik ${metricSelect('gmetric', f.gmetric)}</label></div>
        <div data-groupchart></div></section>

      <section class="card" data-cardid="heatg"><div class="card-head"><div><h3 class="mb0">Heatmap aspek per kelompok</h3><p class="xs muted mb0">Setiap aspek diikuti rinciannya. Hijau = di atas rata-rata, merah = di bawah.</p></div>${tools('heatg', false)}</div>
        <div class="row gap wrap mb unit-filter"><label class="small">Kelompokkan menurut <select data-f="hvar" style="width:auto">${d.groups.map((g) => html`<option ${f.hvar === g.variable ? 'selected' : ''}>${g.variable}</option>`)}</select></label></div>
        <div data-heatg></div></section>

      <section class="card" data-cardid="heatj"><div class="card-head"><div><h3 class="mb0">Heatmap aspek per kelompok jabatan</h3><p class="xs muted mb0">Level jabatan responden piloting. Hijau = di atas rata-rata, merah = di bawah; kelompok &lt; ${d.minN} orang disembunyikan.</p></div>${tools('heatj', false)}</div>
        <div data-heatj></div></section>

      <section class="card" data-cardid="heatu"><div class="card-head"><div><h3 class="mb0">Heatmap aspek per unit kerja</h3><p class="xs muted mb0">Unit dengan ≥ ${d.minN} responden, urut dari responden terbanyak.</p></div>${tools('heatu', false)}</div>
        <div data-heatu></div></section>

      ${full ? html`<section class="card" data-cardid="items"><div class="card-head"><div><h3 class="mb0">Sebaran jawaban per butir</h3><p class="xs muted mb0"><span class="leaf">R</span> = butir reverse · bergaris = tidak dipakai.</p></div>${tools('items')}</div>
        <div class="row gap wrap mb unit-filter"><label class="small">Rincian aspek <select data-f="ifacet" style="width:auto">${[...DIMS, 'CONTEXT'].map((k) => html`<optgroup label="${aspectOf(k).happy}">${d.facets.filter((x) => (k === 'CONTEXT' ? x.pillar === 'CONTEXT' : x.pillar === k)).map((x) => html`<option value="${x.code}" ${f.ifacet === x.code ? 'selected' : ''}>${x.label} (${x.code})</option>`)}</optgroup>`)}<option value="__OUT" ${f.ifacet === '__OUT' ? 'selected' : ''}>Butir yang dikeluarkan</option></select></label></div>
        <div data-itemchart></div></section>

      <section class="card" data-cardid="psy"><div class="card-head"><div><h3 class="mb0">Kualitas instrumen (psikometri)</h3></div>${tools('psy', false)}</div>
        <div class="grid g2">
          <div><h4>Reliabilitas model skoring</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Subdimensi</th><th class="num">Butir</th><th class="num" style="text-transform:none">α</th><th class="num" style="text-transform:none">α ordinal</th><th class="num" style="text-transform:none">ω</th><th class="num">AVE</th></tr></thead><tbody>
            ${rel.map((x) => html`<tr><td>${facetName(x.facet)} <span class="xs muted">(${x.facet})</span></td><td class="num">${x.k}</td><td class="num ${x.alpha != null && x.alpha < 0.7 ? 'down' : ''}">${fmtNum(x.alpha, 2)}</td><td class="num">${fmtNum(x.alphaOrdinal, 2)}</td><td class="num">${fmtNum(x.omega, 2)}</td><td class="num ${x.ave != null && x.ave < 0.5 ? 'down' : ''}">${fmtNum(x.ave, 2)}</td></tr>`)}</tbody></table></div>
            <p class="xs muted">Acuan: α/ω ≥ 0,70; AVE ≥ 0,50.</p></div>
          <div><h4>Uji struktur (CFA)</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Model</th><th class="num">CFI</th><th class="num">TLI</th><th class="num">RMSEA</th><th class="num">SRMR</th></tr></thead><tbody>
            ${d.cfa.map((x) => html`<tr><td class="small">${x.model}</td><td class="num ${x.cfi < 0.9 ? 'down' : 'up'}">${fmtNum(x.cfi, 3)}</td><td class="num ${x.tli < 0.9 ? 'down' : 'up'}">${fmtNum(x.tli, 3)}</td><td class="num ${x.rmsea > 0.08 ? 'down' : 'up'}">${fmtNum(x.rmsea, 3)}</td><td class="num ${x.srmr > 0.08 ? 'down' : 'up'}">${fmtNum(x.srmr, 3)}</td></tr>`)}</tbody></table></div>
            <p class="xs muted">Acuan: CFI/TLI ≥ 0,90; RMSEA/SRMR ≤ 0,08.</p></div></div>
        ${recItems.length ? html`<h4 class="mt">Catatan butir (${recItems.length})</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Butir</th><th class="num">r item-total</th><th class="num">Loading</th><th>Rekomendasi</th></tr></thead><tbody>
          ${recItems.map((it) => html`<tr style="${it.used ? '' : 'opacity:.7'}"><td><code>${it.code}</code>${it.used ? '' : html` <span class="badge low xs">tidak dipakai</span>`}</td><td class="small">${it.text}</td><td class="num">${fmtNum(it.citc, 2)}</td><td class="num">${fmtNum(it.loading, 2)}</td><td class="small">${it.rec}</td></tr>`)}</tbody></table></div>` : ''}
        ${d.conclusion.length ? html`<details class="mt"><summary><b>Kesimpulan & rekomendasi tim psikometri</b></summary>${d.conclusion.map((s) => html`<h4 class="mt">${s.title}</h4><ul class="small">${s.points.map((p) => html`<li>${p}</li>`)}</ul>`)}</details>` : ''}</section>` : ''}

      <p class="xs muted">${icon('lock', 14)} Data agregat · tidak untuk penilaian kinerja.</p></div>`;

    drawCharts(qr); drawUnits(); drawGroups(); drawHeatG(); drawHeatJ(); drawHeatU();
    if (full) drawItems();
    reg.story = { title: 'Cerita piloting', rows: [['Cerita'], ...facts.map(([, t]) => [txt(t)])] };
    reg.kpi = { title: 'KPI piloting', rows: [['Indikator', 'Nilai'], ['Responden', d.n], ['Indeks profil', o.index], ['% tanpa dimensi Perlu Perhatian', d.kpi.perhatian.k0], ['% 1 dimensi Perlu Perhatian', d.kpi.perhatian.k1], ['% ≥ 2 dimensi Perlu Perhatian', d.kpi.perhatian.k2], ['% Baik di semua dimensi', o.allBaikPct]] };
    const pRow = (name, kind, x, alpha = '') => [name, kind, x.score, x.mean, ...['BAIK', 'PENGUATAN', 'DUKUNGAN'].map((q) => x.pct[q]), alpha];
    reg.aspects = { title: 'Aspek & rincian', rows: [['Aspek / rincian', 'Jenis', 'Skor', 'Rata-rata (1-4)', '% Baik', '% Perlu Penguatan', '% Perlu Dukungan', 'α'],
      ...[...DIMS, 'CONTEXT'].flatMap((k) => [...(k !== 'CONTEXT' && o.pillars[k] ? [pRow(DIM[k].happy, 'Aspek', o.pillars[k])] : []),
        ...ASPECT_FACETS[k].filter((x) => o.facets[x]).map((x) => pRow(`${k === 'CONTEXT' ? 'Konteks kerja › ' : '   '}${facetName(x)} (${x})`, k === 'CONTEXT' ? 'Konteks kerja' : 'Rincian', o.facets[x], relBy[x]?.alpha ?? ''))])] };
    reg.kpidist = { title: 'Jumlah dimensi perhatian', canvas: 'p-kpi', rows: [['Jumlah dimensi', '% Perlu Perhatian', '% belum Baik'], ['0', d.kpi.perhatian.k0, d.kpi.belumBaik.k0], ['1', d.kpi.perhatian.k1, d.kpi.belumBaik.k1], ['2', d.kpi.perhatian.k2, d.kpi.belumBaik.k2], ['3 atau lebih', '', d.kpi.belumBaik.k3]] };
    reg.quad = { title: 'Kuadran unit', canvas: 'p-quad', rows: [['Unit', 'Tipe', 'Responden', 'Indeks', metricLabel(f.qx), 'Kuadran'], ...qr.filter((u) => u.quad).map((u) => [u.name, u.type, u.n, u.index, u.x, QUAD[u.quad][0]])] };
    if (full) reg.psy = { title: 'Psikometri', rows: [['Bagian', 'Nama', 'Nilai 1', 'Nilai 2', 'Nilai 3', 'Nilai 4'], ...rel.map((x) => ['Reliabilitas (α, α ordinal, ω, AVE)', x.facet, x.alpha, x.alphaOrdinal, x.omega, x.ave]), ...d.cfa.map((x) => ['CFA (CFI, TLI, RMSEA, SRMR)', x.model, x.cfi, x.tli, x.rmsea, x.srmr]), ...recItems.map((it) => ['Catatan butir', it.code, it.citc ?? '', it.loading ?? '', it.used ? 'dipakai' : 'tidak dipakai', it.rec])] };
  }

  function aspCard(title, color, x, sub) {
    return html`<div class="asp-card"><div class="row between nowrap"><b style="color:${color}">${title}</b><span class="asp-score">${f1(x.score)}</span></div>
      <div class="asp-legend"><span><i style="background:${CATC.BAIK}"></i>Baik ${f1(x.pct.BAIK)}%</span><span><i style="background:${CATC.PENGUATAN}"></i>Penguatan ${f1(x.pct.PENGUATAN)}%</span><span><i style="background:${CATC.DUKUNGAN}"></i>Dukungan ${f1(x.pct.DUKUNGAN)}%</span></div>
      <div class="asp-bar" role="img" aria-label="Sebaran kategori"><i style="width:${x.pct.BAIK}%;background:${CATC.BAIK}"></i><i style="width:${x.pct.PENGUATAN}%;background:${CATC.PENGUATAN}"></i><i style="width:${x.pct.DUKUNGAN}%;background:${CATC.DUKUNGAN}"></i></div>
      ${sub}</div>`;
  }

  const hbar = (canvas, labels, vals, colors, tip) => chart(canvas, { type: 'bar', data: { labels, datasets: [{ data: vals, backgroundColor: colors, borderRadius: 6, barThickness: 18 }] },
    options: { indexAxis: 'y', scales: { x: { min: 0, max: 100, grid: { color: '#EEF2F8' } }, y: { grid: { display: false }, ticks: { autoSkip: false } } }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: tip } } } },
    plugins: [{ id: 'vals', afterDatasetsDraw(ch) { const { ctx } = ch; ctx.save(); ctx.font = '600 11px sans-serif'; ctx.fillStyle = '#14254A'; ch.getDatasetMeta(0).data.forEach((b, i) => vals[i] != null && ctx.fillText(f1(vals[i]), b.x + 6, b.y + 4)); ctx.restore(); } }] });

  function drawUnits() {
    let list = d.units.filter((u) => (!f.type || u.type === f.type) && (!f.find || u.name.toLowerCase().includes(f.find.toLowerCase()))).map((u) => ({ ...u, val: valOf(u, f.metric) })).filter((u) => u.val != null).map((u) => ({ ...u, cat: catOf(u.val, c) }));
    list = list.filter((u) => f.cat === 'ALL' || u.cat === f.cat);
    list.sort((a, b) => (f.sort === 'desc' ? b.val - a.val : f.sort === 'name' ? a.name.localeCompare(b.name) : f.sort === 'n' ? b.n - a.n : a.val - b.val));
    const show = list.slice(0, f.limit); const box = $('[data-unitchart]', view);
    box.innerHTML = show.length ? html`<div class="chart-box" style="height:${Math.max(220, show.length * 30 + 50)}px"><canvas id="p-units"></canvas></div>
      <div class="asp-legend mt"><span><i style="background:${CATC.BAIK}"></i>Baik (≥ ${f1(c.baik)})</span><span><i style="background:${CATC.PENGUATAN}"></i>Perlu Penguatan</span><span><i style="background:${CATC.DUKUNGAN}"></i>Perlu Dukungan (&lt; ${f1(c.penguatan)})</span></div>
      ${list.length > show.length ? html`<p class="xs muted mb0">Menampilkan ${show.length} dari ${list.length} unit.</p>` : ''}` : empty('Tidak ada unit pada filter ini.');
    reg.units = { title: 'Rincian unit', canvas: 'p-units', rows: [['Unit', 'Tipe', 'Responden', 'Indeks', ...DIMS.map((k) => DIM[k].label), ...facetKeys, '% tanpa dimensi Perlu Perhatian'], ...list.map((u) => [u.name, u.type, u.n, u.index, ...DIMS.map((k) => u.pillars[k]?.score ?? ''), ...facetKeys.map((k) => u.facets[k]?.score ?? ''), u.noPerhatianPct])] };
    if (!show.length) return;
    hbar($('#p-units', view), show.map((u) => shortName(u.name)), show.map((u) => u.val), show.map((u) => CATC[u.cat]), (ctx) => { const u = show[ctx.dataIndex]; return [`${metricLabel(f.metric)}: ${f1(u.val)} (${CATL[u.cat]})`, `${u.type} · ${u.n} responden`, `Indeks ${f1(u.index)} · tanpa dimensi Perlu Perhatian ${f1(u.noPerhatianPct)}%`]; });
  }

  function drawGroups() {
    const g = d.groups.find((x) => x.variable === f.gvar) || d.groups[0]; const box = $('[data-groupchart]', view);
    if (!g) { box.innerHTML = empty('Tidak ada data kelompok.'); return; }
    const rows = g.rows.map((x) => ({ ...x, val: valOf(x, f.gmetric) })).filter((x) => x.val != null);
    const tests = d.diffs.filter((x) => x.variable === g.variable);
    box.innerHTML = html`<div class="chart-box" style="height:${Math.max(180, rows.length * 34 + 50)}px"><canvas id="p-groups"></canvas></div>
      ${g.hidden ? html`<p class="xs muted">${g.hidden} kelompok kecil disembunyikan.</p>` : ''}
      ${tests.length ? html`<details class="mt"><summary class="small"><b>Uji beda ${g.variable}</b> · ${tests.filter((x) => x.signif).length} signifikan dari ${tests.length}</summary><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Subdimensi</th><th>Uji</th><th class="num">p (Holm)</th><th class="num">Efek</th><th>Besar efek</th><th>Rata-rata kelompok (1–4)</th></tr></thead><tbody>
        ${tests.map((x) => html`<tr style="${x.signif ? 'font-weight:600' : ''}"><td>${facetName(x.facet)} <span class="xs muted">(${x.facet})</span></td><td class="small">${x.test}</td><td class="num">${fmtNum(x.pHolm, 3)}${x.signif ? ' ✓' : ''}</td><td class="num">${fmtNum(x.effect, 3)}</td><td class="small">${x.size}</td><td class="xs">${x.means}</td></tr>`)}</tbody></table></div></details>` : ''}`;
    reg.groups = { title: `Kelompok ${g.variable}`.slice(0, 31), canvas: 'p-groups', rows: [['Kelompok', 'Responden', 'Indeks', ...DIMS.map((k) => DIM[k].label), ...facetKeys], ...g.rows.map((x) => [x.group, x.n, x.index, ...DIMS.map((k) => x.pillars[k]?.score ?? ''), ...facetKeys.map((k) => x.facets[k]?.score ?? '')]), [], ['Uji beda', 'Subdimensi', 'p Holm', 'Efek', 'Besar efek', 'Signifikan'], ...tests.map((x) => [x.test, x.facet, x.pHolm, x.effect, x.size, x.signif ? 'Ya' : 'Tidak'])] };
    if (!rows.length) return;
    const ref = valOf(d.overall, f.gmetric);
    const cv = $('#p-groups', view);
    hbar(cv, rows.map((x) => `${x.group} (n=${x.n})`), rows.map((x) => x.val), rows.map((x) => CATC[catOf(x.val, c)]), (ctx) => `${metricLabel(f.gmetric)}: ${f1(rows[ctx.dataIndex].val)} · rata-rata piloting ${f1(ref)}`);
  }

  const hCols = () => heatCols((k) => d.overall.pillars[k], (k) => facetKeys.includes(k));
  const heatVals = (p) => ({ overall: p.index, ...Object.fromEntries(DIMS.map((k) => [k, p.pillars?.[k]?.score ?? null])), ...Object.fromEntries(facetKeys.map((k) => [`f:${k}`, p.facets?.[k]?.score ?? null])) });
  function drawHeatG() {
    const g = d.groups.find((x) => x.variable === f.hvar) || d.groups[0]; const box = $('[data-heatg]', view);
    if (!g) { box.innerHTML = empty('Tidak ada data kelompok.'); return; }
    const spec = { cols: hCols(), base: heatVals(d.overall), baseN: d.n, rowHead: g.variable, rows: g.rows.map((x) => ({ label: x.group, n: x.n, vals: heatVals(x) })) };
    box.innerHTML = heatmap(spec);
    reg.heatg = { title: `Heatmap ${g.variable}`.slice(0, 31), rows: heatRows(spec) };
  }
  function drawHeatJ() {
    const box = $('[data-heatj]', view);
    if (!jab || !jab.rows.length) { box.innerHTML = empty('Dataset ini tidak memuat level jabatan (atau semua kelompok < ambang anonimitas).'); delete reg.heatj; return; }
    const spec = { cols: hCols(), base: heatVals(d.overall), baseN: d.n, rowHead: 'Kelompok jabatan', rows: jab.rows.map((x) => ({ label: x.group, n: x.n, vals: heatVals(x) })) };
    box.innerHTML = heatmap(spec) + (jab.hidden ? html`<p class="xs muted mb0">${jab.hidden} kelompok kecil disembunyikan.</p>` : '');
    reg.heatj = { title: 'Heatmap kelompok jabatan', rows: heatRows(spec) };
  }
  function drawHeatU() {
    const spec = { cols: hCols(), base: heatVals(d.overall), baseN: d.n, rowHead: 'Unit kerja', rows: [...d.units].sort((a, b) => b.n - a.n).map((u) => ({ label: u.name, n: u.n, vals: heatVals(u) })) };
    $('[data-heatu]', view).innerHTML = d.units.length ? heatmap(spec) : empty('Tidak ada unit dengan responden cukup.');
    reg.heatu = { title: 'Heatmap unit', rows: heatRows(spec) };
  }

  function drawItems() {
    const its = (f.ifacet === '__OUT' ? d.items.filter((it) => !it.used) : d.items.filter((it) => it.facet === f.ifacet)).map((it) => ({ ...it, dist: it.dist || [] }));
    const box = $('[data-itemchart]', view);
    if (!its.length) { box.innerHTML = empty('Tidak ada butir.'); return; }
    const scale = its[0].scale in SCALE_LABEL ? its[0].scale : 'AGREE4'; const labs = SCALE_LABEL[scale]; const k = Math.max(1, ...its.map((it) => it.dist.length));
    box.innerHTML = html`<div class="chart-box" style="height:${Math.max(200, its.length * 40 + 70)}px"><canvas id="p-items"></canvas></div>
      <div class="tbl-wrap mt"><table class="tbl"><thead><tr><th>Kode</th><th>Pernyataan</th><th class="num">Rata-rata</th><th class="num">r item-total</th><th class="num">Loading</th></tr></thead><tbody>
      ${its.map((it) => html`<tr style="${it.used ? '' : 'text-decoration:line-through;opacity:.7'}"><td><code>${it.code}</code>${it.reverse ? html` <span class="leaf">R</span>` : ''}</td><td class="small">${it.text}</td><td class="num">${fmtNum(it.mean, 2)}</td><td class="num">${fmtNum(it.citc, 2)}</td><td class="num">${fmtNum(it.loading, 2)}</td></tr>`)}</tbody></table></div>`;
    reg.items = { title: 'Sebaran butir', canvas: 'p-items', rows: [['Kode', 'Pernyataan', 'Skala', 'Reverse', 'Dipakai', 'Rata-rata', 'SD', 'r item-total', 'Loading', ...Array.from({ length: k }, (_, i) => `% jawaban ${i + 1}`)], ...its.map((it) => [it.code, it.text, it.scale, it.reverse ? 'Ya' : 'Tidak', it.used ? 'Ya' : 'Tidak', it.mean, it.sd, it.citc ?? '', it.loading ?? '', ...it.dist])] };
    chart($('#p-items', view), { type: 'bar', data: { labels: its.map((it) => `${it.code}${it.reverse ? ' (R)' : ''}`), datasets: Array.from({ length: k }, (_, i) => ({ label: labs[i] || String(i + 1), data: its.map((it) => it.dist[i] ?? 0), backgroundColor: SEQ[i + (k === 4 ? 1 : 0)] || SEQ[i] })) },
      options: { indexAxis: 'y', scales: { x: { stacked: true, max: 100, ticks: { callback: (v) => v + '%' } }, y: { stacked: true, grid: { display: false } } }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { title: (it) => its[it[0].dataIndex].text, label: (ctx) => `${ctx.dataset.label}: ${f1(ctx.raw)}%` } } } } });
  }

  function drawCharts(qr) {
    chart($('#p-kpi', view), { type: 'bar', data: { labels: ['0 dimensi', '1 dimensi', '2 dimensi', '3+ dimensi'], datasets: [
      { label: 'Perlu Dukungan (< ' + f1(c.penguatan) + ')', data: [d.kpi.perhatian.k0, d.kpi.perhatian.k1, d.kpi.perhatian.k2, null], backgroundColor: CATC.DUKUNGAN, borderRadius: 6 },
      { label: 'Belum Baik (< ' + f1(c.baik) + ')', data: [d.kpi.belumBaik.k0, d.kpi.belumBaik.k1, d.kpi.belumBaik.k2, d.kpi.belumBaik.k3], backgroundColor: CATC.PENGUATAN, borderRadius: 6 }] },
      options: { scales: { y: { beginAtZero: true, max: 100, ticks: { callback: (v) => v + '%' }, title: { display: true, text: '% pegawai' } } }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${f1(ctx.raw)}%` } } } } });
    const pts = qr.filter((u) => u.quad); const xAvg = valOf(d.overall, f.qx); const yAvg = d.overall.index;
    if (!pts.length) return;
    const lo = (a) => Math.max(0, Math.floor(Math.min(...a) - 5)); const hi = (a) => Math.min(100, Math.ceil(Math.max(...a) + 5));
    chart($('#p-quad', view), { type: 'scatter', data: { datasets: [{ data: pts.map((u) => ({ x: u.x, y: u.index })), backgroundColor: pts.map((u) => QUAD[u.quad][2]), pointRadius: pts.map((u) => Math.min(12, 4 + Math.sqrt(u.n))), pointHoverRadius: 12 }] },
      options: { scales: { x: { suggestedMin: lo([...pts.map((u) => u.x), xAvg]), suggestedMax: hi([...pts.map((u) => u.x), xAvg]), title: { display: true, text: metricLabel(f.qx) } }, y: { suggestedMin: lo([...pts.map((u) => u.index), yAvg]), suggestedMax: hi([...pts.map((u) => u.index), yAvg]), title: { display: true, text: 'Indeks profil wellbeing' } } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => { const u = pts[ctx.dataIndex]; return `${u.name} (n=${u.n}): indeks ${f1(u.index)} · ${metricLabel(f.qx)} ${f1(u.x)} · ${QUAD[u.quad][0]}`; } } } } },
      plugins: [{ id: 'quad', beforeDatasetsDraw(ch) {
        const { ctx, chartArea: a, scales: { x, y } } = ch; const px = x.getPixelForValue(xAvg); const py = y.getPixelForValue(yAvg);
        const fill = (x0, y0, x1, y1, col) => { ctx.fillStyle = col; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); };
        ctx.save(); fill(px, a.top, a.right, py, 'rgba(30,142,90,.07)'); fill(a.left, a.top, px, py, 'rgba(10,123,216,.07)'); fill(px, py, a.right, a.bottom, 'rgba(224,112,30,.07)'); fill(a.left, py, px, a.bottom, 'rgba(201,60,60,.07)');
        ctx.strokeStyle = '#9AA6BD'; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
        ctx.setLineDash([]); ctx.font = '700 11px sans-serif'; const lab = (t, X, Y, col, al) => { ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(t, X, Y); };
        lab(QUAD.TT[0], a.right - 6, a.top + 14, QUAD.TT[2], 'right'); lab(QUAD.TR[0], a.left + 6, a.top + 14, QUAD.TR[2], 'left'); lab(QUAD.RT[0], a.right - 6, a.bottom - 8, QUAD.RT[2], 'right'); lab(QUAD.RR[0], a.left + 6, a.bottom - 8, QUAD.RR[2], 'left'); ctx.restore();
      } }] });
  }

  on(view, 'change', '[data-ds]', (e, s) => { location.hash = `#/ctr/pilot?id=${Number(s.value)}`; });
  on(view, 'change', '[data-src]', (e, s) => { location.hash = s.value === 'sys' ? home : `${home}?src=pilot&id=${Number(s.value)}`; });
  on(view, 'change', '[data-f]', (e, s) => {
    const k = s.dataset.f; f[k] = k === 'limit' ? Number(s.value) || f.limit : s.value;
    if (k === 'qx') { render(); return; }
    if (k === 'gvar' || k === 'gmetric') drawGroups(); else if (k === 'ifacet') drawItems(); else if (k === 'hvar') drawHeatG(); else drawUnits();
  });
  on(view, 'input', '[data-f="find"]', (e, s) => { f.find = s.value; drawUnits(); });
  on(view, 'click', '[data-dl]', async (e, b) => {
    const x = reg[b.dataset.card]; if (!x) return;
    const name = `${x.title} - ${d.title}`.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120);
    if (b.dataset.dl === 'png') { const cv = $(`#${x.canvas}`, view); if (!cv) return; const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height + 40; const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); g.fillStyle = '#14254A'; g.font = `bold ${Math.round(14 * devicePixelRatio)}px sans-serif`; g.fillText(x.title, 10, 26); g.drawImage(cv, 0, 40); out.toBlob((bl) => saveFile(bl, `${name}.png`)); return; }
    if (b.dataset.dl === 'csv') { saveFile(new Blob([csv(x.rows)], { type: 'text/csv;charset=utf-8' }), `${name}.csv`); log(b.dataset.card); return; }
    try { await navigator.clipboard.writeText(tsv(x.rows)); toast('Data disalin — tempel ke Excel/PowerPoint.', 'success'); } catch { toast('Peramban tidak mengizinkan salin otomatis. Gunakan CSV.', 'error'); }
  });
  on(view, 'click', '[data-xlsx]', async () => {
    const sheets = Object.values(reg).map((x) => ({ name: x.title.slice(0, 31), header: true, rows: x.rows, widths: x.rows[0].map((_, i) => (i === 0 ? 34 : i === 1 ? 30 : 14)) }));
    sheets.unshift({ name: 'Info', titleRows: [0], widths: [24, 80], rows: [['Dashboard Hasil Piloting'], ['Dataset', d.title], ['Periode', d.periodLabel || '-'], ['Responden', d.n], ['Diunggah', fmtDate(r.createdAt)], ['Skala', `${d.scale.points} poin → 0–100; Baik ≥ ${c.baik}; Perlu Dukungan < ${c.penguatan}`], ['Catatan', `Agregat; kelompok < ${d.minN} orang disembunyikan. Tidak untuk penilaian kinerja.`]] });
    saveFile(new Blob([await writeXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Dashboard-Piloting-${d.periodLabel || id}.xlsx`.replace(/\s+/g, '-'));
    log('xlsx');
  });
  render();
}
