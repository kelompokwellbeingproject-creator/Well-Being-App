// Instrumen & Riset (CTR) — satu menu untuk: ringkasan alur riset, instrumen & butir (unggah Excel / tambah soal),
// survei, piloting & riset (psikometri), serta parameter & aturan.
import { api, html, $, $$, on, toast, modal, confirmBox, formData, download, DIM, DIMS, CAT, fmtDate, fmtDateTime, fmtNum, empty, saveFile } from '../core.js';
import { icon } from '../art.js';
import { rerender } from '../app.js';
import { readXlsx, readCsv, kuesionerTemplate, parseKuesioner } from '../xlsx.js';
import { parsePilotWorkbook, PILOT_SCHEMA } from '../pilot-parse.js';

const TABS = [['ringkasan', 'compass', 'Ringkasan'], ['instrumen', 'file', 'Instrumen & Butir'], ['survei', 'chat', 'Survei'], ['riset', 'flask', 'Piloting & Riset'], ['pilot', 'chart', 'Hasil Piloting'], ['parameter', 'sliders', 'Parameter & Aturan']];
const STAGES = [['EARLY', 'Early Career'], ['MID', 'Mid Career'], ['PRE', 'Pre-retirement']];
const LIKERT = ['Sangat tidak setuju', 'Tidak setuju', 'Netral', 'Setuju', 'Sangat setuju'];
const TYPE_LABEL = { LIKERT5: 'Skala 1–5', PILIHAN: 'Pilihan', TEKS: 'Isian teks' };
// Skala jawaban butir assessment (selaras server/lib/rules.js ANSWER_TYPES).
const SCALES = { LIKERT5: { label: 'Likert 1–5 (setuju)', opts: LIKERT }, AGREE4: { label: '4 poin setuju (STS–SS)', opts: ['Sangat Tidak Setuju', 'Tidak Setuju', 'Setuju', 'Sangat Setuju'] }, FREQ4: { label: '4 poin frekuensi', opts: ['Tidak Pernah', 'Pernah', 'Sering', 'Selalu'] } };
const scaleOf = (it) => SCALES[it?.answer_type] || SCALES.LIKERT5;
const FACETS = { EH: ['SOUL', 'Kesejahteraan Emosional'], PB: ['SOUL', 'Kelelahan Kerja (burnout)'], FS: ['FINANCIAL', 'Keamanan Finansial'], PH: ['PHYSIC', 'Kesehatan Fisik'], SC: ['SOCIAL', 'Koneksi Sosial'], PS: ['SOCIAL', 'Rasa Aman Psikologis'], WDD: ['CONTEXT', 'Tuntutan Kerja'], WDR: ['CONTEXT', 'Sumber Daya Kerja'] };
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
async function pilot(el) {
  const meta = await api.get('/api/admin/lab/pilots');
  el.innerHTML = html`<div class="stack">
    <div class="card"><div class="card-head"><div><h2 class="mb0">Hasil piloting instrumen</h2><p class="small muted mb0">Unggah workbook hasil uji psikometri (format "Data Dashboard & Hasil Uji Psikometri"). Workbook diolah <b>di peramban Anda</b>; yang dikirim ke server hanya agregat dengan n ≥ ${meta.minN} beserta supresi komplementer. Data per responden tidak pernah diunggah.</p></div></div>
      <form class="row gap wrap" data-up><label class="field" style="flex:1;min-width:220px"><span>Judul dataset</span><input name="title" maxlength="120" placeholder="mis. Piloting WBA — Desember 2026"></label>
        <label class="field" style="flex:1;min-width:220px"><span>Workbook (.xlsx)</span><input type="file" name="file" accept=".xlsx" required></label>
        <button class="btn primary" style="align-self:end">${icon('download', 16)} Olah & pratinjau</button></form><div data-prev></div></div>
    <div class="card"><h3>Dataset tersimpan</h3>${meta.datasets.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Judul</th><th>Periode</th><th class="num">Responden</th><th>Diunggah</th><th></th></tr></thead><tbody>
      ${meta.datasets.map((x) => html`<tr><td><b>${x.title}</b></td><td>${x.periodLabel || '—'}</td><td class="num">${fmtNum(x.n, 0)}</td><td class="small">${fmtDateTime(x.createdAt)}${x.createdBy ? html`<div class="xs muted">${x.createdBy}</div>` : ''}</td>
        <td class="row gap nowrap"><a class="btn sm primary" href="#/ctr/pilot?id=${x.id}">${icon('chart', 16)} Buka dashboard</a><button class="btn sm ghost" data-del="${x.id}" aria-label="Hapus dataset">${icon('trash', 16)}</button></td></tr>`)}</tbody></table></div>` : empty('Belum ada dataset piloting.')}</div>
    <div class="card"><h3>Bagaimana hasil piloting dipakai di sistem</h3><ul class="small mb0">
      <li><b>Instrumen WBA-34</b> (assessment triwulan) = 34 butir model skoring piloting: 6 subdimensi wellbeing + 2 subdimensi konteks kerja. Butir SC_8, FS_6_R, dan butir cek perhatian (X_1–X_3) dikeluarkan sesuai rekomendasi.</li>
      <li><b>Instrumen WB-MINI</b> (assessment awal & sukarela) = 12 butir dengan loading CFA tertinggi, 3 per pilar.</li>
      <li><b>Cut-off</b> 66,7 / 33,3 (setara rata-rata 3,00 / 2,00 pada skala 1–4) dan <b>KPI jumlah dimensi Perlu Perhatian</b> menggantikan skor total tunggal yang tidak didukung CFA.</li>
      <li>Sebaran jawaban per butir dipakai untuk mengkalibrasi data simulasi demo, sehingga dashboard triwulan mencerminkan pola nyata piloting.</li></ul></div></div>`;
  let parsed = null;
  on(el, 'submit', '[data-up]', async (ev) => {
    ev.preventDefault(); const fm = ev.target; const file = fm.file.files[0]; if (!file) return;
    if (file.size > 25 * 1024 * 1024) { toast('Ukuran file maksimal 25 MB.', 'error'); return; }
    const box = $('[data-prev]', el); box.innerHTML = html`<p class="small muted mt">Mengolah workbook…</p>`;
    try {
      const book = await readXlsx(await file.arrayBuffer());
      parsed = parsePilotWorkbook(book.sheets, { minN: meta.minN, title: fm.title.value.trim() || undefined });
      if (parsed.schema !== PILOT_SCHEMA) throw new Error('Format hasil olahan tidak dikenal.');
      box.innerHTML = html`<div class="alert mt">${icon('clipboard')}<div><b>${parsed.title}</b><br><span class="small">${fmtNum(parsed.n, 0)} responden · ${parsed.facets.length} subdimensi · ${parsed.items.length} butir · ${parsed.units.length} unit ditampilkan (${fmtNum(parsed.unitsHidden, 0)} responden di unit &lt; ${meta.minN} disembunyikan) · ${parsed.groups.length} variabel demografis · indeks profil ${fmtNum(parsed.overall.index, 1)}.</span></div></div>
        <div class="row gap mt"><button class="btn primary" data-save>${icon('check', 16)} Simpan agregat</button><button class="btn ghost" data-cancel>Batal</button></div>`;
    } catch (ex) { parsed = null; box.innerHTML = html`<div class="alert danger mt">${icon('lock')}<div>${ex.message || 'Workbook tidak dapat dibaca.'}</div></div>`; }
  });
  on(el, 'click', '[data-cancel]', () => { parsed = null; $('[data-prev]', el).innerHTML = ''; });
  on(el, 'click', '[data-save]', async (e, b) => {
    if (!parsed) return; b.disabled = true;
    try { const r = await api.post('/api/admin/lab/pilots', parsed); toast(`Dataset tersimpan (${fmtNum(r.n, 0)} responden).`, 'success'); location.hash = `#/ctr/pilot?id=${r.id}`; } catch (ex) { b.disabled = false; toast(ex.message, 'error'); }
  });
  on(el, 'click', '[data-del]', async (e, b) => {
    if (!(await confirmBox('Hapus dataset piloting ini? Dashboard terkait tidak dapat dibuka lagi.'))) return;
    try { await api.del(`/api/admin/lab/pilots/${b.dataset.del}`); toast('Dataset dihapus.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
}

// Rute lama tetap berfungsi (diarahkan ke tab yang sesuai)
export const labResearch = (v, p, q) => lab(v, p, { ...q, tab: 'riset' });
export const labInstrument = (v, p, q) => lab(v, p, { ...q, tab: 'instrumen' });
export const labRules = (v, p, q) => lab(v, p, { ...q, tab: 'parameter' });

// ================= 1. Ringkasan: peta kerja riset =================
async function ringkasan(el) {
  const [ins, surveys, prm] = await Promise.all([api.get('/api/admin/instruments'), api.get('/api/admin/lab/surveys'), api.get('/api/admin/params')]);
  const periodic = prm.find((p) => p.key === 'periodic_instrument')?.value;
  const main = ins.find((i) => i.code === 'WBA-34') || ins[0];
  const rs = await api.get(`/api/admin/research/summary?instrument=${encodeURIComponent(main.code)}`);
  const ready = Object.fromEntries(rs.readiness.map((r) => [r.key, r]));
  const steps = [
    ['Rancang butir', 'Susun butir per dimensi & indikator. Tambah satu per satu atau unggah Excel format BRIVANA.', ready.items.ok, 'instrumen', `${main.items.length} butir`],
    ['Expert judgement', 'Telaah pakar (psikolog HSC, CFP, dokter) atas relevansi & keterbacaan butir; revisi di versi DRAFT.', main.status !== 'DRAFT', 'instrumen', `Status ${main.status}`],
    ['Piloting', 'Ujikan ke sampel pegawai (status PILOT). Pantau ukuran & sebaran sampel.', ready.sample.ok && ready.coverage.ok, 'riset', ready.sample.detail],
    ['Uji reliabilitas', "Cronbach's α tiap dimensi ≥ 0,70.", ready.alpha.ok, 'riset', ready.alpha.detail],
    ['Revisi butir', 'Tinjau butir dengan korelasi rendah, α naik bila dihapus, atau floor/ceiling tinggi.', ready['items-quality'].ok, 'riset', ready['items-quality'].detail],
    ['Finalisasi', 'Kunci instrumen sebagai FINAL; perubahan berikutnya melalui versi baru.', ready.final.ok, 'instrumen', ready.final.detail],
    ['Implementasi periodik', 'Tetapkan instrumen untuk pengisian periodik (akhir setiap triwulan).', periodic === main.code, 'parameter', `Periodik: ${periodic}`],
  ];
  const doneN = steps.filter((s) => s[2]).length;
  el.innerHTML = html`<div class="stack">
    <div class="grid g4">${[['Instrumen aktif', ins.filter((i) => i.is_active).length, 'file'], ['Total butir', ins.reduce((a, i) => a + i.items.length, 0), 'clipboard'], ['Respons assessment', fmtNum(ins.reduce((a, i) => a + i.responses, 0), 0), 'users'], ['Survei berjalan', surveys.filter((s) => s.status === 'TERBIT').length, 'chat']].map(([l, v, i]) => html`<div class="card stat"><div class="row gap">${icon(i, 20)}<span class="small muted">${l}</span></div><div class="v">${v}</div></div>`)}</div>
    <div class="card"><div class="card-head"><div><h2 class="mb0">Alur riset instrumen — ${main.name}</h2><p class="small muted mb0">${doneN} dari ${steps.length} tahap terpenuhi. Klik tahap untuk menuju tempat mengerjakannya.</p></div><span class="badge ${STATUS_BADGE[main.status]}">${main.status} · v${main.version}</span></div>
      <ol class="lab-steps">${steps.map(([t, d, ok, go, det], i) => html`<li class="${ok ? 'ok' : ''}"><a href="#/ctr/lab?tab=${go}"><span class="ls-no">${ok ? '✓' : i + 1}</span><div><b>${t}</b><p class="small muted mb0">${d}</p><span class="xs">${det}</span></div></a></li>`)}</ol></div>
    <div class="grid g3">${[
      ['instrumen', 'plus', 'Tambah atau unggah butir', 'Tambah soal satu per satu, atau unggah banyak butir sekaligus memakai format Excel BRIVANA.'],
      ['survei', 'chat', 'Adakan survei', 'Pulse survey singkat bertarget (unit kerja/tahap karier); hasil agregat anonim.'],
      ['riset', 'flask', 'Analisis & ekspor riset', 'Reliabilitas, analisis butir, cakupan sampel, ekspor data anonim + codebook.'],
      ['parameter', 'sliders', 'Atur parameter', 'Cut-off kategori, SLA HSC, pengingat, privasi — dengan penjelasan dampaknya.'],
      ['instrumen', 'refresh', 'Buat versi instrumen', 'Salin instrumen menjadi versi baru (DRAFT) agar riwayat hasil tetap sebanding.'],
      ['riset', 'download', 'Unduh format Excel', 'Satu format berkelanjutan untuk instrumen & survei.']].map(([t, i, h, d]) => html`<a class="rec lab-quick" href="#/ctr/lab?tab=${t}"><div class="rec-ico" style="background:var(--bri-50);color:#00529C">${icon(i, 22)}</div><div class="grow"><b class="small">${h}</b><div class="xs muted">${d}</div></div></a>`)}</div>
  </div>`;
}

// ================= 2. Instrumen & butir =================
async function instrumen(el, query) {
  const list = await api.get('/api/admin/instruments');
  const cur = list.find((i) => i.code === query.i) || list.find((i) => i.code === 'WBA-34') || list[0];
  const locked = cur.status === 'FINAL';
  const byDim = [...DIMS, 'CONTEXT'].map((k) => [k, cur.items.filter((x) => x.dimension === k)]).filter(([k, its]) => k !== 'CONTEXT' || its.length);
  el.innerHTML = html`<div class="stack">
    <div class="ins-pick">${list.map((i) => html`<a class="ins-card ${i.id === cur.id ? 'on' : ''}" href="#/ctr/lab?tab=instrumen&i=${encodeURIComponent(i.code)}"><b>${i.name}</b><span class="xs muted">${i.code} · v${i.version}</span><span class="row gap"><span class="badge ${STATUS_BADGE[i.status]}">${i.status}</span><span class="xs">${i.items.filter((x) => x.is_active).length} butir · ${i.responses} respons</span></span></a>`)}</div>
    <div class="card"><div class="card-head"><div><h2 class="mb0">${cur.name}</h2><p class="small muted mb0">${cur.description || ''}</p></div>
      <label class="small">Status <select data-status style="width:auto">${['DRAFT', 'PILOT', 'FINAL'].map((s) => html`<option ${cur.status === s ? 'selected' : ''}>${s}</option>`)}</select></label></div>
      <div class="row gap wrap mb">
        <button class="btn primary sm" data-add ${locked ? 'disabled' : ''}>${icon('plus', 16)} Tambah soal</button>
        <button class="btn sm" data-import ${locked ? 'disabled' : ''}>${icon('download', 16)} Unggah Excel / CSV</button>
        <button class="btn sm ghost" data-tpl>${icon('file', 16)} Unduh format Excel</button>
        <button class="btn sm ghost" data-export>${icon('download', 16)} Ekspor butir (.xlsx)</button>
        <button class="btn sm ghost" data-preview>${icon('eye', 16)} Pratinjau kuesioner</button>
        <button class="btn sm ghost" data-version>${icon('refresh', 16)} Buat versi baru</button></div>
      ${!locked && cur.responses ? html`<div class="alert">${icon('clipboard')}<div>Instrumen ini sedang dipakai (${fmtNum(cur.responses, 0)} respons). Butir baru langsung ditanyakan pada pengisian berikutnya dan baru masuk analisis setelah ada jawaban. Untuk perubahan besar, gunakan <b>Buat versi baru</b>.</div></div>` : ''}
      ${locked ? html`<div class="alert warn">${icon('lock')}<div>Instrumen <b>FINAL</b> terkunci agar hasil antar-periode tetap sebanding. Gunakan <b>Buat versi baru</b> untuk mengubah butir.</div></div>` : ''}
      ${byDim.map(([k, its]) => html`<h3 class="mt" style="color:${DIMX(k).color}">${DIMX(k).happy}${k === 'CONTEXT' ? html` <span class="leaf">tidak masuk indeks</span>` : ''} <span class="xs muted">· ${its.filter((x) => x.is_active).length} butir aktif</span></h3>
        ${its.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Kode</th><th>Subdimensi</th><th>Indikator</th><th>Pertanyaan</th><th>Skala</th><th>Arah</th><th>Red flag</th><th>Aktif</th><th></th></tr></thead><tbody>
        ${its.map((it) => html`<tr style="${it.is_active ? '' : 'opacity:.5'}"><td>${it.order_no}</td><td><code>${it.code}</code></td><td class="small">${it.facet ? html`<b>${it.facet}</b> <span class="xs muted">${FACETS[it.facet]?.[1] || ''}</span>` : '—'}</td><td class="small">${it.indicator || '—'}</td><td class="small">${it.text}${it.tip ? html`<div class="xs muted">💡 ${it.tip}</div>` : ''}</td><td class="xs">${scaleOf(it).label}</td><td>${it.reverse ? html`<span class="leaf">Reverse</span>` : 'Positif'}</td>
          <td>${it.red_flag_threshold ? html`<span class="badge low">≥ ${it.red_flag_threshold}</span>` : ''}</td><td>${it.is_active ? '✓' : '—'}</td><td>${locked ? '' : html`<button class="btn sm ghost" data-item="${it.id}" aria-label="Ubah">${icon('edit', 16)}</button>`}</td></tr>`)}</tbody></table></div>` : html`<p class="small muted">Belum ada butir.</p>`}`)}
    </div>
    <div class="card"><h3>Rumus skoring</h3><ol class="small mb0"><li>Setiap butir punya skala sendiri: 4 poin setuju (STS–SS), 4 poin frekuensi (Tidak Pernah–Selalu), atau Likert 1–5. Butir REVERSE dibalik: nilai' = (jumlah poin + 1) − nilai.</li><li>Skor subdimensi = rata-rata butir, ditransformasi ke 0–100: (rata-rata − 1) / (poin − 1) × 100. Skor pilar = rata-rata subdimensinya (bobot setara); butir tanpa subdimensi dihitung langsung ke pilar.</li><li>Indeks wellbeing = rata-rata 4 pilar, dipakai sebagai ringkasan profil. Hasil piloting menunjukkan skor total tunggal tidak didukung (CFI satu faktor 0,63), sehingga KPI utama adalah <b>jumlah dimensi Perlu Perhatian</b>. Subdimensi <b>Konteks Kerja</b> (Tuntutan & Sumber Daya Kerja) dilaporkan terpisah dan tidak masuk indeks.</li>
      <li>Kategori: Baik ≥ cut-off Baik; Perlu Penguatan ≥ cut-off Penguatan; selain itu Perlu Dukungan (diatur di tab Parameter & Aturan).</li><li>Red flag: butir pemicu terjawab ≥ ambang (nilai mentah) → tindak lanjut HSC Tingkat 2. Daftar & ambang ditetapkan HSC.</li></ol></div></div>`;

  const itemForm = (it) => modal(html`<h2>${it ? `Ubah soal ${it.code}` : 'Tambah soal'}</h2><form>
    <div class="grid g2">${it ? html`<div class="field"><span>Kode</span><div class="static-field">${it.code}</div></div>` : html`<label class="field"><span>Kode</span><input name="code" required maxlength="10" placeholder="mis. S10"></label>`}
      <label class="field"><span>Dimensi</span><select name="dimension" required>${[...DIMS, 'CONTEXT'].map((k) => html`<option value="${k}" ${it?.dimension === k ? 'selected' : ''}>${DIMX(k).happy}</option>`)}</select></label>
      <label class="field"><span>Subdimensi</span><select name="facet"><option value="">— (langsung ke pilar)</option>${Object.entries(FACETS).map(([k, f]) => html`<option value="${k}" ${it?.facet === k ? 'selected' : ''}>${k} · ${f[1]} (${f[0]})</option>`)}</select></label>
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
  on(el, 'change', '[data-status]', async (e, s) => {
    if (s.value === 'FINAL' && !(await confirmBox('Kunci instrumen sebagai FINAL? Butir tidak dapat diubah lagi pada versi ini.'))) { rerender(); return; }
    try { await api.put(`/api/admin/instruments/${cur.id}`, { status: s.value }); toast('Status instrumen diperbarui.', 'success'); } catch (ex) { toast(ex.message, 'error'); } rerender();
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
async function survei(el) {
  const [list, ins, aud] = await Promise.all([api.get('/api/admin/lab/surveys'), api.get('/api/admin/instruments'), api.get('/api/admin/event-audience')]);
  el.innerHTML = html`<div class="stack"><div class="card"><div class="card-head"><div><h2 class="mb0">Survei pegawai</h2><p class="small muted mb0">Pulse survey singkat untuk menangkap kebutuhan pegawai di antara periode assessment. Jawaban anonim — hasil hanya tampil agregat bila responden ≥ batas anonimitas.</p></div>
      <button class="btn primary" data-new>${icon('plus', 18)} Survei baru</button></div>
    ${list.length ? html`<div class="grid g2">${list.map((s) => html`<div class="survey-card"><div class="row between"><span class="badge ${STATUS_BADGE[s.status]}">${s.status === 'TERBIT' ? 'Berjalan' : s.status === 'SELESAI' ? 'Selesai' : 'Draf'}</span><span class="xs muted">${s.start_date ? fmtDate(s.start_date) : 'Segera'} – ${s.end_date ? fmtDate(s.end_date) : 'tanpa batas'}</span></div>
        <h3 class="mb0 mt">${s.title}</h3><p class="small muted mb0">${s.description || ''}</p>
        <div class="xs mt" style="color:var(--bri-700)">🎯 ${s.target_label}</div><div class="xs muted">${s.questions.length} pertanyaan · <b>${s.responses}</b> respons</div>
        <div class="row gap mt"><button class="btn sm" data-res="${s.id}">${icon('chart', 14)} Hasil</button><button class="btn sm ghost" data-edit="${s.id}">${icon('edit', 14)} Ubah</button>
          ${s.status === 'TERBIT' ? html`<button class="btn sm ghost" data-close="${s.id}">Tutup survei</button>` : s.status === 'DRAF' ? html`<button class="btn sm ghost" data-pub="${s.id}">Terbitkan</button>` : ''}
          ${s.responses ? '' : html`<button class="btn sm ghost" data-del="${s.id}" aria-label="Hapus">${icon('trash', 14)}</button>`}</div></div>`)}</div>` : empty('Belum ada survei. Buat survei pertama untuk mendengar suara pegawai.', '🗳️')}</div></div>`;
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
    : d.questions.map((q, i) => html`<div class="sv-res"><div class="small"><b>${i + 1}. ${q.text}</b> <span class="xs muted">· ${TYPE_LABEL[q.type]} · ${q.answered} jawaban</span></div>
      ${q.type === 'LIKERT5' ? html`<div class="sv-bar">${q.dist.map((p, k) => (p ? html`<span style="width:${p}%;background:${colors[k]}" title="${LIKERT[k]}: ${p}%">${p >= 8 ? `${Math.round(p)}%` : ''}</span>` : ''))}</div><div class="xs muted">Rata-rata ${q.mean} dari 5 · merah = tidak setuju, hijau = setuju</div>`
      : q.type === 'PILIHAN' ? html`${q.counts.map((c) => html`<div class="sv-opt"><span class="small">${c.option}</span><div class="sv-track"><span style="width:${c.pct}%"></span></div><b class="small">${c.pct}%</b></div>`)}`
      : q.textsHidden ? html`<p class="xs muted">Jawaban teks disembunyikan (tidak diizinkan atau jawaban kurang dari ${d.minN}).</p>` : html`<ul class="small">${q.texts.slice(0, 30).map((x) => html`<li>“${x}”</li>`)}</ul>`}</div>`)}
    <p class="xs muted mt mb0">Responden yang menarik persetujuan penggunaan data dikecualikan. Jawaban teks diacak & tanpa identitas.</p>`, { size: 'lg', label: 'Hasil survei' });
}

// ================= 4. Piloting & riset =================
async function riset(el, query) {
  const ins = await api.get('/api/admin/instruments');
  const code = query.i || 'WBA-34'; const period = query.period || ''; const target = query.target || '';
  const d = await api.get(`/api/admin/research/summary?instrument=${encodeURIComponent(code)}&period=${period}&target=${target}`);
  const alphaBadge = (a) => (a == null ? html`<span class="badge gray">n/a</span>` : a >= 0.7 ? html`<span class="badge ok">α ${a}</span>` : a >= 0.6 ? html`<span class="badge mid">α ${a}</span>` : html`<span class="badge low">α ${a}</span>`);
  const red = (cond) => (cond ? 'color:var(--low);font-weight:800' : '');
  el.innerHTML = html`<div class="stack">
    <div class="card pad-sm"><div class="row gap wrap"><label class="small">Instrumen <select data-i style="width:auto">${ins.map((i) => html`<option value="${i.code}" ${i.code === code ? 'selected' : ''}>${i.name} (${i.code})</option>`)}</select></label>
      <label class="small">Periode <select data-p style="width:auto"><option value="">Semua</option>${d.periods.map((p) => html`<option ${p === period ? 'selected' : ''}>${p}</option>`)}</select></label>
      <label class="small">Target sampel <input data-t type="number" min="10" max="100000" value="${d.target}" style="width:110px"></label>
      <span class="badge ${STATUS_BADGE[d.instrument.status]}">${d.instrument.status} · v${d.instrument.version}</span><span class="spacer"></span>
      <button class="btn primary sm" data-export>${icon('download', 16)} Data anonim (CSV)</button><button class="btn sm" data-codebook>${icon('file', 16)} Codebook (CSV)</button><button class="btn sm ghost" data-tpl>${icon('file', 16)} Format Excel</button></div></div>
    <div class="grid g-main">
      <div class="card"><h3>Kesiapan instrumen</h3><ul class="lab-ready">${d.readiness.map((r) => html`<li class="${r.ok ? 'ok' : ''}"><span>${r.ok ? '✓' : '!'}</span><div><b class="small">${r.label}</b><div class="xs muted">${r.detail}</div>${r.progress != null ? html`<div class="pbar mt"><span style="width:${r.progress}%"></span></div>` : ''}</div></li>`)}</ul></div>
      <div class="card"><h3>Cakupan sampel</h3><p class="xs muted">Kelompok &lt; ${d.minN} responden disembunyikan.</p>${[['gender', 'Jenis kelamin'], ['age', 'Usia'], ['tenure', 'Masa kerja'], ['region', 'Wilayah']].map(([k, l]) => html`<div class="small mt"><b>${l}</b></div><div class="row gap wrap">${d.coverage[k].map((g) => html`<span class="leaf">${g.group}: ${g.n ?? '<' + d.minN}</span>`)}</div>`)}
        <p class="small mt mb0"><b>${fmtNum(d.n, 0)}</b> responden dianalisis.</p></div></div>
    <div class="grid g4">${d.dims.map((x) => html`<div class="card stat"><div class="row between"><b style="color:${DIMX(x.dimension).color}">${x.label}</b>${alphaBadge(x.alpha)}</div><div class="l mt">${x.k} butir · n=${x.n}</div></div>`)}</div>
    ${d.flagged.length ? html`<div class="card"><h3>Kandidat revisi butir (${d.flagged.length})</h3><p class="small muted">Bahas pada expert judgement: perbaiki redaksi, ganti, atau nonaktifkan di versi berikutnya.</p><ul class="small">${d.flagged.map((i) => html`<li><code>${i.code}</code> (${i.scaleLabel || dimLabel(i.dimension)}) — ${i.text}<span class="xs muted"> · r=${i.citc} · floor ${i.floor}% · ceiling ${i.ceiling}%</span></li>`)}</ul></div>` : ''}
    ${d.dims.map((x) => html`<div class="card"><h3 style="color:${DIMX(x.dimension).color}">${x.label} <span class="xs muted">· ${DIMX(x.dimension).label}</span> — analisis butir</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Butir</th><th class="num">Mean</th><th class="num">SD</th><th class="num">r item-total</th><th class="num">α jika dihapus</th><th class="num">Floor (1)</th><th class="num">Ceiling (${x.points || 5})</th></tr></thead><tbody>
      ${x.items.map((i) => i.noData ? html`<tr style="opacity:.6"><td><code>${i.code}</code></td><td class="small">${i.text}</td><td colspan="6" class="xs muted">Butir baru — belum ada jawaban, belum dianalisis</td></tr>` : html`<tr><td><code>${i.code}</code>${i.reverse ? html` <span class="leaf">R</span>` : ''}${i.redFlag ? html` <span class="badge low xs">red flag</span>` : ''}</td><td class="small">${i.text}</td><td class="num">${i.mean}</td><td class="num">${i.sd}</td>
        <td class="num" style="${red(i.citc != null && i.citc < 0.3)}">${i.citc}</td><td class="num" style="${red(i.alphaIfDeleted != null && x.alpha != null && i.alphaIfDeleted > x.alpha)}">${i.alphaIfDeleted}</td><td class="num" style="${red(i.floor > 15)}">${i.floor ?? '-'}%</td><td class="num" style="${red(i.ceiling > 15)}">${i.ceiling ?? '-'}%</td></tr>`)}</tbody></table></div></div>`)}
    <details class="card"><summary><b>Panduan protokol riset & piloting</b></summary><ol class="small mt">
      <li><b>Tujuan & hipotesis</b> — rumuskan konstruk yang diukur per aspek (Physic, Soul, Social, Financial) dan indikatornya.</li>
      <li><b>Etika & persetujuan</b> — hanya data pegawai yang memberi persetujuan; penarikan persetujuan otomatis mengecualikan data. Ekspor memakai ID pseudonim.</li>
      <li><b>Expert judgement</b> — minimal 3 pakar menilai relevansi butir (mis. Content Validity Index ≥ 0,78), keterbacaan, dan bias.</li>
      <li><b>Uji keterbacaan</b> — 10–20 pegawai lintas unit membaca butir; catat istilah yang membingungkan.</li>
      <li><b>Piloting</b> — sampel ≥ 5–10 × jumlah butir, tersebar lintas jenis kelamin, usia, masa kerja, dan wilayah.</li>
      <li><b>Reliabilitas</b> — α ≥ 0,70 per dimensi; tinjau butir dengan r item-total &lt; 0,30 atau floor/ceiling &gt; 15%.</li>
      <li><b>Validitas konstruk</b> — ekspor data anonim + codebook untuk CFA (R lavaan / JASP / Mplus); periksa CFI ≥ 0,90, RMSEA ≤ 0,08.</li>
      <li><b>Norma & cut-off</b> — tetapkan batas kategori berdasarkan distribusi skor & pertimbangan klinis HSC, lalu atur di Parameter.</li>
      <li><b>Finalisasi</b> — kunci FINAL; perubahan berikutnya lewat versi baru agar tren antar-periode sebanding.</li></ol></details>
  </div>`;
  const go = (extra = {}) => { const q = { i: $('[data-i]', el).value, period: $('[data-p]', el).value, target: $('[data-t]', el).value, ...extra }; location.hash = `#/ctr/lab?tab=riset&i=${encodeURIComponent(q.i)}&period=${q.period}&target=${q.target}`; };
  on(el, 'change', '[data-i]', () => go({ period: '' }));
  on(el, 'change', '[data-p]', () => go());
  on(el, 'change', '[data-t]', () => go());
  on(el, 'click', '[data-export]', () => download(`/api/admin/research/export.csv?instrument=${encodeURIComponent(code)}&period=${period}`));
  on(el, 'click', '[data-codebook]', () => download(`/api/admin/lab/codebook.csv?instrument=${encodeURIComponent(code)}`));
  on(el, 'click', '[data-tpl]', async () => saveFile(new Blob([await kuesionerTemplate()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Format-Kuesioner-BRIVANA-v2.xlsx'));
}

// ================= 5. Parameter & aturan (intuitif) =================
async function parameter(el) {
  const [prm, meta, mapping, jobs] = await Promise.all([api.get('/api/admin/params'), api.get('/api/admin/params/meta'), api.get('/api/admin/mapping'), api.get('/api/admin/jobs')]);
  const cur = Object.fromEntries(prm.map((p) => [p.key, p.value])); const changes = {};
  const groups = [...new Set(prm.map((p) => p.grp))];
  const ctl = (p) => {
    const v = cur[p.key];
    if (p.type === 'textarea') return html`<textarea data-k="${p.key}" rows="2">${v}</textarea>`;
    if (p.type === 'date') return html`<input type="date" data-k="${p.key}" value="${v}">`;
    if (p.type === 'instrument') return html`<select data-k="${p.key}">${meta.instruments.map((i) => html`<option value="${i.code}" ${v === i.code ? 'selected' : ''}>${i.name} (${i.code} · ${i.status})</option>`)}</select>`;
    if (p.type === 'months') return html`<div class="row gap wrap">${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'].map((m, i) => html`<label class="chip-check"><input type="checkbox" data-month="${i + 1}" ${String(v).split(',').map(Number).includes(i + 1) ? 'checked' : ''}> ${m}</label>`)}</div>`;
    if (p.type === 'slider' && p.min != null) return html`<div class="row gap nowrap"><input type="range" data-k="${p.key}" min="${p.min}" max="${p.max}" value="${v}" style="flex:1"><input type="number" data-k="${p.key}" min="${p.min}" max="${p.max}" value="${v}" style="width:90px"><span class="small muted">${p.unit}</span></div>`;
    return html`<div class="row gap nowrap"><input type="number" data-k="${p.key}" ${p.min != null ? html`min="${p.min}" max="${p.max}"` : ''} value="${v}" style="width:120px"><span class="small muted">${p.unit}${p.min != null ? ` (${p.min}–${p.max})` : ''}</span></div>`;
  };
  const cutBar = () => { const b = Number(cur.cutoff_baik); const pg = Number(cur.cutoff_penguatan);
    return html`<div class="cut-bar"><span style="width:${pg}%;background:#C93C3C">Perlu Dukungan 0–${pg - 1}</span><span style="width:${Math.max(0, b - pg)}%;background:#E0A21A">Penguatan ${pg}–${b - 1}</span><span style="width:${100 - b}%;background:#1E8E5A">Baik ${b}–100</span></div>`; };
  el.innerHTML = html`<div class="stack">
    <div class="card"><div class="row gap wrap"><input data-find placeholder="Cari parameter (mis. HSC, cut-off, pengingat)…" style="flex:1;min-width:220px"><span class="small muted">Setiap parameter dilengkapi penjelasan dampaknya. Perubahan baru berlaku setelah ditinjau & disimpan.</span></div></div>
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

