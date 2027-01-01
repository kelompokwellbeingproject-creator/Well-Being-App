// Instrumen & Riset (CTR) — pusat kerja: ringkasan tindak lanjut, instrumen & butir (unggah Excel / tambah soal),
// analisis butir (psikometri dari respons sistem), hasil piloting, survei, serta parameter & aturan.
import { api, html, $, $$, on, toast, modal, confirmBox, formData, download, DIM, DIMS, CAT, fmtDate, fmtDateTime, fmtNum, empty, saveFile } from '../core.js';
import { icon } from '../art.js';
import { rerender } from '../app.js';
import { readXlsx, readCsv, kuesionerTemplate, parseKuesioner, writeXlsx } from '../xlsx.js';
import { parsePilotWorkbook, PILOT_SCHEMA } from '../pilot-parse.js';

const TABS = [['ringkasan', 'compass', 'Ringkasan'], ['instrumen', 'file', 'Instrumen & Butir'], ['riset', 'flask', 'Analisis Butir'], ['pilot', 'chart', 'Hasil Piloting'], ['survei', 'chat', 'Survei'], ['parameter', 'sliders', 'Parameter & Aturan']];
const STAGES = [['EARLY', 'Early Career'], ['MID', 'Mid Career'], ['PRE', 'Pre-retirement']];
const LIKERT = ['Sangat tidak setuju', 'Tidak setuju', 'Netral', 'Setuju', 'Sangat setuju'];
const TYPE_LABEL = { LIKERT5: 'Skala 1–5', PILIHAN: 'Pilihan', TEKS: 'Isian teks' };
// Skala jawaban butir assessment (selaras server/lib/rules.js ANSWER_TYPES).
const SCALES = { LIKERT5: { label: 'Likert 1–5 (setuju)', opts: LIKERT }, AGREE4: { label: '4 poin setuju (STS–SS)', opts: ['Sangat Tidak Setuju', 'Tidak Setuju', 'Setuju', 'Sangat Setuju'] }, FREQ4: { label: '4 poin frekuensi', opts: ['Tidak Pernah', 'Pernah', 'Sering', 'Selalu'] } };
const scaleOf = (it) => SCALES[it?.answer_type] || SCALES.LIKERT5;
const FACETS = { EH: ['SOUL', 'Kesehatan emosi'], PB: ['SOUL', 'Bebas burnout'], FS: ['FINANCIAL', 'Keamanan finansial'], PH: ['PHYSIC', 'Kesehatan fisik'], SC: ['SOCIAL', 'Keterhubungan sosial'], PS: ['SOCIAL', 'Rasa aman psikologis'], WDD: ['CONTEXT', 'Tuntutan kerja terkelola'], WDR: ['CONTEXT', 'Sumber daya kerja'] };
const DIMX = (k) => DIM[k] || { label: 'Konteks Kerja', happy: 'Konteks Kerja', color: '#64748b' };
const STATUS_BADGE = { DRAFT: 'gray', PILOT: 'orange', FINAL: 'ok', DRAF: 'gray', TERBIT: 'ok', SELESAI: '' };
const dimLabel = (k) => (k ? DIMX(k).label : '—');

export async function lab(view, params, query) {
  const tab = TABS.some(([k]) => k === query.tab) ? query.tab : 'ringkasan';
  document.getElementById('page-title').textContent = 'Instrumen & Riset';
  view.innerHTML = html`<nav class="seg-tabs lab-tabs" aria-label="Instrumen dan riset">${TABS.map(([k, i, l]) => html`<a href="#/ctr/lab?tab=${k}" class="${tab === k ? 'on' : ''}" ${tab === k ? html`aria-current="page"` : ''}>${icon(i, 16)} ${l}</a>`)}</nav><div data-lab></div>`;
  const el = $('[data-lab]', view);
  await ({ ringkasan, instrumen, survei, riset, pilot, parameter })[tab](el, query);
}
// ================= Hasil piloting (dataset agregat) =================
/** Unggah hasil piloting dalam jendela (dipakai di tab Hasil Piloting, Ringkasan, dan dashboard piloting kosong) — tidak berpindah halaman. */
export function pilotUploadModal(minN) {
  let parsed = null;
  modal(html`<h2>Unggah hasil piloting</h2><p class="small muted">Workbook hasil uji psikometri diolah di peramban; hanya data agregat (n ≥ ${minN}) yang dikirim & disimpan.</p>
    <form data-up><label class="field"><span>Judul dataset</span><input name="title" maxlength="120" placeholder="mis. Piloting WBA — Desember 2026"></label>
      <label class="field"><span>Workbook (.xlsx)</span><input type="file" name="file" accept=".xlsx" required></label>
      <button class="btn primary">${icon('download', 16)} Olah & pratinjau</button></form><div data-prev></div>`, { size: 'lg', label: 'Unggah hasil piloting', onMount: (m, close) => {
    on(m, 'submit', '[data-up]', async (ev) => {
      ev.preventDefault(); const fm = ev.target; const file = fm.file.files[0]; if (!file) return;
      if (file.size > 25 * 1024 * 1024) { toast('Ukuran file maksimal 25 MB.', 'error'); return; }
      const box = $('[data-prev]', m); box.innerHTML = html`<p class="small muted mt">Mengolah workbook…</p>`;
      try {
        const book = await readXlsx(await file.arrayBuffer());
        parsed = parsePilotWorkbook(book.sheets, { minN, title: fm.title.value.trim() || undefined });
        if (parsed.schema !== PILOT_SCHEMA) throw new Error('Format hasil olahan tidak dikenal.');
        box.innerHTML = html`<div class="alert mt">${icon('clipboard')}<div><b>${parsed.title}</b><br><span class="small">${fmtNum(parsed.n, 0)} responden · ${parsed.facets.length} rincian aspek · ${parsed.items.length} butir · ${parsed.units.length} unit ditampilkan (${fmtNum(parsed.unitsHidden, 0)} responden di unit &lt; ${minN} disembunyikan) · ${parsed.groups.length} variabel demografis · indeks profil ${fmtNum(parsed.overall.index, 1)}.</span></div></div>
          <div class="row gap mt"><button class="btn primary" data-save>${icon('check', 16)} Simpan agregat</button><button class="btn ghost" data-cancel>Batal</button></div>`;
      } catch (ex) { parsed = null; box.innerHTML = html`<div class="alert danger mt">${icon('lock')}<div>${ex.message || 'Workbook tidak dapat dibaca.'}</div></div>`; }
    });
    on(m, 'click', '[data-cancel]', () => close());
    on(m, 'click', '[data-save]', async (e, b) => {
      if (!parsed) return; b.disabled = true;
      try { const r = await api.post('/api/admin/lab/pilots', parsed); close(); toast(`Dataset tersimpan (${fmtNum(r.n, 0)} responden). Buka dari tab Hasil Piloting atau Dashboard HC.`, 'success'); rerender(); } catch (ex) { b.disabled = false; toast(ex.message, 'error'); }
    });
  } });
}

async function pilot(el) {
  const meta = await api.get('/api/admin/lab/pilots');
  el.innerHTML = html`<div class="stack">
    <div class="card"><div class="card-head"><div><h2 class="mb0">Hasil piloting instrumen</h2><p class="small muted mb0">Unggah workbook hasil uji psikometri. Hanya data agregat (n ≥ ${meta.minN}) yang disimpan.</p></div>
      <button class="btn primary" data-upload>${icon('download', 16)} Unggah hasil piloting</button></div>
      ${meta.datasets.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Judul</th><th>Periode</th><th class="num">Responden</th><th>Diunggah</th><th></th></tr></thead><tbody>
      ${meta.datasets.map((x) => html`<tr><td><b>${x.title}</b></td><td>${x.periodLabel || '—'}</td><td class="num">${fmtNum(x.n, 0)}</td><td class="small">${fmtDateTime(x.createdAt)}${x.createdBy ? html`<div class="xs muted">${x.createdBy}</div>` : ''}</td>
        <td class="row gap nowrap"><a class="btn sm primary" href="#/ctr/pilot?id=${x.id}">${icon('chart', 16)} Buka dashboard</a><button class="btn sm ghost" data-del="${x.id}" aria-label="Hapus dataset">${icon('trash', 16)}</button></td></tr>`)}</tbody></table></div>` : empty('Belum ada dataset piloting.')}</div>
  </div>`;
  on(el, 'click', '[data-upload]', () => pilotUploadModal(meta.minN));
  on(el, 'click', '[data-del]', async (e, b) => {
    if (!(await confirmBox('Hapus dataset piloting ini? Dashboard terkait tidak dapat dibuka lagi.'))) return;
    try { await api.del(`/api/admin/lab/pilots/${b.dataset.del}`); toast('Dataset dihapus.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
}

// Rute lama tetap berfungsi (diarahkan ke tab yang sesuai)
export const labResearch = (v, p, q) => lab(v, p, { ...q, tab: 'riset' });
export const labInstrument = (v, p, q) => lab(v, p, { ...q, tab: 'instrumen' });
export const labRules = (v, p, q) => lab(v, p, { ...q, tab: 'parameter' });

// ================= 1. Ringkasan: pusat kerja =================
const ACT_LABEL = { INSTRUMENT_UPDATE: 'Memperbarui instrumen', INSTRUMENT_VERSION: 'Membuat versi instrumen', ITEMS_IMPORT: 'Mengimpor butir', ITEM_CREATE: 'Menambah butir', ITEM_UPDATE: 'Mengubah butir',
  SURVEY_CREATE: 'Membuat survei', SURVEY_UPDATE: 'Memperbarui survei', SURVEY_DELETE: 'Menghapus survei', PILOT_UPLOAD: 'Mengunggah hasil piloting', PILOT_DELETE: 'Menghapus dataset piloting',
  PARAMS_UPDATE: 'Mengubah parameter', MAPPING_UPDATE: 'Mengubah peta rekomendasi', RESEARCH_EXPORT: 'Mengekspor data riset', RESEARCH_CODEBOOK: 'Mengunduh codebook' };
const USE_LABEL = { PERIODIK: 'Dipakai: assessment triwulan', MINI: 'Dipakai: cek cepat (mini)' };
const LEVEL = { high: ['Prioritas', '#C93C3C'], mid: ['Perlu dicek', '#E0A21A'], low: ['Info', '#0A7BD8'] };

async function ringkasan(el) {
  const o = await api.get('/api/admin/lab/overview');
  const act = o.instruments.filter((i) => i.isActive);
  const insCard = (i) => html`<div class="ins-health">
    <div class="row between nowrap"><div><b>${i.name}</b><div class="xs muted">${i.code} · v${i.version}</div></div><span class="badge ${STATUS_BADGE[i.status]}">${i.status}</span></div>
    ${i.use ? html`<span class="leaf mt">${USE_LABEL[i.use]}</span>` : html`<span class="xs muted mt">Belum dipakai untuk pengisian</span>`}
    <div class="ih-stats"><div><b>${i.items}</b><span>butir aktif</span></div><div><b>${fmtNum(i.responses, 0)}</b><span>respons</span></div><div><b>${i.scales ? `${i.reliable}/${i.scales}` : '—'}</b><span>rincian α ≥ 0,70</span></div></div>
    ${i.scales ? html`<div class="pbar" title="Rincian dengan reliabilitas memadai"><span style="width:${Math.round((i.reliable / i.scales) * 100)}%"></span></div>` : ''}
    <div class="row gap wrap xs mt">${i.priority ? html`<span class="badge low">${i.priority} butir prioritas revisi</span>` : html`<span class="badge ok">Tidak ada butir prioritas</span>`}${i.watch ? html`<span class="badge gray">${i.watch} dipantau</span>` : ''}</div>
    <div class="row gap mt"><a class="btn sm" href="#/ctr/lab?tab=instrumen&i=${encodeURIComponent(i.code)}">${icon('file', 14)} Butir</a>${i.responses ? html`<a class="btn sm ghost" href="#/ctr/lab?tab=riset&i=${encodeURIComponent(i.code)}">${icon('flask', 14)} Analisis</a>` : ''}</div></div>`;
  el.innerHTML = html`<div class="stack">
    <div class="grid g-main">
      <section class="card"><div class="card-head"><div><h2 class="mb0">Perlu ditindaklanjuti</h2><p class="small muted mb0">Disusun otomatis dari kualitas butir, reliabilitas, dan status survei.</p></div><span class="badge ${o.actions.some((a) => a.level === 'high') ? 'low' : o.actions.length ? 'mid' : 'ok'}">${o.actions.length || 'Beres'}</span></div>
        ${o.actions.length ? html`<ul class="act-list">${o.actions.map((a) => html`<li><span class="act-dot" style="background:${LEVEL[a.level][1]}" title="${LEVEL[a.level][0]}"></span><span class="act-ico">${icon(a.icon, 16)}</span><span class="grow small">${a.text}</span><a class="btn sm ghost nowrap" href="${a.href}">${a.cta} ${icon('right', 14)}</a></li>`)}</ul>`
          : empty('Tidak ada yang perlu ditindaklanjuti. Instrumen, survei, dan data riset dalam kondisi baik.', '✅')}</section>
      <section class="card"><h3>Sekilas</h3><div class="mini-stats">
        ${[['Instrumen aktif', act.length, 'file'], ['Respons assessment', fmtNum(act.reduce((s, i) => s + i.responses, 0), 0), 'users'], ['Survei berjalan', o.surveys.running, 'chat'], ['Dataset piloting', o.pilots.count, 'chart']]
          .map(([l, v, ic]) => html`<div><span class="act-ico">${icon(ic, 16)}</span><span class="grow small muted">${l}</span><b>${v}</b></div>`)}</div>
        <div class="row gap wrap mt"><button type="button" class="btn sm primary" data-newsv>${icon('plus', 14)} Survei baru</button><button type="button" class="btn sm ghost" data-uppilot>${icon('download', 14)} Unggah piloting</button></div>
        ${o.pilots.latest ? html`<p class="xs muted mb0 mt">Piloting terbaru: <a href="#/ctr/pilot?id=${o.pilots.latest.id}">${o.pilots.latest.title}</a> · n=${fmtNum(o.pilots.latest.n, 0)}</p>` : ''}</section></div>

    <section class="card"><div class="card-head"><div><h2 class="mb0">Kondisi instrumen</h2><p class="small muted mb0">Reliabilitas dihitung dari seluruh respons pegawai yang memberi persetujuan.</p></div></div>
      <div class="ins-grid">${o.instruments.map(insCard)}</div></section>

    <section class="card"><h3>Aktivitas terbaru</h3>${o.activity.length ? html`<div class="tbl-wrap"><table class="tbl"><tbody>${o.activity.map((a) => html`<tr><td class="small nowrap">${fmtDateTime(a.at)}</td><td class="small">${a.actor}</td><td class="small">${ACT_LABEL[a.action] || a.action}${a.ref != null ? html` <code class="xs">${a.ref}</code>` : ''}</td></tr>`)}</tbody></table></div>` : html`<p class="small muted mb0">Belum ada perubahan instrumen, survei, atau parameter yang tercatat.</p>`}</section>
  </div>`;
  // Aksi cepat dibuka di tempat (jendela), bukan pindah tab — Batal mengembalikan ke Ringkasan.
  on(el, 'click', '[data-newsv]', async () => { const [ins, aud] = await Promise.all([api.get('/api/admin/instruments'), api.get('/api/admin/event-audience')]); surveyEditor(null, ins, aud); });
  on(el, 'click', '[data-uppilot]', async () => pilotUploadModal((await api.get('/api/admin/lab/pilots')).minN));
}

// ================= 2. Instrumen & butir =================
const SCALE_SHORT = { LIKERT5: '1–5 setuju', AGREE4: '4 setuju', FREQ4: '4 frekuensi' };
const ASPECT_ORDER = [...DIMS, 'CONTEXT'];
const facetOrder = (k) => Object.keys(FACETS).indexOf(k);
async function instrumen(el, query) {
  const [list, ov] = await Promise.all([api.get('/api/admin/instruments'), api.get('/api/admin/lab/overview')]);
  const cur = list.find((i) => i.code === query.i) || list.find((i) => i.code === 'WBA-34') || list[0];
  const meta = ov.instruments.find((x) => x.id === cur.id) || {};
  const locked = cur.status === 'FINAL';
  // Kualitas butir dari analisis respons (bila instrumen sudah dipakai).
  const rs = cur.responses ? await api.get(`/api/admin/research/summary?instrument=${encodeURIComponent(cur.code)}`).catch(() => null) : null;
  const q = new Map((rs?.dims || []).flatMap((x) => x.items.map((i) => [i.code, { ...i, alpha: x.alpha }])));
  const alphaOf = Object.fromEntries((rs?.dims || []).map((x) => [x.scale, x.alpha]));
  const f = { find: '', facet: '', quality: '', inactive: true };
  const facetsUsed = [...new Set(cur.items.map((x) => x.facet || x.dimension))];

  const qualityBadge = (it) => { const x = q.get(it.code); if (!x || x.noData) return html`<span class="xs muted">${cur.responses ? 'belum ada data' : '—'}</span>`;
    return x.severity === 'PRIORITAS' ? html`<span class="badge low" title="${x.issues.map((z) => z.label).join(' · ')}">Prioritas</span>` : x.severity === 'PANTAU' ? html`<span class="badge gray" title="${x.issues.map((z) => z.label).join(' · ')}">Pantau</span>` : html`<span class="badge ok">Baik</span>`; };
  function rowsHtml() {
    const s = f.find.trim().toLowerCase();
    const its = cur.items.filter((it) => (f.inactive || it.is_active) && (!f.facet || (it.facet || it.dimension) === f.facet || it.dimension === f.facet)
      && (!f.quality || q.get(it.code)?.severity === f.quality) && (!s || [it.code, it.text, it.indicator, it.tip, FACETS[it.facet]?.[1]].some((x) => String(x || '').toLowerCase().includes(s))));
    if (!its.length) return html`<tr><td colspan="6">${empty('Tidak ada butir yang cocok dengan filter.')}</td></tr>`;
    const out = [];
    for (const a of ASPECT_ORDER) {
      const ai = its.filter((x) => x.dimension === a); if (!ai.length) continue;
      out.push(html`<tr class="grp-a"><td colspan="6" style="color:${DIMX(a).color}">${DIMX(a).happy}${a === 'CONTEXT' ? html` <span class="leaf">tidak masuk indeks</span>` : ''}</td></tr>`);
      const fs = [...new Set(ai.map((x) => x.facet || ''))].sort((x, y) => facetOrder(x) - facetOrder(y));
      for (const fk of fs) {
        const fi = ai.filter((x) => (x.facet || '') === fk);
        if (fk) out.push(html`<tr class="grp-f"><td colspan="6">${FACETS[fk]?.[1] || fk} <span class="muted">(${fk})</span> · ${fi.filter((x) => x.is_active).length} butir aktif${alphaOf[fk] != null ? html` · <span class="${alphaOf[fk] < 0.7 ? 'down' : 'up'}">α ${fmtNum(alphaOf[fk], 2)}</span>` : ''}</td></tr>`);
        for (const it of fi) out.push(html`<tr class="${it.is_active ? '' : 'inactive'}"><td class="nowrap"><code>${it.code}</code>${it.red_flag_threshold ? html`<div><span class="badge low xs" title="Jawaban ≥ ${it.red_flag_threshold} memicu tindak lanjut HSC">red flag ≥ ${it.red_flag_threshold}</span></div>` : ''}</td>
          <td><b class="small">${it.indicator || '—'}</b><div class="small">${it.text}</div>${it.tip ? html`<div class="xs muted tip-line" title="${it.tip}">💡 ${it.tip}</div>` : ''}</td>
          <td class="xs nowrap">${SCALE_SHORT[it.answer_type] || scaleOf(it).label}</td><td>${it.reverse ? html`<span class="leaf">Reverse</span>` : html`<span class="xs muted">Positif</span>`}</td>
          <td>${it.is_active ? qualityBadge(it) : html`<span class="badge gray">Nonaktif</span>`}</td>
          <td>${locked ? '' : html`<button class="icon-btn sm" data-item="${it.id}" aria-label="Ubah ${it.code}" title="Ubah">${icon('edit', 16)}</button>`}</td></tr>`);
      }
    }
    return html`${out}`;
  }
  const steps = ['DRAFT', 'PILOT', 'FINAL'];
  el.innerHTML = html`<div class="stack">
    <div class="ins-pick">${list.map((i) => { const m = ov.instruments.find((x) => x.id === i.id) || {}; return html`<a class="ins-card ${i.id === cur.id ? 'on' : ''}" href="#/ctr/lab?tab=instrumen&i=${encodeURIComponent(i.code)}"><b>${i.name}</b><span class="xs muted">${i.code} · v${i.version}${m.use ? ` · ${m.use === 'PERIODIK' ? 'triwulan' : 'mini'}` : ''}</span><span class="row gap"><span class="badge ${STATUS_BADGE[i.status]}">${i.status}</span><span class="xs">${i.items.filter((x) => x.is_active).length} butir · ${fmtNum(i.responses, 0)} respons</span></span></a>`; })}</div>
    <div class="card"><div class="card-head"><div><h2 class="mb0">${cur.name}</h2><p class="small muted mb0">${cur.description || ''}${meta.use ? html` · <b>${USE_LABEL[meta.use]}</b>` : ''}</p></div>
      <div class="stepper" role="group" aria-label="Status instrumen">${steps.map((s, i) => html`<button type="button" data-status="${s}" class="${cur.status === s ? 'on' : steps.indexOf(cur.status) > i ? 'done' : ''}" ${locked && s !== 'FINAL' ? 'disabled' : ''} aria-pressed="${cur.status === s}">${s}</button>`)}</div></div>
      <div class="row gap wrap mb">
        <button class="btn primary sm" data-add ${locked ? 'disabled' : ''}>${icon('plus', 16)} Tambah soal</button>
        <button class="btn sm" data-import ${locked ? 'disabled' : ''}>${icon('download', 16)} Unggah Excel / CSV</button>
        <button class="btn sm ghost" data-preview>${icon('play', 16)} Pratinjau</button>
        <button class="btn sm ghost" data-version>${icon('refresh', 16)} Buat versi baru</button>
        <span class="spacer"></span>
        <button class="btn sm ghost" data-tpl title="Format Excel kosong">${icon('file', 16)} Format Excel</button>
        <button class="btn sm ghost" data-export title="Unduh semua butir instrumen ini">${icon('download', 16)} Ekspor butir</button></div>
      ${locked ? html`<div class="alert warn">${icon('lock')}<div>Instrumen <b>FINAL</b> terkunci agar hasil antar-periode tetap sebanding. Gunakan <b>Buat versi baru</b> untuk mengubah butir.</div></div>`
        : cur.responses ? html`<div class="alert">${icon('clipboard')}<div>Sedang dipakai (${fmtNum(cur.responses, 0)} respons). Butir baru langsung ditanyakan pada pengisian berikutnya; untuk perubahan besar gunakan <b>Buat versi baru</b>.</div></div>` : ''}
      <div class="row gap wrap unit-filter mt">
        <input data-ff="find" aria-label="Cari butir" type="search" placeholder="Cari kode, indikator, atau pertanyaan…" style="flex:1;min-width:220px">
        <label class="small">Rincian <select data-ff="facet" style="width:auto"><option value="">Semua</option>${ASPECT_ORDER.filter((a) => cur.items.some((x) => x.dimension === a)).map((a) => html`<optgroup label="${DIMX(a).happy}"><option value="${a}">Seluruh ${DIMX(a).happy}</option>${Object.entries(FACETS).filter(([k, v]) => v[0] === a && facetsUsed.includes(k)).map(([k, v]) => html`<option value="${k}">— ${v[1]} (${k})</option>`)}</optgroup>`)}</select></label>
        ${rs ? html`<label class="small">Kualitas <select data-ff="quality" style="width:auto"><option value="">Semua</option><option value="PRIORITAS">Prioritas revisi</option><option value="PANTAU">Dipantau</option></select></label>` : ''}
        <label class="check small"><input type="checkbox" data-ff="inactive" checked> Tampilkan nonaktif</label></div>
      <div class="tbl-wrap mt"><table class="tbl items-tbl"><thead><tr><th>Kode</th><th>Indikator & pertanyaan</th><th>Skala</th><th>Arah</th><th>Kualitas</th><th></th></tr></thead><tbody data-rows>${rowsHtml()}</tbody></table></div>
      ${rs ? html`<p class="xs muted mb0 mt">Kualitas dari ${fmtNum(rs.n, 0)} respons: <b>Prioritas</b> = r item-total &lt; 0,30 atau α naik bila butir dihapus · <b>Pantau</b> = &gt; 40% jawaban di skor terendah/tertinggi. Arahkan kursor ke label untuk rinciannya.</p>` : ''}
    </div>
    <details class="card"><summary><b>Rumus skoring</b></summary><ol class="small mt mb0"><li>Butir REVERSE dibalik: nilai' = (jumlah poin + 1) − nilai.</li><li>Skor rincian aspek = rata-rata butir → 0–100. Skor aspek = rata-rata rinciannya.</li><li>Indeks = rata-rata 4 aspek. Konteks kerja tidak masuk indeks.</li>
      <li>Kategori mengikuti cut-off di tab Parameter & Aturan.</li><li>Red flag: jawaban ≥ ambang → tindak lanjut HSC Tingkat 2.</li></ol></details></div>`;
  const redraw = () => { $('[data-rows]', el).innerHTML = rowsHtml(); };
  on(el, 'input', '[data-ff="find"]', (e, x) => { f.find = x.value; redraw(); });
  on(el, 'change', '[data-ff]', (e, x) => { const k = x.dataset.ff; if (k === 'find') return; f[k] = x.type === 'checkbox' ? x.checked : x.value; redraw(); });

  const itemForm = (it) => modal(html`<h2>${it ? `Ubah soal ${it.code}` : 'Tambah soal'}</h2><form>
    <div class="grid g2">${it ? html`<div class="field"><span>Kode</span><div class="static-field">${it.code}</div></div>` : html`<label class="field"><span>Kode</span><input name="code" required maxlength="10" placeholder="mis. S10"></label>`}
      <label class="field"><span>Dimensi</span><select name="dimension" required>${[...DIMS, 'CONTEXT'].map((k) => html`<option value="${k}" ${it?.dimension === k ? 'selected' : ''}>${DIMX(k).happy}</option>`)}</select></label>
      <label class="field"><span>Subdimensi</span><select name="facet"><option value="">— (langsung ke pilar)</option>${Object.entries(FACETS).map(([k, f]) => html`<option value="${k}" ${it?.facet === k ? 'selected' : ''}>${f[1]} (${k})</option>`)}</select></label>
      <label class="field"><span>Skala jawaban</span><select name="answer_type">${Object.entries(SCALES).map(([k, x]) => html`<option value="${k}" ${(it?.answer_type || 'AGREE4') === k ? 'selected' : ''}>${x.label}</option>`)}</select></label></div>
    <label class="field"><span>Indikator (nama singkat yang tampil di hasil pegawai)</span><input name="indicator" maxlength="120" value="${it?.indicator || ''}" placeholder="mis. Kualitas tidur"></label>
    <label class="field"><span>Pertanyaan</span><textarea name="text" rows="3" required maxlength="400">${it?.text || ''}</textarea></label>
    <label class="field"><span>Tips bila perlu perhatian (tampil di hasil & laporan pribadi)</span><input name="tip" maxlength="300" value="${it?.tip || ''}"></label>
    <div class="grid g2"><label class="field"><span>Arah</span><select name="reverse"><option value="">Positif (setuju = baik)</option><option value="1" ${it?.reverse ? 'selected' : ''}>Reverse (setuju = kurang baik)</option></select></label>
      <label class="field"><span>Ambang red flag (kosong = bukan pemicu)</span><input type="number" name="red_flag_threshold" min="1" max="${it ? scaleOf(it).opts.length : 4}" value="${it?.red_flag_threshold || ''}"></label>
      ${it ? html`<label class="field"><span>Urutan</span><input type="number" name="order_no" value="${it.order_no}"></label><label class="check" style="align-self:end"><input type="checkbox" name="is_active" ${it.is_active ? 'checked' : ''}> Aktif</label>` : ''}</div>
    <div class="lab-likert small muted">${Object.values(SCALES).map((x) => html`<div><b>${x.label}:</b> ${x.opts.map((l, i) => `${i + 1} = ${l}`).join(' · ')}</div>`)}</div>
    <button class="btn primary block mt">Simpan</button></form>`, { label: 'Form soal', onMount: (m, close) => {
    $('form', m).addEventListener('submit', async (ev) => {
      ev.preventDefault(); const f = formData(ev.target); f.reverse = !!f.reverse;
      try { it ? await api.put(`/api/admin/items/${it.id}`, f) : await api.post(`/api/admin/instruments/${cur.id}/items`, f); close(); toast('Soal tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
    });
  } });
  on(el, 'click', '[data-add]', () => itemForm(null));
  on(el, 'click', '[data-item]', (e, b) => itemForm(cur.items.find((x) => x.id === Number(b.dataset.item))));
  on(el, 'click', '[data-status]', async (e, b) => {
    const st = b.dataset.status; if (st === cur.status) return;
    const msg = st === 'FINAL' ? 'Kunci instrumen sebagai FINAL? Butir tidak dapat diubah lagi pada versi ini; perubahan berikutnya lewat versi baru.' : `Ubah status ${cur.code} menjadi ${st}?`;
    if (!(await confirmBox(msg))) return;
    try { await api.put(`/api/admin/instruments/${cur.id}`, { status: st }); toast('Status instrumen diperbarui.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
  on(el, 'click', '[data-tpl]', async () => { saveFile(new Blob([await kuesionerTemplate()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Format-Kuesioner-BRIVANA-v2.xlsx'); toast('Format Excel diunduh.', 'success'); });
  on(el, 'click', '[data-export]', async () => {
    const rows = cur.items.map((it) => [it.code, it.dimension, it.indicator || '', it.text, it.reverse ? 'REVERSE' : 'POSITIF', it.red_flag_threshold ?? '', it.tip || '', 'LIKERT5', '', it.order_no, it.is_active ? 'YA' : 'TIDAK', it.facet || '', it.answer_type || 'LIKERT5']);
    saveFile(new Blob([await kuesionerTemplate(rows)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Butir-${cur.code}-v${cur.version}.xlsx`);
  });
  on(el, 'click', '[data-version]', () => modal(html`<h2>Buat versi baru</h2><p class="small muted">Seluruh butir ${cur.code} disalin ke instrumen baru berstatus DRAFT. Hasil lama tetap memakai versi lama.</p><form>
    <label class="field"><span>Nomor versi</span><input name="version" required placeholder="mis. 1.1" maxlength="15"></label><label class="field"><span>Nama (opsional)</span><input name="name" value="${cur.name}"></label><button class="btn primary block">Buat versi</button></form>`,
  { onMount: (m, close) => $('form', m).addEventListener('submit', async (ev) => { ev.preventDefault(); try { const r = await api.post(`/api/admin/lab/instruments/${cur.id}/version`, formData(ev.target)); close(); toast(`Versi ${r.code} dibuat (DRAFT).`, 'success'); location.hash = `#/ctr/lab?tab=instrumen&i=${r.code}`; } catch (ex) { toast(ex.message, 'error'); } }) }));
  on(el, 'click', '[data-preview]', () => modal(html`<h2>Pratinjau kuesioner</h2><p class="small muted">${cur.name} — seperti yang dilihat pegawai.</p>
    ${cur.items.filter((x) => x.is_active).map((it, i) => html`<div class="lab-q"><div class="small"><b>${i + 1}.</b> ${it.text}</div><div class="lab-scale">${scaleOf(it).opts.map((l, k) => html`<span><i>${k + 1}</i>${l}</span>`)}</div></div>`)}`, { size: 'lg', label: 'Pratinjau kuesioner' }));
  on(el, 'click', '[data-import]', () => importModal(cur));
}

function importModal(cur) {
  let rows = [];
  modal(html`<h2>Unggah butir dari Excel / CSV</h2>
    <ol class="small"><li>Unduh <a href="#" data-tpl2>format Excel BRIVANA</a> (sheet <b>Butir</b> + petunjuk & daftar pilihan).</li><li>Isi satu baris per soal. Kolom wajib: <b>kode, dimensi, pertanyaan</b>.</li><li>Unggah file — sistem memeriksa setiap baris sebelum disimpan.</li></ol>
    <label class="field"><span>File (.xlsx atau .csv)</span><input type="file" accept=".xlsx,.csv" data-file></label>
    <div class="row gap"><label class="check"><input type="radio" name="mode" value="append" checked> Tambah butir baru</label><label class="check"><input type="radio" name="mode" value="upsert"> Perbarui butir yang kodenya sama</label></div>
    <div data-check class="mt"></div>
    <button class="btn primary block mt" data-go disabled>Impor</button>`, { size: 'lg', label: 'Unggah butir', onMount: (m, close) => {
    on(m, 'click', '[data-tpl2]', async (e) => { e.preventDefault(); saveFile(new Blob([await kuesionerTemplate()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Format-Kuesioner-BRIVANA-v2.xlsx'); });
    const mode = () => $('[name=mode]:checked', m).value;
    const check = async () => {
      const out = $('[data-check]', m); const go = $('[data-go]', m); go.disabled = true;
      if (!rows.length) return;
      try {
        const r = await api.post(`/api/admin/lab/instruments/${cur.id}/items/import`, { rows, mode: mode(), dryRun: true });
        out.innerHTML = html`<div class="alert ${r.errors.length ? 'warn' : ''}">${icon(r.errors.length ? 'shield' : 'clipboard')}<div><b>${rows.length} baris terbaca</b> · ${r.created} butir baru · ${r.updated} diperbarui${r.errors.length ? html` · <span style="color:var(--low)">${r.errors.length} bermasalah</span>` : ''}</div></div>
          ${r.errors.length ? html`<ul class="small" style="color:var(--low)">${r.errors.slice(0, 12).map((x) => html`<li>${x}</li>`)}</ul>` : ''}
          <div class="tbl-wrap" style="max-height:260px"><table class="tbl"><thead><tr><th>Aksi</th><th>Kode</th><th>Dimensi</th><th>Sub</th><th>Indikator</th><th>Pertanyaan</th><th>Arah</th></tr></thead><tbody>${r.preview.map((x) => html`<tr><td><span class="badge ${x.action === 'BARU' ? 'ok' : ''}">${x.action}</span></td><td><code>${x.code}</code></td><td>${dimLabel(x.dimension)}</td><td>${x.facet || '—'}</td><td class="small">${x.indicator || '—'}</td><td class="small">${x.text}</td><td>${x.reverse ? 'Reverse' : 'Positif'}</td></tr>`)}</tbody></table></div>`;
        go.disabled = !!r.errors.length; go.textContent = r.errors.length ? 'Perbaiki file lalu unggah ulang' : `Impor ${r.created + r.updated} butir`;
      } catch (ex) { out.innerHTML = html`<div class="alert warn">${ex.message}</div>`; }
    };
    $('[data-file]', m).addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const book = /\.csv$/i.test(f.name) ? readCsv(await f.text()) : await readXlsx(await f.arrayBuffer());
        const p = parseKuesioner(book); if (p.error) throw new Error(p.error);
        rows = p.rows; await check();
      } catch (ex) { rows = []; $('[data-check]', m).innerHTML = html`<div class="alert warn">${ex.message || 'File tidak dapat dibaca.'}</div>`; }
    });
    on(m, 'change', '[name=mode]', check);
    on(m, 'click', '[data-go]', async () => { try { const r = await api.post(`/api/admin/lab/instruments/${cur.id}/items/import`, { rows, mode: mode() }); close(); toast(`${r.created} butir baru, ${r.updated} diperbarui.`, 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  } });
}

// ================= 3. Survei =================
const SV_STATUS = { TERBIT: 'Berjalan', DRAF: 'Draf', SELESAI: 'Selesai' };
async function survei(el, query) {
  const [list, ins, aud] = await Promise.all([api.get('/api/admin/lab/surveys'), api.get('/api/admin/instruments'), api.get('/api/admin/event-audience')]);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const daysLeft = (s) => (s.end_date ? Math.round((new Date(s.end_date + 'T00:00:00') - today) / 864e5) : null);
  let flt = ['TERBIT', 'DRAF', 'SELESAI'].includes(query.f) ? query.f : '';
  const cards = () => { const xs = list.filter((s) => !flt || s.status === flt);
    return xs.length ? html`<div class="grid g2">${xs.map((s) => { const left = daysLeft(s);
      return html`<div class="survey-card"><div class="row between"><span class="badge ${STATUS_BADGE[s.status]}">${SV_STATUS[s.status]}</span>
          <span class="xs ${s.status === 'TERBIT' && left != null && left <= 3 ? 'down bold' : 'muted'}">${s.status === 'TERBIT' && left != null ? (left > 0 ? `berakhir ${left} hari lagi` : 'berakhir hari ini') : `${s.start_date ? fmtDate(s.start_date) : 'Segera'} – ${s.end_date ? fmtDate(s.end_date) : 'tanpa batas'}`}</span></div>
        <h3 class="mb0 mt">${s.title}</h3>${s.description ? html`<p class="small muted mb0 clamp2">${s.description}</p>` : ''}
        <div class="row gap wrap xs mt"><span>🎯 ${s.target_label}</span><span class="muted">· ${s.questions.length} pertanyaan</span></div>
        <div class="sv-count mt"><b>${fmtNum(s.responses, 0)}</b> respons${s.responses < 5 && s.status !== 'DRAF' ? html` <span class="xs muted">· hasil tampil setelah ≥ 5 respons</span>` : ''}</div>
        <div class="row gap mt">${s.status !== 'DRAF' ? html`<button class="btn sm" data-res="${s.id}">${icon('chart', 14)} Hasil</button>` : ''}<button class="btn sm ghost" data-edit="${s.id}">${icon('edit', 14)} ${s.status === 'DRAF' ? 'Lanjutkan' : 'Ubah'}</button>
          ${s.status === 'TERBIT' ? html`<button class="btn sm ghost" data-close="${s.id}">Tutup</button>` : s.status === 'DRAF' ? html`<button class="btn sm primary" data-pub="${s.id}">Terbitkan</button>` : ''}
          ${s.responses ? '' : html`<button class="btn sm ghost" data-del="${s.id}" aria-label="Hapus">${icon('trash', 14)}</button>`}</div></div>`; })}</div>`
      : empty(list.length ? 'Tidak ada survei dengan status ini.' : 'Belum ada survei. Buat survei pertama untuk mendengar suara pegawai.', '🗳️'); };
  const count = (k) => list.filter((s) => !k || s.status === k).length;
  el.innerHTML = html`<div class="stack"><div class="card"><div class="card-head"><div><h2 class="mb0">Survei pegawai</h2><p class="small muted mb0">Pulse survey singkat di antara periode assessment. Jawaban anonim; hasil tampil agregat bila responden ≥ batas anonimitas. Survei otomatis ditutup setelah tanggal berakhir.</p></div>
      <button class="btn primary" data-new>${icon('plus', 18)} Survei baru</button></div>
    <div class="seg-mini mb" role="group" aria-label="Filter status">${[['', 'Semua'], ['TERBIT', 'Berjalan'], ['DRAF', 'Draf'], ['SELESAI', 'Selesai']].map(([k, l]) => html`<button type="button" data-flt="${k}" class="${flt === k ? 'on' : ''}">${l} (${count(k)})</button>`)}</div>
    <div data-cards>${cards()}</div></div></div>`;
  on(el, 'click', '[data-flt]', (e, b) => { flt = b.dataset.flt; $$('[data-flt]', el).forEach((x) => x.classList.toggle('on', x === b)); $('[data-cards]', el).innerHTML = cards(); });
  on(el, 'click', '[data-new]', () => surveyEditor(null, ins, aud));

  on(el, 'click', '[data-edit]', (e, b) => surveyEditor(list.find((x) => x.id === Number(b.dataset.edit)), ins, aud));
  on(el, 'click', '[data-res]', (e, b) => surveyResults(Number(b.dataset.res)));
  const setStatus = async (id, status, msg) => { try { await api.put(`/api/admin/lab/surveys/${id}`, { status, notify: status === 'TERBIT' }); toast(msg, 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } };
  on(el, 'click', '[data-pub]', (e, b) => setStatus(Number(b.dataset.pub), 'TERBIT', 'Survei terbit & notifikasi terkirim ke pegawai target.'));
  on(el, 'click', '[data-close]', (e, b) => setStatus(Number(b.dataset.close), 'SELESAI', 'Survei ditutup.'));
  on(el, 'click', '[data-del]', async (e, b) => { if (await confirmBox('Hapus survei ini?', { danger: true, ok: 'Hapus' })) { try { await api.del(`/api/admin/lab/surveys/${b.dataset.del}`); toast('Survei dihapus.'); rerender(); } catch (ex) { toast(ex.message, 'error'); } } });
}

function surveyEditor(s, ins, aud) {
  const st = { questions: JSON.parse(JSON.stringify(s?.questions || [{ id: 'q1', text: '', type: 'LIKERT5', options: [], required: true }])) };
  const t = s?.target || { types: [], units: [], stages: [] };
  const locked = s && s.responses > 0;
  const qRow = (q, i) => html`<div class="sv-q" data-qi="${i}"><div class="row gap nowrap"><b class="small">${i + 1}.</b><input data-qk="text" value="${q.text}" placeholder="Tulis pertanyaan…" ${locked ? 'disabled' : ''}>
      <select data-qk="type" style="width:auto" ${locked ? 'disabled' : ''}>${Object.entries(TYPE_LABEL).map(([k, l]) => html`<option value="${k}" ${q.type === k ? 'selected' : ''}>${l}</option>`)}</select>
      ${locked ? '' : html`<button type="button" class="icon-btn sm" data-qm="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Naikkan">${icon('up', 14)}</button><button type="button" class="icon-btn sm" data-qm="${i}" data-dir="1" ${i === st.questions.length - 1 ? 'disabled' : ''} aria-label="Turunkan">${icon('down', 14)}</button><button type="button" class="icon-btn sm" data-qd="${i}" aria-label="Hapus">${icon('trash', 14)}</button>`}</div>
    ${q.type === 'PILIHAN' ? html`<input class="mt" data-qk="options" value="${(q.options || []).join(' | ')}" placeholder="Pilihan dipisah tanda | (mis. Ya | Tidak | Ragu-ragu)" ${locked ? 'disabled' : ''}>` : q.type === 'LIKERT5' ? html`<div class="xs muted mt">Skala: ${LIKERT.join(' · ')}</div>` : html`<div class="xs muted mt">Jawaban teks bebas (maks. 500 karakter). Ingatkan pegawai agar tidak menuliskan identitas.</div>`}</div>`;
  modal(html`<h2>${s ? 'Ubah survei' : 'Survei baru'}</h2><form data-sv>
    <label class="field"><span>Judul</span><input name="title" required maxlength="150" value="${s?.title || ''}" placeholder="mis. Pulse Survey Beban Kerja Akhir Tahun"></label>
    <label class="field"><span>Pengantar untuk pegawai</span><textarea name="description" rows="2" maxlength="1000">${s?.description || ''}</textarea></label>
    <div class="grid g2"><label class="field"><span>Mulai</span><input type="date" name="start_date" value="${s?.start_date || ''}"></label><label class="field"><span>Berakhir</span><input type="date" name="end_date" value="${s?.end_date || ''}"></label></div>
    <fieldset class="aud"><legend>Target responden</legend>
      <div class="row gap wrap">${aud.types.map((x) => html`<label class="chip-check"><input type="checkbox" name="t_${x.key}" ${t.types?.includes(x.key) ? 'checked' : ''}> ${x.label}</label>`)}</div>
      <div class="row gap wrap mt">${STAGES.map(([k, l]) => html`<label class="chip-check"><input type="checkbox" name="s_${k}" ${t.stages?.includes(k) ? 'checked' : ''}> ${l}</label>`)}</div>
      <p class="xs muted mb0 mt">Kosongkan semua = seluruh pegawai BRI.</p></fieldset>
    <h3>Pertanyaan ${locked ? html`<span class="xs muted">(terkunci — sudah ada jawaban)</span>` : ''}</h3><div data-qs>${st.questions.map(qRow)}</div>
    ${locked ? '' : html`<div class="row gap wrap mt"><button type="button" class="btn sm" data-qadd>${icon('plus', 14)} Pertanyaan</button><button type="button" class="btn sm ghost" data-qbank>Ambil dari bank butir</button><label class="btn sm ghost" style="cursor:pointer">Impor Excel<input type="file" accept=".xlsx,.csv" data-qfile hidden></label></div>`}
    <label class="check mt"><input type="checkbox" name="allow_text" ${s?.allow_text === 0 ? '' : 'checked'}> Izinkan jawaban teks (ditampilkan acak & tanpa identitas bila responden ≥ batas anonimitas)</label>
    <div class="row gap mt"><button class="btn" name="as" value="DRAF">Simpan draf</button><button class="btn primary" name="as" value="TERBIT">Terbitkan & kirim notifikasi</button></div></form>`, { size: 'lg', label: 'Editor survei', onMount: (m, close) => {
    const read = () => $$('[data-qi]', m).forEach((row) => { const q = st.questions[Number(row.dataset.qi)]; $$('[data-qk]', row).forEach((inp) => { q[inp.dataset.qk] = inp.dataset.qk === 'options' ? inp.value.split('|').map((x) => x.trim()).filter(Boolean) : inp.value; }); });
    const redraw = () => { read(); $('[data-qs]', m).innerHTML = html`${st.questions.map(qRow)}`; };
    on(m, 'change', '[data-qk="type"]', () => { read(); $('[data-qs]', m).innerHTML = html`${st.questions.map(qRow)}`; });
    on(m, 'click', '[data-qadd]', () => { read(); st.questions.push({ id: `q${Date.now() % 100000}`, text: '', type: 'LIKERT5', options: [], required: true }); redraw(); });
    on(m, 'click', '[data-qd]', (e, b) => { read(); st.questions.splice(Number(b.dataset.qd), 1); redraw(); });
    on(m, 'click', '[data-qm]', (e, b) => { read(); const i = Number(b.dataset.qm); const j = i + Number(b.dataset.dir); [st.questions[i], st.questions[j]] = [st.questions[j], st.questions[i]]; redraw(); });
    on(m, 'click', '[data-qbank]', () => {
      read();
      modal(html`<h2>Bank butir</h2><p class="small muted">Pilih butir dari instrumen untuk dijadikan pertanyaan skala 1–5.</p><div class="aud-list" style="max-height:360px">${ins.flatMap((i) => i.items.filter((x) => x.is_active).map((it) => html`<label class="aud-unit"><input type="checkbox" value="${i.code}|${it.id}"> <span class="leaf">${i.code}</span> ${it.text}</label>`))}</div><button class="btn primary block mt" data-bok>Tambahkan</button>`,
        { size: 'lg', onMount: (m2, close2) => on(m2, 'click', '[data-bok]', () => {
          $$('input:checked', m2).forEach((c) => { const [code, id] = c.value.split('|'); const it = ins.find((x) => x.code === code).items.find((x) => x.id === Number(id)); st.questions.push({ id: `${it.code}`.replace(/[^A-Za-z0-9]/g, '').slice(0, 10) + st.questions.length, text: it.text, type: 'LIKERT5', options: [], dimension: it.dimension, required: true }); });
          close2(); $('[data-qs]', m).innerHTML = html`${st.questions.map(qRow)}`;
        }) });
    });
    $('[data-qfile]', m)?.addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return; read();
      try {
        const p = parseKuesioner(/\.csv$/i.test(f.name) ? readCsv(await f.text()) : await readXlsx(await f.arrayBuffer())); if (p.error) throw new Error(p.error);
        p.rows.forEach((r, k) => st.questions.push({ id: (r.code || `q${st.questions.length + 1}`).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12), text: r.text, type: (r.type || 'LIKERT5').toUpperCase(), options: String(r.options || '').split('|').map((x) => x.trim()).filter(Boolean), dimension: r.dimension, required: true }));
        $('[data-qs]', m).innerHTML = html`${st.questions.map(qRow)}`; toast(`${p.rows.length} pertanyaan ditambahkan dari file.`, 'success');
      } catch (ex) { toast(ex.message || 'File tidak dapat dibaca.', 'error'); }
    });
    $('form', m).addEventListener('submit', async (ev) => {
      ev.preventDefault(); read();
      const f = formData(ev.target); const status = ev.submitter?.value || 'DRAF';
      const target = { types: aud.types.map((x) => x.key).filter((k) => f['t_' + k]), units: [], stages: STAGES.map(([k]) => k).filter((k) => f['s_' + k]) };
      const body = { title: f.title, description: f.description, start_date: f.start_date || null, end_date: f.end_date || null, allow_text: !!f.allow_text, status, notify: status === 'TERBIT',
        target: target.types.length || target.stages.length ? target : null, ...(locked ? {} : { questions: st.questions }) };
      try { const r = s ? await api.put(`/api/admin/lab/surveys/${s.id}`, body) : await api.post('/api/admin/lab/surveys', body); close(); toast(status === 'TERBIT' ? `Survei terbit${r.notified ? ` · notifikasi ke ${fmtNum(r.notified, 0)} pegawai` : ''}.` : 'Draf survei tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
    });
  } });
}

async function surveyResults(id) {
  const d = await api.get(`/api/admin/lab/surveys/${id}/results`);
  const colors = ['#C93C3C', '#E0A21A', '#9AA6BD', '#5FAE84', '#1E8E5A'];
  modal(html`<h2>${d.survey.title}</h2><p class="small muted">${d.survey.target_label} · ${d.survey.responses} respons masuk</p>
    ${d.suppressed ? html`<div class="alert warn">${icon('lock')}<div>Hasil belum dapat ditampilkan: responden kurang dari ${d.minN} orang (menjaga anonimitas). Tunggu hingga lebih banyak pegawai mengisi.</div></div>`
    : d.questions.map((q, i) => html`<div class="sv-res"><div class="small"><b>${i + 1}. ${q.text}</b> <span class="xs muted">· ${TYPE_LABEL[q.type]}${q.suppressed ? '' : ` · ${q.answered} jawaban`}</span></div>
      ${q.suppressed ? html`<p class="xs muted">Dijawab kurang dari ${d.minN} orang — hasil disembunyikan.</p>` : q.type === 'LIKERT5' ? html`<div class="sv-bar">${q.dist.map((p, k) => (p ? html`<span style="width:${p}%;background:${colors[k]}" title="${LIKERT[k]}: ${p}%">${p >= 8 ? `${Math.round(p)}%` : ''}</span>` : ''))}</div><div class="xs muted">Rata-rata ${q.mean} dari 5 · merah = tidak setuju, hijau = setuju</div>`
      : q.type === 'PILIHAN' ? html`${q.counts.map((c) => html`<div class="sv-opt"><span class="small">${c.option}</span><div class="sv-track"><span style="width:${c.pct}%"></span></div><b class="small">${c.pct}%</b></div>`)}`
      : q.textsHidden ? html`<p class="xs muted">Jawaban teks disembunyikan (tidak diizinkan atau jawaban kurang dari ${d.minN}).</p>` : html`<ul class="small">${q.texts.slice(0, 30).map((x) => html`<li>“${x}”</li>`)}</ul>`}</div>`)}
    <p class="xs muted mt mb0">Responden yang menarik persetujuan penggunaan data dikecualikan. Jawaban teks diacak & tanpa identitas.</p>`, { size: 'lg', label: 'Hasil survei' });
}

// ================= 4. Analisis butir (data respons sistem) =================
async function riset(el, query) {
  const ins = await api.get('/api/admin/instruments');
  const code = query.i || 'WBA-34'; const period = query.period || ''; const target = query.target || '';
  const d = await api.get(`/api/admin/research/summary?instrument=${encodeURIComponent(code)}&period=${period}&target=${target}`);
  const ready = Object.fromEntries(d.readiness.map((r) => [r.key, r]));
  const f = { scale: '', show: query.only === 'PRIORITAS' ? 'PRIORITAS' : 'ISSUE' };
  const all = d.dims.flatMap((x) => x.items.filter((i) => !i.noData).map((i) => ({ ...i, scale: x.scale, scaleLabel: x.label, dimension: x.dimension, scaleAlpha: x.alpha })));
  const fresh = d.dims.flatMap((x) => x.items.filter((i) => i.noData));
  const sev = { PRIORITAS: 0, PANTAU: 1 };
  const pri = all.filter((i) => i.severity === 'PRIORITAS').length; const watch = all.filter((i) => i.severity === 'PANTAU').length;
  const alphas = d.dims.filter((x) => x.alpha != null);
  const n2 = (v) => (v == null ? '—' : fmtNum(v, 2));
  const pill = (ok, label, det) => html`<div class="q-pill ${ok ? 'ok' : 'warn'}"><span>${ok ? '✓' : '!'}</span><div><b class="small">${label}</b><div class="xs muted">${det}</div></div></div>`;
  const alphaBar = (a) => (a == null ? html`<span class="xs muted">n/a</span>` : html`<div class="a-bar" title="α ${n2(a)} (acuan 0,70)"><span style="width:${Math.max(0, Math.min(100, a * 100))}%;background:${a >= 0.7 ? '#1E8E5A' : a >= 0.6 ? '#E0A21A' : '#C93C3C'}"></span><i style="left:70%"></i></div><b class="small ${a < 0.7 ? 'down' : ''}">${n2(a)}</b>`);
  const red = (c) => (c ? 'down bold' : '');

  function itemRows() {
    const list = all.filter((i) => (!f.scale || i.scale === f.scale) && (f.show === 'ALL' || (f.show === 'ISSUE' ? i.severity : i.severity === 'PRIORITAS')))
      .sort((a, b) => (sev[a.severity] ?? 2) - (sev[b.severity] ?? 2) || (a.citc ?? 1) - (b.citc ?? 1));
    return list.length ? html`${list.map((i) => html`<tr><td class="nowrap"><code>${i.code}</code>${i.reverse ? html` <span class="leaf">R</span>` : ''}</td><td class="small">${i.indicator ? html`<b>${i.indicator}</b><br>` : ''}${i.text}</td><td class="xs">${i.scaleLabel}</td>
      <td class="num">${n2(i.mean)}</td><td class="num">${n2(i.sd)}</td><td class="num ${red(i.citc != null && i.citc < 0.3)}">${n2(i.citc)}</td><td class="num ${red(i.issues?.some((z) => z.code === 'ALPHA'))}">${n2(i.alphaIfDeleted)}</td>
      <td class="num ${red(i.floor > 40)}">${fmtNum(i.floor, 1)}%</td><td class="num ${red(i.ceiling > 40)}">${fmtNum(i.ceiling, 1)}%</td>
      <td>${i.severity ? html`<span class="badge ${i.severity === 'PRIORITAS' ? 'low' : 'gray'}">${i.severity === 'PRIORITAS' ? 'Prioritas' : 'Pantau'}</span><div class="xs muted">${i.issues.map((z) => z.label).join(' · ')}</div>` : html`<span class="badge ok">Baik</span>`}</td></tr>`)}`
      : html`<tr><td colspan="10">${empty(f.show === 'ALL' ? 'Tidak ada butir.' : 'Tidak ada butir bermasalah pada pilihan ini. 👍')}</td></tr>`;
  }
  el.innerHTML = html`<div class="stack">
    <div class="card pad-sm"><div class="row gap wrap"><label class="small">Instrumen <select data-i style="width:auto">${ins.map((i) => html`<option value="${i.code}" ${i.code === code ? 'selected' : ''}>${i.name} (${i.code})</option>`)}</select></label>
      <label class="small">Periode <select data-p style="width:auto"><option value="">Semua</option>${d.periods.map((p) => html`<option ${p === period ? 'selected' : ''}>${p}</option>`)}</select></label>
      <label class="small">Target sampel <input data-t type="number" min="10" max="100000" value="${d.target}" style="width:100px"></label>
      <span class="badge ${STATUS_BADGE[d.instrument.status]}">${d.instrument.status} · v${d.instrument.version}</span><span class="spacer"></span>
      <button class="btn sm" data-xls>${icon('download', 16)} Analisis (Excel)</button><button class="btn primary sm" data-export>${icon('download', 16)} Data anonim (CSV)</button><button class="btn sm ghost" data-codebook>${icon('file', 16)} Codebook</button></div></div>

    <div class="q-pills">
      ${pill(ready.sample.ok, `${fmtNum(d.n, 0)} responden`, `target ${fmtNum(d.target, 0)} · ${ready.sample.progress}%`)}
      ${pill(alphas.length && alphas.every((x) => x.alpha >= 0.7), `${alphas.filter((x) => x.alpha >= 0.7).length}/${d.dims.length} rincian reliabel`, 'α ≥ 0,70')}
      ${pill(!pri, pri ? `${pri} butir prioritas revisi` : 'Tanpa butir prioritas', `${watch} butir dipantau`)}
      ${pill(ready.coverage.ok, ready.coverage.ok ? 'Sampel merata' : 'Ada kelompok kecil', `kelompok < ${d.minN} disembunyikan`)}
      ${pill(d.dims.every((x) => x.k >= 3), d.dims.every((x) => x.k >= 3) ? 'Butir per rincian cukup' : 'Ada rincian < 3 butir', 'α kurang stabil bila butir sedikit')}</div>

    <div class="grid g-main">
      <section class="card"><div class="card-head"><div><h3 class="mb0">Reliabilitas per rincian aspek</h3><p class="xs muted mb0">Klik baris untuk melihat butirnya. Garis tipis = acuan 0,70.</p></div></div>
        <div class="tbl-wrap"><table class="tbl rel-tbl"><thead><tr><th>Rincian</th><th class="num">Butir</th><th class="num">n</th><th style="min-width:170px">α Cronbach</th><th class="num">Prioritas</th><th class="num">Pantau</th></tr></thead><tbody>
        ${[...d.dims].sort((a, b) => ASPECT_ORDER.indexOf(a.dimension) - ASPECT_ORDER.indexOf(b.dimension)).map((x) => html`<tr data-scale="${x.scale}" class="clickable" tabindex="0"><td><b class="small" style="color:${DIMX(x.dimension).color}">${x.label}</b><div class="xs muted">${DIMX(x.dimension).happy}</div></td><td class="num">${x.k}${x.k < 3 ? html` <span class="xs muted" title="α cenderung rendah pada skala 2 butir">⚠</span>` : ''}</td><td class="num">${fmtNum(x.n, 0)}</td>
          <td><div class="row gap nowrap">${alphaBar(x.alpha)}</div></td><td class="num">${x.items.filter((i) => i.severity === 'PRIORITAS').length || ''}</td><td class="num">${x.items.filter((i) => i.severity === 'PANTAU').length || ''}</td></tr>`)}</tbody></table></div></section>
      <section class="card"><h3>Cakupan sampel</h3><p class="xs muted">Kelompok &lt; ${d.minN} responden disembunyikan.</p>
        ${[['gender', 'Jenis kelamin'], ['age', 'Usia'], ['tenure', 'Masa kerja'], ['region', 'Wilayah']].map(([k, l]) => { const g = d.coverage[k]; const tot = g.reduce((s, x) => s + (x.n || 0), 0) || 1;
          return html`<div class="small mt"><b>${l}</b></div><div class="cov-bar">${g.map((x, i) => html`<span style="flex:${x.n || 1};background:${['#0A7BD8', '#3F86CF', '#8DB8E6', '#F37021', '#1E8E5A'][i % 5]}" title="${x.group}: ${x.n ?? '< ' + d.minN}">${x.n && x.n / tot > 0.12 ? x.group : ''}</span>`)}</div>
            <div class="xs muted">${g.map((x) => `${x.group} ${x.n == null ? `< ${d.minN}` : fmtNum(x.n, 0)}`).join(' · ')}</div>`; })}</section></div>

    <section class="card"><div class="card-head"><div><h3 class="mb0">Analisis butir</h3><p class="xs muted mb0"><b>Prioritas</b>: r item-total &lt; 0,30 atau α naik ≥ 0,01 bila butir dihapus — bahas di telaah pakar. <b>Pantau</b>: &gt; 40% jawaban di skor terendah/tertinggi.</p></div></div>
      <div class="row gap wrap unit-filter mb"><label class="small">Rincian <select data-ff="scale" style="width:auto"><option value="">Semua</option>${d.dims.map((x) => html`<option value="${x.scale}">${x.label}</option>`)}</select></label>
        <div class="seg-mini" role="group" aria-label="Tampilkan">${[['ISSUE', `Perlu perhatian (${pri + watch})`], ['PRIORITAS', `Prioritas (${pri})`], ['ALL', `Semua (${all.length})`]].map(([v, l]) => html`<button type="button" data-show="${v}" class="${f.show === v ? 'on' : ''}">${l}</button>`)}</div></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Butir</th><th>Rincian</th><th class="num">Mean</th><th class="num">SD</th><th class="num">r item-total</th><th class="num">α jika dihapus</th><th class="num">Lantai</th><th class="num">Atap</th><th>Catatan</th></tr></thead><tbody data-items>${itemRows()}</tbody></table></div>
      ${fresh.length ? html`<p class="xs muted mb0 mt">${fresh.length} butir baru belum memiliki jawaban: ${fresh.map((i) => i.code).join(', ')}.</p>` : ''}</section>
  </div>`;
  const redraw = () => { $('[data-items]', el).innerHTML = itemRows(); $$('[data-show]', el).forEach((b) => b.classList.toggle('on', b.dataset.show === f.show)); };
  const go = (extra = {}) => { const x = { i: $('[data-i]', el).value, period: $('[data-p]', el).value, target: $('[data-t]', el).value, ...extra }; location.hash = `#/ctr/lab?tab=riset&i=${encodeURIComponent(x.i)}&period=${x.period}&target=${x.target}`; };
  on(el, 'change', '[data-i]', () => go({ period: '' }));
  on(el, 'change', '[data-p]', () => go());
  on(el, 'change', '[data-t]', () => go());
  on(el, 'change', '[data-ff="scale"]', (e, s) => { f.scale = s.value; redraw(); });
  on(el, 'click', '[data-show]', (e, b) => { f.show = b.dataset.show; redraw(); });
  const pickScale = (r) => { f.scale = r.dataset.scale; f.show = 'ALL'; $('[data-ff="scale"]', el).value = f.scale; redraw(); $('[data-items]', el).closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  on(el, 'click', '[data-scale]', (e, r) => pickScale(r));
  on(el, 'keydown', '[data-scale]', (e, r) => { if (e.key === 'Enter') pickScale(r); });
  on(el, 'click', '[data-export]', () => download(`/api/admin/research/export.csv?instrument=${encodeURIComponent(code)}&period=${period}`));
  on(el, 'click', '[data-codebook]', () => download(`/api/admin/lab/codebook.csv?instrument=${encodeURIComponent(code)}`));
  on(el, 'click', '[data-xls]', async () => {
    const sheets = [
      { name: 'Info', titleRows: [0], widths: [24, 70], rows: [['Analisis butir'], ['Instrumen', `${d.instrument.name} (${d.instrument.code} v${d.instrument.version})`], ['Periode', period || 'Semua'], ['Responden', d.n], ['Kriteria', 'Prioritas: r item-total < 0,30 atau α naik ≥ 0,01 bila dihapus; Pantau: > 40% jawaban ekstrem'], ['Catatan', 'Statistik agregat dari pegawai yang memberi persetujuan.']] },
      { name: 'Reliabilitas', header: true, widths: [36, 10, 10, 10], rows: [['Rincian', 'Butir', 'n', 'Alpha'], ...d.dims.map((x) => [x.label, x.k, x.n, x.alpha ?? ''])] },
      { name: 'Butir', header: true, widths: [10, 60, 30, 10, 10, 12, 12, 10, 10, 12, 40], rows: [['Kode', 'Butir', 'Rincian', 'Mean', 'SD', 'r item-total', 'Alpha jika dihapus', '% lantai', '% atap', 'Status', 'Catatan'],
        ...all.map((i) => [i.code, i.text, i.scaleLabel, i.mean, i.sd, i.citc ?? '', i.alphaIfDeleted ?? '', i.floor, i.ceiling, i.severity || 'BAIK', (i.issues || []).map((z) => z.label).join('; ')])] }];
    saveFile(new Blob([await writeXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Analisis-Butir-${d.instrument.code}${period ? '-' + period : ''}.xlsx`);
  });
}

// ================= 5. Parameter & aturan (intuitif) =================
async function parameter(el) {
  const [prm, meta, mapping, jobs] = await Promise.all([api.get('/api/admin/params'), api.get('/api/admin/params/meta'), api.get('/api/admin/mapping'), api.get('/api/admin/jobs')]);
  const cur = Object.fromEntries(prm.map((p) => [p.key, p.value])); const changes = {};
  const groups = [...new Set(prm.map((p) => p.grp))];
  const ctl = (p) => {
    const v = cur[p.key];
    if (p.type === 'textarea') return html`<textarea data-k="${p.key}" aria-label="${p.label}" rows="2">${v}</textarea>`;
    if (p.type === 'date') return html`<input type="date" data-k="${p.key}" aria-label="${p.label}" value="${v}">`;
    if (p.type === 'instrument') return html`<select data-k="${p.key}" aria-label="${p.label}">${meta.instruments.map((i) => html`<option value="${i.code}" ${v === i.code ? 'selected' : ''}>${i.name} (${i.code} · ${i.status})</option>`)}</select>`;
    if (p.type === 'months') return html`<div class="row gap wrap">${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'].map((m, i) => html`<label class="chip-check"><input type="checkbox" data-month="${i + 1}" ${String(v).split(',').map(Number).includes(i + 1) ? 'checked' : ''}> ${m}</label>`)}</div>`;
    if (p.type === 'slider' && p.min != null) return html`<div class="row gap nowrap"><input type="range" data-k="${p.key}" aria-label="${p.label}" min="${p.min}" max="${p.max}" value="${v}" style="flex:1"><input type="number" data-k="${p.key}" aria-label="${p.label}" min="${p.min}" max="${p.max}" value="${v}" style="width:90px"><span class="small muted">${p.unit}</span></div>`;
    return html`<div class="row gap nowrap"><input type="number" data-k="${p.key}" aria-label="${p.label}" ${p.min != null ? html`min="${p.min}" max="${p.max}"` : ''} value="${v}" style="width:120px"><span class="small muted">${p.unit}${p.min != null ? ` (${p.min}–${p.max})` : ''}</span></div>`;
  };
  const cutBar = () => { const b = Number(cur.cutoff_baik); const pg = Number(cur.cutoff_penguatan);
    return html`<div class="cut-bar"><span style="width:${pg}%;background:#C93C3C">Perlu Dukungan 0–${pg - 1}</span><span style="width:${Math.max(0, b - pg)}%;background:#E0A21A">Penguatan ${pg}–${b - 1}</span><span style="width:${100 - b}%;background:#1E8E5A">Baik ${b}–100</span></div>`; };
  el.innerHTML = html`<div class="stack">
    <div class="card"><div class="row gap wrap"><input data-find type="search" aria-label="Cari parameter" placeholder="Cari parameter (mis. HSC, cut-off, pengingat)…" style="flex:1;min-width:220px"><span class="small muted">Setiap parameter dilengkapi penjelasan dampaknya. Perubahan baru berlaku setelah ditinjau & disimpan.</span></div></div>
    ${groups.map((g) => { const gm = meta.groups[g] || {}; return html`<section class="card prm-group" data-group="${g}"><div class="row gap mb"><span class="blk-ico">${icon(gm.icon || 'sliders', 16)}</span><div><h3 class="mb0">${g}</h3><p class="xs muted mb0">${gm.desc || ''}</p></div></div>
      ${g === 'Skoring' ? html`<div data-cutbar>${cutBar()}</div>` : ''}
      ${prm.filter((p) => p.grp === g).map((p) => html`<div class="prm" data-row="${p.key}" data-text="${(p.label + ' ' + (p.help || '') + ' ' + p.rule).toLowerCase()}">
        <div class="prm-head"><b class="small">${p.label}</b><span class="leaf">${p.rule}</span><span class="grow"></span>${p.def != null && p.def !== '' ? html`<button type="button" class="link-btn xs" data-reset="${p.key}" title="Kembalikan ke nilai bawaan">Bawaan: ${p.def}</button>` : ''}</div>
        ${p.help ? html`<p class="xs muted mb0">${p.help}</p>` : ''}<div class="mt">${ctl(p)}</div></div>`)}</section>`; })}
    <div class="card"><h2>Peta hasil → program (BR-04)</h2><p class="small muted">Urutan program yang direkomendasikan untuk setiap aspek & kategori hasil. <code>CALC</code> dan <code>EDU-FIN</code> otomatis menyesuaikan tahap karier. Klik sel untuk mengubah.</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Aspek</th>${Object.keys(CAT).map((c) => html`<th>${CAT[c].label}</th>`)}</tr></thead><tbody>
      ${DIMS.map((d) => html`<tr><td><b style="color:${DIM[d].color}">${DIM[d].label}</b></td>${Object.keys(CAT).map((c) => html`<td><button class="link-btn small" style="text-align:left;font-weight:500" data-map="${d}|${c}">${mapping.map.filter((m) => m.dimension === d && m.category === c).map((m) => mapping.programs.find((p) => p.code === m.program_code)?.name || m.program_code).join(' → ') || '—'}</button></td>`)}</tr>`)}</tbody></table></div></div>
    <div class="card"><div class="card-head"><div><h2 class="mb0">Penjadwal notifikasi</h2><p class="small muted mb0">Berjalan otomatis setiap 15 menit: ${jobs.jobs.join(', ')}.</p></div><button class="btn" data-run>${icon('refresh', 18)} Jalankan sekarang</button></div>
      <div class="tbl-wrap"><table class="tbl"><tbody>${jobs.runs.slice(0, 5).map((r) => html`<tr><td class="small">${fmtDateTime(r.ran_at)}</td><td class="xs"><code>${r.result}</code></td></tr>`)}</tbody></table></div></div>
  </div>
  <div class="b-bar prm-bar" data-bar hidden><span class="small"><b data-nch>0</b> perubahan belum disimpan</span><span class="grow"></span><button class="btn ghost" data-undo>Batalkan</button><button class="btn primary" data-review>Tinjau & simpan</button></div>`;
  const orig = { ...cur };
  const mark = (k, v) => {
    cur[k] = v; if (String(v) === String(orig[k])) delete changes[k]; else changes[k] = v;
    $(`[data-row="${k}"]`, el)?.classList.toggle('changed', k in changes);
    $$(`[data-k="${k}"]`, el).forEach((x) => { if (x.value !== String(v)) x.value = v; });
    const n = Object.keys(changes).length; $('[data-bar]', el).hidden = !n; $('[data-nch]', el).textContent = n;
    if (k.startsWith('cutoff')) $('[data-cutbar]', el).innerHTML = cutBar();
  };
  on(el, 'input', '[data-k]', (e, x) => mark(x.dataset.k, x.value));
  on(el, 'change', '[data-month]', () => mark('period_months', $$('[data-month]:checked', el).map((x) => x.dataset.month).join(',')));
  on(el, 'click', '[data-reset]', (e, b) => { const p = prm.find((x) => x.key === b.dataset.reset); mark(p.key, p.def); if (p.type === 'months') $$('[data-month]', el).forEach((c) => { c.checked = p.def.split(',').includes(c.dataset.month); }); });
  $('[data-find]', el).addEventListener('input', (e) => { const q = e.target.value.trim().toLowerCase(); $$('[data-row]', el).forEach((r) => { r.hidden = q && !r.dataset.text.includes(q); }); $$('.prm-group', el).forEach((g) => { g.hidden = q && !$$('[data-row]:not([hidden])', g).length; }); });
  on(el, 'click', '[data-undo]', () => rerender());
  on(el, 'click', '[data-review]', async () => {
    const rows = Object.entries(changes).map(([k, v]) => { const p = prm.find((x) => x.key === k); return html`<tr><td class="small"><b>${p.label}</b></td><td class="small">${orig[k] || '—'}</td><td class="small"><b>${v || '—'}</b></td></tr>`; });
    if (!(await confirmBox(html`<p>Simpan perubahan berikut? Perubahan langsung berlaku untuk seluruh pengguna dan tercatat di audit.</p><table class="tbl"><thead><tr><th>Parameter</th><th>Sebelumnya</th><th>Baru</th></tr></thead><tbody>${rows}</tbody></table>`, { ok: 'Simpan perubahan' }))) return;
    try { await api.put('/api/admin/params', changes); toast('Parameter tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
  on(el, 'click', '[data-run]', async () => { const r = await api.post('/api/admin/jobs/run'); toast('Job selesai: ' + Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')); rerender(); });
  on(el, 'click', '[data-map]', (e, b) => {
    const [dim, cat] = b.dataset.map.split('|');
    const curCodes = mapping.map.filter((m) => m.dimension === dim && m.category === cat).map((m) => m.program_code);
    const opts = [{ code: 'CALC', name: 'Kalkulator sesuai tahap karier', dimension: 'FINANCIAL' }, { code: 'EDU-FIN', name: 'Edukasi finansial sesuai tahap', dimension: 'FINANCIAL' }, ...mapping.programs];
    const sel = [...curCodes];
    const listHtml = () => html`${sel.map((c, i) => html`<div class="map-row"><b>${i + 1}</b><span class="grow small">${opts.find((o) => o.code === c)?.name || c} <code class="xs">${c}</code></span><button type="button" class="icon-btn sm" data-mu="${i}" ${i === 0 ? 'disabled' : ''}>${icon('up', 14)}</button><button type="button" class="icon-btn sm" data-mx="${i}">${icon('trash', 14)}</button></div>`)}`;
    modal(html`<h2>${DIM[dim].label} · ${CAT[cat].label}</h2><p class="small muted">Urutan teratas = prioritas tertinggi. Maksimal 10 program.</p><div data-sel>${listHtml()}</div>
      <label class="field mt"><span>Tambah program</span><select data-addp><option value="">— pilih —</option>${opts.filter((o) => o.dimension === dim || ['CALC', 'EDU-FIN'].includes(o.code)).map((o) => html`<option value="${o.code}">${o.name}</option>`)}</select></label>
      <button class="btn primary block mt" data-ok>Simpan</button>`, { label: 'Peta rekomendasi', onMount: (m, close) => {
      const draw = () => { $('[data-sel]', m).innerHTML = listHtml(); };
      on(m, 'change', '[data-addp]', (ev, s2) => { if (s2.value && !sel.includes(s2.value) && sel.length < 10) sel.push(s2.value); s2.value = ''; draw(); });
      on(m, 'click', '[data-mu]', (ev, x) => { const i = Number(x.dataset.mu); [sel[i - 1], sel[i]] = [sel[i], sel[i - 1]]; draw(); });
      on(m, 'click', '[data-mx]', (ev, x) => { sel.splice(Number(x.dataset.mx), 1); draw(); });
      on(m, 'click', '[data-ok]', async () => { try { await api.put('/api/admin/mapping', { dimension: dim, category: cat, codes: sel }); close(); toast('Peta rekomendasi diperbarui.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
    } });
  });
}

