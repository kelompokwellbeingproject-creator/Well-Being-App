// Monitoring wellbeing wilayah — berbasis tugas.
// Matriks kewenangan CTR (Pusat) → RO/RAO → UKO berjalan di belakang layar (server/routes/monitoring.js):
// pengguna hanya melihat "apa yang perlu dilakukan sekarang" dengan bahasa sehari-hari, tanpa istilah tahapan.
import { api, html, state, $, $$, on, toast, modal, confirmBox, formData, has, DIM, DIMS, fmtDate, fmtDateTime, fmtNum, relTime, empty, BRAND, wordmark, saveFile } from '../core.js';
import { icon, mascot } from '../art.js';
import { rerender } from '../app.js';
import { buildReportPptx, keyConclusion } from '../report-pptx.js';
import { slideHtml } from '../pptx-preview.js';
import { pilotFacts } from './pilot.js';
import { txt } from './dash.js';

const ASPECT = { ...Object.fromEntries(DIMS.map((d) => [d, { label: DIM[d].label, color: DIM[d].color, soft: DIM[d].soft }])), PARTISIPASI: { label: 'Partisipasi', color: '#55648A', soft: '#EEF1F6' } };
const PLAN_ST = { RENCANA: ['Belum mulai', 'gray'], BERJALAN: ['Berjalan', ''], SELESAI: ['Selesai', 'ok'], TERKENDALA: ['Ada kendala', 'low'] };
const stageName = (stages, n) => (n >= 6 ? 'Siklus selesai' : stages[n - 1]?.title || '-');
const CUT = () => state.me?.cutoffs || { baik: 66.7, penguatan: 33.3 };
const heat = (v) => (v == null ? '' : v >= CUT().baik ? 'background:var(--ok-bg);color:var(--ok)' : v >= CUT().penguatan ? 'background:var(--mid-bg);color:var(--mid)' : 'background:var(--low-bg);color:var(--low)');
const short = (n) => String(n || '').replace('Regional Office ', 'RO ').replace('Regional Audit Office ', 'RAO ');

// Kondisi per aspek beserta rinciannya (subdimensi di bawah aspeknya) + pembanding hasil piloting (baseline nasional, agregat).
const FACET_LBL = { EH: 'Kesehatan emosi', PB: 'Bebas burnout', FS: 'Keamanan finansial', PH: 'Kesehatan fisik', SC: 'Keterhubungan sosial', PS: 'Rasa aman psikologis', WDD: 'Tuntutan kerja terkelola', WDR: 'Sumber daya kerja' };
const ASPECT_FACETS = { PHYSIC: ['PH'], SOUL: ['EH', 'PB'], SOCIAL: ['SC', 'PS'], FINANCIAL: ['FS'], CONTEXT: ['WDD', 'WDR'] };
/** Baris tabel: aspek (level 0) lalu rinciannya (level 1); "Konteks kerja" sebagai judul kelompok (tidak masuk indeks). */
export function aspectRows(o, p) {
  if (!o || o.suppressed) return [];
  const diff = (now, base) => (now != null && base != null ? Math.round((now - base) * 10) / 10 : null);
  const row = (label, x, base, level, head = false) => ({ label, now: x?.avg ?? null, pct: x?.pct || null, base: base ?? null, diff: diff(x?.avg, base), level, head });
  const out = [{ ...row('Indeks wellbeing', null, p?.index, 0), now: o.overall, diff: diff(o.overall, p?.index), index: true }];
  for (const k of [...DIMS, 'CONTEXT']) {
    const fs = ASPECT_FACETS[k].filter((f) => o.facets?.[f]);
    if (k === 'CONTEXT') { if (fs.length) out.push({ label: 'Konteks kerja (tidak masuk indeks)', level: 0, head: true }); }
    else if (o.dims?.[k]) out.push(row(DIM[k].happy, o.dims[k], p?.pillars?.[k], 0));
    else continue;
    fs.forEach((f) => out.push(row(`${FACET_LBL[f]} (${f})`, o.facets[f], p?.facets?.[f], 1)));
  }
  return out;
}
const pct1 = (v) => (v == null ? '—' : `${fmtNum(v, 1)}%`);
const diffCell = (d) => html`<td class="num" style="color:${d == null || Math.abs(d) < 0.5 ? '#6B7A99' : d > 0 ? '#1E8E5A' : '#C93C3C'}">${d == null ? '—' : `${d > 0 ? '+' : ''}${fmtNum(d, 1)}`}</td>`;
/** Tabel kondisi per aspek & rinciannya; kolom piloting muncul bila ada baseline. */
function aspectTable(o, p, nowLabel, { dist = true } = {}) {
  const rows = aspectRows(o, p); if (!rows.length) return '';
  return html`<table class="tbl rpt"><thead><tr><th>Aspek / rincian</th><th class="num">${nowLabel}</th>${dist ? html`<th class="num">Baik</th><th class="num">Perlu Penguatan</th><th class="num">Perlu Dukungan</th>` : ''}${p ? html`<th class="num">Piloting ${p.periodLabel || ''}</th><th class="num">Selisih</th>` : ''}</tr></thead><tbody>
    ${rows.map((r) => (r.head ? html`<tr><td colspan="${2 + (dist ? 3 : 0) + (p ? 2 : 0)}" style="font-weight:600;color:#55648A;background:#F5F8FC">${r.label}</td></tr>`
      : html`<tr><td style="${r.level ? 'padding-left:22px' : 'font-weight:600'}">${r.label}</td><td class="num">${r.level ? fmtNum(r.now, 1) : html`<b>${fmtNum(r.now, 1)}</b>`}</td>
      ${dist ? html`<td class="num">${pct1(r.pct?.BAIK)}</td><td class="num">${pct1(r.pct?.PENGUATAN)}</td><td class="num">${pct1(r.pct?.DUKUNGAN)}</td>` : ''}${p ? html`<td class="num">${fmtNum(r.base, 1)}</td>${diffCell(r.diff)}` : ''}</tr>`))}</tbody></table>`;
}

function monTabs(active) {
  if (!has('SUPER_ADMIN') && !has('ADMIN_RO')) return '';
  const mon = has('SUPER_ADMIN') ? '#/ctr/monitoring' : '#/ro/monitoring';
  const tab = (href, key, ic, label) => html`<a href="${href}" class="${active === key ? 'on' : ''}" ${active === key ? html`aria-current="page"` : ''}>${icon(ic, 16)} ${label}</a>`;
  return html`<nav class="seg-tabs no-print" aria-label="Monitoring dan laporan">${tab(mon, 'mon', 'activity', 'Monitoring wilayah')}${tab('#/report', 'rpt', 'file', 'Laporan TW')}</nav>`;
}

/** Status dalam bahasa sehari-hari untuk sudut pandang wilayah (RO) dan Pusat (CTR). */
function roStatus(c) {
  if (c.stage >= 6) return ['Selesai untuk periode ini', 'ok'];
  if (c.stage === 5) return ['Laporan terkirim · menunggu evaluasi Pusat', ''];
  if (c.stage === 4) return ['Tindak lanjut berjalan', ''];
  if (c.stage === 3) return ['Ringkasan terkirim · menunggu tinjauan Pusat', ''];
  if (c.ctr_validation === 'PERLU_REVISI') return ['Pusat meminta perbaikan ringkasan', 'low'];
  return ['Ringkasan wilayah belum dikirim', 'orange'];
}
function ctrStatus(c) {
  if (c.stage >= 6) return ['Selesai', 'ok', null];
  if (c.stage === 5) return ['Perlu dievaluasi', 'orange', 'Evaluasi'];
  if (c.stage === 4) return [`Tindak lanjut berjalan${c.plans != null ? ` (${c.plansDone}/${c.plans} selesai)` : ''}`, '', null];
  if (c.stage === 3) return ['Perlu ditinjau', 'orange', 'Tinjau'];
  if (c.ctr_validation === 'PERLU_REVISI') return ['Menunggu perbaikan dari wilayah', 'gray', null];
  return ['Menunggu ringkasan wilayah', 'gray', null];
}

// Isu dikelompokkan per unit, dengan kalimat sederhana.
function issuesByUnit(issues) {
  const m = new Map();
  for (const i of issues) {
    if (!m.has(i.unit_id)) m.set(i.unit_id, { unit_id: i.unit_id, unit: i.unit, type: i.type, high: false, items: [] });
    const g = m.get(i.unit_id); g.items.push(i); if (i.severity === 'TINGGI') g.high = true;
  }
  return [...m.values()].sort((a, b) => b.high - a.high || b.items.length - a.items.length);
}
const issueChip = (i) => {
  const a = ASPECT[i.dimension];
  const txt = i.kind === 'PARTISIPASI' ? 'baru sedikit yang mengisi' : i.kind === 'TURUN' ? 'menurun' : (i.text.match(/^([\d.]+)%/) ? `${i.text.match(/^([\d.]+)%/)[1]}% butuh dukungan` : 'perlu perhatian');
  return html`<span class="chip-issue" style="background:${a.soft};color:${a.color}">${a.label}: ${txt}</span>`;
};

// ---------- Kondisi singkat 4 aspek ----------
function miniDims(o) {
  if (o.suppressed) return html`<div class="alert warn">${icon('lock')}<div>Pengisian assessment di wilayah ini belum cukup untuk ditampilkan.</div></div>`;
  return html`<div class="mini-dims">${DIMS.filter((k) => o.dims[k]).map((k) => html`<div class="mini-dim" style="--c:${DIM[k].color};--s:${DIM[k].soft}">${mascot(k, 34)}<div><b>${DIM[k].label}</b><span>${fmtNum(o.dims[k].avg, 0)}<small>/100</small></span></div>
    <em class="${o.dims[k].pct.DUKUNGAN >= 30 ? 'warn' : ''}">${o.dims[k].pct.DUKUNGAN}% butuh dukungan</em></div>`)}</div>`;
}

// ---------- Rincian semua unit (disembunyikan sampai dibutuhkan) ----------
function unitDetails(d, canRemind) {
  return html`<details class="card details-card"><summary><b>Lihat rincian semua unit</b> <span class="small muted">— partisipasi & kondisi KC, KCP, Kantor Kas, BRI Unit</span></summary>
    <div class="tbl-wrap mt"><table class="tbl tree heat"><thead><tr><th>Unit</th><th>Sudah mengisi</th><th class="num">Indeks</th>${DIMS.map((k) => html`<th class="num">${DIM[k].label}</th>`)}<th></th></tr></thead><tbody>
    ${d.table.rows.map((r) => html`<tr class="lvl-${r.depth}"><td><div style="padding-left:${r.depth * 16}px"><span class="leaf">${r.typeLabel}</span> <b class="small">${r.name}</b></div></td>
      ${r.hidden ? html`<td colspan="${DIMS.length + 3}" class="xs muted">🔒 Unit kecil — tidak ditampilkan untuk menjaga kerahasiaan</td>`
      : html`<td style="min-width:110px"><div class="progress"><i style="width:${r.rate}%;background:${r.rate < 60 ? 'var(--low)' : r.rate < 80 ? '#F2B34A' : 'var(--ok)'}"></i></div><span class="xs">${fmtNum(r.rate, 0)}% (${r.respondents}/${r.population})</span></td>
        ${r.suppressed ? html`<td colspan="${DIMS.length + 1}" class="xs muted">🔒 Belum cukup data untuk ditampilkan</td>` : html`<td class="num"><b>${fmtNum(r.overall, 0)}</b></td>${DIMS.map((k) => html`<td class="cell" style="${heat(r.dims[k]?.avg)}">${fmtNum(r.dims[k]?.avg, 0)}</td>`)}`}
        <td>${canRemind && r.rate < 100 ? html`<button class="btn sm ghost" data-remind="${r.id}" title="Ingatkan pegawai yang belum mengisi">${icon('bell', 14)}</button>` : ''}</td>`}</tr>`)}</tbody></table></div>
    <p class="xs muted mb0">Angka = skor rata-rata 0–100. Unit dengan pegawai/responden kurang dari ${d.table.minN} orang disembunyikan.</p></details>`;
}

// ---------- Kartu tindak lanjut ----------
function planCards(plans, editable) {
  if (!plans.length) return empty(editable ? 'Belum ada tindak lanjut. Pilih unit di atas lalu klik "Buat tindak lanjut".' : 'Wilayah belum membuat tindak lanjut.', '🗂️');
  return html`<div class="plan-grid">${plans.map((p) => html`<div class="plan-card">
    <div class="row between nowrap"><span class="badge ${PLAN_ST[p.status][1]}">${PLAN_ST[p.status][0]}</span>${p.due_date ? html`<span class="xs muted">s.d. ${fmtDate(p.due_date)}</span>` : ''}</div>
    <b>${p.title}</b><span class="xs muted">${p.unit_name}${p.dimension ? ` · ${ASPECT[p.dimension]?.label}` : ''}</span>
    <div class="progress"><i style="width:${p.progress}%"></i></div><span class="xs">${p.progress}%${p.target_metric ? ` · target: ${p.target_metric}` : ''}</span>
    ${p.report ? html`<p class="xs mb0">📝 ${p.report}</p>` : ''}${p.benefit ? html`<p class="xs mb0">🌱 ${p.benefit}</p>` : ''}
    ${editable ? html`<div class="row end"><button class="link-btn small" data-editplan="${p.id}">Ubah</button></div>` : ''}</div>`)}</div>`;
}

// ---------- Pesan (koordinasi dua arah, tanpa istilah teknis) ----------
const FROM = { CTR: 'Pusat (CTR)', RO: 'Wilayah (RO)', UKO: 'Unit' };
function messages(d, sendKind, placeholder) {
  const list = d.notes.slice(-6).reverse();
  return html`<section class="card"><h3>Pesan</h3>
    ${d.case.directive || d.case.target ? html`<div class="note note-ctr mb"><b class="small">Arahan Pusat</b>${d.case.directive ? html`<p class="small mb0">${d.case.directive}</p>` : ''}${d.case.target ? html`<p class="small mb0"><b>Target:</b> ${d.case.target}</p>` : ''}${d.case.standard ? html`<p class="small mb0"><b>Pelaporan:</b> ${d.case.standard}</p>` : ''}</div>` : ''}
    <div class="list">${list.length ? list.map((n) => html`<div class="note note-${n.role.toLowerCase()}"><div class="row between"><b class="small">${FROM[n.role] || n.role} · ${n.author || ''}${n.unit_name ? html` <span class="leaf">${n.unit_name}</span>` : ''}</b><span class="xs muted">${relTime(n.created_at)}</span></div><p class="small mb0" style="white-space:pre-line">${n.body}</p></div>`) : html`<p class="small muted">Belum ada pesan.</p>`}</div>
    ${sendKind && !d.readonly ? html`<form class="row gap mt nowrap" data-msg="${sendKind}"><input name="body" aria-label="Pesan" maxlength="2000" required placeholder="${placeholder}"><button class="btn primary">Kirim</button></form><p class="xs muted mb0">Jangan menuliskan nama atau kondisi pribadi pegawai.</p>` : ''}</section>`;
}

// ---------- Modal "Buat tindak lanjut" dengan pilihan ide ----------
function planModal(d, { unit_id, dimension } = {}, plan = null) {
  if (plan) {
    modal(html`<h2>Ubah tindak lanjut</h2><form class="stack"><label class="field"><span>Judul</span><input name="title" required value="${plan.title}"></label>
      <div class="grid g2"><label class="field"><span>Status</span><select name="status">${Object.entries(PLAN_ST).map(([k, [l]]) => html`<option value="${k}" ${plan.status === k ? 'selected' : ''}>${l}</option>`)}</select></label>
      <label class="field"><span>Progres: <b data-pv>${plan.progress}%</b></span><input type="range" name="progress" min="0" max="100" step="10" value="${plan.progress}"></label>
      <label class="field"><span>Target</span><input name="target_metric" value="${plan.target_metric || ''}"></label><label class="field"><span>Tenggat</span><input type="date" name="due_date" value="${plan.due_date || ''}"></label></div>
      <div class="row between"><button type="button" class="btn ghost" data-del style="color:var(--low)">Hapus</button><button class="btn primary">Simpan</button></div></form>`, { label: 'Ubah tindak lanjut', onMount: (m, close) => {
      $('[name=progress]', m).addEventListener('input', (e) => ($('[data-pv]', m).textContent = e.target.value + '%'));
      $('form', m).addEventListener('submit', async (e) => { e.preventDefault(); try { await api.put(`/api/monitoring/plans/${plan.id}`, formData(e.target)); close(); toast('Tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
      $('[data-del]', m).onclick = async () => { if (await confirmBox('Hapus tindak lanjut ini?', { danger: true, ok: 'Hapus' })) { await api.del(`/api/monitoring/plans/${plan.id}`); close(); rerender(); } };
    } });
    return;
  }
  const group = d.ideas.find((g) => g.dimension === dimension) || d.ideas[0];
  const ideas = group ? group.ideas : [];
  const unit = d.table.rows.find((r) => r.id === unit_id) || d.table.rows[0];
  modal(html`<h2>Buat tindak lanjut</h2><p class="small muted">${unit.typeLabel} ${unit.name}${group ? ` · aspek ${group.label}` : ''}</p>
    <form class="stack"><input type="hidden" name="unit_id" value="${unit.id}"><input type="hidden" name="dimension" value="${group?.dimension || ''}">
      ${ideas.length ? html`<div><b class="small">Pilih ide program (bisa diubah)</b><div class="idea-pick">${ideas.map((i, n) => html`<label class="idea-opt"><input type="radio" name="idea" value="${n}" ${n === 0 ? 'checked' : ''}><span><b class="small">${i.title}</b><span class="xs muted">${i.desc}</span><span class="leaf">${i.level === 'UKO' ? 'Dijalankan unit' : 'Dikoordinasikan RO'}</span></span></label>`)}</div></div>` : ''}
      <label class="field"><span>Judul tindak lanjut</span><input name="title" required value="${ideas[0]?.title || ''}"></label>
      <div class="grid g2"><label class="field"><span>Target (opsional)</span><input name="target_metric" placeholder="mis. partisipasi ≥ 80%"></label><label class="field"><span>Tenggat (opsional)</span><input type="date" name="due_date"></label></div>
      <label class="field"><span>Unit pelaksana</span><select name="unit_id_sel">${d.table.rows.map((u) => html`<option value="${u.id}" ${u.id === unit.id ? 'selected' : ''}>${'— '.repeat(u.depth)}${u.typeLabel} ${u.name}</option>`)}</select></label>
      <button class="btn primary">Simpan & beri tahu unit</button></form>`, { size: 'lg', label: 'Buat tindak lanjut', onMount: (m, close) => {
    on(m, 'change', '[name=idea]', (e, r) => { $('[name=title]', m).value = ideas[Number(r.value)].title; });
    $('form', m).addEventListener('submit', async (e) => {
      e.preventDefault(); const f = formData(e.target);
      const idea = ideas[Number(f.idea)];
      const body = { unit_id: f.unit_id_sel, dimension: f.dimension || undefined, title: f.title, target_metric: f.target_metric, due_date: f.due_date || undefined, program_code: idea && f.title === idea.title ? idea.program_code || undefined : undefined };
      try { await api.post(`/api/monitoring/case/${d.case.id}/plans`, body); close(); toast('Tindak lanjut dibuat. Pimpinan unit sudah diberi tahu.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
    });
  } });
}

// ---------- Bagian bersama ----------
function header(d, statusTxt, statusCls, extra = '') {
  return html`<div class="mon-head"><div><div class="xs muted">${d.cycle.title} · data ${d.periodLabel}</div><h2 class="mb0">${d.ro.name}</h2>
    <div class="row" style="margin-top:6px"><span class="badge ${statusCls}">${statusTxt}</span>${d.case.priority ? html`<span class="badge low" title="${d.case.priority_reason || ''}">⚑ Perhatian khusus Pusat</span>` : ''}</div></div>
    <div class="row gap">${extra}</div></div>`;
}
function attention(d, canAct) {
  const groups = issuesByUnit(d.issues);
  return html`<section class="card"><div class="card-head"><h3 class="mb0">Unit yang perlu perhatian</h3><span class="xs muted">Dihitung otomatis dari hasil assessment</span></div>
    ${groups.length ? html`<div class="list">${groups.slice(0, 6).map((g) => html`<div class="attn ${g.high ? 'high' : ''}"><div style="flex:1;min-width:0"><b>${g.unit}</b> <span class="leaf">${g.type}</span><div class="chips" style="margin-top:6px">${g.items.map(issueChip)}</div></div>
      ${canAct ? html`<button class="btn sm ${g.high ? 'primary' : ''}" data-act="${g.unit_id}|${g.items[0].dimension}">Buat tindak lanjut</button>` : ''}</div>`)}
      ${groups.length > 6 ? html`<p class="xs muted mb0">+${groups.length - 6} unit lainnya di rincian semua unit.</p>` : ''}</div>` : empty('Tidak ada unit yang perlu perhatian khusus. 🎉', '✅')}</section>`;
}
function bindCommon(view, d) {
  on(view, 'click', '[data-remind]', async (e, b) => { try { const r = await api.post('/api/monitoring/remind', { unit_id: b.dataset.remind }); toast(r.message, 'success'); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'click', '[data-act]', (e, b) => { const [unit_id, dimension] = b.dataset.act.split('|'); planModal(d, { unit_id, dimension }); });
  on(view, 'click', '[data-editplan]', (e, b) => planModal(d, {}, d.plans.find((p) => p.id === Number(b.dataset.editplan))));
  on(view, 'submit', 'form[data-msg]', async (e, f) => { e.preventDefault(); try { await api.post(`/api/monitoring/case/${d.case.id}/notes`, { kind: f.dataset.msg, body: f.body.value }); toast('Pesan terkirim.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
}

// ================= Admin RO: "Monitoring wilayah" =================
export async function roMonitoring(view, params, query) {
  let d;
  try { d = await api.get('/api/monitoring/case' + (query.cycle ? `?cycle=${query.cycle}` : '')); }
  catch (e) { view.innerHTML = html`${monTabs('mon')}<div class="card">${empty(e.message, '🗓️')}</div>`; return; }
  const c = d.case; const [st, cls] = roStatus(c);
  const editable = !d.readonly;
  const o = d.overview;
  const lowRate = !o.suppressed && o.responseRate < 80;
  // Satu tugas utama sesuai posisi alur (matriks berjalan di belakang layar)
  let task;
  if (c.stage <= 2) {
    const revisi = c.ctr_validation === 'PERLU_REVISI';
    task = html`<section class="task-card"><div class="task-ico">📝</div><div style="flex:1;min-width:0">
      <h3 class="mb0">${revisi ? 'Perbaiki ringkasan wilayah' : 'Kirim ringkasan kondisi wilayah ke Pusat'}</h3>
      <p class="small mb0">${revisi ? html`Catatan Pusat: <i>${c.ctr_review || '-'}</i>` : 'Kami sudah menyiapkan draf dari data. Periksa, tambahkan konteks bila perlu, lalu kirim.'}</p>
      ${lowRate ? html`<p class="small mb0" style="margin-top:6px">⚠️ Baru ${fmtNum(o.responseRate, 0)}% pegawai mengisi. <button class="link-btn" data-remind="${d.ro.id}">Ingatkan yang belum mengisi</button></p>` : ''}
      ${editable ? html`<form data-send class="mt"><textarea name="ro_analysis" rows="4">${c.ro_analysis || d.autoConclusion}</textarea><div class="row end gap mt"><button class="btn ghost" name="save">Simpan draf</button><button class="btn primary" name="send">Kirim ke Pusat</button></div></form>` : ''}</div></section>`;
  } else if (c.stage === 3) {
    task = html`<section class="task-card calm"><div class="task-ico">⏳</div><div><h3 class="mb0">Ringkasan sudah dikirim</h3><p class="small mb0">Pusat sedang meninjau. Sambil menunggu, Anda sudah bisa menyiapkan tindak lanjut untuk unit yang perlu perhatian.</p></div></section>`;
  } else if (c.stage === 4) {
    const done = d.plans.filter((p) => p.status === 'SELESAI').length;
    task = html`<section class="task-card"><div class="task-ico">🚀</div><div style="flex:1;min-width:0"><h3 class="mb0">Jalankan tindak lanjut di unit</h3>
      <p class="small mb0">${d.plans.length ? `${done} dari ${d.plans.length} tindak lanjut selesai. Setelah berjalan, kirim laporan ke Pusat.` : 'Buat tindak lanjut untuk unit yang perlu perhatian di bawah ini.'}</p>
      ${editable && d.plans.length ? html`<details class="mt"><summary class="small bold" style="cursor:pointer">Kirim laporan hasil ke Pusat</summary><form data-report class="mt"><textarea name="ro_conclusion" aria-label="Kesimpulan laporan" rows="4">${c.ro_conclusion || d.autoConclusion}</textarea><div class="row end mt"><button class="btn primary">Kirim laporan</button></div></form></details>` : ''}</div></section>`;
  } else if (c.stage === 5) {
    task = html`<section class="task-card calm"><div class="task-ico">📨</div><div><h3 class="mb0">Laporan sudah dikirim ke Pusat</h3><p class="small mb0">Pusat akan memberikan evaluasi. Anda tetap bisa memperbarui progres tindak lanjut.</p></div></section>`;
  } else {
    task = html`<section class="task-card calm"><div class="task-ico">🎉</div><div><h3 class="mb0">Periode ini selesai</h3>${c.evaluation ? html`<p class="small mb0"><b>Evaluasi Pusat:</b> ${c.evaluation}</p>` : ''}${c.next_cycle ? html`<p class="small mb0"><b>Berikutnya:</b> ${c.next_cycle}</p>` : ''}</div></section>`;
  }
  view.innerHTML = html`${monTabs('mon')}<div class="stack">${header(d, st, cls)}${task}
    <section class="card"><h3>Kondisi wilayah</h3>${miniDims(o)}</section>
    ${attention(d, editable && c.stage < 6)}
    <section class="card"><div class="card-head"><h3 class="mb0">Tindak lanjut</h3>${editable && c.stage < 6 ? html`<button class="btn sm" data-act="${d.ro.id}|">${icon('plus', 14)} Tambah</button>` : ''}</div>${planCards(d.plans, editable)}</section>
    ${messages(d, editable ? 'CATATAN' : null, 'Tulis pesan ke Pusat…')}
    ${unitDetails(d, editable)}</div>`;
  bindCommon(view, d);
  const send = $('form[data-send]', view);
  send?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sending = e.submitter?.name === 'send';
    if (sending && !(await confirmBox('Kirim ringkasan kondisi wilayah ke Pusat untuk ditinjau?', { ok: 'Kirim' }))) return;
    try { await api.put(`/api/monitoring/case/${c.id}`, { ro_analysis: send.ro_analysis.value, ...(sending ? { stage: 3 } : {}) }); toast(sending ? 'Terkirim ke Pusat.' : 'Draf tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
  $('form[data-report]', view)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!(await confirmBox('Kirim laporan hasil tindak lanjut ke Pusat?', { ok: 'Kirim' }))) return;
    try { await api.put(`/api/monitoring/case/${c.id}`, { ro_conclusion: e.target.ro_conclusion.value, stage: 5 }); toast('Laporan terkirim.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
}


function askText(question) {
  return new Promise((resolve) => modal(html`<h3>${question}</h3><textarea rows="3" data-t autofocus></textarea><div class="row end gap mt"><button class="btn ghost" data-no>Batal</button><button class="btn primary" data-yes>Kirim</button></div>`, {
    label: question, onMount: (m, close) => { m.querySelector('[data-yes]').onclick = () => { const v = m.querySelector('[data-t]').value.trim(); if (!v) return; close(); resolve(v); }; m.querySelector('[data-no]').onclick = () => { close(); resolve(null); }; },
  }));
}

// ================= CTR (Pusat): "Monitoring wilayah" =================
export async function ctrMonitoring(view, params, query) {
  if (query.ro) return ctrRegion(view, query);
  const b = await api.get('/api/monitoring/board' + (query.cycle ? `?cycle=${query.cycle}` : ''));
  if (!b.cycle) { view.innerHTML = html`${monTabs('mon')}<div class="card">${empty('Belum ada periode monitoring.', '🗓️')}<div class="center"><button class="btn primary" data-newcycle>Mulai periode monitoring</button></div></div>`; on(view, 'click', '[data-newcycle]', () => cycleModal()); return; }
  const rows = b.cases.map((c) => ({ ...c, st: ctrStatus(c) }));
  const todo = rows.filter((r) => r.st[2]);
  const n = b.national;
  const order = (r) => (r.st[2] ? 0 : 1) * 100 - (r.priority ? 10 : 0) - (r.critical || 0) / 100;
  view.innerHTML = html`${monTabs('mon')}<div class="stack">
    <div class="mon-head"><div><div class="xs muted">Data ${b.periodLabel} · ${fmtDate(b.cycle.start_date)} – ${fmtDate(b.cycle.end_date)}</div><h2 class="mb0">${b.cycle.title}</h2></div>
      <div class="row gap"><button class="btn sm ghost" data-editcycle>${icon('calendar', 14)} Jadwal</button></div></div>
    ${todo.length ? html`<section class="task-card"><div class="task-ico">📥</div><div style="flex:1"><h3 class="mb0">${todo.length} wilayah menunggu tindakan Anda</h3>
      <div class="list mt">${todo.map((r) => html`<a class="todo" href="#/ctr/monitoring?ro=${r.ro_id}&cycle=${b.cycle.id}"><b>${short(r.ro_name)}</b><span class="badge orange">${r.st[0]}</span>${r.priority ? html`<span class="badge low">⚑</span>` : ''}<span class="spacer"></span><span class="btn sm primary">${r.st[2]} ›</span></a>`)}</div></div></section>`
      : html`<section class="task-card calm"><div class="task-ico">✅</div><div><h3 class="mb0">Tidak ada yang perlu ditinjau saat ini</h3><p class="small mb0">Anda akan diberi tahu saat wilayah mengirim ringkasan atau laporan.</p></div></section>`}
    ${n.suppressed ? '' : html`<section class="card"><h3>Kondisi nasional</h3>${miniDims(n)}<p class="xs muted mb0 mt">Indeks ${fmtNum(n.overall, 1)} · ${fmtNum(n.responseRate, 0)}% pegawai sudah mengisi.</p></section>`}
    ${b.pilot && !n.suppressed ? html`<section class="card"><div class="card-head"><h3 class="mb0">Dibanding hasil piloting</h3><a class="btn sm ghost" href="#/ctr/dashboard?src=pilot&id=${b.pilot.id}">${icon('chart', 14)} Lihat dashboard piloting</a></div>
      <div class="tbl-wrap">${aspectTable(n, b.pilot, b.periodLabel, { dist: false })}</div><p class="xs muted mb0 mt">Baseline piloting ${b.pilot.periodLabel || ''} (n = ${fmtNum(b.pilot.n, 0)}).</p></section>` : ''}
    <section class="card"><div class="card-head"><h3 class="mb0">Semua wilayah</h3><div class="row gap"><div class="chips scroll">${[['', `Semua (${rows.length})`], ['RO', `Regional Office (${rows.filter((r) => r.ro_type === 'RO').length})`], ['RAO', `Regional Audit Office (${rows.filter((r) => r.ro_type === 'RAO').length})`]].map(([k, l]) => html`<button class="chip" data-kind="${k}" aria-pressed="${!k}">${l}</button>`)}</div>
      <input type="search" data-find placeholder="Cari wilayah…" style="width:200px" aria-label="Cari wilayah"></div></div>
      <div class="list" data-regions>${[...rows].sort((x, y) => order(x) - order(y)).map((r) => html`<a class="region" data-type="${r.ro_type}" data-name="${r.ro_name.toLowerCase()}" href="#/ctr/monitoring?ro=${r.ro_id}&cycle=${b.cycle.id}">
      <div style="min-width:150px"><b>${short(r.ro_name)}</b>${r.priority ? html` <span title="Perhatian khusus">⚑</span>` : ''}<div class="xs muted">${fmtNum(r.rate, 0)}% mengisi</div></div>
      <div class="region-score">${r.suppressed ? '-' : fmtNum(r.overall, 0)}<small>indeks</small></div>
      <div style="flex:1;min-width:140px">${r.worst ? html`<span class="chip-issue" style="background:${DIM[r.worst.dimension].soft};color:${DIM[r.worst.dimension].color}">${DIM[r.worst.dimension].label}: ${r.worst.dukungan}% butuh dukungan</span>` : ''}</div>
      <span class="badge ${r.st[1]}">${r.st[0]}</span>${icon('right', 16)}</a>`)}</div></section></div>`;
  on(view, 'click', '[data-editcycle]', () => cycleModal(b.cycle));
  let kind = '';
  const filter = () => {
    const q = $('[data-find]', view).value.trim().toLowerCase();
    $$('[data-regions] .region', view).forEach((a) => { a.hidden = !!((kind && a.dataset.type !== kind) || (q && !a.dataset.name.includes(q))); });
  };
  on(view, 'click', '[data-kind]', (e, bt) => { kind = bt.dataset.kind; $$('[data-kind]', view).forEach((x) => x.setAttribute('aria-pressed', x === bt)); filter(); });
  $('[data-find]', view).addEventListener('input', filter);
}

async function ctrRegion(view, query) {
  const d = await api.get(`/api/monitoring/case?ro=${encodeURIComponent(query.ro)}${query.cycle ? `&cycle=${query.cycle}` : ''}`);
  const c = d.case; const [st, cls] = ctrStatus(c);
  document.getElementById('page-title').textContent = short(d.ro.name);
  const back = document.querySelector('[data-back]'); if (back) { back.hidden = false; back.href = '#/ctr/monitoring'; }
  let task = '';
  if (c.stage === 3) {
    task = html`<section class="task-card"><div class="task-ico">🔎</div><div style="flex:1;min-width:0"><h3 class="mb0">Tinjau ringkasan dari wilayah</h3>
      <blockquote class="quote">${c.ro_analysis || '—'}</blockquote>
      <form data-review class="stack mt"><label class="field"><span>Arahan untuk wilayah</span><textarea name="directive" rows="2" placeholder="mis. Prioritaskan konseling on-site di unit dengan Soul rendah">${c.directive || ''}</textarea></label>
        <div class="grid g2"><label class="field"><span>Target</span><input name="target" value="${c.target || ''}" placeholder="mis. % butuh dukungan Soul turun 10 poin"></label><label class="field"><span>Pelaporan</span><input name="standard" value="${c.standard || ''}" placeholder="mis. laporan progres bulanan"></label></div>
        <label class="check"><input type="checkbox" name="priority" ${c.priority ? 'checked' : ''}> Tandai wilayah ini sebagai <b>perhatian khusus</b></label>
        <input name="priority_reason" aria-label="Alasan perhatian khusus" placeholder="Alasan perhatian khusus (opsional)" value="${c.priority_reason || ''}">
        <div class="row end gap"><button class="btn ghost" name="revise">Minta perbaikan</button><button class="btn primary" name="approve">Setujui & kirim arahan</button></div></form></div></section>`;
  } else if (c.stage === 5) {
    task = html`<section class="task-card"><div class="task-ico">📊</div><div style="flex:1;min-width:0"><h3 class="mb0">Evaluasi laporan wilayah</h3>
      <blockquote class="quote">${c.ro_conclusion || '—'}</blockquote>
      <form data-eval class="stack mt"><label class="field"><span>Evaluasi & rekomendasi perbaikan</span><textarea name="evaluation" rows="3">${c.evaluation || ''}</textarea></label>
        <label class="field"><span>Rencana periode berikutnya</span><input name="next_cycle" value="${c.next_cycle || ''}"></label><div class="row end"><button class="btn primary">Selesaikan evaluasi</button></div></form></div></section>`;
  } else {
    task = html`<section class="task-card calm"><div class="task-ico">${c.stage >= 6 ? '🎉' : '👀'}</div><div><h3 class="mb0">${st}</h3><p class="small mb0">${c.stage === 4 ? 'Wilayah sedang menjalankan tindak lanjut. Anda bisa memantau progres dan mengirim pesan.' : c.stage >= 6 ? 'Evaluasi periode ini sudah selesai.' : 'Wilayah sedang menyiapkan ringkasan kondisi.'}</p>
      ${c.stage === 4 ? html`<details class="mt"><summary class="small bold" style="cursor:pointer">Ubah arahan / perhatian khusus</summary><form data-directive class="stack mt"><textarea name="directive" aria-label="Arahan untuk wilayah" rows="2">${c.directive || ''}</textarea><input name="target" aria-label="Target" value="${c.target || ''}" placeholder="Target"><label class="check"><input type="checkbox" name="priority" ${c.priority ? 'checked' : ''}> Perhatian khusus</label><div class="row end"><button class="btn sm primary">Simpan</button></div></form></details>` : ''}</div></section>`;
  }
  view.innerHTML = html`${monTabs('mon')}<div class="stack">${header(d, st, cls)}${task}
    <section class="card"><h3>Kondisi wilayah</h3>${miniDims(d.overview)}</section>
    ${attention(d, false)}
    <section class="card"><h3>Tindak lanjut wilayah</h3>${planCards(d.plans, false)}</section>
    ${messages(d, 'ARAHAN', 'Tulis pesan atau arahan ke wilayah…')}
    ${unitDetails(d, false)}</div>`;
  bindCommon(view, d);
  $('form[data-review]', view)?.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = formData(e.target); const approve = e.submitter?.name === 'approve';
    if (!approve) {
      const reason = await askText('Apa yang perlu diperbaiki oleh wilayah?'); if (!reason) return;
      try { await api.put(`/api/monitoring/case/${c.id}`, { ctr_validation: 'PERLU_REVISI', ctr_review: reason, stage: 2 }); toast('Permintaan perbaikan terkirim.', 'success'); location.hash = '#/ctr/monitoring'; } catch (ex) { toast(ex.message, 'error'); }
      return;
    }
    try { await api.put(`/api/monitoring/case/${c.id}`, { ctr_validation: 'VALID', ctr_review: 'Disetujui.', directive: f.directive, target: f.target, standard: f.standard, priority: !!f.priority, priority_reason: f.priority_reason, stage: 4 }); toast('Disetujui. Arahan terkirim ke wilayah.', 'success'); location.hash = '#/ctr/monitoring'; } catch (ex) { toast(ex.message, 'error'); }
  });
  $('form[data-eval]', view)?.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = formData(e.target);
    try { await api.put(`/api/monitoring/case/${c.id}`, { evaluation: f.evaluation, next_cycle: f.next_cycle, stage: 6 }); toast('Evaluasi tersimpan & dikirim ke wilayah.', 'success'); location.hash = '#/ctr/monitoring'; } catch (ex) { toast(ex.message, 'error'); }
  });
  $('form[data-directive]', view)?.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = formData(e.target);
    try { await api.put(`/api/monitoring/case/${c.id}`, { directive: f.directive, target: f.target, priority: !!f.priority }); toast('Tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
}

// ================= Pimpinan UKO: "Tugas unit" =================
export async function ukoFollowup(view) {
  const d = await api.get('/api/monitoring/my-plans');
  if (d.unit?.ro_id === 'KP') {
    view.innerHTML = html`<div class="card"><div class="row gap nowrap">${icon('chart', 32)}<div><h3 class="mb0">Unit Kantor Pusat dipantau langsung oleh CTR</h3>
      <p class="small mb0">Tugas tindak lanjut wilayah berlaku untuk RO, KC, KCP, Kantor Kas, dan BRI Unit. Kondisi unit Anda tetap bisa dilihat di Wellbeing Unit.</p>
      <a class="btn primary sm mt" href="#/unit">Buka Wellbeing Unit</a></div></div></div>`;
    return;
  }
  if (!d.cycle) { view.innerHTML = html`<div class="card">${empty('Belum ada tugas dari wilayah untuk unit Anda.', '🗓️')}</div>`; return; }
  const ro = d.role === 'RO_LEADER';
  const open = d.plans.filter((p) => p.status !== 'SELESAI');
  view.innerHTML = html`<div class="stack">
    <div class="mon-head"><div><div class="xs muted">${d.cycle.title}</div><h2 class="mb0">${d.unit.name}</h2></div>
      <div class="row gap"><button class="btn sm ghost" data-remindme>${icon('bell', 14)} Ingatkan pegawai mengisi assessment</button><a class="btn sm ghost" href="#/unit">${icon('chart', 14)} Kondisi unit</a></div></div>
    <section class="task-card ${open.length ? '' : 'calm'}"><div class="task-ico">${open.length ? '✅' : '🎉'}</div><div><h3 class="mb0">${open.length ? `${open.length} tugas perlu diperbarui` : 'Semua tugas selesai'}</h3><p class="small mb0">${open.length ? 'Geser progres lalu tekan Kirim. Laporan langsung diterima wilayah.' : 'Terima kasih! Wilayah sudah menerima laporan Anda.'}</p></div></section>
    ${d.case.directive ? html`<div class="note note-ctr"><b class="small">Arahan Pusat</b><p class="small mb0">${d.case.directive}</p>${d.case.target ? html`<p class="small mb0"><b>Target:</b> ${d.case.target}</p>` : ''}</div>` : ''}
    ${d.plans.length ? d.plans.map((p) => html`<form class="card plan-form" data-plan="${p.id}">
      <div class="row between"><div><b>${p.title}</b><div class="xs muted">${p.unit_name}${p.due_date ? ` · tenggat ${fmtDate(p.due_date)}` : ''}${p.target_metric ? ` · target: ${p.target_metric}` : ''}</div></div><span class="badge ${PLAN_ST[p.status][1]}">${PLAN_ST[p.status][0]}</span></div>
      <div class="row gap nowrap mt" style="align-items:center"><span class="small" style="width:92px">Progres <b data-pv>${p.progress}%</b></span><input type="range" name="progress" min="0" max="100" step="10" value="${p.progress}" ${ro ? 'disabled' : ''} aria-label="Progres ${p.title}">
        ${ro ? '' : html`<button class="btn primary sm">Kirim</button>`}</div>
      ${p.report ? html`<p class="xs muted mb0">📝 ${p.report}</p>` : ''}
      ${ro ? '' : html`<details class="mt"><summary class="small bold" style="cursor:pointer;color:var(--bri-700)">${p.report ? 'Ubah laporan singkat' : 'Tambah laporan singkat (opsional)'}</summary>
        <label class="field mt"><span>Apa yang sudah dilakukan?</span><textarea name="report" rows="2" placeholder="mis. Sesi pertama terlaksana, 7 pegawai hadir">${p.report || ''}</textarea></label>
        <label class="field"><span>Manfaat yang terasa</span><input name="benefit" value="${p.benefit || ''}"></label>
        <label class="check"><input type="checkbox" name="kendala" ${p.status === 'TERKENDALA' ? 'checked' : ''}> Ada kendala dalam pelaksanaan</label></details>`}</form>`) : html`<div class="card">${empty('Belum ada tugas untuk unit Anda.', '🗂️')}</div>`}
    ${ro ? '' : html`<section class="card"><h3>Kirim info ke wilayah</h3><p class="small muted">Misalnya penjelasan kondisi unit atau bukti pendukung — tanpa nama atau kondisi pribadi pegawai.</p>
      <form class="row gap nowrap" data-info><input name="body" aria-label="Info untuk wilayah" required maxlength="2000" placeholder="Tulis info untuk wilayah…"><button class="btn primary">Kirim</button></form>
      <div class="list mt">${d.notes.slice(-4).reverse().map((n) => html`<div class="note"><div class="row between"><b class="small">${n.author}</b><span class="xs muted">${relTime(n.created_at)}</span></div><p class="small mb0">${n.body}</p></div>`)}</div></section>`}</div>`;
  on(view, 'input', '[name=progress]', (e, r) => { r.closest('form').querySelector('[data-pv]').textContent = r.value + '%'; });
  on(view, 'submit', 'form[data-plan]', async (e, f) => {
    e.preventDefault(); const b = formData(f); const progress = Number(b.progress);
    const status = b.kendala ? 'TERKENDALA' : progress >= 100 ? 'SELESAI' : progress > 0 ? 'BERJALAN' : 'RENCANA';
    try { await api.put(`/api/monitoring/plans/${f.dataset.plan}`, { status, progress, report: b.report, benefit: b.benefit }); toast('Laporan terkirim ke wilayah.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
  on(view, 'submit', 'form[data-info]', async (e, f) => { e.preventDefault(); try { await api.post(`/api/monitoring/case/${d.case.id}/notes`, { kind: 'KLARIFIKASI', body: f.body.value }); toast('Terkirim ke wilayah.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'click', '[data-remindme]', async () => { try { const r = await api.post('/api/monitoring/remind', { unit_id: d.unit.id }); toast(r.message, 'success'); } catch (ex) { toast(ex.message, 'error'); } });
}

function cycleModal(c = null) {
  const tw = c?.tw_plan?.length ? c.tw_plan : [{ tw: 'TW I', date: '', activity: 'Pengumpulan data assessment & konsolidasi' }, { tw: 'TW II', date: '', activity: 'Analisis, validasi, dan penetapan prioritas' }, { tw: 'TW III', date: '', activity: 'Pelaksanaan action plan' }, { tw: 'TW IV', date: '', activity: 'Monitoring & evaluasi efektivitas' }];
  const row = (t = {}) => html`<div class="grid g3 tw-row"><input name="tw" placeholder="TW I 2027" value="${t.tw || ''}"><input type="date" name="date" value="${t.date || ''}"><input name="activity" placeholder="Kegiatan monitoring" value="${t.activity || ''}"></div>`;
  modal(html`<h2>${c ? 'Ubah jadwal periode monitoring' : 'Mulai periode monitoring baru'}</h2><form>
    <label class="field"><span>Nama periode</span><input name="title" required value="${c?.title || ''}" placeholder="Siklus Monitoring Wellbeing Semester I 2027"></label>
    <div class="grid g3"><label class="field"><span>Periode assessment</span><input name="period_code" required value="${c?.period_code || ''}" placeholder="2027-MEI"></label><label class="field"><span>Mulai</span><input type="date" name="start_date" required value="${c?.start_date || ''}"></label><label class="field"><span>Selesai</span><input type="date" name="end_date" required value="${c?.end_date || ''}"></label></div>
    <b class="small">Rencana monitoring per triwulan (TW)</b><div data-rows class="stack" style="margin-top:8px">${tw.map(row)}</div>
    <button type="button" class="btn sm ghost mt" data-addrow>${icon('plus', 14)} Tambah baris</button>
    ${c ? '' : html`<p class="xs muted">Periode sebelumnya akan ditutup dan seluruh wilayah otomatis diminta memulai pemantauan.</p>`}
    <button class="btn primary block mt">Simpan</button></form>`, { size: 'lg', label: 'Siklus monitoring', onMount: (m, close) => {
    on(m, 'click', '[data-addrow]', () => $('[data-rows]', m).insertAdjacentHTML('beforeend', String(row())));
    $('form', m).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target; const tw_plan = $$('.tw-row', f).map((r) => ({ tw: r.querySelector('[name=tw]').value, date: r.querySelector('[name=date]').value, activity: r.querySelector('[name=activity]').value }));
      const body = { title: f.title.value, period_code: f.period_code.value.trim().toUpperCase(), start_date: f.start_date.value, end_date: f.end_date.value, tw_plan };
      try { c ? await api.put(`/api/monitoring/cycles/${c.id}`, body) : await api.post('/api/monitoring/cycles', body); close(); toast('Siklus tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
    });
  } });
}


// ================= Pusat Laporan per Triwulan (TW) =================
// Pengguna memilih wilayah & triwulan lalu menekan "Generate laporan": sistem mengambil data terbaru, menghitung agregat,
// menyusun narasi, pratinjau, dan file PowerPoint format resmi. Bila data berubah, laporan dapat diperbarui (otomatis/manual).
const MOOD_LBL = { CERAH: 'Cerah', BERAWAN: 'Berawan', BERANGIN: 'Berangin', HUJAN: 'Hujan', BADAI: 'Badai' };
let TEMPLATE = null; // cache template PPTX
async function loadTemplate() {
  if (TEMPLATE) return TEMPLATE;
  const res = await fetch('assets/laporan-template.pptx', { credentials: 'same-origin' });
  if (!res.ok) throw new Error('Template laporan tidak dapat dimuat.');
  return (TEMPLATE = await res.arrayBuffer());
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const hhmm = (d) => new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

// ---------- Laporan dari hasil piloting (data riil) ----------
/** Bentuk ringkasan piloting agar sama dengan ringkasan assessment (avg/pct per aspek & rincian). */
function pilotView(d) {
  const m = (x) => Object.fromEntries(Object.entries(x || {}).filter(([, v]) => v?.score != null).map(([k, v]) => [k, { avg: v.score, pct: v.pct }]));
  return { suppressed: false, minN: d.minN, n: d.n, overall: d.overall.index, dims: m(d.overall.pillars), facets: m(d.overall.facets) };
}
const pilotFactText = (d) => pilotFacts(d, (k) => (FACET_LBL[k] ? `${FACET_LBL[k]} (${k})` : k)).map(([, t]) => txt(t));
function pilotReportPreview(r) {
  const d = r.data; const o = pilotView(d); const keys = DIMS.filter((k) => d.overall.pillars[k]);
  const cell = (v, b = false) => html`<td class="num" style="${heat(v)}">${b ? html`<b>${fmtNum(v, 1)}</b>` : fmtNum(v, 1)}</td>`;
  const scoreHead = html`<th class="num">n</th><th class="num">Indeks</th>${keys.map((k) => html`<th class="num">${DIM[k].label}</th>`)}`;
  const scoreRow = (p) => html`<td class="num">${fmtNum(p.n, 0)}</td>${cell(p.index, true)}${keys.map((k) => cell(p.pillars?.[k]?.score))}`;
  return html`<article class="report" data-report>
      <header class="rpt-head"><div class="row gap nowrap"><img src="${BRAND.icon}" alt="" width="46" height="46"><div>${wordmark()}<div class="xs muted">${BRAND.tagline}</div></div></div>
        <div style="text-align:right"><div class="xs muted">RAHASIA · DATA AGREGAT</div><div class="xs muted">Digenerate ${fmtDateTime(r.generatedAt)} oleh ${state.me.user.name}</div></div></header>
      <h1>Laporan Hasil Piloting Wellbeing ${r.periodLabel || ''}</h1><p class="muted">${r.title} · ${fmtNum(d.n, 0)} responden · sumber: hasil piloting (data riil)</p>
      <h2>1. Ringkasan eksekutif</h2>
      <div class="rpt-kpi">${[['Responden', fmtNum(d.n, 0)], ['Indeks profil wellbeing', fmtNum(d.overall.index, 1)], ['Tanpa dimensi Perlu Perhatian', `${fmtNum(d.kpi.perhatian.k0, 1)}%`], ['Baik di semua dimensi', `${fmtNum(d.overall.allBaikPct, 1)}%`]].map(([l, v]) => html`<div><b>${v}</b><span>${l}</span></div>`)}</div>
      <ul>${pilotFactText(d).map((t) => html`<li>${t}</li>`)}</ul>
      <h2>2. Kondisi per aspek & rinciannya</h2>${aspectTable(o, null, 'Skor')}<p class="small muted">Konteks kerja tidak dihitung ke indeks.</p>
      <h2>3. Jumlah dimensi Perlu Perhatian</h2><table class="tbl rpt"><thead><tr><th>Jumlah dimensi</th><th class="num">% Perlu Dukungan</th><th class="num">% belum Baik</th></tr></thead><tbody>
        ${[['0 dimensi', d.kpi.perhatian.k0, d.kpi.belumBaik.k0], ['1 dimensi', d.kpi.perhatian.k1, d.kpi.belumBaik.k1], ['2 dimensi', d.kpi.perhatian.k2, d.kpi.belumBaik.k2], ['3 dimensi atau lebih', null, d.kpi.belumBaik.k3]].map(([l, a, b]) => html`<tr><td>${l}</td><td class="num">${a == null ? '—' : `${fmtNum(a, 1)}%`}</td><td class="num">${fmtNum(b, 1)}%</td></tr>`)}</tbody></table>
      <h2>4. Perbandingan kelompok demografis</h2>${d.groups.length ? html`<table class="tbl rpt"><thead><tr><th>Kelompok</th>${scoreHead}</tr></thead><tbody>
        ${d.groups.map((g) => html`<tr><td colspan="${3 + keys.length}" style="font-weight:600;background:#F5F8FC">${g.variable}</td></tr>${g.rows.map((x) => html`<tr><td style="padding-left:22px">${x.group}</td>${scoreRow(x)}</tr>`)}`)}</tbody></table>` : html`<p>—</p>`}
      <h2>5. Kondisi per unit kerja</h2>${d.units.length ? html`<table class="tbl rpt"><thead><tr><th>Unit kerja</th>${scoreHead}</tr></thead><tbody>
        ${[...d.units].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((u) => html`<tr><td>${u.name}</td>${scoreRow(u)}</tr>`)}</tbody></table><p class="small muted">Diurutkan dari indeks terendah; hanya unit dengan ≥ ${d.minN} responden.</p>` : html`<p>—</p>`}
      <h2>6. Kesimpulan & rekomendasi tim psikometri</h2>${d.conclusion.length ? keyConclusion(d.conclusion).map((c) => html`<p class="mb0"><b>${c.title}</b></p><ul>${c.points.map((x) => html`<li>${x}</li>`)}</ul>`) : html`<p>—</p>`}
      <footer class="rpt-foot">Seluruh angka merupakan data agregat hasil piloting; kelompok dengan responden kurang dari ${d.minN} orang disembunyikan. Data wellbeing tidak boleh digunakan untuk penilaian kinerja. Dokumen ini dihasilkan oleh ${BRAND.name}.</footer>
    </article>`;
}

function reportPreview(d) {
  const nasional = d.kind === 'NASIONAL';
  const o = nasional ? d.national : d.overview; const tw = d.tw;
  const title = nasional ? `Laporan Wellbeing Nasional ${tw.label}` : `Laporan Wellbeing ${tw.label} — ${d.ro.name}`;
  const dimTable = o.suppressed ? html`<p>Responden belum mencapai batas minimal (${o.minN}).</p>` : html`${aspectTable(o, d.pilot, 'Rata-rata')}
    <p class="small muted">${d.pilot ? `Pembanding: hasil piloting ${d.pilot.periodLabel || ''} (n = ${fmtNum(d.pilot.n, 0)}, nasional). ` : ''}Konteks kerja tidak dihitung ke indeks.</p>`;
  const a = d.activity;
  const actBlock = !a || a.suppressed ? html`<p>Aktivitas tidak ditampilkan (jumlah pegawai di bawah batas anonimitas).</p>` : html`<div class="rpt-kpi">
      ${[['Pegawai ikut program', a.participation.suppressed ? '–' : `${a.participation.participants} (${fmtNum(a.participation.rate, 1)}%)`], ['Aktivitas program', a.participation.activities],
        ['Pegawai check-in suasana hati', a.mood.suppressed ? '–' : `${a.mood.users} (${fmtNum(a.mood.rate, 1)}%)`], ['Check-in Hujan/Badai', a.mood.suppressed ? '–' : `${fmtNum((a.mood.pct.HUJAN || 0) + (a.mood.pct.BADAI || 0), 1)}%`]].map(([l, v]) => html`<div><b>${v}</b><span>${l}</span></div>`)}</div>
    ${!a.mood.suppressed ? html`<p class="small">Sebaran check-in: ${Object.keys(MOOD_LBL).filter((k) => a.mood.pct[k]).map((k) => `${MOOD_LBL[k]} ${fmtNum(a.mood.pct[k], 1)}%`).join(' · ')}</p>` : ''}
    ${!a.participation.suppressed && a.participation.topPrograms.length ? html`<p class="small">Program terbanyak diikuti: ${a.participation.topPrograms.map((p) => `${p.name} (${p.count})`).join(', ')}</p>` : ''}
    ${d.agenda.length ? html`<p class="small"><b>Agenda monitoring triwulan ini:</b> ${d.agenda.map((x) => `${fmtDate(x.date)} — ${x.activity}`).join('; ')}</p>` : ''}`;
  let sections;
  if (nasional) {
    const prio = d.cases.filter((c) => c.priority);
    sections = html`<h2>1. Ringkasan eksekutif</h2><p>${d.autoText}</p>
      <h2>2. Kondisi per aspek</h2>${dimTable}
      <h2>3. Aktivitas wellbeing selama ${tw.label}</h2>${actBlock}
      <h2>4. Kondisi & status per RO/RAO</h2><table class="tbl rpt"><thead><tr><th>RO/RAO</th>${d.cycle ? html`<th>Tahap</th>` : ''}<th class="num">Indeks</th><th class="num">Partisipasi</th><th class="num">Isu kritis</th>${d.cycle ? html`<th class="num">Action plan</th>` : ''}</tr></thead><tbody>
      ${d.cases.map((c) => html`<tr><td>${c.priority ? '⚑ ' : ''}${c.ro_name}</td>${d.cycle ? html`<td>${stageName(d.stages, c.stage)}</td>` : ''}<td class="num">${c.suppressed ? '-' : fmtNum(c.overall, 1)}</td><td class="num">${fmtNum(c.rate, 0)}%</td><td class="num">${c.critical}</td>${d.cycle ? html`<td class="num">${c.plansDone}/${c.plans}</td>` : ''}</tr>`)}</tbody></table>
      ${d.cycle ? html`<h2>5. RO/RAO dalam perhatian khusus</h2>${prio.length ? html`<ul>${prio.map((c) => html`<li><b>${c.ro_name}</b> — ${c.priority_reason || '-'}</li>`)}</ul>` : html`<p>Tidak ada.</p>`}` : ''}
      <h2>${d.cycle ? 6 : 5}. Kesimpulan & rekomendasi</h2><p>${d.autoText}</p><p>Rekomendasi: lanjutkan intervensi pada aspek prioritas di wilayah perhatian khusus, pastikan pelaporan UKO berkala, dan evaluasi efektivitas pada periode assessment berikutnya.</p>`;
  } else {
    const c = d.case;
    sections = html`<h2>1. Ringkasan eksekutif</h2>
      <div class="rpt-kpi">${[['Indeks wellbeing', o.suppressed ? '-' : fmtNum(o.overall, 1)], ['Partisipasi assessment', o.suppressed ? '-' : fmtNum(o.responseRate, 1) + '%'], ['Isu teridentifikasi', d.issues.length], ['Tahap siklus', !c ? '—' : c.stage >= 6 ? 'Selesai' : `${c.stage}/5`]].map(([l, v]) => html`<div><b>${v}</b><span>${l}</span></div>`)}</div>
      <p>${d.autoConclusion}</p>${c?.priority ? html`<p><b>⚑ Dalam perhatian khusus CTR:</b> ${c.priority_reason || ''}</p>` : ''}
      <h2>2. Kondisi per aspek</h2>${dimTable}
      <h2>3. Aktivitas wellbeing selama ${tw.label}</h2>${actBlock}
      <h2>4. Partisipasi & kondisi per unit kerja (UKO)</h2><table class="tbl rpt"><thead><tr><th>Unit</th><th class="num">Partisipasi</th><th class="num">Indeks</th>${DIMS.map((k) => html`<th class="num">${DIM[k].label}</th>`)}</tr></thead><tbody>
      ${d.table.rows.map((r) => html`<tr><td style="padding-left:${8 + r.depth * 14}px">${r.name}</td>${r.hidden ? html`<td colspan="6" class="muted">Unit kecil — disembunyikan</td>` : html`<td class="num">${fmtNum(r.rate, 1)}%</td>${r.suppressed ? html`<td colspan="5" class="muted">Responden &lt; ${d.table.minN} — disembunyikan</td>` : html`<td class="num">${fmtNum(r.overall, 1)}</td>${DIMS.map((k) => html`<td class="num">${fmtNum(r.dims[k]?.avg, 1)}</td>`)}`}`}</tr>`)}</tbody></table>
      <h2>5. Isu teridentifikasi</h2>${d.issues.length ? html`<ul>${d.issues.map((i) => html`<li><b>${i.unit}</b> (${ASPECT[i.dimension].label}, ${i.severity === 'TINGGI' ? 'prioritas tinggi' : 'perlu perhatian'}): ${i.text}</li>`)}</ul>` : html`<p>Tidak ada isu yang melewati ambang.</p>`}
      <h2>6. Rekomendasi ide program intervensi</h2>${d.ideas.length ? d.ideas.map((g) => html`<p class="mb0"><b>${g.label}</b> — unit: ${g.units.join(', ')}</p><ul>${g.ideas.map((i) => html`<li>[${i.level}] ${i.title}: ${i.desc}</li>`)}</ul>`) : html`<p>—</p>`}
      ${c ? html`<h2>7. Analisis wilayah & arahan Pusat</h2><p style="white-space:pre-line"><b>Analisis RO/RAO:</b> ${c.ro_analysis || '—'}</p>
      <p><b>Validasi:</b> ${{ BELUM: 'Belum direview', VALID: 'Valid', PERLU_REVISI: 'Perlu revisi' }[c.ctr_validation]}. ${c.ctr_review || ''}</p><p><b>Arahan:</b> ${c.directive || '—'} · <b>Target:</b> ${c.target || '—'}</p>
      <h2>8. Action plan & progres</h2>${d.plans.length ? html`<table class="tbl rpt"><thead><tr><th>Unit</th><th>Action plan</th><th>Tenggat</th><th>Status</th><th class="num">Progres</th></tr></thead><tbody>
        ${d.plans.map((p) => html`<tr><td>${p.unit_name}</td><td>${p.title}${p.inTw ? html` <span class="badge">TW ini</span>` : ''}${p.report ? html`<div class="muted">Laporan: ${p.report}</div>` : ''}</td><td>${p.due_date ? fmtDate(p.due_date) : '-'}</td><td>${PLAN_ST[p.status][0]}</td><td class="num">${p.progress}%</td></tr>`)}</tbody></table>` : html`<p>Belum ada action plan.</p>`}`
      : html`<h2>7. Tindak lanjut monitoring</h2><p>Belum ada siklus monitoring yang berjalan pada ${tw.label}.</p>`}
      <h2>${c ? 9 : 8}. Kesimpulan</h2><p style="white-space:pre-line">${c?.ro_conclusion ? `${c.ro_conclusion}\n\n` : ''}${d.autoConclusion}</p>`;
  }
  return html`<article class="report" data-report>
      <header class="rpt-head"><div class="row gap nowrap"><img src="${BRAND.icon}" alt="" width="46" height="46"><div>${wordmark()}<div class="xs muted">${BRAND.tagline}</div></div></div>
        <div style="text-align:right"><div class="xs muted">RAHASIA · DATA AGREGAT</div><div class="xs muted">Digenerate ${fmtDateTime(d.generatedAt)} oleh ${state.me.user.name}</div></div></header>
      <h1>${title}</h1><p class="muted">${fmtDate(tw.start)} – ${fmtDate(tw.end)}${tw.partial ? ` (berjalan, data s.d. ${fmtDate(tw.partial)})` : ''} · Periode assessment ${d.periodLabel}${d.cycle ? ` · ${d.cycle.title}` : ''}</p>
      ${sections}
      <footer class="rpt-foot">Seluruh angka merupakan data agregat; kelompok dengan responden kurang dari ${o.minN} orang disembunyikan. Data wellbeing tidak boleh digunakan untuk penilaian kinerja. Dokumen ini dihasilkan oleh ${BRAND.name}.</footer>
    </article>`;
}

export async function report(view, params, query) {
  document.getElementById('page-title').textContent = has('SUPER_ADMIN') || has('ADMIN_RO') ? 'Monitoring & Laporan' : 'Laporan wellbeing per triwulan';
  const opt = await api.get('/api/monitoring/report-options');
  const ctr = has('SUPER_ADMIN');
  const scope0 = opt.scopes.some((x) => x.id === query.ro) ? query.ro : opt.scopes[0].id;
  const tw0 = opt.tws.some((t) => t.code === query.tw) ? query.tw : opt.tws[0].code;
  const src0 = ctr && (opt.pilots || []).some((x) => String(x.id) === String(query.src)) ? String(query.src) : 'sys';
  let auto = true; try { auto = localStorage.getItem('wb-report-auto') !== '0'; } catch { /* */ }
  const back = document.querySelector('[data-back]'); if (back) { back.hidden = false; back.href = ctr ? '#/ctr/monitoring' : has('ADMIN_RO') ? '#/ro/monitoring' : '#/unit'; }
  const grp = (t) => opt.scopes.filter((x) => x.type === t).map((x) => html`<option value="${x.id}" ${x.id === scope0 ? 'selected' : ''}>${x.name}</option>`);
  view.innerHTML = html`${monTabs('rpt')}<div class="no-print card mb rpt-center">
      <div class="card-head"><div><h2 class="mb0">${icon('file', 20)} Pusat Laporan Wellbeing</h2>
        <p class="small muted mb0">${ctr ? 'Pilih laporan konsolidasi nasional atau laporan triwulan setiap RO/RAO.' : 'Laporan kondisi wellbeing wilayah Anda untuk setiap triwulan (TW).'}</p></div></div>
      <form class="rpt-form" data-gen>
        ${ctr ? html`<label class="field"><span>Sumber data</span><select name="src">
          <optgroup label="Data sistem"><option value="sys" ${src0 === 'sys' ? 'selected' : ''}>Assessment triwulan (data dummy)</option></optgroup>
          ${opt.pilots?.length ? html`<optgroup label="Hasil piloting (data riil)">${opt.pilots.map((x) => html`<option value="${x.id}" ${String(x.id) === src0 ? 'selected' : ''}>${x.title} · n=${fmtNum(x.n, 0)}</option>`)}</optgroup>` : ''}</select></label>` : ''}
        <label class="field" data-sys><span>Cakupan laporan</span>${opt.scopes.length > 1 ? html`<select name="ro">
          ${ctr ? html`<optgroup label="Kantor Pusat">${grp('NASIONAL')}</optgroup><optgroup label="Regional Office">${grp('RO')}</optgroup><optgroup label="Regional Audit Office">${grp('RAO')}</optgroup>` : grp(opt.scopes[0].type)}</select>`
          : html`<input type="hidden" name="ro" value="${scope0}"><div class="static-field">${opt.scopes[0].name}</div>`}</label>
        <label class="field" data-sys><span>Triwulan</span><select name="tw">${opt.tws.map((t) => html`<option value="${t.code}" ${t.code === tw0 ? 'selected' : ''}>${t.label}${t.current ? ' · berjalan' : ''}</option>`)}</select></label>
        <button class="btn primary" data-genbtn>${icon('refresh', 16)} Generate laporan</button>
      </form>
      <div class="rpt-live row gap wrap" data-live><span class="live-dot" aria-hidden="true"></span><span class="small" data-livetxt>Siap. Pilih sumber data, cakupan & triwulan lalu tekan Generate laporan.</span>
        <label class="check small" style="margin-left:auto"><input type="checkbox" data-auto ${auto ? 'checked' : ''}> Perbarui otomatis saat data berubah</label></div>
    </div>
    <div class="card mb no-print" data-progress hidden><h3 class="mb0" data-ptitle>Menyusun laporan…</h3><div class="pbar mt"><span data-pbar style="width:0%"></span></div><ol class="steps mt" data-steps></ol></div>
    <div class="card mb no-print rpt-ready" data-ready hidden></div>
    <div data-preview></div>`;
  const $live = $('[data-live]', view); const $txt = $('[data-livetxt]', view);
  let current = null; let deck = null; let busy = false; let lastStamp = null;

  function setLive(state, text) { $live.dataset.state = state; $txt.textContent = text; }
  async function generate({ silent = false } = {}) {
    if (busy) return; busy = true; $('[data-ready]', view).style.opacity = silent ? '' : '.55';
    const f = $('[data-gen]', view); const ro = silent && current ? scopeOf() : f.ro.value; const tw = silent && current?.tw ? current.tw.code : f.tw.value;
    const src = f.src ? f.src.value : 'sys'; const isPilot = src !== 'sys';
    history.replaceState(null, '', isPilot ? `#/report?src=${encodeURIComponent(src)}` : `#/report?ro=${encodeURIComponent(ro)}&tw=${tw}`);
    const $p = $('[data-progress]', view); const $steps = $('[data-steps]', view); const $bar = $('[data-pbar]', view);
    const btn = $('[data-genbtn]', view); btn.disabled = true;
    $p.hidden = false; $('[data-ptitle]', view).textContent = silent ? 'Data berubah — memperbarui laporan…' : 'Menyusun laporan…';
    const items = [{ key: 'fetch', label: 'Mengambil data terbaru dari sistem' }];
    const draw = (doneN, activeN, total) => {
      $steps.innerHTML = html`${items.map((it, i) => html`<li class="${i < doneN ? 'done' : i === activeN ? 'active' : ''}"><span class="st-ico">${i < doneN ? '✓' : i === activeN ? '' : '·'}</span>${it.label}${it.ms != null && i < doneN ? html` <span class="xs muted">${it.ms} md</span>` : ''}</li>`)}`;
      $bar.style.width = `${Math.round((doneN / total) * 100)}%`;
    };
    try {
      draw(0, 0, 8);
      const t0 = performance.now();
      const d = await api.get(isPilot ? `/api/monitoring/pilot-report?id=${encodeURIComponent(src)}` : `/api/monitoring/report?ro=${encodeURIComponent(ro)}&tw=${tw}`);
      items[0].ms = Math.round(performance.now() - t0);
      items.push(...d.steps.map((s) => ({ key: s.key, label: s.label, ms: s.ms })), { key: 'preview', label: 'Menyusun pratinjau laporan' }, { key: 'pptx', label: 'Menyusun slide PowerPoint format resmi BRI' });
      const total = items.length;
      for (let i = 1; i <= d.steps.length; i++) { draw(i, i, total); await wait(silent ? 120 : 320); }
      if (d.empty) throw new Error(`Belum ada data assessment untuk ${d.tw.label}.`);
      const iPrev = d.steps.length + 1; draw(iPrev, iPrev, total);
      const t1 = performance.now(); $('[data-preview]', view).innerHTML = isPilot ? pilotReportPreview(d) : reportPreview(d); items[iPrev].ms = Math.round(performance.now() - t1);
      await wait(silent ? 80 : 250); draw(iPrev + 1, iPrev + 1, total);
      const t2 = performance.now(); const me = state.me.user;
      deck = await buildReportPptx(await loadTemplate(), d.kind, d, { DIM, DIMS, fmtNum, fmtDate, aspectRows, pilotView, pilotFacts: isPilot ? pilotFactText(d.data) : null, printedBy: me.name, printedUnit: me.account_type === 'FUNGSIONAL' ? '' : me.unit_name || '', autoText: d.autoText });
      items[iPrev + 1].ms = Math.round(performance.now() - t2);
      draw(total, -1, total);
      current = d; lastStamp = d.stamp;
      const scopeName = isPilot ? `Hasil piloting · ${d.title}` : d.kind === 'NASIONAL' ? 'Konsolidasi Nasional' : d.ro.name;
      $('[data-ready]', view).hidden = false;
      $('[data-ready]', view).innerHTML = html`<div class="row gap wrap"><div style="flex:1;min-width:240px"><div class="badge ok">Laporan siap</div><h3 class="mb0 mt">${isPilot ? scopeName : `${d.tw.label} — ${scopeName}`}</h3>
          <p class="small muted mb0">Digenerate ${hhmm(d.generatedAt)} · ${deck.slides} slide PowerPoint · ${isPilot ? 'data riil hasil piloting (agregat)' : `data agregat terbaru${d.tw.partial ? ` (TW berjalan s.d. ${fmtDate(d.tw.partial)})` : ''}`}</p></div>
        <button class="btn primary" data-pv>${icon('eye', 16)} Pratinjau PowerPoint</button><button class="btn" data-pptx>${icon('download', 16)} Unduh PowerPoint</button><button class="btn ghost" data-print>${icon('file', 16)} Cetak / PDF</button></div>`;
      setLive('ok', isPilot ? `Laporan hasil piloting digenerate ${hhmm(d.generatedAt)}.` : `Data terkini · laporan digenerate ${hhmm(d.generatedAt)}. Sistem memantau perubahan data setiap 15 detik.`);
      setTimeout(() => { if ($p.isConnected) $p.hidden = true; }, silent ? 1200 : 2200);
      if (silent) toast('Ada data baru — laporan diperbarui otomatis.', 'success');
    } catch (ex) { $p.hidden = true; setLive('err', ex.message || 'Gagal menyusun laporan.'); toast(ex.message || 'Gagal menyusun laporan.', 'error'); }
    finally { busy = false; btn.disabled = false; $('[data-ready]', view).style.opacity = ''; }
  }
  const scopeOf = () => (current ? (current.kind === 'NASIONAL' ? 'NASIONAL' : current.kind === 'PILOT' ? null : current.ro.id) : null);
  const exportBody = (format) => (current.kind === 'PILOT' ? { format, pilot: current.id } : { format, ro: scopeOf(), tw: current.tw.code });
  const syncSrc = () => { const sel = $('[data-gen] [name="src"]', view); const pilot = sel && sel.value !== 'sys'; $$('[data-gen] [data-sys]', view).forEach((x) => { x.hidden = pilot; }); };
  syncSrc();
  on(view, 'submit', '[data-gen]', (e) => { e.preventDefault(); generate(); });
  on(view, 'change', '[data-gen] select', () => { syncSrc(); if (current) setLive('stale', 'Pilihan berubah — tekan Generate laporan untuk menyusun laporan baru.'); });
  on(view, 'change', '[data-auto]', (e) => { auto = e.target.checked; try { localStorage.setItem('wb-report-auto', auto ? '1' : '0'); } catch { /* */ } });
  on(view, 'click', '[data-regen]', () => generate());
  on(view, 'click', '[data-print]', () => { api.post('/api/monitoring/report-export', exportBody('PDF')).catch(() => {}); window.print(); });
  on(view, 'click', '[data-pptx]', async () => {
    try {
      await api.post('/api/monitoring/report-export', exportBody('PPTX'));
      saveFile(new Blob([deck.bytes], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }), deck.filename);
      toast(`PowerPoint ${deck.slides} slide diunduh.`, 'success');
    } catch (ex) { toast(ex.message, 'error'); }
  });
  // Pratinjau slide sebelum diunduh (tanpa membuat file di perangkat).
  on(view, 'click', '[data-pv]', () => {
    const slides = deck.slideModels; let i = 0;
    modal(html`<div class="pv-head"><div><b>${deck.filename}</b><div class="xs muted">${slides.length} slide · pratinjau — file PowerPoint memakai template resmi & dapat diedit</div></div>
        <button class="btn primary sm" data-pvdl>${icon('download', 16)} Unduh PowerPoint</button></div>
      <div class="pv-stage"><button class="icon-btn pv-nav" data-pvn="-1" aria-label="Slide sebelumnya">${icon('back')}</button><div class="pv-main" data-pvmain></div><button class="icon-btn pv-nav" data-pvn="1" aria-label="Slide berikutnya">${icon('right')}</button></div>
      <div class="pv-count small muted" data-pvc></div>
      <div class="pv-thumbs" role="tablist" aria-label="Daftar slide">${slides.map((sl, k) => html`<button class="pv-thumb" data-pvi="${k}" role="tab" aria-label="Slide ${k + 1}"><div class="pv-thumb-in">${slideHtml(sl, k + 1)}</div><span>${k + 1}</span></button>`)}</div>`,
    { size: 'xl', label: 'Pratinjau PowerPoint', onMount: (m, close) => {
      const show = (k) => { i = Math.max(0, Math.min(slides.length - 1, k)); $('[data-pvmain]', m).innerHTML = slideHtml(slides[i], i + 1); $('[data-pvc]', m).textContent = `Slide ${i + 1} dari ${slides.length}`;
        $$('[data-pvi]', m).forEach((b, k2) => { b.classList.toggle('on', k2 === i); b.setAttribute('aria-selected', String(k2 === i)); }); $(`[data-pvi="${i}"]`, m)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
      show(0);
      on(m, 'click', '[data-pvn]', (e, b) => show(i + Number(b.dataset.pvn)));
      on(m, 'click', '[data-pvi]', (e, b) => show(Number(b.dataset.pvi)));
      m.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); });
      on(m, 'click', '[data-pvdl]', () => { close(); $('[data-pptx]', view)?.click(); });
    } });
  });
  // Pantau perubahan data (ringan: hanya tanda tangan data) → laporan tampak real-time.
  const timer = setInterval(async () => {
    if (!view.isConnected) { clearInterval(timer); return; }
    if (!current || current.kind === 'PILOT' || busy || document.hidden) return;
    try {
      const { stamp } = await api.get('/api/monitoring/report-stamp');
      if (stamp === lastStamp) return;
      if (auto) generate({ silent: true });
      else { lastStamp = stamp; $txt.innerHTML = html`Ada data baru sejak laporan digenerate. <button class="btn sm primary" data-regen>Generate ulang</button>`; $live.dataset.state = 'stale'; }
    } catch { /* abaikan; coba lagi pada putaran berikutnya */ }
  }, 15000);
  generate();
}
