// Siklus Monitoring Wellbeing — mengikuti matriks kewenangan CTR (orchestrator) → RO/RAO (koordinator regional) → UKO.
import { api, html, state, $, $$, on, toast, modal, confirmBox, formData, has, DIM, DIMS, CAT, fmtDate, fmtDateTime, fmtNum, relTime, empty, BRAND, wordmark } from '../core.js';
import { icon, mascot } from '../art.js';
import { rerender } from '../app.js';

const ASPECT = { ...Object.fromEntries(DIMS.map((d) => [d, { label: DIM[d].label, color: DIM[d].color, soft: DIM[d].soft }])), PARTISIPASI: { label: 'Partisipasi', color: '#55648A', soft: '#EEF1F6' } };
const PLAN_ST = { RENCANA: ['Rencana', 'gray'], BERJALAN: ['Berjalan', ''], SELESAI: ['Selesai', 'ok'], TERKENDALA: ['Terkendala', 'low'] };
const NOTE_KIND = { ARAHAN: 'Arahan CTR', REVIEW: 'Review CTR', CATATAN: 'Catatan', KONFIRMASI: 'Konfirmasi RO', LAPORAN: 'Laporan', KLARIFIKASI: 'Klarifikasi UKO', EVIDENCE: 'Evidence UKO' };
const ROLE_LABEL = { CTR: 'CTR', RO: 'RO/RAO', UKO: 'UKO' };
const KINDS_BY_ROLE = { CTR: ['ARAHAN', 'REVIEW', 'CATATAN'], RO: ['KONFIRMASI', 'LAPORAN', 'CATATAN'], UKO: ['KLARIFIKASI', 'EVIDENCE', 'LAPORAN'] };
const TAB_KINDS = { 1: ['CATATAN'], 2: ['KLARIFIKASI', 'CATATAN'], 3: ['REVIEW', 'KONFIRMASI', 'EVIDENCE'], 4: ['ARAHAN', 'CATATAN'], 5: ['LAPORAN', 'CATATAN'] };
const heat = (v) => (v == null ? '' : v >= 70 ? 'background:var(--ok-bg);color:var(--ok)' : v >= 50 ? 'background:var(--mid-bg);color:var(--mid)' : 'background:var(--low-bg);color:var(--low)');
const trendArrow = (cur, prev) => (cur == null || prev == null ? '' : cur - prev >= 1 ? html`<span class="trend naik">▲${fmtNum(cur - prev, 1)}</span>` : cur - prev <= -1 ? html`<span class="trend turun">▼${fmtNum(prev - cur, 1)}</span>` : html`<span class="trend tetap">●</span>`);
const sevBadge = (s) => html`<span class="badge ${s === 'TINGGI' ? 'low' : 'mid'}">${s === 'TINGGI' ? 'Prioritas tinggi' : 'Perlu perhatian'}</span>`;
const stageName = (stages, n) => (n >= 6 ? 'Siklus selesai' : stages[n - 1]?.title || '-');

// ---------- Stepper 5 tahap + matriks peran ----------
function stepper(stages, current, tab, base) {
  return html`<nav class="stepper" aria-label="Tahapan proses">${stages.map((s) => html`<a class="step ${s.no < current ? 'done' : s.no === current ? 'now' : ''} ${s.no === tab ? 'sel' : ''}" href="${base}tab=${s.no}">
    <span class="step-no">${s.no < current ? '✓' : s.no}</span><span class="step-t">${s.title}</span></a>`)}</nav>`;
}
function duties(stage, role) {
  return html`<div class="duties">${['CTR', 'RO', 'UKO'].map((r) => html`<div class="duty ${r === role || (role === 'RO' && r === 'RO') ? 'me' : ''}"><b>${r === 'CTR' ? 'CTR · Orchestrator' : r === 'RO' ? 'RO/RAO · Koordinator Regional' : 'UKO · KC/KCP/BRI Unit'}</b><span>${stage[r]}</span></div>`)}</div>`;
}

// ---------- Komponen catatan dua arah ----------
function notesBlock(d, tab) {
  const list = d.notes.filter((n) => TAB_KINDS[tab].includes(n.kind) || (tab === 5 && n.kind === 'LAPORAN'));
  const kinds = (KINDS_BY_ROLE[d.role] || []).filter((k) => TAB_KINDS[tab].includes(k) || k === 'CATATAN');
  return html`<section class="card"><div class="card-head"><h3 class="mb0">Koordinasi & catatan</h3><span class="xs muted">Jangan menuliskan nama atau kondisi individu pegawai.</span></div>
    <div class="list">${list.length ? list.map((n) => html`<div class="note note-${n.role.toLowerCase()}"><div class="row between"><b class="small">${n.author || '-'} <span class="badge xs ${n.role === 'CTR' ? '' : n.role === 'RO' ? 'orange' : 'gray'}">${ROLE_LABEL[n.role] || n.role} · ${NOTE_KIND[n.kind] || n.kind}</span>${n.unit_name ? html` <span class="leaf">${n.unit_name}</span>` : ''}</b><span class="xs muted">${relTime(n.created_at)}</span></div><p class="small mb0" style="margin-top:4px;white-space:pre-line">${n.body}</p></div>`) : empty('Belum ada catatan pada tahap ini.', '💬')}</div>
    ${!d.readonly && kinds.length ? html`<form class="row gap mt" data-note style="align-items:flex-end"><label class="field mb0" style="width:200px"><span>Jenis</span><select name="kind">${kinds.map((k) => html`<option value="${k}">${NOTE_KIND[k]}</option>`)}</select></label>
      <label class="field mb0" style="flex:1;min-width:220px"><span>Catatan</span><input name="body" maxlength="2000" required placeholder="Tulis arahan, konfirmasi, klarifikasi, atau laporan…"></label><button class="btn primary">Kirim</button></form>` : ''}</section>`;
}

// ---------- Tabel unit (RO → KC → KCP/KK/BRI Unit) ----------
function unitTree(d, mode) {
  const canRemind = (d.role === 'RO' || d.role === 'CTR') && !d.readonly;
  return html`<div class="tbl-wrap"><table class="tbl tree heat"><thead><tr><th>Unit kerja</th><th class="num">Pegawai</th><th class="num">Responden</th><th>Partisipasi</th>
    ${mode === 'kondisi' ? html`<th class="num">Indeks</th>${DIMS.map((k) => html`<th class="num">${DIM[k].label}</th>`)}` : html`<th></th>`}</tr></thead><tbody>
    ${d.table.rows.map((r) => html`<tr class="lvl-${r.depth}"><td><div style="padding-left:${r.depth * 18}px"><span class="leaf">${r.typeLabel}</span> <b class="small">${r.name}</b></div></td>
      ${r.hidden ? html`<td class="num">&lt;${d.table.minN}</td><td colspan="${mode === 'kondisi' ? 7 : 3}" class="xs muted">🔒 Unit kecil — rincian disembunyikan (aturan anonimitas)</td>`
      : html`<td class="num">${r.population}</td><td class="num">${r.respondents}</td><td style="min-width:120px"><div class="progress" title="${r.rate}%"><i style="width:${r.rate}%;background:${r.rate < 60 ? 'var(--low)' : r.rate < 80 ? '#F2B34A' : 'var(--ok)'}"></i></div><span class="xs">${fmtNum(r.rate, 1)}%</span></td>
        ${mode === 'kondisi' ? (r.suppressed ? html`<td colspan="5" class="xs muted">🔒 ${r.complementary ? 'Disembunyikan (supresi komplementer)' : `Responden < ${d.table.minN}`}</td>`
          : html`<td class="num"><b>${fmtNum(r.overall, 1)}</b> ${trendArrow(r.overall, r.prevOverall)}</td>${DIMS.map((k) => html`<td class="cell" style="${heat(r.dims[k]?.avg)}">${fmtNum(r.dims[k]?.avg, 1)}<div class="xs">${r.dims[k]?.dukungan}%</div></td>`)}`)
        : html`<td>${canRemind && r.rate < 100 ? html`<button class="btn sm ghost" data-remind="${r.id}">${icon('bell', 14)} Ingatkan</button>` : ''}</td>`}`}</tr>`)}</tbody></table></div>
    ${mode === 'kondisi' ? html`<p class="xs muted mt mb0">Skor rata-rata 0–100 · angka kecil = % Perlu Dukungan · ▲▼ dibanding ${d.prevPeriodLabel || 'periode lalu'}.</p>` : ''}`;
}

// ---------- Halaman kasus (dipakai Admin RO, CTR, dan baca-saja pimpinan) ----------
async function renderCase(view, d, query, base) {
  const c = d.case;
  const tab = Math.min(5, Math.max(1, Number(query.tab) || Math.min(c.stage, 5)));
  const stage = d.stages[tab - 1];
  const isRO = d.role === 'RO' && !d.readonly, isCTR = d.role === 'CTR';
  const o = d.overview;
  let body = '';
  if (tab === 1) {
    body = html`<div class="grid g-main"><section class="card"><h3>Jadwal & rencana monitoring TW <span class="xs muted">(ditetapkan CTR)</span></h3>
        <p class="small mb0"><b>${d.cycle.title}</b> · ${fmtDate(d.cycle.start_date)} – ${fmtDate(d.cycle.end_date)} · periode assessment ${d.periodLabel}</p>
        <table class="tbl mt">${d.cycle.tw_plan.map((t) => html`<tr><td><span class="badge">${t.tw}</span></td><td class="small">${t.activity}</td><td class="xs muted">${t.date ? fmtDate(t.date) : ''}</td></tr>`)}</table></section>
      <section class="card"><h3>Pengumpulan data</h3><div class="grid g2">${[['Pegawai', fmtNum(o.population)], ['Responden', o.suppressed ? `< ${o.minN}` : fmtNum(o.n)], ['Partisipasi', o.suppressed ? '-' : fmtNum(o.responseRate, 1) + '%'], ['UKO dipantau', fmtNum(d.table.rows.length - 1)]].map(([l, v]) => html`<div class="stat card flat pad-sm"><div class="v">${v}</div><div class="l">${l}</div></div>`)}</div>
        <p class="xs muted mb0 mt">Tombol "Ingatkan" mengirim notifikasi ke pegawai yang belum mengisi tanpa menampilkan siapa mereka.</p></section></div>
      <section class="card"><h3>Partisipasi per unit kerja (RO → KC → KCP/Kantor Kas/BRI Unit)</h3>${unitTree(d, 'partisipasi')}
        ${isRO && c.stage === 1 ? html`<div class="row end mt"><button class="btn primary" data-stage="2">Pengumpulan data selesai — lanjut ke Analisis</button></div>` : ''}</section>`;
  } else if (tab === 2) {
    body = html`${o.suppressed ? html`<div class="alert warn">${icon('lock')}<div>Responden wilayah belum mencapai ${o.minN} orang.</div></div>` : html`<div class="grid g4">${DIMS.filter((k) => o.dims[k]).map((k) => html`<div class="card pad-sm"><div class="row between"><b style="color:${DIM[k].color}">${DIM[k].happy}</b><b style="font-size:1.3rem">${fmtNum(o.dims[k].avg, 1)}</b></div>
        <div class="row nowrap" style="height:10px;border-radius:99px;overflow:hidden;margin:8px 0 4px;gap:0"><i style="width:${o.dims[k].pct.BAIK}%;background:var(--ok);height:100%"></i><i style="width:${o.dims[k].pct.PENGUATAN}%;background:#F2B34A;height:100%"></i><i style="width:${o.dims[k].pct.DUKUNGAN}%;background:var(--low);height:100%"></i></div>
        <div class="xs muted">Perlu Dukungan ${o.dims[k].pct.DUKUNGAN}%</div></div>`)}</div>`}
      <section class="card"><h3>Kondisi wellbeing per unit kerja</h3>${unitTree(d, 'kondisi')}</section>
      <section class="card"><div class="card-head"><h3 class="mb0">Isu teridentifikasi otomatis (${d.issues.length})</h3><span class="xs muted">Ambang kritis, tren turun, partisipasi &lt; 60%</span></div>
        ${d.issues.length ? html`<div class="list">${d.issues.map((i) => html`<div class="issue"><span class="badge" style="background:${ASPECT[i.dimension].soft};color:${ASPECT[i.dimension].color}">${ASPECT[i.dimension].label}</span><div style="flex:1"><b class="small">${i.unit}</b> <span class="leaf">${i.type}</span><div class="small muted">${i.text}</div></div>${sevBadge(i.severity)}</div>`)}</div>` : empty('Tidak ada isu yang melewati ambang.', '✅')}</section>
      <section class="card"><h3>Analisis awal kondisi regional & identifikasi isu <span class="xs muted">(diisi RO/RAO)</span></h3>
        ${isRO ? html`<form data-case><textarea name="ro_analysis" rows="5" placeholder="Ringkas kondisi regional, isu utama per UKO, dan dugaan penyebabnya (data agregat).">${c.ro_analysis || ''}</textarea>
          <div class="row end gap mt"><button class="btn ghost" name="save">Simpan</button>${c.stage === 2 ? html`<button class="btn primary" name="send" value="3">Kirim ke CTR untuk validasi</button>` : ''}</div></form>`
          : html`<p class="small" style="white-space:pre-line">${c.ro_analysis || 'Belum diisi.'}</p>`}</section>`;
  } else if (tab === 3) {
    body = html`<div class="grid g2"><section class="card"><h3>Review & validasi CTR</h3>
        ${isCTR ? html`<form data-case><label class="field"><span>Status validasi</span><select name="ctr_validation">${[['BELUM', 'Belum direview'], ['VALID', 'Valid'], ['PERLU_REVISI', 'Perlu revisi']].map(([v, l]) => html`<option value="${v}" ${c.ctr_validation === v ? 'selected' : ''}>${l}</option>`)}</select></label>
          <label class="field"><span>Catatan review</span><textarea name="ctr_review" rows="3">${c.ctr_review || ''}</textarea></label>
          <label class="check"><input type="checkbox" name="priority" ${c.priority ? 'checked' : ''}> Tetapkan RO/RAO ini <b>dalam perhatian khusus</b></label>
          <label class="field"><span>Alasan perhatian khusus</span><input name="priority_reason" value="${c.priority_reason || ''}"></label>
          <div class="row end gap"><button class="btn ghost" name="save">Simpan</button>${c.stage === 3 ? html`<button class="btn primary" name="send" value="4">Validasi & lanjut ke Tindak Lanjut</button>` : ''}</div></form>`
          : html`<p><span class="badge ${c.ctr_validation === 'VALID' ? 'ok' : c.ctr_validation === 'PERLU_REVISI' ? 'low' : 'gray'}">${{ BELUM: 'Menunggu review CTR', VALID: 'Valid', PERLU_REVISI: 'Perlu revisi' }[c.ctr_validation]}</span> ${c.priority ? html`<span class="badge low">⚑ Dalam perhatian khusus</span>` : ''}</p>
            ${c.priority_reason ? html`<p class="small"><b>Alasan:</b> ${c.priority_reason}</p>` : ''}<p class="small" style="white-space:pre-line">${c.ctr_review || 'Belum ada catatan review.'}</p>`}</section>
      <section class="card"><h3>Konfirmasi kondisi regional oleh RO/RAO</h3>
        ${isRO ? html`<form data-case><label class="field"><span>Status konfirmasi</span><select name="ro_confirmation">${[['BELUM', 'Belum dikonfirmasi'], ['DIKONFIRMASI', 'Dikonfirmasi'], ['PERLU_REVISI', 'Perlu revisi data']].map(([v, l]) => html`<option value="${v}" ${c.ro_confirmation === v ? 'selected' : ''}>${l}</option>`)}</select></label><button class="btn primary" name="save">Simpan konfirmasi</button></form>`
          : html`<p><span class="badge ${c.ro_confirmation === 'DIKONFIRMASI' ? 'ok' : 'gray'}">${{ BELUM: 'Belum dikonfirmasi', DIKONFIRMASI: 'Dikonfirmasi RO', PERLU_REVISI: 'RO minta revisi data' }[c.ro_confirmation]}</span></p>`}
        <p class="xs muted mt mb0">UKO memberikan input konteks dan evidence melalui catatan di bawah.</p></section></div>`;
  } else if (tab === 4) {
    const plans = d.plans;
    body = html`<section class="card"><h3>Arahan intervensi, target & standar tindak lanjut <span class="xs muted">(CTR)</span></h3>
        ${isCTR ? html`<form data-case class="grid g3"><label class="field"><span>Arahan intervensi</span><textarea name="directive" rows="3">${c.directive || ''}</textarea></label><label class="field"><span>Target</span><textarea name="target" rows="3">${c.target || ''}</textarea></label><label class="field"><span>Standar tindak lanjut</span><textarea name="standard" rows="3">${c.standard || ''}</textarea></label><div><button class="btn primary" name="save">Simpan arahan</button></div></form>`
          : html`<div class="grid g3">${[['Arahan', c.directive], ['Target', c.target], ['Standar', c.standard]].map(([l, v]) => html`<div class="card flat pad-sm"><b class="small">${l}</b><p class="small mb0" style="white-space:pre-line">${v || '—'}</p></div>`)}</div>`}</section>
      <section class="card"><div class="card-head"><h3 class="mb0">💡 Rekomendasi ide program intervensi</h3><span class="xs muted">Berdasarkan isu teridentifikasi · level UKO = dijalankan pimpinan unit, RO = dikoordinasikan RO</span></div>
        ${d.ideas.length ? d.ideas.map((g) => html`<div class="idea-group"><div class="row"><span class="badge" style="background:${ASPECT[g.dimension].soft};color:${ASPECT[g.dimension].color}">${g.label}</span><span class="xs muted">Unit terdampak: ${g.units.slice(0, 5).join(', ')}${g.units.length > 5 ? ` +${g.units.length - 5}` : ''}</span></div>
          <div class="grid g-auto mt">${g.ideas.map((i, n) => html`<div class="idea"><div class="row between"><span class="leaf">Level ${i.level}</span>${i.program_name ? html`<span class="xs muted">Program: ${i.program_name}</span>` : ''}</div><b class="small">${i.title}</b><p class="xs muted mb0">${i.desc}</p>
            ${isRO || isCTR ? html`<button class="btn sm mt" data-idea="${g.dimension}|${n}">${icon('plus', 14)} Jadikan action plan</button>` : ''}</div>`)}</div></div>`) : empty('Belum ada isu — tidak ada rekomendasi khusus.', '🌱')}</section>
      <section class="card"><div class="card-head"><h3 class="mb0">Action plan regional (termasuk KC/KCP/BRI Unit)</h3>${isRO || isCTR ? html`<button class="btn primary sm" data-newplan>${icon('plus', 16)} Tambah action plan</button>` : ''}</div>${planTable(plans, isRO || isCTR)}</section>`;
  } else {
    const plans = d.plans; const cnt = (s) => plans.filter((p) => p.status === s).length;
    const avg = plans.length ? Math.round(plans.reduce((a, p) => a + p.progress, 0) / plans.length) : 0;
    body = html`<div class="grid g4">${[['Action plan', plans.length], ['Selesai', cnt('SELESAI')], ['Berjalan', cnt('BERJALAN')], ['Rata-rata progres', avg + '%']].map(([l, v]) => html`<div class="card stat"><div class="v">${v}</div><div class="l">${l}</div></div>`)}</div>
      <section class="card"><h3>Pelaporan pelaksanaan & benefit dari UKO</h3>${plans.filter((p) => p.report || p.benefit).length ? html`<div class="list">${plans.filter((p) => p.report || p.benefit).map((p) => html`<div class="note"><div class="row between"><b class="small">${p.title}</b><span class="badge ${PLAN_ST[p.status][1]}">${PLAN_ST[p.status][0]} · ${p.progress}%</span></div><div class="xs muted">${p.unit_name}</div>${p.report ? html`<p class="small mb0"><b>Pelaksanaan:</b> ${p.report}</p>` : ''}${p.benefit ? html`<p class="small mb0"><b>Benefit:</b> ${p.benefit}</p>` : ''}</div>`)}</div>` : empty('Belum ada laporan dari UKO.', '📝')}</section>
      <div class="grid g2"><section class="card"><h3>Kesimpulan & laporan RO ke CTR</h3>
          <div class="alert small" style="margin-bottom:10px">${icon('sparkle')}<div><b>Kesimpulan otomatis:</b> ${d.autoConclusion}</div></div>
          ${isRO ? html`<form data-case><textarea name="ro_conclusion" rows="5" placeholder="Kesimpulan monitoring progres & hasil tindak lanjut di wilayah.">${c.ro_conclusion || ''}</textarea>
            <div class="row end gap mt"><button class="btn ghost" type="button" data-useauto>Gunakan kesimpulan otomatis</button><button class="btn ghost" name="save">Simpan</button>${c.stage === 4 ? html`<button class="btn primary" name="send" value="5">Kirim laporan ke CTR</button>` : ''}</div></form>`
            : html`<p class="small" style="white-space:pre-line">${c.ro_conclusion || 'Belum ada kesimpulan dari RO.'}</p>`}</section>
        <section class="card"><h3>Evaluasi efektivitas & next cycle <span class="xs muted">(CTR)</span></h3>
          ${isCTR ? html`<form data-case><label class="field"><span>Evaluasi efektivitas intervensi & rekomendasi perbaikan</span><textarea name="evaluation" rows="4">${c.evaluation || ''}</textarea></label><label class="field"><span>Rencana next cycle</span><textarea name="next_cycle" rows="2">${c.next_cycle || ''}</textarea></label>
            <div class="row end gap"><button class="btn ghost" name="save">Simpan</button>${c.stage === 5 ? html`<button class="btn primary" name="send" value="6">Tutup siklus wilayah</button>` : ''}</div></form>`
            : html`<p class="small" style="white-space:pre-line"><b>Evaluasi:</b> ${c.evaluation || '—'}</p><p class="small mb0" style="white-space:pre-line"><b>Next cycle:</b> ${c.next_cycle || '—'}</p>`}</section></div>`;
  }
  view.innerHTML = html`<div class="stack">
    <div class="card pad-sm"><div class="row gap"><div><div class="xs muted bold">${d.cycle.title} · ${d.periodLabel}</div><h2 class="mb0">${d.ro.name}</h2></div>
      ${c.priority ? html`<span class="badge low">⚑ Perhatian khusus CTR</span>` : ''}<span class="badge">${c.stage >= 6 ? 'Siklus selesai' : `Tahap ${c.stage}: ${stageName(d.stages, c.stage)}`}</span>
      ${d.readonly ? html`<span class="badge gray">Mode lihat</span>` : ''}<span class="spacer"></span><a class="btn sm" href="#/report?ro=${d.ro.id}&cycle=${d.cycle.id}">${icon('file', 16)} Cetak laporan & kesimpulan</a></div>
      ${stepper(d.stages, c.stage, tab, base)}</div>
    <div class="card pad-sm"><h3 class="mb0" style="margin-bottom:8px">Tahap ${tab}: ${stage.title}</h3>${duties(stage, d.role === 'CTR' ? 'CTR' : 'RO')}</div>
    ${body}${notesBlock(d, tab)}</div>`;
  bindCase(view, d);
}
function planTable(plans, editable) {
  if (!plans.length) return empty('Belum ada action plan. Gunakan rekomendasi di atas atau tambah manual.', '🗂️');
  return html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Unit</th><th>Action plan</th><th>Target</th><th>Tenggat</th><th>Status</th><th style="min-width:110px">Progres</th>${editable ? html`<th></th>` : ''}</tr></thead><tbody>
    ${plans.map((p) => html`<tr><td class="small"><span class="leaf">${p.unit_type === 'UNIT' ? 'BRI Unit' : p.unit_type === 'KK' ? 'Kantor Kas' : p.unit_type}</span><br>${p.unit_name}</td>
      <td><b class="small">${p.title}</b>${p.dimension ? html`<div><span class="badge xs" style="background:${ASPECT[p.dimension]?.soft};color:${ASPECT[p.dimension]?.color}">${ASPECT[p.dimension]?.label}</span></div>` : ''}</td>
      <td class="small">${p.target_metric || '-'}</td><td class="small">${p.due_date ? fmtDate(p.due_date) : '-'}</td><td><span class="badge ${PLAN_ST[p.status][1]}">${PLAN_ST[p.status][0]}</span></td>
      <td><div class="progress"><i style="width:${p.progress}%"></i></div><span class="xs">${p.progress}%</span></td>
      ${editable ? html`<td><div class="row nowrap"><button class="btn sm ghost" data-editplan="${p.id}" aria-label="Ubah">${icon('edit', 14)}</button><button class="btn sm ghost" data-delplan="${p.id}" aria-label="Hapus">${icon('trash', 14)}</button></div></td>` : ''}</tr>`)}</tbody></table></div>`;
}
function planModal(d, plan = {}, prefill = {}) {
  const units = d.table.rows;
  const p = { ...prefill, ...plan };
  modal(html`<h2>${plan.id ? 'Ubah' : 'Tambah'} action plan</h2><form class="grid g2">
    <label class="field" style="grid-column:1/-1"><span>Judul</span><input name="title" required maxlength="200" value="${p.title || ''}"></label>
    ${plan.id ? '' : html`<label class="field"><span>Unit pelaksana</span><select name="unit_id">${units.map((u) => html`<option value="${u.id}" ${p.unit_id === u.id ? 'selected' : ''}>${'— '.repeat(u.depth)}${u.typeLabel} ${u.name}</option>`)}</select></label>
      <label class="field"><span>Aspek</span><select name="dimension"><option value="">—</option>${Object.entries(ASPECT).map(([k, v]) => html`<option value="${k}" ${p.dimension === k ? 'selected' : ''}>${v.label}</option>`)}</select></label>`}
    <label class="field"><span>Target / indikator keberhasilan</span><input name="target_metric" maxlength="200" value="${p.target_metric || ''}"></label>
    <label class="field"><span>Tenggat</span><input type="date" name="due_date" value="${p.due_date || ''}"></label>
    ${plan.id ? html`<label class="field"><span>Status</span><select name="status">${Object.entries(PLAN_ST).map(([k, [l]]) => html`<option value="${k}" ${p.status === k ? 'selected' : ''}>${l}</option>`)}</select></label>
      <label class="field"><span>Progres (%)</span><input type="number" name="progress" min="0" max="100" value="${p.progress}"></label>` : ''}
    ${prefill.program_code ? html`<input type="hidden" name="program_code" value="${prefill.program_code}">` : ''}
    <button class="btn primary" style="grid-column:1/-1">Simpan</button></form>`, { size: 'lg', label: 'Action plan', onMount: (m, close) => {
    $('form', m).addEventListener('submit', async (e) => {
      e.preventDefault();
      try { plan.id ? await api.put(`/api/monitoring/plans/${plan.id}`, formData(e.target)) : await api.post(`/api/monitoring/case/${d.case.id}/plans`, formData(e.target)); close(); toast('Action plan tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
    });
  } });
}
function bindCase(view, d) {
  on(view, 'submit', 'form[data-case]', async (e, f) => {
    e.preventDefault();
    const body = formData(f);
    if ('priority' in body) body.priority = !!body.priority;
    if (e.submitter?.name === 'send') {
      body.stage = Number(e.submitter.value);
      const msg = { 2: 'Lanjut ke tahap Analisis & Identifikasi?', 3: 'Kirim analisis ke CTR untuk divalidasi?', 4: 'Validasi hasil dan lanjut ke tahap Tindak Lanjut? RO akan menerima arahan.', 5: 'Kirim laporan progres tindak lanjut ke CTR?', 6: 'Tutup siklus untuk wilayah ini?' }[body.stage];
      if (!(await confirmBox(msg))) return;
      if (body.stage === 4) body.ctr_validation = 'VALID';
    }
    try { await api.put(`/api/monitoring/case/${d.case.id}`, body); toast('Tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
  on(view, 'click', '[data-stage]', async (e, b) => {
    if (!(await confirmBox('Pengumpulan data dinyatakan selesai dan lanjut ke tahap Analisis?'))) return;
    try { await api.put(`/api/monitoring/case/${d.case.id}`, { stage: Number(b.dataset.stage) }); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
  on(view, 'click', '[data-useauto]', () => { const t = $('textarea[name=ro_conclusion]', view); t.value = d.autoConclusion; t.focus(); });
  on(view, 'click', '[data-remind]', async (e, b) => { try { const r = await api.post('/api/monitoring/remind', { unit_id: b.dataset.remind }); toast(r.message, 'success'); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'submit', 'form[data-note]', async (e, f) => { e.preventDefault(); try { await api.post(`/api/monitoring/case/${d.case.id}/notes`, formData(f)); toast('Catatan terkirim.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'click', '[data-newplan]', () => planModal(d));
  on(view, 'click', '[data-idea]', (e, b) => {
    const [dim, n] = b.dataset.idea.split('|'); const g = d.ideas.find((x) => x.dimension === dim); const idea = g.ideas[Number(n)];
    const unit = d.issues.find((i) => i.dimension === dim)?.unit_id || d.ro.id;
    planModal(d, {}, { title: idea.title, dimension: dim, unit_id: idea.level === 'RO' ? d.ro.id : unit, program_code: idea.program_code || '' });
  });
  on(view, 'click', '[data-editplan]', (e, b) => planModal(d, d.plans.find((p) => p.id === Number(b.dataset.editplan))));
  on(view, 'click', '[data-delplan]', async (e, b) => { if (await confirmBox('Hapus action plan ini?', { danger: true, ok: 'Hapus' })) { await api.del(`/api/monitoring/plans/${b.dataset.delplan}`); rerender(); } });
}

// ================= Admin RO =================
export async function roMonitoring(view, params, query) {
  let d;
  try { d = await api.get('/api/monitoring/case' + (query.cycle ? `?cycle=${query.cycle}` : '')); }
  catch (e) { view.innerHTML = html`<div class="card">${empty(e.message, '🗓️')}</div>`; return; }
  await renderCase(view, d, query, `#/ro/monitoring?${query.cycle ? `cycle=${query.cycle}&` : ''}`);
}

// ================= CTR: papan siklus (orchestrator) =================
export async function ctrMonitoring(view, params, query) {
  if (query.ro) {
    const d = await api.get(`/api/monitoring/case?ro=${encodeURIComponent(query.ro)}${query.cycle ? `&cycle=${query.cycle}` : ''}`);
    document.getElementById('page-title').textContent = `Monitoring · ${d.ro.name}`;
    const back = document.querySelector('[data-back]'); if (back) { back.hidden = false; back.href = '#/ctr/monitoring'; }
    return renderCase(view, d, query, `#/ctr/monitoring?ro=${d.ro.id}&${query.cycle ? `cycle=${query.cycle}&` : ''}`);
  }
  const b = await api.get('/api/monitoring/board' + (query.cycle ? `?cycle=${query.cycle}` : ''));
  const cycles = await api.get('/api/monitoring/cycles');
  if (!b.cycle) { view.innerHTML = html`<div class="card">${empty('Belum ada siklus monitoring.', '🗓️')}<div class="center"><button class="btn primary" data-newcycle>Tetapkan siklus monitoring</button></div></div>`; on(view, 'click', '[data-newcycle]', () => cycleModal()); return; }
  const n = b.national;
  const cols = [...b.stages.map((s) => ({ no: s.no, title: s.title })), { no: 6, title: 'Siklus selesai' }];
  view.innerHTML = html`<div class="stack">
    <div class="card"><div class="card-head"><div><div class="xs muted bold">SIKLUS MONITORING · CTR ORCHESTRATOR</div><h2 class="mb0">${b.cycle.title}</h2>
        <p class="small muted mb0">${fmtDate(b.cycle.start_date)} – ${fmtDate(b.cycle.end_date)} · data assessment ${b.periodLabel}</p></div>
      <div class="row gap"><select data-cycle style="width:auto">${cycles.map((c) => html`<option value="${c.id}" ${c.id === b.cycle.id ? 'selected' : ''}>${c.title} (${c.status})</option>`)}</select>
        <button class="btn sm ghost" data-editcycle>${icon('edit', 14)} Jadwal & rencana TW</button><button class="btn sm ghost" data-newcycle>${icon('plus', 14)} Siklus baru</button><a class="btn sm primary" href="#/report?ro=NASIONAL&cycle=${b.cycle.id}">${icon('file', 14)} Cetak laporan nasional</a></div></div>
      <div class="tw-plan">${b.cycle.tw_plan.map((t) => html`<div><span class="badge">${t.tw}</span> <span class="small">${t.activity}</span> <span class="xs muted">${t.date ? fmtDate(t.date) : ''}</span></div>`)}</div></div>
    ${n.suppressed ? '' : html`<div class="grid g4">${[['Indeks wellbeing nasional', fmtNum(n.overall, 1)], ['Partisipasi', fmtNum(n.responseRate, 1) + '%'], ['RO perhatian khusus', b.cases.filter((c) => c.priority).length], ['Action plan selesai', `${b.cases.reduce((a, c) => a + c.plansDone, 0)} / ${b.cases.reduce((a, c) => a + c.plans, 0)}`]].map(([l, v]) => html`<div class="card stat"><div class="v">${v}</div><div class="l">${l}</div></div>`)}</div>`}
    <section class="card"><div class="card-head"><h3 class="mb0">Pipeline siklus per RO/RAO</h3><span class="xs muted">Klik kartu untuk review, validasi, arahan, dan evaluasi</span></div>
      <div class="pipeline">${cols.map((col) => html`<div class="pipe-col"><div class="pipe-head"><span class="step-no">${col.no <= 5 ? col.no : '✓'}</span>${col.title}</div>
        ${b.cases.filter((c) => Math.min(c.stage, 6) === col.no).map((c) => html`<a class="pipe-card ${c.priority ? 'prio' : ''}" href="#/ctr/monitoring?ro=${c.ro_id}&cycle=${b.cycle.id}">
          <div class="row between nowrap"><b class="small">${c.ro_name.replace('Regional Office ', 'RO ')}</b>${c.priority ? html`<span title="Perhatian khusus">⚑</span>` : ''}</div>
          <div class="row" style="gap:6px;margin:4px 0"><span class="badge xs">Indeks ${c.suppressed ? '-' : fmtNum(c.overall, 1)}</span>${c.worst ? html`<span class="badge xs" style="background:${DIM[c.worst.dimension].soft};color:${DIM[c.worst.dimension].color}">${DIM[c.worst.dimension].label} ${c.worst.dukungan}%</span>` : ''}</div>
          <div class="xs muted">${c.critical} isu kritis · partisipasi ${fmtNum(c.rate, 0)}%</div>
          ${c.plans ? html`<div class="progress" style="margin-top:6px;height:6px"><i style="width:${c.progress}%"></i></div><div class="xs muted">${c.plansDone}/${c.plans} action plan selesai</div>` : ''}
          <div class="xs" style="margin-top:4px">${c.ctr_validation === 'VALID' ? '✓ Divalidasi' : c.stage === 3 ? '⏳ Menunggu validasi CTR' : c.stage === 5 ? '⏳ Menunggu evaluasi CTR' : ''}</div></a>`)}</div>`)}</div></section>
    <section class="card"><h3>Konsolidasi seluruh unit kerja</h3><div class="tbl-wrap"><table class="tbl heat"><thead><tr><th>RO/RAO</th><th class="num">Indeks</th><th class="num">Partisipasi</th>${DIMS.map((k) => html`<th class="num">${DIM[k].label}</th>`)}</tr></thead><tbody>
      ${n.breakdown.filter((r) => r.id !== 'KP').map((r) => r.suppressed ? html`<tr><td>${r.name}</td><td colspan="6" class="xs muted">🔒 Disembunyikan</td></tr>` : html`<tr><td><a href="#/ctr/monitoring?ro=${r.id}&cycle=${b.cycle.id}"><b>${r.name}</b></a></td><td class="num"><b>${fmtNum(r.overall, 1)}</b></td><td class="num">${fmtNum((r.n / r.population) * 100, 1)}%</td>${DIMS.map((k) => html`<td class="cell" style="${heat(r.dims[k]?.avg)}">${fmtNum(r.dims[k]?.avg, 1)}<div class="xs">${r.dims[k]?.dukungan}%</div></td>`)}</tr>`)}</tbody></table></div>
      <p class="xs muted mb0 mt">Dashboard lengkap (drill-down & tren) tersedia di menu Dashboard HC.</p></section></div>`;
  on(view, 'change', '[data-cycle]', (e, s) => { location.hash = `#/ctr/monitoring?cycle=${s.value}`; });
  on(view, 'click', '[data-newcycle]', () => cycleModal());
  on(view, 'click', '[data-editcycle]', () => cycleModal(b.cycle));
}
function cycleModal(c = null) {
  const tw = c?.tw_plan?.length ? c.tw_plan : [{ tw: 'TW I', date: '', activity: 'Pengumpulan data assessment & konsolidasi' }, { tw: 'TW II', date: '', activity: 'Analisis, validasi, dan penetapan prioritas' }, { tw: 'TW III', date: '', activity: 'Pelaksanaan action plan' }, { tw: 'TW IV', date: '', activity: 'Monitoring & evaluasi efektivitas' }];
  const row = (t = {}) => html`<div class="grid g3 tw-row"><input name="tw" placeholder="TW I 2027" value="${t.tw || ''}"><input type="date" name="date" value="${t.date || ''}"><input name="activity" placeholder="Kegiatan monitoring" value="${t.activity || ''}"></div>`;
  modal(html`<h2>${c ? 'Ubah jadwal siklus' : 'Tetapkan siklus monitoring baru'}</h2><form>
    <label class="field"><span>Judul siklus</span><input name="title" required value="${c?.title || ''}" placeholder="Siklus Monitoring Wellbeing Semester I 2027"></label>
    <div class="grid g3"><label class="field"><span>Periode assessment</span><input name="period_code" required value="${c?.period_code || ''}" placeholder="2027-MEI"></label><label class="field"><span>Mulai</span><input type="date" name="start_date" required value="${c?.start_date || ''}"></label><label class="field"><span>Selesai</span><input type="date" name="end_date" required value="${c?.end_date || ''}"></label></div>
    <b class="small">Rencana monitoring per triwulan (TW)</b><div data-rows class="stack" style="margin-top:8px">${tw.map(row)}</div>
    <button type="button" class="btn sm ghost mt" data-addrow>${icon('plus', 14)} Tambah baris</button>
    ${c ? '' : html`<p class="xs muted">Siklus aktif sebelumnya akan ditandai selesai, dan kasus baru dibuat untuk seluruh RO/RAO.</p>`}
    <button class="btn primary block mt">Simpan</button></form>`, { size: 'lg', label: 'Siklus monitoring', onMount: (m, close) => {
    on(m, 'click', '[data-addrow]', () => $('[data-rows]', m).insertAdjacentHTML('beforeend', String(row())));
    $('form', m).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target; const tw_plan = $$('.tw-row', f).map((r) => ({ tw: r.querySelector('[name=tw]').value, date: r.querySelector('[name=date]').value, activity: r.querySelector('[name=activity]').value }));
      const body = { title: f.title.value, period_code: f.period_code.value.trim().toUpperCase(), start_date: f.start_date.value, end_date: f.end_date.value, tw_plan };
      try { c ? await api.put(`/api/monitoring/cycles/${c.id}`, body) : await api.post('/api/monitoring/cycles', body); close(); toast('Siklus tersimpan.', 'success'); location.hash = '#/ctr/monitoring'; rerender(); } catch (ex) { toast(ex.message, 'error'); }
    });
  } });
}

// ================= Pimpinan UKO: implementasi & pelaporan =================
export async function ukoFollowup(view) {
  const d = await api.get('/api/monitoring/my-plans');
  if (!d.cycle) { view.innerHTML = html`<div class="card">${empty('Belum ada siklus monitoring aktif untuk unit Anda.', '🗓️')}</div>`; return; }
  const ro = d.role === 'RO_LEADER';
  view.innerHTML = html`<div class="stack">
    <div class="card pad-sm"><div class="row gap"><div><div class="xs muted bold">${d.cycle.title}</div><h2 class="mb0">${d.unit.name}</h2></div><span class="badge">Tahap ${Math.min(d.case.stage, 5)}: ${stageName(d.stages, d.case.stage)}</span><span class="spacer"></span>
      <button class="btn sm ghost" data-remindme>${icon('bell', 14)} Ingatkan pegawai yang belum mengisi</button><a class="btn sm" href="#/unit">${icon('chart', 14)} Wellbeing Unit</a></div>
      <p class="small muted mb0 mt">Peran UKO: dukung pelaksanaan survei · beri klarifikasi & evidence kondisi lokal · implementasikan intervensi · laporkan pelaksanaan dan benefit.</p></div>
    ${d.case.directive || d.case.target ? html`<div class="grid g3">${[['Arahan CTR', d.case.directive], ['Target', d.case.target], ['Standar tindak lanjut', d.case.standard]].map(([l, v]) => html`<div class="card pad-sm"><b class="small">${l}</b><p class="small mb0" style="white-space:pre-line">${v || '—'}</p></div>`)}</div>` : ''}
    <section class="card"><h3>Action plan untuk unit Anda (${d.plans.length})</h3>${d.plans.length ? html`<div class="list">${d.plans.map((p) => html`<form class="note" data-plan="${p.id}">
        <div class="row between"><b>${p.title}</b><span class="leaf">${p.unit_name}</span></div><div class="xs muted">Target: ${p.target_metric || '-'} · Tenggat: ${p.due_date ? fmtDate(p.due_date) : '-'}</div>
        <div class="grid g3 mt"><label class="field mb0"><span>Status</span><select name="status">${Object.entries(PLAN_ST).map(([k, [l]]) => html`<option value="${k}" ${p.status === k ? 'selected' : ''}>${l}</option>`)}</select></label>
          <label class="field mb0"><span>Progres (%)</span><input type="number" name="progress" min="0" max="100" value="${p.progress}"></label><div></div>
          <label class="field mb0" style="grid-column:span 3"><span>Laporan pelaksanaan</span><textarea name="report" rows="2">${p.report || ''}</textarea></label>
          <label class="field mb0" style="grid-column:span 3"><span>Benefit yang dicapai</span><textarea name="benefit" rows="2">${p.benefit || ''}</textarea></label></div>
        ${ro ? '' : html`<div class="row end mt"><button class="btn primary sm">Simpan laporan</button></div>`}</form>`)}</div>` : empty('Belum ada action plan untuk unit Anda.', '🗂️')}</section>
    ${ro ? '' : html`<section class="card"><h3>Klarifikasi, evidence & laporan ke RO</h3>
      <div class="list">${d.notes.map((n) => html`<div class="note"><div class="row between"><b class="small">${n.author} <span class="badge xs gray">${NOTE_KIND[n.kind]}</span></b><span class="xs muted">${relTime(n.created_at)}</span></div><p class="small mb0">${n.body}</p></div>`)}</div>
      <form class="row gap mt" data-note style="align-items:flex-end"><label class="field mb0" style="width:200px"><span>Jenis</span><select name="kind">${KINDS_BY_ROLE.UKO.map((k) => html`<option value="${k}">${NOTE_KIND[k]}</option>`)}</select></label>
        <label class="field mb0" style="flex:1;min-width:220px"><span>Isi</span><input name="body" required maxlength="2000" placeholder="Konteks lokal, evidence, atau laporan pelaksanaan (tanpa nama/kondisi individu)"></label><button class="btn primary">Kirim ke RO</button></form></section>`}</div>`;
  on(view, 'submit', 'form[data-plan]', async (e, f) => { e.preventDefault(); const b = formData(f); try { await api.put(`/api/monitoring/plans/${f.dataset.plan}`, { status: b.status, progress: Number(b.progress), report: b.report, benefit: b.benefit }); toast('Laporan tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'submit', 'form[data-note]', async (e, f) => { e.preventDefault(); try { await api.post(`/api/monitoring/case/${d.case.id}/notes`, formData(f)); toast('Terkirim ke RO.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'click', '[data-remindme]', async () => { try { const r = await api.post('/api/monitoring/remind', { unit_id: d.unit.id }); toast(r.message, 'success'); } catch (ex) { toast(ex.message, 'error'); } });
}

// ================= Laporan siap cetak =================
export async function report(view, params, query) {
  const nasional = query.ro === 'NASIONAL';
  const cyc = query.cycle ? `cycle=${query.cycle}` : '';
  let d, b;
  if (nasional) b = await api.get('/api/monitoring/board?' + cyc);
  else d = await api.get(`/api/monitoring/case?${cyc}${query.ro ? `&ro=${encodeURIComponent(query.ro)}` : ''}`);
  const cycle = nasional ? b.cycle : d.cycle;
  const title = nasional ? 'Laporan Monitoring Wellbeing Nasional' : `Laporan Monitoring Wellbeing — ${d.ro.name}`;
  const o = nasional ? b.national : d.overview;
  const periodLabel = nasional ? b.periodLabel : d.periodLabel;
  document.getElementById('page-title').textContent = 'Cetak laporan & kesimpulan';
  const back = document.querySelector('[data-back]'); if (back) { back.hidden = false; back.href = nasional ? '#/ctr/monitoring' : has('SUPER_ADMIN') ? `#/ctr/monitoring?ro=${d.ro.id}` : '#/ro/monitoring'; }
  const dimTable = o.suppressed ? html`<p>Responden belum mencapai batas minimal (${o.minN}).</p>` : html`<table class="tbl rpt"><thead><tr><th>Aspek</th><th class="num">Rata-rata</th><th class="num">Baik</th><th class="num">Perlu Penguatan</th><th class="num">Perlu Dukungan</th></tr></thead><tbody>
    ${DIMS.filter((k) => o.dims[k]).map((k) => html`<tr><td>${DIM[k].happy}</td><td class="num"><b>${fmtNum(o.dims[k].avg, 1)}</b></td><td class="num">${o.dims[k].pct.BAIK}%</td><td class="num">${o.dims[k].pct.PENGUATAN}%</td><td class="num">${o.dims[k].pct.DUKUNGAN}%</td></tr>`)}</tbody></table>`;
  let sections;
  if (nasional) {
    const prio = b.cases.filter((c) => c.priority);
    const worst = o.suppressed ? null : Object.entries(o.dims).sort((x, y) => x[1].avg - y[1].avg)[0];
    const auto = o.suppressed ? 'Responden nasional belum mencukupi.' : `Pada periode ${periodLabel}, indeks wellbeing nasional sebesar ${o.overall} dengan partisipasi ${o.responseRate}% (${o.n} dari ${o.population} pegawai). Aspek yang paling perlu perhatian adalah ${DIM[worst[0]].label} (${worst[1].pct.DUKUNGAN}% Perlu Dukungan). ${prio.length ? `${prio.length} RO/RAO ditetapkan dalam perhatian khusus: ${prio.map((c) => c.ro_name.replace('Regional Office ', 'RO ')).join(', ')}.` : 'Tidak ada RO/RAO dalam perhatian khusus.'} Status siklus: ${b.cases.filter((c) => c.stage >= 4).length} dari ${b.cases.length} wilayah sudah di tahap tindak lanjut atau lebih; ${b.cases.reduce((a, c) => a + c.plansDone, 0)} dari ${b.cases.reduce((a, c) => a + c.plans, 0)} action plan selesai.`;
    sections = html`<h2>1. Ringkasan eksekutif</h2><p>${auto}</p>
      <h2>2. Kondisi per aspek</h2>${dimTable}
      <h2>3. Status siklus per RO/RAO</h2><table class="tbl rpt"><thead><tr><th>RO/RAO</th><th>Tahap</th><th class="num">Indeks</th><th class="num">Partisipasi</th><th class="num">Isu kritis</th><th>Validasi</th><th class="num">Action plan</th></tr></thead><tbody>
      ${b.cases.map((c) => html`<tr><td>${c.priority ? '⚑ ' : ''}${c.ro_name}</td><td>${stageName(b.stages, c.stage)}</td><td class="num">${c.suppressed ? '-' : fmtNum(c.overall, 1)}</td><td class="num">${fmtNum(c.rate, 0)}%</td><td class="num">${c.critical}</td><td>${c.ctr_validation === 'VALID' ? 'Valid' : c.ctr_validation === 'PERLU_REVISI' ? 'Perlu revisi' : '-'}</td><td class="num">${c.plansDone}/${c.plans}</td></tr>`)}</tbody></table>
      <h2>4. RO/RAO dalam perhatian khusus</h2>${prio.length ? html`<ul>${prio.map((c) => html`<li><b>${c.ro_name}</b> — ${c.priority_reason || '-'}</li>`)}</ul>` : html`<p>Tidak ada.</p>`}
      <h2>5. Kesimpulan & rekomendasi</h2><p>${auto}</p><p>Rekomendasi: lanjutkan intervensi pada aspek prioritas di wilayah perhatian khusus, pastikan pelaporan UKO berkala, dan evaluasi efektivitas pada periode assessment berikutnya.</p>`;
  } else {
    const c = d.case;
    sections = html`<h2>1. Ringkasan eksekutif</h2>
      <div class="rpt-kpi">${[['Indeks wellbeing', o.suppressed ? '-' : fmtNum(o.overall, 1)], ['Partisipasi', o.suppressed ? '-' : fmtNum(o.responseRate, 1) + '%'], ['Isu teridentifikasi', d.issues.length], ['Tahap siklus', c.stage >= 6 ? 'Selesai' : `${c.stage}/5`]].map(([l, v]) => html`<div><b>${v}</b><span>${l}</span></div>`)}</div>
      <p>${d.autoConclusion}</p>${c.priority ? html`<p><b>⚑ Dalam perhatian khusus CTR:</b> ${c.priority_reason || ''}</p>` : ''}
      <h2>2. Kondisi per aspek</h2>${dimTable}
      <h2>3. Partisipasi & kondisi per unit kerja (UKO)</h2><table class="tbl rpt"><thead><tr><th>Unit</th><th class="num">Partisipasi</th><th class="num">Indeks</th>${DIMS.map((k) => html`<th class="num">${DIM[k].label}</th>`)}</tr></thead><tbody>
      ${d.table.rows.map((r) => html`<tr><td style="padding-left:${8 + r.depth * 14}px">${r.typeLabel} ${r.name}</td>${r.hidden ? html`<td colspan="6" class="muted">Unit kecil — disembunyikan</td>` : html`<td class="num">${fmtNum(r.rate, 1)}%</td>${r.suppressed ? html`<td colspan="5" class="muted">Responden &lt; ${d.table.minN} — disembunyikan</td>` : html`<td class="num">${fmtNum(r.overall, 1)}</td>${DIMS.map((k) => html`<td class="num">${fmtNum(r.dims[k]?.avg, 1)}</td>`)}`}`}</tr>`)}</tbody></table>
      <h2>4. Isu teridentifikasi</h2>${d.issues.length ? html`<ul>${d.issues.map((i) => html`<li><b>${i.unit}</b> (${ASPECT[i.dimension].label}, ${i.severity === 'TINGGI' ? 'prioritas tinggi' : 'perlu perhatian'}): ${i.text}</li>`)}</ul>` : html`<p>Tidak ada isu yang melewati ambang.</p>`}
      <h3>Analisis RO/RAO</h3><p style="white-space:pre-line">${c.ro_analysis || '—'}</p>
      <h2>5. Validasi & arahan CTR</h2><p><b>Validasi:</b> ${{ BELUM: 'Belum direview', VALID: 'Valid', PERLU_REVISI: 'Perlu revisi' }[c.ctr_validation]}. ${c.ctr_review || ''}</p>
      <p><b>Arahan:</b> ${c.directive || '—'}</p><p><b>Target:</b> ${c.target || '—'}</p><p><b>Standar tindak lanjut:</b> ${c.standard || '—'}</p>
      <h2>6. Rekomendasi ide program intervensi</h2>${d.ideas.length ? d.ideas.map((g) => html`<p class="mb0"><b>${g.label}</b> — unit: ${g.units.join(', ')}</p><ul>${g.ideas.map((i) => html`<li>[${i.level}] ${i.title}: ${i.desc}</li>`)}</ul>`) : html`<p>—</p>`}
      <h2>7. Action plan & progres</h2>${d.plans.length ? html`<table class="tbl rpt"><thead><tr><th>Unit</th><th>Action plan</th><th>Target</th><th>Tenggat</th><th>Status</th><th class="num">Progres</th></tr></thead><tbody>
        ${d.plans.map((p) => html`<tr><td>${p.unit_name}</td><td>${p.title}${p.report ? html`<div class="muted">Laporan: ${p.report}</div>` : ''}${p.benefit ? html`<div class="muted">Benefit: ${p.benefit}</div>` : ''}</td><td>${p.target_metric || '-'}</td><td>${p.due_date ? fmtDate(p.due_date) : '-'}</td><td>${PLAN_ST[p.status][0]}</td><td class="num">${p.progress}%</td></tr>`)}</tbody></table>` : html`<p>Belum ada action plan.</p>`}
      <h2>8. Kesimpulan</h2><p style="white-space:pre-line">${c.ro_conclusion || d.autoConclusion}</p>
      ${c.evaluation || c.next_cycle ? html`<h3>Evaluasi CTR & next cycle</h3><p style="white-space:pre-line">${c.evaluation || ''}</p><p style="white-space:pre-line">${c.next_cycle || ''}</p>` : ''}`;
  }
  view.innerHTML = html`<div class="no-print row gap mb"><button class="btn primary" data-print>${icon('download', 16)} Cetak / Simpan PDF</button><span class="small muted">Gunakan "Simpan sebagai PDF" pada dialog cetak untuk membuat file PDF.</span></div>
    <article class="report">
      <header class="rpt-head"><div class="row gap nowrap"><img src="${BRAND.icon}" alt="" width="46" height="46"><div>${wordmark()}<div class="xs muted">${BRAND.tagline}</div></div></div>
        <div style="text-align:right"><div class="xs muted">RAHASIA · DATA AGREGAT</div><div class="xs muted">Dicetak ${fmtDateTime(new Date())} oleh ${state.me.user.name}</div></div></header>
      <h1>${title}</h1><p class="muted">${cycle.title} · Periode assessment ${periodLabel} · ${fmtDate(cycle.start_date)} – ${fmtDate(cycle.end_date)}</p>
      ${sections}
      <footer class="rpt-foot">Seluruh angka merupakan data agregat; kelompok dengan responden kurang dari ${o.minN} orang disembunyikan. Data wellbeing tidak boleh digunakan untuk penilaian kinerja. Dokumen ini dihasilkan oleh ${BRAND.name}.</footer>
    </article>`;
  on(view, 'click', '[data-print]', () => window.print());
}
