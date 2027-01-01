// Dashboard bercerita (Atasan · Admin RO · CTR) + Beranda admin. Semua angka agregat dari /api/analytics/story.
// Setiap kartu dapat diunduh (PNG/CSV) atau disalin; seluruh dashboard dapat diunduh sebagai Excel.
import { api, html, state, $, $$, on, chart, toast, has, DIM, DIMS, MOODS, MOOD_KEYS, fmtNum, fmtDateTime, empty, saveFile } from '../core.js';
import { icon, mascot } from '../art.js';
import { writeXlsx } from '../xlsx.js';

export const CATL = { BAIK: 'Baik', PENGUATAN: 'Perlu Penguatan', DUKUNGAN: 'Perlu Dukungan' };
export const CATC = { BAIK: '#1E8E5A', PENGUATAN: '#E9A93A', DUKUNGAN: '#C93C3C' };
const GROUPS = { ro: 'Wilayah (RO/RAO)', unit: 'Unit di bawahnya', uko: 'Setiap unit kerja (UKO)', ukotype: 'Jenis unit kerja', gender: 'Jenis kelamin', age: 'Kelompok usia', tenure: 'Masa kerja', jabatan: 'Kelompok jabatan', employment: 'Status kepegawaian' };
const QUAD = {
  TT: ['Teladan', 'Indeks & partisipasi tinggi — jadikan praktik baik.', '#1E8E5A'],
  RT: ['Prioritas intervensi', 'Partisipasi tinggi namun indeks rendah — kondisi nyata perlu ditindaklanjuti.', '#C93C3C'],
  TR: ['Dorong partisipasi', 'Indeks baik namun partisipasi rendah — gambaran belum utuh.', '#0A7BD8'],
  RR: ['Perhatian ganda', 'Indeks & partisipasi rendah — dorong pengisian sekaligus siapkan dukungan.', '#E0701E'],
};
const FACETL = { EH: ['SOUL', 'Kesehatan emosi'], PB: ['SOUL', 'Bebas burnout'], FS: ['FINANCIAL', 'Keamanan finansial'], PH: ['PHYSIC', 'Kesehatan fisik'], SC: ['SOCIAL', 'Keterhubungan sosial'], PS: ['SOCIAL', 'Rasa aman psikologis'], WDD: ['CONTEXT', 'Tuntutan kerja terkelola'], WDR: ['CONTEXT', 'Sumber daya kerja'] };
export const f1 = (v) => fmtNum(v, 1);
const delta = (v, unit = ' poin', dp = 1) => (v == null ? '' : v >= 0.05 ? `▲ ${fmtNum(v, dp)}${unit}` : v <= -0.05 ? `▼ ${fmtNum(Math.abs(v), dp)}${unit}` : `● stabil`);
const dcls = (v, invert = false) => (v == null || Math.abs(v) < 0.05 ? 'flat' : (v > 0) !== invert ? 'up' : 'down');
const catOf = (v, c) => (v == null ? null : v >= c.baik ? 'BAIK' : v >= c.penguatan ? 'PENGUATAN' : 'DUKUNGAN');

// ---------- Narasi otomatis ("cerita dari data") ----------
export function storyFacts(d, rows = [], target = 80) {
  const c = d.current; const out = [];
  if (c.suppressed) return [['lock', `Responden pada cakupan ini belum mencapai ${d.minN} orang — cerita data akan muncul setelah partisipasi bertambah.`]];
  const diff = d.compare ? c.overall - d.compare.overall : null;
  out.push(['chart', html`Indeks wellbeing <b>${d.label}</b> pada <b>${d.tw.label}</b> sebesar <b>${f1(c.overall)}</b>${d.compare ? html`, <b class="${dcls(diff)}">${delta(diff)}</b> dibanding ${d.compare.tw.label}` : ''} dengan partisipasi assessment <b>${f1(c.responseRate)}%</b>.`]);
  const dims = DIMS.filter((k) => c.dims[k]).map((k) => [k, c.dims[k]]);
  if (dims.length) {
    const hi = [...dims].sort((a, b) => b[1].avg - a[1].avg)[0]; const lo = [...dims].sort((a, b) => a[1].avg - b[1].avg)[0];
    const sup = [...dims].sort((a, b) => b[1].pct.DUKUNGAN - a[1].pct.DUKUNGAN)[0];
    out.push(['sparkle', html`Kekuatan utama ada di <b>${DIM[hi[0]].happy}</b> (${f1(hi[1].avg)}); aspek yang paling perlu perhatian adalah <b>${DIM[lo[0]].happy}</b> (${f1(lo[1].avg)}), dengan <b>${f1(sup[1].pct.DUKUNGAN)}%</b> pegawai Perlu Dukungan di aspek ${DIM[sup[0]].label}.`]);
    if (d.compare) {
      const ch = dims.map(([k, v]) => [k, v.avg - (d.compare.dims[k]?.avg ?? v.avg)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
      if (ch && Math.abs(ch[1]) >= 0.5) out.push(['activity', html`Perubahan terbesar sejak ${d.compare.tw.label}: <b>${DIM[ch[0]].happy}</b> <b class="${dcls(ch[1])}">${delta(ch[1])}</b>.`]);
    }
  }
  const shown = rows.filter((r) => !r.suppressed && r.overall != null);
  const prio = shown.filter((r) => r.quad === 'RT');
  if (prio.length) out.push(['shield', html`<b>${prio.length} unit</b> masuk kuadran <b style="color:${QUAD.RT[2]}">Prioritas intervensi</b>: ${prio.slice(0, 3).map((r) => r.name).join(', ')}${prio.length > 3 ? ', dll' : ''}.`]);
  const low = shown.filter((r) => r.rate < target);
  if (low.length) out.push(['users', html`<b>${low.length} unit</b> partisipasinya di bawah target ${target}% — dorong pengisian agar gambaran makin akurat.`]);
  const top = d.programTrend.programs[0];
  if (top) out.push(['trophy', html`Program paling banyak diikuti: <b>${top.name}</b> (${fmtNum(top.total, 0)} pegawai dalam 6 bulan).`]);
  const mw = d.mood.filter((m) => !m.suppressed);
  if (mw.length >= 2) {
    const heavy = (m) => (m.pct.HUJAN || 0) + (m.pct.BADAI || 0);
    const last = mw[mw.length - 1]; const base = mw.slice(0, -1).reduce((a, m) => a + heavy(m), 0) / (mw.length - 1);
    const dd = heavy(last) - base;
    out.push(['CERAH', html`Check-in suasana hati minggu terakhir: <b>${f1(heavy(last))}%</b> bernuansa berat (Hujan/Badai), <b class="${dcls(dd, true)}">${delta(dd, ' poin %')}</b> dari rata-rata minggu sebelumnya.`]);
  }
  return out;
}

// ---------- Subdimensi sebagai rincian aspek ----------
// Setiap subdimensi ditampilkan DI BAWAH aspeknya (bukan kartu terpisah). Konteks kerja tidak masuk indeks.
export const ASPECT_FACETS = { PHYSIC: ['PH'], SOUL: ['EH', 'PB'], SOCIAL: ['SC', 'PS'], FINANCIAL: ['FS'], CONTEXT: ['WDD', 'WDR'] };
export const CONTEXT = { label: 'Konteks kerja', happy: 'Konteks kerja', color: '#55648A' };
export const facetName = (k) => `${FACETL[k]?.[1] || k} (${k})`;
export const aspectOf = (k) => (k === 'CONTEXT' ? CONTEXT : DIM[k]);
/** Baris rincian subdimensi di dalam kartu aspek. get(k) → {avg|score, pct}; prev(k) → nilai pembanding (opsional). */
export function facetRows(keys, get, prev) {
  const rows = keys.map((k) => [k, get(k)]).filter(([, x]) => x && (x.avg ?? x.score) != null);
  if (!rows.length) return '';
  return html`<div class="asp-sub"><div class="asp-sub-h">Rincian</div>${rows.map(([k, x]) => { const v = x.avg ?? x.score; const p = prev?.(k); const dv = p != null ? v - p : null;
    return html`<div class="asp-sub-row" title="${facetName(k)}"><span class="asp-sub-l">${facetName(k)}</span><b class="asp-sub-v">${f1(v)}</b>
      <span class="asp-sub-bar"><i style="width:${x.pct?.BAIK ?? 0}%;background:${CATC.BAIK}"></i><i style="width:${x.pct?.PENGUATAN ?? 0}%;background:${CATC.PENGUATAN}"></i><i style="width:${x.pct?.DUKUNGAN ?? 0}%;background:${CATC.DUKUNGAN}"></i></span>
      ${prev ? html`<span class="asp-sub-d ${dcls(dv)}">${dv == null ? '' : `${dv >= 0 ? '+' : ''}${f1(dv)}`}</span>` : ''}</div>`; })}</div>`;
}
/** Kolom heatmap: Indeks, lalu setiap aspek diikuti subdimensinya (judul kolom dikelompokkan per aspek). */
export function heatCols(hasDim, hasFacet) {
  const cols = [{ key: 'overall', label: 'Indeks', group: '' }];
  for (const k of [...DIMS, 'CONTEXT']) {
    const fs = ASPECT_FACETS[k].filter(hasFacet); const a = aspectOf(k);
    if (k !== 'CONTEXT' && hasDim(k)) cols.push({ key: k, label: 'Skor', title: a.happy, group: a.label, color: a.color });
    // Aspek dengan satu rincian saja (mis. Physic = PH): skornya identik, cukup satu kolom.
    if (k !== 'CONTEXT' && hasDim(k) && fs.length === 1) { cols[cols.length - 1].label = `Skor (${fs[0]})`; continue; }
    fs.forEach((f) => cols.push({ key: 'f:' + f, label: `(${f})`, title: facetName(f), group: a.label, color: a.color }));
  }
  return cols;
}

// ---------- Heatmap: baris (kelompok/unit) × kolom (aspek & rinciannya); warna = selisih vs rata-rata keseluruhan ----------
// cols: [{key, label, title?, group?, color?}] · base: {key: nilai rata-rata} · rows: [{label, n, vals: {key: nilai|null}}]
const heatBg = (diff) => { if (diff == null || Math.abs(diff) < 0.5) return ''; const a = Math.min(Math.abs(diff) * 0.09, 0.6).toFixed(2); return diff > 0 ? `rgba(30,142,90,${a})` : `rgba(201,60,60,${a})`; };
export function heatmap({ cols, base, baseLabel = 'Seluruh responden', baseN, rows, rowHead = 'Kelompok' }) {
  const grouped = cols.some((c) => c.group);
  const spans = []; cols.forEach((c) => { const l = spans[spans.length - 1]; if (l && l.group === (c.group || '')) l.n++; else spans.push({ group: c.group || '', color: c.color, n: 1 }); });
  const head = grouped ? html`<tr class="heat-grp"><th rowspan="2">${rowHead}</th><th rowspan="2" class="num">n</th>${spans.map((g) => html`<th colspan="${g.n}" class="grp" style="${g.color ? `color:${g.color};border-bottom:2px solid ${g.color}` : ''}">${g.group}</th>`)}</tr>
      <tr class="heat-sub">${cols.map((c) => html`<th class="num" title="${c.title || c.label}">${c.label}</th>`)}</tr>`
    : html`<tr><th>${rowHead}</th><th class="num">n</th>${cols.map((c) => html`<th class="num" title="${c.title || c.label}">${c.label}</th>`)}</tr>`;
  return html`<div class="tbl-wrap heat-wrap"><table class="tbl heat${grouped ? ' heat-2' : ''}"><thead>${head}</thead><tbody>
    <tr class="heat-base"><td>${baseLabel}</td><td class="num">${baseN != null ? fmtNum(baseN, 0) : ''}</td>${cols.map((c) => html`<td class="num">${base[c.key] != null ? f1(base[c.key]) : '—'}</td>`)}</tr>
    ${rows.map((r) => html`<tr><td>${r.label}</td><td class="num">${r.n != null ? fmtNum(r.n, 0) : ''}</td>${cols.map((c) => { const v = r.vals[c.key]; const dv = v != null && base[c.key] != null ? v - base[c.key] : null;
      return html`<td class="num" style="${v != null ? `background:${heatBg(dv)}` : ''}" title="${v != null ? `${c.title || c.label}: ${f1(v)} (${dv >= 0 ? '+' : ''}${f1(dv)} vs rata-rata)` : 'Disembunyikan (n kecil)'}">${v != null ? f1(v) : '—'}</td>`; })}</tr>`)}</tbody></table></div>
    <div class="heat-legend xs muted"><span><i style="background:rgba(201,60,60,.55)"></i>lebih rendah</span><span><i style="background:#fff;border:1px solid #E3E9F3"></i>setara rata-rata</span><span><i style="background:rgba(30,142,90,.55)"></i>lebih tinggi</span>${grouped ? html`<span>(KODE) = rincian aspek</span>` : ''}</div>`;
}
export const heatRows = ({ cols, base, rows, baseLabel = 'Seluruh responden', baseN, rowHead = 'Kelompok' }) => [[rowHead, 'n', ...cols.map((c) => (c.group && c.label.startsWith('Skor') ? `${c.group} ${c.label.toLowerCase()}` : c.title || c.label))], [baseLabel, baseN ?? '', ...cols.map((c) => base[c.key] ?? '')], ...rows.map((r) => [r.label, r.n ?? '', ...cols.map((c) => r.vals[c.key] ?? '')])];

// ---------- Pilihan sumber data Dashboard HC: data sistem (dummy) vs hasil piloting (data riil) ----------
export const sourceSelect = (datasets, cur) => html`<label class="small">Sumber data <select data-src style="width:auto;max-width:300px">
  <optgroup label="Data sistem"><option value="sys" ${cur == null ? 'selected' : ''}>Assessment triwulan (data dummy)</option></optgroup>
  ${datasets.length ? html`<optgroup label="Hasil piloting (data riil)">${datasets.map((x) => html`<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${x.title} · n=${fmtNum(x.n, 0)}</option>`)}</optgroup>` : ''}</select></label>`;

// ---------- Utilitas unduh ----------
export const txt = (t) => { const tp = document.createElement('template'); tp.innerHTML = String(t); return tp.content.textContent.replace(/\s+/g, ' ').trim(); };
export const tsv = (rows) => rows.map((r) => r.map((c) => String(c ?? '').replace(/\t|\n/g, ' ')).join('\t')).join('\n');
export const csv = (rows) => '﻿' + rows.map((r) => r.map((c) => { const s = String(c ?? ''); return /[",\n;]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
export function tools(id, chartable = true) {
  return html`<div class="dl-tools no-print" role="group" aria-label="Unduh">${chartable ? html`<button class="icon-btn sm" data-dl="png" data-card="${id}" title="Unduh gambar (PNG)">${icon('download', 14)}</button>` : ''}
    <button class="btn sm ghost" data-dl="csv" data-card="${id}" title="Unduh data (CSV)">CSV</button><button class="btn sm ghost" data-dl="copy" data-card="${id}" title="Salin data ke papan klip (tempel ke Excel/PowerPoint)">Salin</button></div>`;
}

// ---------- Dashboard ----------
async function dashboard(view, cfg) {
  const ctr = cfg.view === 'ctr'; const ro = cfg.view === 'ro';
  const q = { view: cfg.view, tw: '', unit: '', groupBy: ctr ? 'ro' : 'uko' };
  const f = { metric: 'overall', cat: 'ALL', sort: 'desc', find: '', limit: 15, target: 80 };
  const units = ctr || ro ? await api.get('/api/admin/units') : [];
  const pilots = ctr || ro ? (await api.get(ctr ? '/api/admin/lab/pilots' : '/api/analytics/pilots').catch(() => ({ datasets: [] }))).datasets : [];
  const exportsReg = {}; let d = null; let rows = [];
  const groupOpts = cfg.view === 'unit' ? ['uko', 'unit'] : ro ? ['uko', 'unit', 'ukotype', 'jabatan', 'gender', 'age', 'tenure', 'employment'] : ['ro', 'unit', 'uko', 'ukotype', 'jabatan', 'gender', 'age', 'tenure', 'employment'];
  const load = async () => { d = await api.get('/api/analytics/story?' + new URLSearchParams(q)); render(); };

  function rowsOf() {
    const c = d.cutoffs; const yLine = d.current.overall;
    return (d.current.breakdown || []).map((r) => {
      const rate = r.population ? (r.n / r.population) * 100 : 0;
      const val = f.metric === 'overall' ? r.overall : f.metric.startsWith('f:') ? r.facets?.[f.metric.slice(2)]?.avg : r.dims?.[f.metric]?.avg;
      return { ...r, rate, val, cat: catOf(val, c), quad: r.suppressed || r.overall == null ? null : `${r.overall >= yLine ? 'T' : 'R'}${rate >= f.target ? 'T' : 'R'}` };
    });
  }

  function render() {
    if (!d) return;
    const c = d.current; rows = rowsOf();
    const facts = storyFacts(d, rows, f.target);
    view.innerHTML = html`<div class="stack dash2">${cfg.intro || ''}
      <div class="card pad-sm dash-filter"><div class="row gap wrap">
        <div><div class="xs muted bold">CAKUPAN</div><b>${d.label}</b></div><span class="spacer"></span>
        ${ctr ? html`<label class="small">Unit <select data-q="unit" style="width:auto;min-width:200px"><option value="">Seluruh BRI</option>${units.filter((u) => ['KP', 'GROUP', 'RO', 'RAO', 'KC'].includes(u.type)).map((u) => html`<option value="${u.id}" ${q.unit === u.id ? 'selected' : ''}>${'— '.repeat(Math.max(0, u.path.split('/').length - 3))}${u.name}</option>`)}</select></label>` : ''}
        ${ro ? html`<label class="small">Unit <select data-q="unit" style="width:auto;min-width:220px"><option value="">Seluruh wilayah</option>${units.filter((u) => u.id !== u.ro_id).map((u) => html`<option value="${u.id}" ${q.unit === u.id ? 'selected' : ''}>${'— '.repeat(Math.max(0, u.path.split('/').length - 3))}${u.name}</option>`)}</select></label>` : ''}
        <label class="small">Triwulan <select data-q="tw" style="width:auto">${d.tws.map((t, i) => html`<option value="${t.code}" ${t.code === d.tw.code ? 'selected' : ''}>${t.label}${i === 0 ? ' · berjalan' : ''}</option>`)}</select></label>
        ${ctr || ro ? sourceSelect(pilots, null) : ''}
        <button class="btn sm primary" data-xlsx>${icon('download', 16)} Unduh dashboard (Excel)</button></div>
        <p class="xs muted mb0 mt">Periode assessment ${d.periodLabel}${d.compare ? ` · dibandingkan ${d.compare.tw.label} (periode ${d.compare.periodLabel})` : ''}${d.carried ? ` · belum ada assessment baru pada triwulan ini` : ''} · semua angka agregat, kelompok &lt; ${d.minN} orang disembunyikan.</p></div>

      ${c.suppressed ? html`<div class="card"><div class="alert warn">${icon('lock')}<div><b>Data belum dapat ditampilkan.</b> Responden pada cakupan & TW ini kurang dari ${d.minN} orang.</div></div></div>` : html`
      <section class="card story" data-cardid="story"><div class="card-head"><h3 class="mb0">${icon('sparkle', 18)} Cerita dari data</h3>${tools('story', false)}</div>
        <ol class="story-list">${facts.map(([ic, t]) => html`<li><span class="story-ico">${MOODS[ic] ? '🌤️' : icon(ic, 16)}</span><span>${t}</span></li>`)}</ol></section>

      <div class="grid g4 kpi4">${[['Indeks wellbeing', f1(c.overall), d.compare ? c.overall - d.compare.overall : null, ' poin'], ['Partisipasi assessment', `${f1(c.responseRate)}%`, null, ''], ['Pegawai ikut program (90 hr)', `${f1(c.participation?.rate)}%`, null, ''], ['Responden', fmtNum(c.n, 0), d.compare ? c.n - d.compare.n : null, ' orang', 0]]
        .map(([l, v, dv, u, dp = 1]) => html`<div class="card stat"><div class="l">${l}</div><div class="v">${v}</div>${dv != null ? html`<div class="xs ${dcls(dv)}">${delta(dv, u, dp)} vs ${d.compare.tw.label}</div>` : ''}</div>`)}</div>

      <section class="card" data-cardid="overall"><div class="card-head"><div><h3 class="mb0">Hasil keseluruhan wellbeing · ${d.tw.label}</h3><p class="xs muted mb0">Skor rata-rata 0–100 dan sebaran kategori pegawai per aspek, beserta rinciannya.</p></div>${tools('overall', false)}</div>
        <div class="grid g4">${DIMS.filter((k) => c.dims[k]).map((k) => { const x = c.dims[k]; const p = d.compare?.dims[k]; const dv = p ? x.avg - p.avg : null; const ds = p ? x.pct.DUKUNGAN - p.pct.DUKUNGAN : null;
          return html`<div class="asp-card"><div class="row between nowrap"><b style="color:${DIM[k].color}">${DIM[k].happy}</b><span class="asp-score">${f1(x.avg)}</span></div>
            <div class="asp-legend"><span><i style="background:${CATC.BAIK}"></i>Baik ${f1(x.pct.BAIK)}%</span><span><i style="background:${CATC.PENGUATAN}"></i>Penguatan ${f1(x.pct.PENGUATAN)}%</span><span><i style="background:${CATC.DUKUNGAN}"></i>Dukungan ${f1(x.pct.DUKUNGAN)}%</span></div>
            <div class="asp-bar" role="img" aria-label="Sebaran ${DIM[k].label}"><i style="width:${x.pct.BAIK}%;background:${CATC.BAIK}"></i><i style="width:${x.pct.PENGUATAN}%;background:${CATC.PENGUATAN}"></i><i style="width:${x.pct.DUKUNGAN}%;background:${CATC.DUKUNGAN}"></i></div>
            <div class="asp-cmp">${p ? html`<span class="${dcls(dv)}">${delta(dv)}</span> · Perlu Dukungan <span class="${dcls(ds, true)}">${ds >= 0 ? '+' : ''}${f1(ds)}%</span><br><span class="muted">dibanding ${d.compare.tw.label} (${f1(p.avg)})</span>` : html`<span class="muted">Belum ada pembanding TW sebelumnya</span>`}</div>
            ${facetRows(ASPECT_FACETS[k], (f) => c.facets?.[f], d.compare?.facets ? (f) => d.compare.facets[f]?.avg : null)}</div>`; })}</div>
        ${ASPECT_FACETS.CONTEXT.some((f) => c.facets?.[f]) ? html`<div class="asp-ctx"><div><b style="color:${CONTEXT.color}">${CONTEXT.label}</b><div class="xs muted">Tidak masuk indeks · menjelaskan kondisi kerja</div></div>
          ${facetRows(ASPECT_FACETS.CONTEXT, (f) => c.facets?.[f], d.compare?.facets ? (f) => d.compare.facets[f]?.avg : null)}</div>` : ''}</section>

      <div class="grid g2">
        <section class="card" data-cardid="quad"><div class="card-head"><div><h3 class="mb0">Kuadran pencapaian unit kerja</h3><p class="xs muted mb0">Sumbu X: partisipasi assessment · Sumbu Y: indeks wellbeing. Garis: target partisipasi ${f.target}% & rata-rata indeks ${f1(c.overall)}.</p></div>${tools('quad')}</div>
          <div class="chart-box lg"><canvas id="c-quad"></canvas></div>
          <div class="quad-legend">${Object.entries(QUAD).map(([k, [t, x, col]]) => html`<div><b style="color:${col}">${t} · ${rows.filter((r) => r.quad === k).length}</b><span class="xs muted">${x}</span></div>`)}</div></section>
        <section class="card" data-cardid="trend"><div class="card-head"><div><h3 class="mb0">Tren aspek wellbeing per TW</h3><p class="xs muted mb0">Skor rata-rata periode assessment yang berlaku di setiap triwulan.</p></div>${tools('trend')}</div>
          <div class="chart-box lg"><canvas id="c-trend"></canvas></div></section></div>

      <section class="card" data-cardid="units"><div class="card-head"><div><h3 class="mb0">Rincian unit</h3><p class="xs muted mb0">Diagram batang horizontal; warna = kategori. Arahkan/ketuk batang untuk melihat rincian aspek & partisipasi.</p></div>${tools('units')}</div>
        <div class="row gap wrap mb unit-filter">
          <label class="small">Rincian per <select data-q="groupBy" style="width:auto">${groupOpts.map((g) => html`<option value="${g}" ${q.groupBy === g ? 'selected' : ''}>${GROUPS[g]}</option>`)}</select></label>
          <label class="small">Metrik <select data-f="metric" style="width:auto"><option value="overall">Indeks keseluruhan</option>${[...DIMS, 'CONTEXT'].map((k) => html`<optgroup label="${aspectOf(k).happy}">${k !== 'CONTEXT' ? html`<option value="${k}" ${f.metric === k ? 'selected' : ''}>${DIM[k].happy}</option>` : ''}${ASPECT_FACETS[k].filter((x) => c.facets?.[x]).map((x) => html`<option value="f:${x}" ${f.metric === 'f:' + x ? 'selected' : ''}>— ${facetName(x)}</option>`)}</optgroup>`)}</select></label>
          <label class="small">Kategori <select data-f="cat" style="width:auto">${[['ALL', 'Semua'], ['BAIK', 'Baik'], ['PENGUATAN', 'Perlu Penguatan'], ['DUKUNGAN', 'Perlu Dukungan']].map(([v, l]) => html`<option value="${v}" ${f.cat === v ? 'selected' : ''}>${l}</option>`)}</select></label>
          <label class="small">Urutkan <select data-f="sort" style="width:auto">${[['desc', 'Tertinggi'], ['asc', 'Terendah'], ['rate', 'Partisipasi'], ['name', 'Nama']].map(([v, l]) => html`<option value="${v}" ${f.sort === v ? 'selected' : ''}>${l}</option>`)}</select></label>
          <label class="small">Tampilkan <select data-f="limit" style="width:auto">${[10, 15, 25, 50].map((n) => html`<option ${f.limit === n ? 'selected' : ''}>${n}</option>`)}</select></label>
          <label class="small">Target partisipasi <input data-f="target" type="number" min="10" max="100" value="${f.target}" style="width:72px">%</label>
          <input data-f="find" aria-label="Cari unit" placeholder="Cari unit…" value="${f.find}" style="width:170px"></div>
        <div data-unitchart></div></section>

      <section class="card" data-cardid="heat"><div class="card-head"><div><h3 class="mb0">Heatmap aspek per ${GROUPS[q.groupBy].replace(/^\w/, (x) => x.toLowerCase())}</h3><p class="xs muted mb0">Setiap aspek diikuti rinciannya. Hijau = di atas rata-rata, merah = di bawah. Mengikuti pilihan "Rincian per".</p></div>${tools('heat', false)}</div>
        <div data-heat></div></section>
      ${d.byJabatan ? html`<section class="card" data-cardid="heatj"><div class="card-head"><div><h3 class="mb0">Heatmap aspek per kelompok jabatan</h3><p class="xs muted mb0">Menurut job grade: Pelaksana ≤ 9 · Supervisor/Junior Manager 10–12 · Manager 13–14 · Senior Manager ke atas ≥ 15.</p></div>${tools('heatj', false)}</div>
        <div data-heatj></div></section>` : ''}

      <div class="grid g2">
        <section class="card" data-cardid="programs"><div class="card-head"><div><h3 class="mb0">Tren program yang banyak diikuti</h3><p class="xs muted mb0">Peserta unik per bulan (6 bulan). Bulan dengan &lt; ${d.minN} peserta tidak ditampilkan.</p></div>${tools('programs')}</div>
          ${d.programTrend.programs.length ? html`<div class="chart-box lg"><canvas id="c-prog"></canvas></div>` : empty('Belum ada program dengan peserta yang cukup.')}</section>
        <section class="card" data-cardid="mood"><div class="card-head"><div><h3 class="mb0">Tren mood mingguan</h3><p class="xs muted mb0">Sebaran check-in suasana hati 12 minggu terakhir; minggu dengan &lt; ${d.minN} pegawai disembunyikan.</p></div>${tools('mood')}</div>
          <div class="chart-box lg"><canvas id="c-mood"></canvas></div></section></div>
      ${d.hsc ? html`<section class="card"><h3>Layanan tindak lanjut HSC (total nasional, tanpa identitas)</h3><p class="small mb0">${fmtNum(d.hsc.total, 0)} rujukan · kepatuhan SLA kontak HSC <b>${d.hsc.slaPct ?? '-'}%</b>. Rincian individu hanya dapat dilihat konselor HSC dengan persetujuan pegawai.</p></section>` : ''}`}
      <p class="xs muted">${icon('lock', 14)} Seluruh angka agregat. Kelompok dengan responden &lt; ${d.minN} disembunyikan (termasuk supresi komplementer). Pegawai yang menarik persetujuan tidak diikutkan. Data tidak boleh digunakan untuk penilaian kinerja.</p></div>`;
    if (c.suppressed) return;
    drawCharts(); drawUnits();
    drawHeat();
    // Registri data untuk unduh/salin
    exportsReg.story = { title: 'Cerita dari data', rows: [['Cerita'], ...facts.map(([, t]) => [txt(t)])] };
    const cmpL = `Skor ${d.compare?.tw.label || 'TW sebelumnya'}`;
    const ovRow = (name, kind, x, p) => [name, kind, x.avg, x.pct.BAIK, x.pct.PENGUATAN, x.pct.DUKUNGAN, p ?? '', p != null ? Math.round((x.avg - p) * 10) / 10 : ''];
    exportsReg.overall = { title: 'Hasil keseluruhan', rows: [['Aspek / rincian', 'Jenis', 'Skor', '% Baik', '% Perlu Penguatan', '% Perlu Dukungan', cmpL, 'Selisih'],
      ...[...DIMS, 'CONTEXT'].flatMap((k) => [...(k !== 'CONTEXT' && c.dims[k] ? [ovRow(DIM[k].happy, 'Aspek', c.dims[k], d.compare?.dims[k]?.avg)] : []),
        ...ASPECT_FACETS[k].filter((f) => c.facets?.[f]).map((f) => ovRow(`${k === 'CONTEXT' ? 'Konteks kerja › ' : '   '}${facetName(f)}`, k === 'CONTEXT' ? 'Konteks kerja' : 'Rincian', c.facets[f], d.compare?.facets?.[f]?.avg))])] };
    exportsReg.quad = { title: 'Kuadran unit', canvas: 'c-quad', rows: [['Unit', 'Partisipasi %', 'Indeks', 'Kuadran'], ...rows.filter((r) => r.quad).map((r) => [r.name, Math.round(r.rate * 10) / 10, r.overall, QUAD[r.quad][0]])] };
    exportsReg.trend = { title: 'Tren aspek per TW', canvas: 'c-trend', rows: [['TW', 'Periode', 'Indeks', ...DIMS.map((k) => DIM[k].label)], ...d.twTrend.map((t) => [t.tw, t.periodLabel, t.overall ?? '', ...DIMS.map((k) => t.dims[k] ?? '')])] };
    exportsReg.programs = { title: 'Tren program', canvas: 'c-prog', rows: [['Program', 'Total peserta', ...d.programTrend.months], ...d.programTrend.programs.map((p) => [p.name, p.total, ...p.series.map((v) => v ?? '')])] };
    exportsReg.mood = { title: 'Tren mood', canvas: 'c-mood', rows: [['Minggu', ...MOOD_KEYS.map((k) => MOODS[k].label + ' %')], ...d.mood.map((m) => [m.week, ...MOOD_KEYS.map((k) => (m.suppressed ? '' : m.pct[k] || 0))])] };
  }

  function drawUnits() {
    let list = rows.filter((r) => (f.cat === 'ALL' || r.cat === f.cat) && (!f.find || r.name.toLowerCase().includes(f.find.toLowerCase())));
    const hidden = list.filter((r) => r.suppressed || r.val == null); list = list.filter((r) => !r.suppressed && r.val != null);
    list.sort((a, b) => (f.sort === 'asc' ? a.val - b.val : f.sort === 'name' ? a.name.localeCompare(b.name) : f.sort === 'rate' ? b.rate - a.rate : b.val - a.val));
    const show = list.slice(0, f.limit);
    const box = $('[data-unitchart]', view);
    box.innerHTML = show.length ? html`<div class="chart-box" style="height:${Math.max(220, show.length * 30 + 50)}px"><canvas id="c-units"></canvas></div>
      <div class="asp-legend mt"><span><i style="background:${CATC.BAIK}"></i>Baik (≥ ${f1(d.cutoffs.baik)})</span><span><i style="background:${CATC.PENGUATAN}"></i>Perlu Penguatan (${f1(d.cutoffs.penguatan)}–${f1(d.cutoffs.baik)})</span><span><i style="background:${CATC.DUKUNGAN}"></i>Perlu Dukungan (&lt; ${f1(d.cutoffs.penguatan)})</span></div>
      <p class="xs muted mb0">${list.length > show.length ? `Menampilkan ${show.length} dari ${list.length} unit. ` : ''}${hidden.length ? `${hidden.length} kelompok disembunyikan (responden < ${d.minN}).` : ''}</p>` : empty('Tidak ada unit pada filter ini.');
    exportsReg.units = { title: 'Rincian unit', canvas: 'c-units', rows: [['Unit', 'Populasi', 'Responden', 'Partisipasi %', 'Indeks', ...DIMS.map((k) => DIM[k].label), 'Kategori'], ...list.map((r) => [r.name, r.population, r.n, Math.round(r.rate * 10) / 10, r.overall, ...DIMS.map((k) => r.dims?.[k]?.avg ?? ''), CATL[r.cat] || ''])] };
    if (!show.length) return;
    chart($('#c-units', view), { type: 'bar', data: { labels: show.map((r) => r.name), datasets: [{ data: show.map((r) => r.val), backgroundColor: show.map((r) => CATC[r.cat]), borderRadius: 6, barThickness: 18 }] },
      options: { indexAxis: 'y', scales: { x: { min: 0, max: 100, grid: { color: '#EEF2F8' } }, y: { grid: { display: false }, ticks: { autoSkip: false } } }, plugins: { legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => { const r = show[ctx.dataIndex]; return [`${f.metric === 'overall' ? 'Indeks' : f.metric.startsWith('f:') ? facetName(f.metric.slice(2)) : DIM[f.metric].label}: ${f1(r.val)} (${CATL[r.cat]})`, `Partisipasi: ${f1(r.rate)}% (${r.n}/${r.population})`, ...DIMS.map((k) => `${DIM[k].label}: ${f1(r.dims?.[k]?.avg)}`)]; } } } } },
      plugins: [{ id: 'vals', afterDatasetsDraw(ch) { const { ctx } = ch; ctx.save(); ctx.font = '600 11px sans-serif'; ctx.fillStyle = '#14254A'; ch.getDatasetMeta(0).data.forEach((b, i) => ctx.fillText(f1(show[i].val), b.x + 6, b.y + 4)); ctx.restore(); } }] });
  }

  function heatSpec(list, rowHead) {
    const c = d.current; const fk = Object.keys(FACETL).filter((k) => c.facets?.[k]);
    const cols = heatCols((k) => c.dims[k], (k) => c.facets?.[k]);
    const base = { overall: c.overall, ...Object.fromEntries(DIMS.filter((k) => c.dims[k]).map((k) => [k, c.dims[k].avg])), ...Object.fromEntries(fk.map((k) => [`f:${k}`, c.facets[k].avg])) };
    const hr = list.map((r) => ({ label: r.name, n: r.suppressed ? null : r.n, vals: r.suppressed ? {} : { overall: r.overall, ...Object.fromEntries(DIMS.map((k) => [k, r.dims?.[k]?.avg ?? null])), ...Object.fromEntries(fk.map((k) => [`f:${k}`, r.facets?.[k]?.avg ?? null])) } }));
    return { cols, base, baseLabel: d.label, baseN: c.n, rows: hr, rowHead };
  }
  function drawHeat() {
    const spec = heatSpec([...rows].sort((a, b) => (a.suppressed - b.suppressed) || (b.n - a.n)), GROUPS[q.groupBy]);
    $('[data-heat]', view).innerHTML = spec.rows.length ? heatmap(spec) : empty('Belum ada rincian pada cakupan ini.');
    exportsReg.heat = { title: 'Heatmap', rows: heatRows(spec) };
    if (!d.byJabatan) { delete exportsReg.heatj; return; }
    const sj = heatSpec(d.byJabatan, 'Kelompok jabatan');
    $('[data-heatj]', view).innerHTML = sj.rows.length ? heatmap(sj) : empty('Belum ada kelompok jabatan dengan responden cukup.');
    exportsReg.heatj = { title: 'Heatmap kelompok jabatan', rows: heatRows(sj) };
  }

  function drawCharts() {
    const c = d.current; const pts = rows.filter((r) => r.quad);
    chart($('#c-quad', view), { type: 'scatter', data: { datasets: [{ data: pts.map((r) => ({ x: Math.round(r.rate * 10) / 10, y: r.overall })), backgroundColor: pts.map((r) => QUAD[r.quad][2]), pointRadius: 7, pointHoverRadius: 9 }] },
      options: { scales: { x: { min: 0, max: 100, title: { display: true, text: 'Partisipasi assessment (%)' } }, y: { suggestedMin: Math.max(0, Math.floor(Math.min(...pts.map((r) => r.overall), c.overall) - 5)), suggestedMax: Math.min(100, Math.ceil(Math.max(...pts.map((r) => r.overall), c.overall) + 5)), title: { display: true, text: 'Indeks wellbeing' } } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => { const r = pts[ctx.dataIndex]; return `${r.name}: indeks ${f1(r.overall)} · partisipasi ${f1(r.rate)}% · ${QUAD[r.quad][0]}`; } } } } },
      plugins: [{ id: 'quad', beforeDatasetsDraw(ch) {
        const { ctx, chartArea: a, scales: { x, y } } = ch; const px = x.getPixelForValue(f.target); const py = y.getPixelForValue(c.overall);
        const fill = (x0, y0, x1, y1, col) => { ctx.fillStyle = col; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); };
        ctx.save(); fill(px, a.top, a.right, py, 'rgba(30,142,90,.07)'); fill(a.left, a.top, px, py, 'rgba(10,123,216,.07)'); fill(px, py, a.right, a.bottom, 'rgba(201,60,60,.07)'); fill(a.left, py, px, a.bottom, 'rgba(224,112,30,.07)');
        ctx.strokeStyle = '#9AA6BD'; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
        ctx.setLineDash([]); ctx.font = '700 11px sans-serif'; const lab = (t, X, Y, col, al) => { ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(t, X, Y); };
        lab(QUAD.TT[0], a.right - 6, a.top + 14, QUAD.TT[2], 'right'); lab(QUAD.TR[0], a.left + 6, a.top + 14, QUAD.TR[2], 'left'); lab(QUAD.RT[0], a.right - 6, a.bottom - 8, QUAD.RT[2], 'right'); lab(QUAD.RR[0], a.left + 6, a.bottom - 8, QUAD.RR[2], 'left'); ctx.restore();
      }, afterDatasetsDraw(ch) { if (pts.length > 20) return; const { ctx } = ch; ctx.save(); ctx.font = '10px sans-serif'; ctx.fillStyle = '#14254A'; ch.getDatasetMeta(0).data.forEach((p, i) => { const right = p.x > ch.chartArea.right - 90; ctx.textAlign = right ? 'right' : 'left'; ctx.fillText(pts[i].name.replace(/^(Regional Office|Regional Audit Office|KC|KCP|Kantor Kas|BRI Unit) /, (m) => ({ 'Regional Office ': 'RO ', 'Regional Audit Office ': 'RAO ' }[m] || '')), right ? p.x - 9 : p.x + 9, p.y + 3); }); ctx.restore(); } }] });
    const tr = d.twTrend;
    chart($('#c-trend', view), { type: 'line', data: { labels: tr.map((t) => t.tw), datasets: [...DIMS.map((k) => ({ label: DIM[k].label, data: tr.map((t) => t.dims[k] ?? null), borderColor: DIM[k].color, backgroundColor: DIM[k].color, tension: 0.3, spanGaps: true })),
      { label: 'Indeks', data: tr.map((t) => t.overall), borderColor: '#14254A', borderDash: [6, 4], backgroundColor: '#14254A', tension: 0.3, spanGaps: true }] },
      options: { scales: { y: { suggestedMin: 40, suggestedMax: 80 } }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { afterTitle: (it) => `Periode ${tr[it[0].dataIndex].periodLabel}` } } } } });
    if (d.programTrend.programs.length) {
      const pal = ['#0A7BD8', '#F37021', '#1E8E5A', '#E8578A', '#7A5AF8', '#14254A'];
      chart($('#c-prog', view), { type: 'line', data: { labels: d.programTrend.months, datasets: d.programTrend.programs.map((p, i) => ({ label: p.name, data: p.series, borderColor: pal[i], backgroundColor: pal[i], tension: 0.3, spanGaps: false })) },
        options: { scales: { y: { beginAtZero: true, title: { display: true, text: 'Peserta unik' } } }, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } } } });
    }
    chart($('#c-mood', view), { type: 'bar', data: { labels: d.mood.map((m) => m.week), datasets: MOOD_KEYS.map((k) => ({ label: MOODS[k].label, data: d.mood.map((m) => (m.suppressed ? null : m.pct[k] || 0)), backgroundColor: MOODS[k].color })) },
      options: { scales: { x: { stacked: true }, y: { stacked: true, max: 100, ticks: { callback: (v) => v + '%' } } }, plugins: { legend: { position: 'bottom' } } } });
  }

  on(view, 'change', '[data-src]', (e, s) => { const h = `#/${cfg.view}/dashboard`; location.hash = s.value === 'sys' ? h : `${h}?src=pilot&id=${Number(s.value)}`; });
  on(view, 'change', '[data-q]', async (e, s) => {
    const before = { ...q }; q[s.dataset.q] = s.value; if (s.dataset.q === 'unit' && s.value && q.groupBy === 'ro') q.groupBy = 'uko';
    try { await load(); } catch (ex) { toast(ex.message, 'error'); Object.assign(q, before); render(); }
  });
  on(view, 'change', '[data-f]', (e, s) => { f[s.dataset.f] = ['limit', 'target'].includes(s.dataset.f) ? Number(s.value) || f[s.dataset.f] : s.value; if (s.dataset.f === 'target') { render(); return; } rows = rowsOf(); drawUnits(); });
  on(view, 'input', '[data-f="find"]', (e, s) => { f.find = s.value; drawUnits(); });
  on(view, 'click', '[data-dl]', async (e, b) => {
    const x = exportsReg[b.dataset.card]; if (!x) return;
    const name = `${x.title} - ${d.label} - ${d.tw.label}`.replace(/[\\/:*?"<>|]+/g, '-');
    if (b.dataset.dl === 'png') { const cv = $(`#${x.canvas}`, view); if (!cv) return; const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height + 40; const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); g.fillStyle = '#14254A'; g.font = `bold ${Math.round(14 * devicePixelRatio)}px sans-serif`; g.fillText(name, 10, 26); g.drawImage(cv, 0, 40); out.toBlob((bl) => saveFile(bl, `${name}.png`)); return; }
    if (b.dataset.dl === 'csv') { saveFile(new Blob([csv(x.rows)], { type: 'text/csv;charset=utf-8' }), `${name}.csv`); api.post('/api/analytics/export-log', { card: b.dataset.card, view: q.view }).catch(() => {}); return; }
    try { await navigator.clipboard.writeText(tsv(x.rows)); toast('Data disalin — tempel ke Excel/PowerPoint.', 'success'); } catch { toast('Peramban tidak mengizinkan salin otomatis. Gunakan CSV.', 'error'); }
  });
  on(view, 'click', '[data-xlsx]', async () => {
    const sheets = Object.entries(exportsReg).map(([, x]) => ({ name: x.title.slice(0, 31), header: true, rows: x.rows, widths: x.rows[0].map((_, i) => (i === 0 ? 40 : 16)) }));
    sheets.unshift({ name: 'Info', rows: [['Dashboard Wellbeing'], ['Cakupan', d.label], ['Triwulan', d.tw.label], ['Periode assessment', d.periodLabel], ['Pembanding', d.compare ? `${d.compare.tw.label} (${d.compare.periodLabel})` : '-'], ['Catatan', `Data agregat; kelompok < ${d.minN} orang disembunyikan. Tidak untuk penilaian kinerja.`]], widths: [22, 70], titleRows: [0] });
    saveFile(new Blob([await writeXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Dashboard-Wellbeing-${d.label}-${d.tw.label}.xlsx`.replace(/\s+/g, '-'));
    api.post('/api/analytics/export-log', { card: 'xlsx', view: q.view }).catch(() => {});
  });
  const err = (e) => { view.innerHTML = html`<div class="card"><div class="alert danger">${icon('lock')}<div>${e.message}</div></div></div>`; };
  await load().catch(err);
}

export const unitDash = (view) => dashboard(view, { view: 'unit', intro: html`<div class="alert">${icon('users')}<div><b>Wellbeing Unit — ${state.me.user.leads_unit_name}</b><br><span class="small">Sebagai atasan, Anda hanya melihat data <b>agregat</b> unit kerja yang Anda pimpin. Hasil individu tidak pernah ditampilkan kepada atasan.</span></div></div>` });
// Admin RO & Super Admin: Dashboard HC 4 tab (hcdash.js) untuk kedua sumber data; atasan tetap memakai dashboard() di atas. #/ctr/pilot (Instrumen & Riset) tetap pilot.js.
export const roDash = async (view, params, query = {}) => (await import('./hcdash.js')).hcDash(view, query.src === 'pilot' ? { view: 'ro', pilot: Number(query.id) || null } : { view: 'ro' });
export const ctrDash = async (view, params, query = {}) => (await import('./hcdash.js')).hcDash(view, query.src === 'pilot' ? { view: 'ctr', pilot: Number(query.id) || null } : { view: 'ctr' });

// ================= Beranda admin (CTR / Admin RO) =================
export async function adminHome(view) {
  const ctr = has('SUPER_ADMIN'); const me = state.me.user;
  const vw = ctr ? 'ctr' : 'ro';
  const [d, tasks, events, surveys] = await Promise.all([
    api.get(`/api/analytics/story?view=${vw}&groupBy=${ctr ? 'ro' : 'uko'}`).catch(() => null),
    (ctr ? api.get('/api/monitoring/board') : api.get('/api/monitoring/case')).catch(() => null),
    api.get(`/api/admin/events?from=${encodeURIComponent(new Date().toISOString())}&to=${encodeURIComponent(new Date(Date.now() + 14 * 864e5).toISOString())}`).catch(() => []),
    ctr ? api.get('/api/admin/lab/surveys').catch(() => []) : Promise.resolve([]),
  ]);
  const h = new Date().getHours(); const greet = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
  const c = d?.current;
  const todo = [];
  if (ctr && tasks?.cases) {
    const rev = tasks.cases.filter((x) => x.stage === 3).length; const ev = tasks.cases.filter((x) => x.stage === 5).length;
    if (rev) todo.push(['📥', `${rev} wilayah menunggu tinjauan ringkasan`, '#/ctr/monitoring']); if (ev) todo.push(['✅', `${ev} wilayah menunggu evaluasi`, '#/ctr/monitoring']);
    const pr = tasks.cases.filter((x) => x.priority).length; if (pr) todo.push(['⚑', `${pr} wilayah dalam perhatian khusus`, '#/ctr/monitoring']);
  } else if (tasks?.case) {
    const s = tasks.case.stage;
    todo.push([s <= 2 ? '📝' : s === 4 ? '🚀' : '⏳', s <= 2 ? 'Kirim ringkasan kondisi wilayah ke Pusat' : s === 3 ? 'Ringkasan terkirim — menunggu tinjauan Pusat' : s === 4 ? `Jalankan tindak lanjut (${tasks.plans.filter((p) => p.status === 'SELESAI').length}/${tasks.plans.length} action plan selesai)` : s === 5 ? 'Laporan terkirim — menunggu evaluasi Pusat' : 'Siklus monitoring selesai', '#/ro/monitoring']);
    const late = tasks.plans.filter((p) => p.due_date && p.status !== 'SELESAI' && new Date(p.due_date) < new Date()).length; if (late) todo.push(['⏰', `${late} action plan melewati tenggat`, '#/ro/monitoring']);
  }
  const runSurvey = surveys.filter((s) => s.status === 'TERBIT'); if (runSurvey.length) todo.push(['🗳️', `${runSurvey.length} survei berjalan · ${fmtNum(runSurvey.reduce((a, s) => a + s.responses, 0), 0)} respons`, '#/ctr/lab?tab=survei']);
  if (!todo.length) todo.push(['🌤️', 'Tidak ada tugas mendesak hari ini.', ctr ? '#/ctr/monitoring' : '#/ro/monitoring']);
  const facts = d ? storyFacts(d, (d.current.breakdown || []).map((r) => ({ ...r, rate: r.population ? (r.n / r.population) * 100 : 0, quad: r.suppressed || r.overall == null ? null : `${r.overall >= d.current.overall ? 'T' : 'R'}${(r.population ? (r.n / r.population) * 100 : 0) >= 80 ? 'T' : 'R'}` }))).slice(0, 4) : [];
  const tiles = [['#/' + (ctr ? 'ctr' : 'ro') + '/monitoring', 'activity', 'Monitoring & Laporan', 'Tugas wilayah & laporan TW'], [ctr ? '#/ctr/dashboard' : '#/ro/dashboard', 'chart', 'Dashboard', 'Kuadran, tren, cerita data'],
    ['#/ops', 'calendar', 'Program & Kegiatan', 'Kalender, program, komunitas, Talks & Si SoBat, konten'], ...(ctr ? [['#/ctr/lab', 'flask', 'Instrumen & Riset', 'Butir, analisis, survei, parameter'], ['#/ctr/users', 'key', 'Pengguna & Role', 'Hak akses & akun fungsional']] : [])];
  view.innerHTML = html`<div class="stack admin-home">
    <div class="hero hero-compact admin-hero"><div class="row gap" style="position:relative;z-index:1"><div style="flex:1;min-width:240px">
      <p class="small mb0" style="opacity:.85">${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <h1 class="mb0">${greet}, ${me.name} 👋</h1><p class="mb0" style="opacity:.92">${ctr ? 'Pantau wellbeing seluruh BRI dan dukung setiap wilayah hari ini.' : `Pantau wellbeing ${me.ro_name} dan unit kerja di bawahnya.`}</p></div>
      <div class="admin-mascots" aria-hidden="true">${DIMS.map((k) => mascot(k, 54))}</div></div></div>
    ${c && !c.suppressed ? html`<div class="grid g4">${[['Indeks wellbeing', f1(c.overall), d.compare ? delta(c.overall - d.compare.overall) + ' vs ' + d.compare.tw.label : d.tw.label, d.compare ? dcls(c.overall - d.compare.overall) : ''], ['Partisipasi assessment', `${f1(c.responseRate)}%`, `${fmtNum(c.n, 0)} dari ${fmtNum(c.population, 0)} pegawai`, ''], ['Ikut program (90 hari)', `${f1(c.participation?.rate)}%`, `${fmtNum(c.participation?.participants, 0)} pegawai`, ''], ['Aspek prioritas', DIM[DIMS.filter((k) => c.dims[k]).sort((a, b) => c.dims[a].avg - c.dims[b].avg)[0]]?.label || '-', 'skor rata-rata terendah', '']]
      .map(([l, v, s, cl]) => html`<div class="card stat"><div class="l">${l}</div><div class="v">${v}</div><div class="xs ${cl}">${s}</div></div>`)}</div>` : ''}
    <div class="grid g-main">
      <section class="card"><h3>Perlu tindakan Anda</h3><div class="list">${todo.map(([e, t, href]) => html`<a class="rec" href="${href}"><div class="rec-ico" style="background:var(--bri-50);font-size:1.3rem">${e}</div><div class="grow"><b class="small">${t}</b></div>${icon('right', 18)}</a>`)}</div>
        ${c && !c.suppressed ? html`<h3 class="mt">Kondisi aspek · ${d.tw.label}</h3><div class="grid g2">${DIMS.filter((k) => c.dims[k]).map((k) => { const x = c.dims[k]; const p = d.compare?.dims[k]; const dv = p ? x.avg - p.avg : null;
          return html`<div class="asp-card"><div class="row between nowrap"><b style="color:${DIM[k].color}">${DIM[k].happy}</b><span class="asp-score" style="font-size:1.25rem">${f1(x.avg)}</span></div>
            <div class="asp-bar"><i style="width:${x.pct.BAIK}%;background:${CATC.BAIK}"></i><i style="width:${x.pct.PENGUATAN}%;background:${CATC.PENGUATAN}"></i><i style="width:${x.pct.DUKUNGAN}%;background:${CATC.DUKUNGAN}"></i></div>
            <div class="xs muted">Baik ${f1(x.pct.BAIK)}% · Penguatan ${f1(x.pct.PENGUATAN)}% · Dukungan ${f1(x.pct.DUKUNGAN)}%${p ? html` · <span class="${dcls(dv)}">${delta(dv)}</span>` : ''}</div></div>`; })}</div>` : ''}</section>
      <section class="card"><h3>${icon('sparkle', 18)} Cerita minggu ini</h3>${facts.length ? html`<ol class="story-list">${facts.map(([ic, t]) => html`<li><span class="story-ico">${MOODS[ic] ? '🌤️' : icon(ic, 16)}</span><span>${t}</span></li>`)}</ol>` : empty('Belum ada data yang cukup.')}<a class="btn sm ghost mt" href="${ctr ? '#/ctr/dashboard' : '#/ro/dashboard'}">Buka dashboard lengkap ›</a></section></div>
    <div class="grid g3">${tiles.map(([h2, i, t, s]) => html`<a class="rec admin-tile" href="${h2}"><div class="rec-ico" style="background:var(--bri-50);color:#00529C">${icon(i, 22)}</div><div class="grow"><b class="small">${t}</b><div class="xs muted">${s}</div></div></a>`)}</div>
    <section class="card"><div class="card-head"><h3 class="mb0">Agenda 14 hari ke depan</h3><a class="small bold" href="#/ops?tab=kalender">Lihat kalender ›</a></div>
      ${events.length ? html`<div class="list">${events.slice(0, 5).map((e) => html`<div class="ev-item"><div class="ev-date"><small>${new Date(e.start_at).toLocaleDateString('id-ID', { month: 'short' })}</small><b>${new Date(e.start_at).getDate()}</b></div><div style="flex:1;min-width:0"><b class="small">${e.title}</b><div class="xs muted">${fmtDateTime(e.start_at)} · ${e.target_label}</div></div><span class="badge ${e.scope === 'NASIONAL' ? '' : 'gray'}">${e.registered} daftar</span></div>`)}</div>` : empty('Tidak ada agenda dalam 14 hari ke depan.', '📅')}</section>
  </div>`;
}
