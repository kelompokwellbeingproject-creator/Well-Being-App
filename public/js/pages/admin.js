// Halaman Admin RO (RHCBP), Pihak Ketiga, dan Super Admin (CTR).
import { api, html, state, $, $$, on, toast, modal, confirmBox, formData, download, has, DIM, DIMS, CAT, fmtDate, fmtDateTime, fmtTime, fmtNum, ymd, relTime, empty, today } from '../core.js';
import { icon, mascot } from '../art.js';
import { rerender } from '../app.js';
import { BLOCK_DEFS, TEMPLATES, renderBlocks, blocksOf } from '../program-blocks.js';

const dimOpts = (sel = '') => html`<option value="">—</option>${DIMS.map((k) => html`<option value="${k}" ${sel === k ? 'selected' : ''}>${DIM[k].label}</option>`)}`;
const toLocalInput = (d) => { if (!d) return ''; const x = new Date(d); return `${ymd(x)}T${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
const isSuper = () => has('SUPER_ADMIN');

// ================= Kalender wellbeing =================
// CTR: kalender nasional, target hingga BRI Unit. Admin RO: kegiatan wilayahnya dengan target unit operasional di bawahnya,
// serta melihat kegiatan nasional CTR yang menjangkau wilayahnya.
const MONTH = (d) => new Date(d).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
export async function eventsAdmin(view, params, query) {
  const [listEvents, programs, aud, comms] = await Promise.all([api.get('/api/admin/events'), api.get('/api/admin/programs'), api.get('/api/admin/event-audience'), api.get('/api/communities')]);
  const sup = isSuper();
  const scopeName = aud.scope?.name || 'seluruh BRI';
  let filter = ['ALL', 'NASIONAL', 'WILAYAH'].includes(query.f) ? query.f : 'ALL';
  let mode = query.v === 'list' ? 'list' : 'cal';
  let cur = new Date(today().getFullYear(), today().getMonth(), 1); let sel = ymd(today());
  let monthEvents = [];
  const gridStart = () => { const d = new Date(cur); d.setDate(1 - ((cur.getDay() + 6) % 7)); return d; };
  const loadMonth = async () => { const a = gridStart(); const b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 42); monthEvents = await api.get(`/api/admin/events?from=${encodeURIComponent(a.toISOString())}&to=${encodeURIComponent(b.toISOString())}`); };
  const allEvents = () => [...new Map([...listEvents, ...monthEvents].map((e) => [e.id, e])).values()];
  document.getElementById('page-title').textContent = sup ? 'Kalender Nasional' : 'Kalender Wellbeing';
  view.innerHTML = html`<div class="card"><div class="card-head"><div><h2 class="mb0">${sup ? 'Kalender Wellbeing Nasional' : `Kalender Wellbeing · ${scopeName}`}</h2>
      <p class="small muted mb0">${sup ? 'Tambahkan agenda dan pilih target audiens hingga level BRI Unit. Peserta mendapat pengingat H-1 otomatis.' : 'Tambahkan agenda untuk unit kerja operasional di wilayah Anda. Agenda nasional dari CTR ikut tampil (lihat saja).'}</p></div>
      <button class="btn primary" data-new>${icon('plus', 18)} Tambah agenda</button></div>
    <div class="row gap wrap mb between"><div class="row gap wrap" role="group" aria-label="Filter agenda">${[['ALL', 'Semua'], ['NASIONAL', sup ? 'Agenda nasional' : 'Nasional (CTR)'], ['WILAYAH', sup ? 'Agenda wilayah (RO)' : 'Wilayah saya']].map(([k, l]) => html`<button class="chip" data-f="${k}" aria-pressed="${String(filter === k)}">${l}</button>`)}</div>
      <div class="seg-tabs" style="margin:0" role="group" aria-label="Tampilan">${[['cal', 'calendar', 'Kalender'], ['list', 'list', 'Daftar']].map(([k, i, l]) => html`<a href="#" data-mode="${k}" class="${mode === k ? 'on' : ''}">${icon(i, 16)} ${l}</a>`)}</div></div>
    <div data-list></div></div>`;
  const pass = (e) => filter === 'ALL' || e.scope === filter;
  const drawList = () => {
    const rows = listEvents.filter(pass);
    if (!rows.length) { $('[data-list]', view).innerHTML = empty('Belum ada agenda pada filter ini.', '🗓️'); return; }
    const byMonth = []; rows.forEach((e) => { const m = MONTH(e.start_at); const g = byMonth.find((x) => x.m === m); g ? g.items.push(e) : byMonth.push({ m, items: [e] }); });
    $('[data-list]', view).innerHTML = html`${byMonth.map((g) => html`<h3 class="cal-month">${g.m} <span class="xs muted">· ${g.items.length} agenda</span></h3>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Agenda</th><th>Target audiens</th><th class="num">Daftar</th><th class="num">Hadir</th><th class="num">Rating</th><th></th></tr></thead><tbody>
      ${g.items.map((e) => html`<tr><td class="small nowrap">${fmtDateTime(e.start_at)}</td><td><b>${e.title}</b><div class="xs muted">${e.program_name || e.community_name || ''}${e.program_name || e.community_name ? ' · ' : ''}${e.location || ''}</div></td>
        <td class="small"><span class="badge ${e.scope === 'NASIONAL' ? '' : 'gray'}">${e.scope === 'NASIONAL' ? 'Nasional' : e.ro_name || 'Wilayah'}</span><div class="xs" style="margin-top:3px">${e.target_label}</div></td>
        <td class="num">${e.registered}${e.quota ? '/' + e.quota : ''}</td><td class="num">${e.attended}</td><td class="num">${e.rating ?? '-'}</td>
        <td>${e.editable ? html`<div class="row nowrap"><button class="btn sm ghost" data-edit="${e.id}" aria-label="Ubah">${icon('edit', 16)}</button><button class="btn sm ghost" data-del="${e.id}" aria-label="Hapus">${icon('trash', 16)}</button></div>` : html`<span class="xs muted">dikelola CTR</span>`}</td></tr>`)}</tbody></table></div>`)}`;
  };
  // Tampilan kalender bulanan — sama seperti yang dilihat pegawai, dengan kontrol pengelolaan.
  const drawCal = () => {
    const list = monthEvents.filter(pass);
    const start = gridStart();
    const days = [...Array(42)].map((_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    const byDay = {}; list.forEach((e) => (byDay[ymd(e.start_at)] ||= []).push(e));
    const dayList = byDay[sel] || [];
    $('[data-list]', view).innerHTML = html`<div class="grid g-main"><div>
      <div class="card-head"><button class="icon-btn" data-m="-1" aria-label="Bulan sebelumnya">${icon('back')}</button><h2 class="mb0">${MONTH(cur)}</h2><button class="icon-btn" data-m="1" aria-label="Bulan berikutnya">${icon('right')}</button></div>
      <div class="cal">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => html`<div class="dow">${d}</div>`)}
      ${days.map((d) => { const k = ymd(d); const evs = byDay[k] || []; return html`<button class="day ${d.getMonth() !== cur.getMonth() ? 'out' : ''} ${k === ymd(today()) ? 'today' : ''} ${k === sel ? 'sel' : ''}" data-day="${k}" aria-label="${fmtDate(d, { dateStyle: 'full' })}, ${evs.length} agenda">
        <b>${d.getDate()}</b>${evs.slice(0, 3).map((e) => html`<span class="ev" style="background:${DIM[e.dimension]?.soft || '#eee'};color:${DIM[e.dimension]?.color || '#333'}">${e.emoji || ''}${e.title}</span>`)}${evs.length > 3 ? html`<span class="xs muted">+${evs.length - 3}</span>` : ''}</button>`; })}</div>
      <p class="xs muted mt">Tampilan ini sama dengan kalender di aplikasi pegawai. Warna mengikuti aspek wellbeing.</p></div>
      <div><div class="row between"><h3 class="mb0">${fmtDate(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h3><button class="btn sm" data-newday>${icon('plus', 14)} Agenda</button></div>
      ${dayList.length ? html`<div class="list mt">${dayList.map((e) => html`<button class="ev-item" data-show="${e.id}" style="width:100%;text-align:left;font:inherit;cursor:pointer"><div class="ev-date"><small>${fmtTime(e.start_at)}</small></div>
        <div style="min-width:0"><b class="small">${e.emoji || ''} ${e.title}</b><div class="xs muted">${e.location || ''}</div><div class="xs" style="color:var(--bri-700)">${e.target_label}</div>
        <span class="badge ${e.scope === 'NASIONAL' ? '' : 'gray'} xs">${e.scope === 'NASIONAL' ? 'Nasional' : e.ro_name || 'Wilayah'}</span> <span class="xs muted">${e.registered}${e.quota ? '/' + e.quota : ''} terdaftar</span></div></button>`)}</div>` : html`<div class="mt">${empty('Tidak ada agenda di tanggal ini.', '📅')}</div>`}</div></div>`;
  };
  const draw = () => (mode === 'cal' ? drawCal() : drawList());
  if (mode === 'cal') await loadMonth();
  draw();
  on(view, 'click', '[data-f]', (e, b) => { filter = b.dataset.f; $$('[data-f]', view).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); });
  on(view, 'click', '[data-mode]', async (e, b) => { e.preventDefault(); mode = b.dataset.mode; $$('[data-mode]', view).forEach((x) => x.classList.toggle('on', x === b)); if (mode === 'cal' && !monthEvents.length) await loadMonth(); draw(); });
  on(view, 'click', '[data-m]', async (e, b) => { cur = new Date(cur.getFullYear(), cur.getMonth() + Number(b.dataset.m), 1); sel = ymd(cur); await loadMonth(); draw(); });
  on(view, 'click', '[data-day]', (e, b) => { sel = b.dataset.day; draw(); });
  on(view, 'click', '[data-newday]', () => form({ start_at: new Date(`${sel}T09:00`).toISOString() }));
  on(view, 'click', '[data-show]', (e, b) => {
    const ev = allEvents().find((x) => x.id === Number(b.dataset.show)); if (!ev) return;
    modal(html`<div class="row gap nowrap"><div class="rec-ico" style="background:${DIM[ev.dimension]?.soft || '#eef'};color:${DIM[ev.dimension]?.color || '#333'}">${icon('calendar', 22)}</div><div><h2 class="mb0">${ev.emoji || ''} ${ev.title}</h2><p class="small muted mb0">${fmtDateTime(ev.start_at)}${ev.end_at ? ` – ${fmtTime(ev.end_at)}` : ''} · ${ev.mode}</p></div></div>
      ${ev.description ? html`<p class="small mt">${ev.description}</p>` : ''}
      <dl class="kv mt"><dt>Lokasi</dt><dd>${ev.location || '-'}</dd><dt>Penyelenggara</dt><dd>${ev.scope === 'NASIONAL' ? 'CTR (nasional)' : ev.ro_name}</dd><dt>Target audiens</dt><dd>${ev.target_label}</dd>
        <dt>Program</dt><dd>${ev.program_name || ev.community_name || '-'}</dd><dt>Peserta</dt><dd>${ev.registered}${ev.quota ? ` / kuota ${ev.quota}` : ''} terdaftar · ${ev.attended} hadir${ev.rating ? ` · ⭐ ${ev.rating}` : ''}</dd></dl>
      ${ev.editable ? html`<div class="row gap mt"><button class="btn primary" data-medit>${icon('edit', 16)} Ubah agenda</button><button class="btn ghost" data-mdel>${icon('trash', 16)} Hapus</button></div>` : html`<p class="xs muted mt mb0">Agenda nasional dikelola oleh CTR.</p>`}`,
    { label: 'Detail agenda', onMount: (m, close) => {
      on(m, 'click', '[data-medit]', () => { close(); form(ev); });
      on(m, 'click', '[data-mdel]', async () => { close(); if (await confirmBox('Hapus agenda ini? Peserta terdaftar akan diberi tahu.', { danger: true, ok: 'Hapus' })) { try { await api.del(`/api/admin/events/${ev.id}`); toast('Agenda dihapus.'); rerender(); } catch (ex) { toast(ex.message, 'error'); } } });
    } });
  });

  const form = (e = {}) => {
    const t = e.target || { types: [], units: [] };
    const mode0 = t.units?.length ? 'UNITS' : t.types?.length ? 'TYPES' : 'ALL';
    const unitRow = (u) => html`<label class="aud-unit" data-name="${u.name.toLowerCase()}" style="padding-left:${6 + Math.max(0, u.depth - (sup ? 0 : 0)) * 14}px"><input type="checkbox" name="u_${u.id}" value="${u.id}" ${t.units?.includes(u.id) ? 'checked' : ''}> ${u.name} <span class="leaf">${u.type === 'UNIT' ? 'BRI Unit' : u.type === 'KK' ? 'Kantor Kas' : u.type}</span></label>`;
    modal(html`<h2>${e.id ? 'Ubah' : 'Tambah'} agenda</h2><form>
    <label class="field"><span>Judul</span><input name="title" required value="${e.title || ''}"></label>
    <label class="field"><span>Deskripsi</span><textarea name="description" rows="2">${e.description || ''}</textarea></label>
    <div class="grid g2"><label class="field"><span>Mulai</span><input type="datetime-local" name="start_at" required value="${toLocalInput(e.start_at)}"></label><label class="field"><span>Selesai</span><input type="datetime-local" name="end_at" value="${toLocalInput(e.end_at)}"></label>
      <label class="field"><span>Aspek</span><select name="dimension">${dimOpts(e.dimension)}</select></label>
      <label class="field"><span>Program terkait</span><select name="program_id"><option value="">—</option>${programs.map((p) => html`<option value="${p.id}" ${e.program_id === p.id ? 'selected' : ''}>${p.name}</option>`)}</select></label>
      <label class="field"><span>Komunitas (opsional)</span><select name="community_id"><option value="">—</option>${comms.map((c) => html`<option value="${c.id}" ${e.community_id === c.id ? 'selected' : ''}>${c.emoji} ${c.name}</option>`)}</select></label>
      <label class="field"><span>Mode</span><select name="mode">${['OFFLINE', 'ONLINE', 'HYBRID'].map((m) => html`<option ${e.mode === m ? 'selected' : ''}>${m}</option>`)}</select></label>
      <label class="field"><span>Lokasi / tautan</span><input name="location" value="${e.location || ''}"></label><label class="field"><span>Kuota (opsional)</span><input type="number" name="quota" min="0" value="${e.quota || ''}"></label></div>
    ${sup && e.ro_id ? html`<input type="hidden" name="ro_id" value="${e.ro_id}">` : ''}
    <fieldset class="aud"><legend>Target audiens</legend>
      <div class="row gap wrap">${[['ALL', sup ? 'Seluruh pegawai BRI' : `Seluruh pegawai ${scopeName}`], ['TYPES', 'Jenis unit kerja'], ['UNITS', 'Unit kerja tertentu']].map(([k, l]) => html`<label class="check"><input type="radio" name="aud_mode" value="${k}" ${mode0 === k ? 'checked' : ''}> ${l}</label>`)}</div>
      <div data-aud="TYPES" ${mode0 === 'TYPES' ? '' : 'hidden'} class="mt"><div class="row gap wrap">${aud.types.map((x) => html`<label class="chip-check"><input type="checkbox" name="t_${x.key}" value="${x.key}" ${t.types?.includes(x.key) ? 'checked' : ''}> ${x.label} <span class="xs muted">(${x.count})</span></label>`)}</div>
        <p class="xs muted mb0 mt">${sup ? 'Contoh: pilih "BRI Unit" untuk menjangkau seluruh BRI Unit di Indonesia.' : `Hanya unit di ${scopeName}.`}</p></div>
      <div data-aud="UNITS" ${mode0 === 'UNITS' ? '' : 'hidden'} class="mt"><input data-aud-find placeholder="Cari unit kerja (mis. KC, BRI Unit, nama kota)…">
        <div class="aud-list">${aud.units.map(unitRow)}</div><p class="xs muted mb0" data-aud-count></p></div>
    </fieldset>
    ${e.id ? '' : html`<label class="check"><input type="checkbox" name="announce"> Kirim notifikasi agenda baru ke pegawai target</label>`}
    <button class="btn primary block">Simpan</button></form>`, { size: 'lg', label: 'Form agenda', onMount: (m, close) => {
      const count = () => { const n = $$('.aud-list input:checked', m).length; $('[data-aud-count]', m).textContent = `${n} unit dipilih · otomatis termasuk unit di bawahnya (mis. KC → KCP, Kantor Kas, BRI Unit).`; };
      count();
      on(m, 'change', '[name=aud_mode]', (ev) => $$('[data-aud]', m).forEach((x) => { x.hidden = x.dataset.aud !== ev.target.value; }));
      on(m, 'change', '.aud-list input', count);
      $('[data-aud-find]', m).addEventListener('input', (ev) => { const q = ev.target.value.trim().toLowerCase(); $$('.aud-unit', m).forEach((r) => { r.hidden = q && !r.dataset.name.includes(q); }); });
      $('form', m).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = formData(ev.target); const f = Object.fromEntries(Object.entries(fd).filter(([k]) => !/^(u_|t_|aud_mode)/.test(k)));
        f.program_id = Number(f.program_id) || null; f.community_id = Number(f.community_id) || null;
        const mode = $('[name=aud_mode]:checked', m).value;
        const types = aud.types.map((x) => x.key).filter((k) => fd['t_' + k]);
        const units = $$('.aud-list input:checked', m).map((x) => x.value);
        if (mode === 'TYPES' && !types.length) { toast('Pilih minimal satu jenis unit kerja.', 'error'); return; }
        if (mode === 'UNITS' && !units.length) { toast('Pilih minimal satu unit kerja.', 'error'); return; }
        f.target = mode === 'ALL' ? null : mode === 'TYPES' ? { types, units: [] } : { types: [], units };
        try {
          const r = e.id ? await api.put(`/api/admin/events/${e.id}`, f) : await api.post('/api/admin/events', f);
          close(); toast(r.audience != null ? `Agenda tersimpan · menjangkau ${fmtNum(r.audience, 0)} pegawai${r.announced ? ' (notifikasi terkirim)' : ''}.` : 'Agenda tersimpan.', 'success'); rerender();
        } catch (ex) { toast(ex.message, 'error'); }
      });
    } });
  };
  on(view, 'click', '[data-new]', () => form());
  on(view, 'click', '[data-edit]', (e, b) => form(allEvents().find((x) => x.id === Number(b.dataset.edit))));
  on(view, 'click', '[data-del]', async (e, b) => { if (await confirmBox('Hapus agenda ini? Peserta terdaftar akan diberi tahu.', { danger: true, ok: 'Hapus' })) { try { await api.del(`/api/admin/events/${b.dataset.del}`); toast('Agenda dihapus.'); rerender(); } catch (ex) { toast(ex.message, 'error'); } } });
}

// ================= Program =================
// Dua tampilan: "Seperti dilihat pegawai" (kartu per aspek + atur urutan/unggulan/aktif) dan "Tabel".
const PKIND_ICON = { CHALLENGE: 'trophy', MCU: 'activity', PENGINGAT: 'bell', BOOKING: 'phone', KOMUNITAS: 'users', INFO: 'file', EDUKASI: 'book', EVENT: 'calendar', KALKULATOR: 'wallet' };
const PKIND_LABEL = { CHALLENGE: 'Challenge', MCU: 'Pemeriksaan', PENGINGAT: 'Pengingat', BOOKING: 'Layanan', KOMUNITAS: 'Komunitas', INFO: 'Informasi', EDUKASI: 'Edukasi', EVENT: 'Kegiatan', KALKULATOR: 'Kalkulator' };
export async function programsAdmin(view, params, query) {
  const list = await api.get('/api/admin/programs');
  let mode = query.v === 'table' ? 'table' : 'cards'; let dim = DIMS.includes(query.dim) ? query.dim : ''; let q = ''; let showOff = true;
  view.innerHTML = html`<div class="card"><div class="card-head"><div><h2 class="mb0">Program inisiatif wellbeing</h2><p class="small muted mb0">${isSuper() ? 'Atur katalog program nasional & RO: urutan tampil, program unggulan, dan status aktif. Perubahan langsung terlihat di aplikasi pegawai.' : 'Program nasional tampil sesuai pengaturan CTR. Anda dapat menambah & mengatur program khusus wilayah Anda.'}</p></div><button class="btn primary" data-new>${icon('plus', 18)} Program baru</button></div>
    <div class="row gap wrap mb between"><div class="chips"><button class="chip" data-dim="" aria-pressed="${String(!dim)}">Semua</button>${DIMS.map((k) => html`<button class="chip" data-dim="${k}" aria-pressed="${String(dim === k)}">${DIM[k].happy}</button>`)}</div>
      <div class="row gap"><input data-q placeholder="Cari program…" style="width:200px"><label class="check small"><input type="checkbox" data-off checked> Tampilkan nonaktif</label>
      <div class="seg-tabs" style="margin:0">${[['cards', 'grid', 'Seperti pegawai'], ['table', 'list', 'Tabel']].map(([k, i, l]) => html`<a href="#" data-mode="${k}" class="${mode === k ? 'on' : ''}">${icon(i, 16)} ${l}</a>`)}</div></div></div>
    <div data-plist></div></div>`;
  const visible = () => list.filter((p) => (!dim || p.dimension === dim) && (showOff || p.is_active) && (!q || `${p.name} ${p.code} ${p.description}`.toLowerCase().includes(q)));
  const ctl = (p, i, arr) => p.editable ? html`<div class="prog-ctl">
      <button class="icon-btn sm" data-move="${p.id}" data-dir="-1" aria-label="Naikkan urutan" ${i === 0 ? 'disabled' : ''}>${icon('up', 16)}</button>
      <button class="icon-btn sm" data-move="${p.id}" data-dir="1" aria-label="Turunkan urutan" ${i === arr.length - 1 ? 'disabled' : ''}>${icon('down', 16)}</button>
      <button class="icon-btn sm ${p.featured ? 'on' : ''}" data-star="${p.id}" aria-pressed="${String(!!p.featured)}" aria-label="Jadikan unggulan" title="Unggulan (tampil paling atas)">${icon('star', 16)}</button>
      <label class="switch" title="Aktif / nonaktif"><input type="checkbox" data-active="${p.id}" ${p.is_active ? 'checked' : ''}><span></span></label>
      <button class="icon-btn sm" data-edit="${p.id}" aria-label="Ubah">${icon('edit', 16)}</button><button class="icon-btn sm" data-copy="${p.id}" aria-label="Duplikat" title="Duplikat jadi program baru">${icon('clipboard', 16)}</button></div>` : html`<div class="prog-ctl"><span class="xs muted grow">diatur CTR</span><button class="icon-btn sm" data-copy="${p.id}" aria-label="Duplikat" title="Duplikat jadi program wilayah">${icon('clipboard', 16)}</button></div>`;
  const card = (p, i, arr) => html`<div class="prog-card ${p.is_active ? '' : 'off'}">
      <div class="rec"><div class="rec-ico" style="background:${DIM[p.dimension].soft};color:${DIM[p.dimension].color}">${icon(PKIND_ICON[p.kind] || 'sparkle', 22)}</div>
        <div class="grow"><h4>${p.featured ? html`<span class="badge" style="margin-right:4px">★ Unggulan</span>` : ''}${p.name}</h4><p class="small muted mb0">${p.description || ''}</p>
          <div class="row gap" style="margin-top:6px"><span class="leaf">${PKIND_LABEL[p.kind] || p.kind}</span>${p.ro_id ? html`<span class="leaf">${p.ro_id}</span>` : html`<span class="leaf">Nasional</span>`}${p.is_active ? '' : html`<span class="badge gray xs">Nonaktif · tidak tampil di pegawai</span>`}${p.status === 'DRAF' ? html`<span class="badge xs" style="background:#FDF2DC;color:#B7770A">Draf</span>` : ''}${p.end_date ? html`<span class="xs muted">s.d. ${fmtDate(p.end_date)}</span>` : ''}
          </div><div class="xs" style="margin-top:4px;color:var(--bri-700)">🎯 ${p.target_label}${p.config ? ' · halaman dari Program Builder' : ''}</div><div class="row gap">
          <span class="xs muted">${p.participants != null ? `${fmtNum(p.participants, 0)} peserta` : 'peserta < batas tampil'}</span></div></div></div>
      ${ctl(p, i, arr)}</div>`;
  const draw = () => {
    const rows = visible();
    if (mode === 'table') {
      $('[data-plist]', view).innerHTML = html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Urutan</th><th>Kode</th><th>Program</th><th>Aspek</th><th>Jenis</th><th>Bobot</th><th class="num">Peserta</th><th>Status</th><th></th></tr></thead><tbody>
        ${DIMS.flatMap((k) => rows.filter((p) => p.dimension === k).map((p, i, arr) => html`<tr><td class="small">${p.featured ? '★ ' : ''}${i + 1}</td><td class="xs"><code>${p.code}</code></td><td><b>${p.name}</b><div class="xs muted">${p.description}</div></td><td>${DIM[p.dimension].label}</td><td class="small">${PKIND_LABEL[p.kind] || p.kind}</td><td>${['', 'Ringan', 'Sedang', 'Intensif'][p.effort]}</td>
          <td class="num">${p.participants != null ? fmtNum(p.participants, 0) : '–'}</td><td>${p.is_active ? html`<span class="badge ok">Aktif</span>` : html`<span class="badge gray">Nonaktif</span>`}${p.ro_id ? html` <span class="leaf">${p.ro_id}</span>` : ''}</td><td>${ctl(p, i, arr)}</td></tr>`))}</tbody></table></div>`;
      return;
    }
    $('[data-plist]', view).innerHTML = html`<p class="small muted">Urutan & tampilan di bawah sama dengan halaman <b>Jelajahi program</b> di aplikasi pegawai (program nonaktif diberi tanda dan tidak tampil bagi pegawai). Gunakan ▲▼ untuk mengatur urutan, ★ untuk menjadikan unggulan, dan sakelar untuk mengaktifkan/menonaktifkan.</p>
      ${DIMS.filter((k) => !dim || k === dim).map((k) => { const items = rows.filter((p) => p.dimension === k); return html`<div class="mt"><div class="row gap mb">${mascot(k, 40)}<h3 class="mb0" style="color:${DIM[k].color}">${DIM[k].happy}</h3><span class="xs muted">${items.filter((p) => p.is_active).length} program aktif</span></div>
        ${items.length ? html`<div class="grid g-auto">${items.map(card)}</div>` : html`<p class="small muted">Tidak ada program.</p>`}</div>`; })}`;
  };
  draw();
  const refresh = async () => { const fresh = await api.get('/api/admin/programs'); list.splice(0, list.length, ...fresh); draw(); };
  on(view, 'click', '[data-dim]', (e, b) => { dim = b.dataset.dim; $$('[data-dim]', view).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); });
  on(view, 'click', '[data-mode]', (e, b) => { e.preventDefault(); mode = b.dataset.mode; $$('[data-mode]', view).forEach((x) => x.classList.toggle('on', x === b)); draw(); });
  $('[data-q]', view).addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); draw(); });
  $('[data-off]', view).addEventListener('change', (e) => { showOff = e.target.checked; draw(); });
  on(view, 'click', '[data-move]', async (e, b) => { try { await api.post(`/api/admin/programs/${b.dataset.move}/move`, { dir: Number(b.dataset.dir) }); await refresh(); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'click', '[data-star]', async (e, b) => { const p = list.find((x) => x.id === Number(b.dataset.star)); try { await api.put(`/api/admin/programs/${p.id}/feature`, { featured: !p.featured }); toast(p.featured ? 'Tidak lagi unggulan.' : 'Program dijadikan unggulan — tampil paling atas.', 'success'); await refresh(); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'change', '[data-active]', async (e, b) => { const p = list.find((x) => x.id === Number(b.dataset.active)); try { await api.put(`/api/admin/programs/${p.id}`, { is_active: b.checked }); toast(b.checked ? 'Program diaktifkan.' : 'Program dinonaktifkan (tidak tampil di pegawai).', 'success'); await refresh(); } catch (ex) { toast(ex.message, 'error'); b.checked = !b.checked; } });
  on(view, 'click', '[data-new]', () => { location.hash = `#/ro/program-builder${dim ? `?dim=${dim}` : ''}`; });
  on(view, 'click', '[data-edit]', (e, b) => { location.hash = `#/ro/program-builder?id=${b.dataset.edit}`; });
  on(view, 'click', '[data-copy]', (e, b) => { location.hash = `#/ro/program-builder?copy=${b.dataset.copy}`; });
}

// ================= Program Builder =================
// Program baru disusun dari template + blok yang dapat dipakai ulang (tanpa koding). Pratinjau = tampilan pegawai.
const STAGES = [['EARLY', 'Early Career'], ['MID', 'Mid Career'], ['PRE', 'Pre-retirement']];
export async function programBuilder(view, params, query) {
  const [list, aud, comms] = await Promise.all([api.get('/api/admin/programs'), api.get('/api/admin/event-audience'), api.get('/api/communities')]);
  const sup = isSuper(); const scopeName = aud.scope?.name || 'seluruh BRI';
  const src = list.find((p) => p.id === Number(query.id || query.copy));
  if (query.id && (!src || !src.editable)) { toast('Program ini hanya dapat diubah CTR.', 'error'); location.hash = '#/ro/programs'; return; }
  const isNew = !query.id;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const st = {
    template: src?.config?.template || (src ? 'CUSTOM' : ''), code: isNew ? '' : src.code, name: src ? (query.copy ? `${src.name} (salinan)` : src.name) : '',
    dimension: src?.dimension || (DIMS.includes(query.dim) ? query.dim : 'SOUL'), kind: src?.kind || 'EVENT', description: src?.description || '', provider: src?.provider || '',
    effort: src?.effort || 2, recurring: src ? !!src.recurring : true, start_date: src?.start_date || '', end_date: src?.end_date || '', status: query.copy ? 'DRAF' : src?.status || 'DRAF',
    target: clone(src?.target || { types: [], units: [], stages: [] }), blocks: clone(src ? blocksOf(src) : []),
  };
  st.target.stages ||= [];
  document.getElementById('page-title').textContent = isNew ? 'Program baru' : `Ubah program · ${src.name}`;
  const back = document.querySelector('[data-back]'); if (back) { back.hidden = false; back.href = '#/ro/programs'; }
  const mode0 = st.target.units?.length ? 'UNITS' : st.target.types?.length ? 'TYPES' : 'ALL';

  const field = (b, i, [k, label, type, opts]) => {
    const v = b[k];
    if (type === 'textarea') return html`<label class="field"><span>${label}</span><textarea rows="4" data-bi="${i}" data-bk="${k}">${v || ''}</textarea></label>`;
    if (type === 'select') return html`<label class="field"><span>${label}</span><select data-bi="${i}" data-bk="${k}">${opts.map(([o, l]) => html`<option value="${o}" ${v === o ? 'selected' : ''}>${l}</option>`)}</select></label>`;
    if (type === 'faq') return html`<label class="field"><span>${label}</span><textarea rows="4" data-bi="${i}" data-bk="${k}" data-faq placeholder="Apakah gratis? | Ya, tanpa biaya.">${(v || []).map((x) => `${x.q} | ${x.a}`).join('\n')}</textarea></label>`;
    if (type === 'communities') return html`<div class="field"><span>${label}</span><div class="row gap wrap">${comms.map((c) => html`<label class="chip-check"><input type="checkbox" data-bi="${i}" data-bk="ids" value="${c.id}" ${(v || []).includes(c.id) ? 'checked' : ''}> ${c.emoji} ${c.name}</label>`)}</div></div>`;
    return html`<label class="field"><span>${label}</span><input data-bi="${i}" data-bk="${k}" value="${v || ''}"></label>`;
  };
  const blocksHtml = () => html`${st.blocks.length ? '' : html`<p class="small muted">Belum ada blok. Pilih template di atas atau tambahkan blok di bawah.</p>`}
    ${st.blocks.map((b, i) => { const d = BLOCK_DEFS[b.type]; return html`<div class="blk"><div class="blk-head"><span class="blk-ico">${icon(d.icon, 16)}</span><b>${d.label}</b><span class="xs muted grow">${d.desc}</span>
      <button type="button" class="icon-btn sm" data-bmove="${i}" data-dir="-1" aria-label="Naikkan" ${i === 0 ? 'disabled' : ''}>${icon('up', 14)}</button><button type="button" class="icon-btn sm" data-bmove="${i}" data-dir="1" aria-label="Turunkan" ${i === st.blocks.length - 1 ? 'disabled' : ''}>${icon('down', 14)}</button>
      <button type="button" class="icon-btn sm" data-bdel="${i}" aria-label="Hapus blok">${icon('trash', 14)}</button></div>
      <div class="blk-body">${d.fields.map((f) => field(b, i, f))}</div></div>`; })}
    <div class="blk-add"><span class="small bold">+ Tambah blok:</span>${Object.entries(BLOCK_DEFS).map(([k, d]) => html`<button type="button" class="chip" data-badd="${k}" title="${d.desc}">${icon(d.icon, 14)} ${d.label}</button>`)}</div>`;
  const preview = () => html`<div class="phone"><div class="phone-bar">Pratinjau aplikasi pegawai</div><div class="phone-body">
    <div class="card" style="background:${DIM[st.dimension].soft};border:0"><div class="row gap nowrap">${mascot(st.dimension, 56)}<div><span class="leaf">${DIM[st.dimension].happy}</span><h2 style="margin:6px 0 4px">${st.name || 'Nama program'}</h2><p class="small mb0">${st.description || 'Deskripsi singkat program.'}</p>${st.provider ? html`<p class="xs muted mb0">Penyelenggara: ${st.provider}</p>` : ''}${st.end_date ? html`<p class="xs muted mb0">Berlangsung s.d. ${fmtDate(st.end_date)}</p>` : ''}</div></div></div>
    ${renderBlocks({ code: st.code || 'KODE', dimension: st.dimension }, st.blocks, { preview: true, communities: comms })}</div></div>`;

  view.innerHTML = html`<div class="builder"><div class="b-main stack">
    ${isNew ? html`<section class="card"><h3 class="mb0">1. Pilih template</h3><p class="small muted">Template hanya titik awal — semua blok bisa diubah, ditambah, atau dihapus.</p>
      <div class="tpl-grid">${TEMPLATES.map((t) => html`<button type="button" class="tpl ${st.template === t.key ? 'on' : ''}" data-tpl="${t.key}">${icon(t.icon, 22)}<b>${t.label}</b><span class="xs muted">${t.desc}</span></button>`)}</div></section>` : ''}
    <section class="card" data-info><h3>${isNew ? '2. ' : ''}Info dasar</h3><div class="grid g2">
      ${isNew ? html`<label class="field"><span>Kode program</span><input name="code" maxlength="20" placeholder="mis. YOGA-RO" value="${st.code}"></label>` : html`<div class="field"><span>Kode program</span><div class="static-field">${st.code}</div></div>`}
      <label class="field"><span>Nama program</span><input name="name" required maxlength="120" value="${st.name}"></label>
      ${isNew ? html`<label class="field"><span>Aspek wellbeing</span><select name="dimension">${DIMS.map((k) => html`<option value="${k}" ${st.dimension === k ? 'selected' : ''}>${DIM[k].happy}</option>`)}</select></label>` : html`<div class="field"><span>Aspek wellbeing</span><div class="static-field">${DIM[st.dimension].happy}</div></div>`}
      <label class="field"><span>Penyelenggara</span><input name="provider" maxlength="120" value="${st.provider}" placeholder="mis. HSC, CFP, RO Jakarta 1"></label>
      <label class="field" style="grid-column:1/-1"><span>Deskripsi singkat (tampil di kartu program)</span><textarea name="description" rows="2" maxlength="1000">${st.description}</textarea></label>
      <label class="field"><span>Bobot (untuk nudge "paling ringan")</span><select name="effort">${[[1, 'Ringan'], [2, 'Sedang'], [3, 'Intensif']].map(([v, l]) => html`<option value="${v}" ${st.effort === v ? 'selected' : ''}>${l}</option>`)}</select></label>
      <label class="check" style="align-self:end"><input type="checkbox" name="recurring" ${st.recurring ? 'checked' : ''}> Program berulang (boleh direkomendasikan ulang)</label></div></section>
    <section class="card" data-target><h3>${isNew ? '3. ' : ''}Target audiens & periode</h3>
      <fieldset class="aud" style="margin-top:0"><legend>Unit kerja</legend>
        <div class="row gap wrap">${[['ALL', sup ? 'Seluruh pegawai BRI' : `Seluruh pegawai ${scopeName}`], ['TYPES', 'Jenis unit kerja'], ['UNITS', 'Unit kerja tertentu']].map(([k, l]) => html`<label class="check"><input type="radio" name="aud_mode" value="${k}" ${mode0 === k ? 'checked' : ''}> ${l}</label>`)}</div>
        <div data-aud="TYPES" ${mode0 === 'TYPES' ? '' : 'hidden'} class="mt"><div class="row gap wrap">${aud.types.map((x) => html`<label class="chip-check"><input type="checkbox" name="t_${x.key}" ${st.target.types.includes(x.key) ? 'checked' : ''}> ${x.label} <span class="xs muted">(${x.count})</span></label>`)}</div></div>
        <div data-aud="UNITS" ${mode0 === 'UNITS' ? '' : 'hidden'} class="mt"><input data-aud-find placeholder="Cari unit kerja…"><div class="aud-list">${aud.units.map((u) => html`<label class="aud-unit" data-name="${u.name.toLowerCase()}" style="padding-left:${6 + u.depth * 14}px"><input type="checkbox" name="u_${u.id}" value="${u.id}" ${st.target.units.includes(u.id) ? 'checked' : ''}> ${u.name} <span class="leaf">${u.type === 'UNIT' ? 'BRI Unit' : u.type === 'KK' ? 'Kantor Kas' : u.type}</span></label>`)}</div></div>
      </fieldset>
      <div class="field"><span>Tahap karier (kosongkan = semua)</span><div class="row gap wrap">${STAGES.map(([k, l]) => html`<label class="chip-check"><input type="checkbox" name="s_${k}" ${st.target.stages.includes(k) ? 'checked' : ''}> ${l}</label>`)}</div></div>
      <div class="grid g2"><label class="field"><span>Mulai tampil (opsional)</span><input type="date" name="start_date" value="${st.start_date}"></label><label class="field"><span>Berakhir (opsional — otomatis tersembunyi setelahnya)</span><input type="date" name="end_date" value="${st.end_date}"></label></div></section>
    <section class="card"><h3>${isNew ? '4. ' : ''}Susun halaman program</h3><p class="small muted">Halaman program pegawai tersusun dari blok berikut sesuai urutan. Pratinjau di samping berubah langsung.</p><div data-blocks>${blocksHtml()}</div></section>
  </div><aside class="b-preview" data-preview>${preview()}</aside></div>
  <div class="b-bar"><span class="small">Status: <b data-status>${st.status === 'TERBIT' ? 'Terbit' : 'Draf'}</b></span>
    <span class="grow"></span><a class="btn ghost" href="#/ro/programs">Batal</a><button class="btn" data-save="DRAF">Simpan draf</button><button class="btn primary" data-save="TERBIT">${icon('sparkle', 16)} ${st.status === 'TERBIT' && !isNew ? 'Simpan & tetap terbit' : 'Terbitkan'}</button></div>`;

  const $pv = $('[data-preview]', view);
  const readInfo = () => {
    const g = (n) => view.querySelector(`[name="${n}"]`);
    if (g('code')) st.code = g('code').value.trim().toUpperCase();
    st.name = g('name').value; if (g('dimension')) st.dimension = g('dimension').value;
    st.provider = g('provider').value; st.description = g('description').value; st.effort = Number(g('effort').value); st.recurring = g('recurring').checked;
    st.start_date = g('start_date').value; st.end_date = g('end_date').value;
    const mode = $('[name=aud_mode]:checked', view).value;
    st.target.types = mode === 'TYPES' ? aud.types.map((x) => x.key).filter((k) => g('t_' + k)?.checked) : [];
    st.target.units = mode === 'UNITS' ? $$('.aud-list input:checked', view).map((x) => x.value) : [];
    st.target.stages = STAGES.map(([k]) => k).filter((k) => g('s_' + k)?.checked);
  };
  const readBlocks = () => {
    $$('[data-bi]', view).forEach((el) => {
      const b = st.blocks[Number(el.dataset.bi)]; if (!b) return; const k = el.dataset.bk;
      if (k === 'ids') return;
      b[k] = el.dataset.faq !== undefined ? el.value.split('\n').map((l) => l.split('|')).filter((x) => x.length >= 2).map(([q, ...a]) => ({ q: q.trim(), a: a.join('|').trim() })).filter((x) => x.q && x.a) : el.value;
    });
    st.blocks.forEach((b, i) => { if (b.type === 'komunitas') b.ids = $$(`[data-bi="${i}"][data-bk="ids"]:checked`, view).map((x) => Number(x.value)); });
  };
  const refreshPreview = () => { readInfo(); readBlocks(); $pv.innerHTML = preview(); };
  const redrawBlocks = () => { $('[data-blocks]', view).innerHTML = blocksHtml(); $pv.innerHTML = preview(); };
  on(view, 'input', '.b-main input, .b-main textarea, .b-main select', refreshPreview);
  on(view, 'change', '.b-main input, .b-main select', refreshPreview);
  on(view, 'change', '[name=aud_mode]', (e) => $$('[data-aud]', view).forEach((x) => { x.hidden = x.dataset.aud !== e.target.value; }));
  $('[data-aud-find]', view).addEventListener('input', (ev) => { const q = ev.target.value.trim().toLowerCase(); $$('.aud-unit', view).forEach((r) => { r.hidden = q && !r.dataset.name.includes(q); }); });
  on(view, 'click', '[data-tpl]', async (e, b) => {
    const t = TEMPLATES.find((x) => x.key === b.dataset.tpl);
    readBlocks();
    if (st.blocks.length && st.template && st.template !== t.key && !(await confirmBox('Ganti template? Susunan blok saat ini akan diganti.', { ok: 'Ganti' }))) return;
    st.template = t.key; st.kind = t.kind; st.blocks = clone(t.blocks);
    $$('[data-tpl]', view).forEach((x) => x.classList.toggle('on', x === b)); redrawBlocks();
  });
  on(view, 'click', '[data-badd]', (e, b) => { readBlocks(); st.blocks.push({ type: b.dataset.badd, ...(b.dataset.badd === 'layanan' ? { service: 'HSC' } : b.dataset.badd === 'kalkulator' ? { calc: 'darurat' } : b.dataset.badd === 'ikut' ? { mode: 'TERTARIK' } : {}) }); if (b.dataset.badd === 'challenge') st.kind = 'CHALLENGE'; redrawBlocks(); });
  on(view, 'click', '[data-bdel]', (e, b) => { readBlocks(); st.blocks.splice(Number(b.dataset.bdel), 1); redrawBlocks(); });
  on(view, 'click', '[data-bmove]', (e, b) => { readBlocks(); const i = Number(b.dataset.bmove); const j = i + Number(b.dataset.dir); [st.blocks[i], st.blocks[j]] = [st.blocks[j], st.blocks[i]]; redrawBlocks(); });
  on(view, 'click', '[data-noop]', (e) => e.preventDefault());
  on(view, 'click', '[data-save]', async (e, b) => {
    readInfo(); readBlocks();
    if (isNew && !st.template) { toast('Pilih template terlebih dahulu.', 'error'); return; }
    if (isNew && !/^[A-Z0-9-]{2,20}$/.test(st.code)) { toast('Isi kode program (2–20 huruf/angka/tanda minus).', 'error'); return; }
    if (!st.name.trim()) { toast('Isi nama program.', 'error'); return; }
    if (!st.blocks.length) { toast('Tambahkan minimal satu blok halaman.', 'error'); return; }
    const status = b.dataset.save;
    const hasTarget = st.target.types.length || st.target.units.length || st.target.stages.length;
    const body = { name: st.name, description: st.description, provider: st.provider, effort: st.effort, recurring: st.recurring, kind: st.blocks.some((x) => x.type === 'challenge') ? 'CHALLENGE' : st.kind,
      start_date: st.start_date || null, end_date: st.end_date || null, status, target: hasTarget ? st.target : null, config: { template: st.template, blocks: st.blocks } };
    try {
      if (isNew) await api.post('/api/admin/programs', { ...body, code: st.code, dimension: st.dimension }); else await api.put(`/api/admin/programs/${src.id}`, body);
      toast(status === 'TERBIT' ? 'Program terbit dan tampil di aplikasi pegawai sesuai target.' : 'Draf tersimpan (belum tampil di pegawai).', 'success');
      location.hash = `#/ro/programs?dim=${st.dimension}`;
    } catch (ex) { toast(ex.message, 'error'); }
  });
}

// ================= Umpan balik (BR-14) =================
export async function feedbackAdmin(view) {
  const list = await api.get('/api/admin/feedback');
  view.innerHTML = html`<div class="stack"><div class="alert">${icon('chat')}<div>Umpan balik peserta bersifat anonim. Umpan balik BRILiaN Talks dipakai sebagai bahan topik sesi berikutnya (tahap REFLECT).</div></div>
    <div class="grid g2">${list.length ? list.map((p) => html`<div class="card"><div class="row between"><h3 class="mb0">${p.program}</h3><span class="badge ok">⭐ ${p.avg} · ${p.n} respons</span></div>
      <ul class="small mt">${p.comments.map((c) => html`<li>${c}</li>`)}</ul></div>`) : empty('Belum ada umpan balik.')}</div></div>`;
}

// ================= Siaran informasi =================
export async function broadcast(view) {
  const units = isSuper() ? await api.get('/api/admin/units') : [];
  view.innerHTML = html`<form class="card" style="max-width:760px"><h2>Siaran informasi wellbeing</h2><p class="small muted">Pesan tampil di Timeline Wellbeing dan (opsional) dikirim sebagai notifikasi in-app ${isSuper() ? '' : `ke pegawai ${state.me.user.ro_name}`}.</p>
    <label class="field"><span>Judul</span><input name="title" required maxlength="120"></label><label class="field"><span>Isi pesan</span><textarea name="body" rows="4" required maxlength="1000"></textarea></label>
    <div class="grid g2"><label class="field"><span>Aspek</span><select name="dimension">${dimOpts()}</select></label><label class="field"><span>Tautan (opsional)</span><input name="link" placeholder="#/calendar"></label>
    ${isSuper() ? html`<label class="field"><span>Target</span><select name="ro_id"><option value="">Seluruh pegawai</option>${units.filter((u) => u.type === 'RO' || u.type === 'RAO').map((u) => html`<option value="${u.id}">${u.name}</option>`)}</select></label>` : ''}</div>
    <label class="check"><input type="checkbox" name="notify" checked> Kirim juga sebagai notifikasi</label><button class="btn primary">${icon('megaphone', 18)} Kirim siaran</button></form>`;
  $('form', view).addEventListener('submit', async (e) => { e.preventDefault(); try { const r = await api.post('/api/admin/broadcast', formData(e.target)); toast(`Terkirim ke ${r.recipients} pegawai.`, 'success'); e.target.reset(); } catch (ex) { toast(ex.message, 'error'); } });
}

// ================= Pihak ketiga & RHCBP =================
const REF_STATUS = { MENUNGGU_KONTAK: ['Menunggu dihubungi', 'mid'], DIHUBUNGI: ['Sudah dihubungi', ''], PENDAMPINGAN: ['Dalam pendampingan', ''], SELESAI: ['Selesai', 'ok'], TIDAK_TERJANGKAU: ['Tidak terjangkau', 'gray'] };
export async function provider(view) {
  const d = await api.get('/api/provider/overview');
  const label = { HSC: 'Konselor HSC — Teman Cerita', CFP: 'Certified Financial Planner', DOKTER: 'Dokter BRIMEDIKA', RHCBP: 'RHCBP — Sesi Ngobrol' }[d.providerType];
  const upcoming = d.bookings.filter((b) => b.status === 'DIJADWALKAN');
  view.innerHTML = html`<div class="stack">
    <div class="alert">${icon('shield')}<div><b>${label}</b><br><span class="small">Anda hanya melihat data klien yang Anda tangani. ${d.providerType === 'HSC' ? 'Rujukan berisi nama, kontak, dan status risiko — tanpa rincian jawaban assessment (BR-08).' : 'Skor assessment pegawai tidak dibagikan kepada Anda.'} Setiap akses tercatat di audit log.</span></div></div>
    ${d.providerType === 'HSC' ? html`<div class="card"><div class="card-head"><h2 class="mb0">Rujukan tindak lanjut</h2><span class="small muted">SLA: Tingkat 1 ≤ ${d.sla.tier1Days} hari kerja · Tingkat 2 ≤ ${d.sla.tier2Hours} jam</span></div>
      ${d.referrals.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Prioritas</th><th>Pegawai</th><th>Kontak</th><th>Batas waktu</th><th>Status</th><th></th></tr></thead><tbody>
      ${d.referrals.map((r) => html`<tr style="${r.overdue ? 'background:var(--low-bg)' : ''}"><td>${r.tier === 2 ? html`<span class="badge low">Tingkat 2 · PRIORITAS</span>` : html`<span class="badge mid">Tingkat 1</span>`}</td>
        <td><b>${r.name}</b><div class="xs muted">PN ${r.pn} · ${r.ro_name || ''}</div></td><td class="small">${r.phone}<br>${r.email}</td>
        <td class="small">${fmtDateTime(r.due_at)}${r.overdue ? html`<div class="badge low xs">Terlewat</div>` : ''}</td><td><span class="badge ${REF_STATUS[r.status]?.[1]}">${REF_STATUS[r.status]?.[0] || r.status}</span></td>
        <td><button class="btn sm ghost" data-ref="${r.id}">Perbarui</button></td></tr>`)}</tbody></table></div>` : empty('Belum ada rujukan.')}</div>` : ''}
    <div class="grid g-main"><div class="card"><h2>Jadwal sesi (${upcoming.length} mendatang)</h2>
      ${d.bookings.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Pegawai</th><th>Topik</th><th>Status</th><th></th></tr></thead><tbody>
      ${d.bookings.map((b) => html`<tr><td class="small">${fmtDateTime(b.start_at)}<div class="xs muted">${b.mode}</div></td><td><b>${b.name}</b><div class="xs muted">${b.phone}</div></td><td class="small">${b.topic || '-'}${b.notes ? html`<div class="xs muted">“${b.notes}”</div>` : ''}</td>
        <td><span class="badge ${b.status === 'SELESAI' ? 'ok' : b.status === 'DIJADWALKAN' ? '' : 'gray'}">${b.status}</span></td>
        <td>${b.status === 'DIJADWALKAN' ? html`<div class="row nowrap"><button class="btn sm" data-bk="${b.id}" data-st="SELESAI">Selesai</button><button class="btn sm ghost" data-bk="${b.id}" data-st="TIDAK_HADIR">Tidak hadir</button></div>` : ''}</td></tr>`)}</tbody></table></div>` : empty('Belum ada booking.')}</div>
      <div class="card"><h3>Slot ketersediaan</h3><form class="grid" data-slot><label class="field"><span>Tanggal</span><input type="date" name="date" min="${ymd(today())}" required></label>
        <div class="chips">${['09:00', '10:30', '13:00', '14:30', '16:00'].map((t) => html`<label class="chip"><input type="checkbox" name="t" value="${t}" style="width:16px;height:16px"> ${t}</label>`)}</div>
        <label class="field"><span>Mode</span><select name="mode"><option>ONLINE</option><option>OFFLINE</option>${d.providerType === 'HSC' ? html`<option>CHAT</option>` : ''}</select></label><button class="btn primary">Tambah slot</button></form>
        <p class="small muted mt">${d.slots.filter((s) => !s.is_booked).length} slot tersedia, ${d.slots.filter((s) => s.is_booked).length} terisi.</p>
        <div class="chips">${d.slots.filter((s) => !s.is_booked).slice(0, 18).map((s) => html`<span class="chip" style="cursor:default">${fmtDate(s.start_at, { day: 'numeric', month: 'short' })} ${fmtTime(s.start_at)} <button class="link-btn" data-delslot="${s.id}" aria-label="Hapus slot">×</button></span>`)}</div></div></div></div>`;
  on(view, 'click', '[data-ref]', (e, b) => {
    const r = d.referrals.find((x) => x.id === Number(b.dataset.ref));
    modal(html`<h2>Rujukan #${r.id} — ${r.name}</h2><p class="small muted">Dibuat ${fmtDateTime(r.created_at)} · Tingkat ${r.tier}</p><form>
      <label class="field"><span>Status</span><select name="status">${Object.entries(REF_STATUS).map(([k, [l]]) => html`<option value="${k}" ${r.status === k ? 'selected' : ''}>${l}</option>`)}</select></label>
      <label class="field"><span>Catatan konselor (terenkripsi, hanya untuk HSC)</span><textarea name="note" rows="4">${r.notes || ''}</textarea></label><button class="btn primary block">Simpan</button></form>`, { label: 'Perbarui rujukan', onMount: (m, close) => {
      $('form', m).addEventListener('submit', async (ev) => { ev.preventDefault(); await api.put(`/api/provider/referrals/${r.id}`, formData(ev.target)); close(); toast('Rujukan diperbarui.', 'success'); rerender(); });
    } });
  });
  on(view, 'click', '[data-bk]', async (e, b) => { await api.put(`/api/provider/bookings/${b.dataset.bk}`, { status: b.dataset.st }); toast('Status sesi diperbarui.', 'success'); rerender(); });
  on(view, 'click', '[data-delslot]', async (e, b) => { await api.del(`/api/provider/slots/${b.dataset.delslot}`); rerender(); });
  $('[data-slot]', view).addEventListener('submit', async (e) => {
    e.preventDefault();
    const times = $$('input[name=t]:checked', e.target).map((x) => x.value);
    if (!times.length) return toast('Pilih minimal satu jam.', 'error');
    const r = await api.post('/api/provider/slots', { date: e.target.date.value, times, mode: e.target.mode.value });
    toast(`${r.created} slot ditambahkan.`, 'success'); rerender();
  });
}

// ================= Mode piloting / riset =================
export async function research(view, params, query) {
  const instrument = query.instrument || 'WB-SA30', period = query.period || '';
  const d = await api.get(`/api/admin/research/summary?instrument=${instrument}&period=${period}`);
  const alphaBadge = (a) => (a == null ? html`<span class="badge gray">n/a</span>` : a >= 0.7 ? html`<span class="badge ok">α ${a}</span>` : a >= 0.6 ? html`<span class="badge mid">α ${a}</span>` : html`<span class="badge low">α ${a}</span>`);
  view.innerHTML = html`<div class="stack">
    <div class="alert">${icon('flask')}<div><b>Mode Piloting / Riset.</b> Instrumen masih menunggu expert judgement & piloting. Halaman ini menghitung reliabilitas internal (Cronbach's α) dan analisis butir, serta mengekspor data mentah <b>anonim</b> (ID responden pseudonim) untuk uji validitas lanjutan (CFA, dsb.) di R/Mplus/JASP.</div></div>
    <div class="card pad-sm"><div class="row gap"><label class="small">Instrumen <select data-i style="width:auto"><option value="WB-SA30" ${instrument === 'WB-SA30' ? 'selected' : ''}>Self Assessment 30 item</option><option value="WB-MINI" ${instrument === 'WB-MINI' ? 'selected' : ''}>Mini Assessment 12 item</option></select></label>
      <label class="small">Periode <select data-p style="width:auto"><option value="">Semua</option>${d.periods.map((p) => html`<option ${p === period ? 'selected' : ''}>${p}</option>`)}</select></label>
      <span class="badge orange">${d.instrument.status} · v${d.instrument.version}</span><span class="small muted">n = ${d.n} respons</span><span class="spacer"></span>
      <button class="btn primary sm" data-export>${icon('download', 16)} Ekspor data mentah anonim (CSV)</button></div></div>
    <div class="grid g4">${d.dims.map((x) => html`<div class="card stat"><div class="row between"><b style="color:${DIM[x.dimension].color}">${DIM[x.dimension].label}</b>${alphaBadge(x.alpha)}</div><div class="l mt">${x.k} butir · n=${x.n}</div></div>`)}</div>
    ${d.dims.map((x) => html`<div class="card"><h3>${DIM[x.dimension].happy} — analisis butir</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Butir</th><th class="num">Mean</th><th class="num">SD</th><th class="num">r item-total</th><th class="num">α jika dihapus</th></tr></thead><tbody>
      ${x.items.map((i) => html`<tr><td><code>${i.code}</code>${i.reverse ? html` <span class="leaf">R</span>` : ''}${i.redFlag ? html` <span class="badge low xs">red flag</span>` : ''}</td><td class="small">${i.text}</td><td class="num">${i.mean}</td><td class="num">${i.sd}</td>
        <td class="num" style="${i.citc != null && i.citc < 0.3 ? 'color:var(--low);font-weight:800' : ''}">${i.citc}</td><td class="num" style="${i.alphaIfDeleted != null && x.alpha != null && i.alphaIfDeleted > x.alpha ? 'color:var(--low);font-weight:800' : ''}">${i.alphaIfDeleted}</td></tr>`)}</tbody></table></div></div>`)}
    <p class="xs muted">Panduan: α ≥ 0,70 dapat diterima; korelasi item-total terkoreksi &lt; 0,30 atau α-jika-dihapus lebih tinggi dari α dimensi (ditandai merah) menjadi kandidat revisi butir saat expert judgement. Item red flag sebaiknya dianalisis terpisah. Data dummy menghasilkan statistik simulasi.</p></div>`;
  const go = () => { location.hash = `#/ctr/research?instrument=${$('[data-i]', view).value}&period=${$('[data-p]', view).value}`; };
  on(view, 'change', '[data-i]', () => { $('[data-p]', view).value = ''; go(); });
  on(view, 'change', '[data-p]', go);
  on(view, 'click', '[data-export]', () => download(`/api/admin/research/export.csv?instrument=${instrument}&period=${period}`));
}

// ================= Instrumen =================
export async function instrumentAdmin(view) {
  const list = await api.get('/api/admin/instruments');
  view.innerHTML = html`<div class="stack"><div class="alert warn">${icon('file')}<div><b>Kunci instrumen setelah expert judgement selesai.</b> Ubah status ke FINAL agar butir terkunci; perubahan berikutnya harus melalui versi baru supaya riwayat hasil tetap sebanding. Skor yang sudah tersimpan tidak berubah saat butir diedit.</div></div>
    ${list.map((i) => html`<div class="card"><div class="card-head"><div><h2 class="mb0">${i.name}</h2><p class="small muted mb0"><code>${i.code}</code> · v${i.version} · ${i.items.filter((x) => x.is_active).length} butir aktif · ${i.responses} respons</p></div>
      <div class="row"><select data-status="${i.id}" style="width:auto">${['DRAFT', 'PILOT', 'FINAL'].map((s) => html`<option ${i.status === s ? 'selected' : ''}>${s}</option>`)}</select>${i.status !== 'FINAL' ? html`<button class="btn sm" data-add="${i.id}">${icon('plus', 16)} Butir</button>` : ''}</div></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Kode</th><th>Dimensi</th><th>Butir</th><th>Reverse</th><th>Red flag (ambang)</th><th>Aktif</th><th></th></tr></thead><tbody>
      ${i.items.map((it) => html`<tr style="${it.is_active ? '' : 'opacity:.5'}"><td>${it.order_no}</td><td><code>${it.code}</code></td><td>${DIM[it.dimension].label}</td><td class="small">${it.text}</td><td>${it.reverse ? '✓' : ''}</td>
        <td>${it.red_flag_threshold ? html`<span class="badge low">≥ ${it.red_flag_threshold}</span>` : ''}</td><td>${it.is_active ? '✓' : '—'}</td><td>${i.status !== 'FINAL' ? html`<button class="btn sm ghost" data-item="${it.id}">${icon('edit', 16)}</button>` : ''}</td></tr>`)}</tbody></table></div></div>`)}
    <div class="card"><h3>Rumus skoring</h3><ol class="small mb0"><li>Jawaban Likert 1–5. Butir reverse dibalik: nilai' = 6 − nilai.</li><li>Skor dimensi = rata-rata butir pada dimensi tersebut, ditransformasi ke 0–100: (rata-rata − 1) / 4 × 100.</li>
      <li>Kategori: Baik ≥ cut-off Baik; Perlu Penguatan ≥ cut-off Penguatan; selain itu Perlu Dukungan (cut-off diatur di Parameter).</li><li>Red flag: butir pemicu terjawab ≥ ambang (nilai mentah) → Tahap 3 Tingkat 2. Daftar & ambang ditetapkan HSC.</li></ol></div></div>`;
  const all = list.flatMap((i) => i.items.map((it) => ({ ...it, inst: i })));
  const itemForm = (it, instId) => modal(html`<h2>${it ? `Ubah butir ${it.code}` : 'Butir baru'}</h2><form>
    ${it ? '' : html`<label class="field"><span>Kode</span><input name="code" required maxlength="10"></label>`}
    <label class="field"><span>Teks butir</span><textarea name="text" rows="3" required>${it?.text || ''}</textarea></label>
    <div class="grid g2"><label class="field"><span>Dimensi</span><select name="dimension" required>${dimOpts(it?.dimension)}</select></label>
      <label class="field"><span>Ambang red flag (kosong = bukan pemicu)</span><input type="number" name="red_flag_threshold" min="1" max="5" value="${it?.red_flag_threshold || ''}"></label>
      ${it ? html`<label class="field"><span>Urutan</span><input type="number" name="order_no" value="${it.order_no}"></label>` : ''}</div>
    <label class="check"><input type="checkbox" name="reverse" ${it?.reverse ? 'checked' : ''}> Butir reverse (unfavorable)</label>
    ${it ? html`<label class="check"><input type="checkbox" name="is_active" ${it.is_active ? 'checked' : ''}> Aktif</label>` : ''}<button class="btn primary block">Simpan</button></form>`, { label: 'Form butir', onMount: (m, close) => {
    $('form', m).addEventListener('submit', async (ev) => { ev.preventDefault(); try { it ? await api.put(`/api/admin/items/${it.id}`, formData(ev.target)) : await api.post(`/api/admin/instruments/${instId}/items`, formData(ev.target)); close(); toast('Butir tersimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  } });
  on(view, 'click', '[data-item]', (e, b) => itemForm(all.find((x) => x.id === Number(b.dataset.item))));
  on(view, 'click', '[data-add]', (e, b) => itemForm(null, b.dataset.add));
  on(view, 'change', '[data-status]', async (e, s) => {
    if (s.value === 'FINAL' && !(await confirmBox('Kunci instrumen sebagai FINAL? Butir tidak dapat diubah lagi pada versi ini.'))) { rerender(); return; }
    await api.put(`/api/admin/instruments/${s.dataset.status}`, { status: s.value }); toast('Status instrumen diperbarui.', 'success'); rerender();
  });
}

// ================= Parameter, peta rekomendasi, job =================
export async function rulesAdmin(view) {
  const [params, mapping, jobs] = await Promise.all([api.get('/api/admin/params'), api.get('/api/admin/mapping'), api.get('/api/admin/jobs')]);
  const groups = [...new Set(params.map((p) => p.grp))];
  view.innerHTML = html`<div class="stack">
    <div class="card"><div class="card-head"><div><h2 class="mb0">Parameter aturan bisnis</h2><p class="small muted mb0">Nilai [parameter] dapat diubah tanpa mengubah logika aplikasi.</p></div><button class="btn primary" data-save>Simpan parameter</button></div>
      <form data-params>${groups.map((g) => html`<h4 class="mt">${g}</h4><div class="grid g2">${params.filter((p) => p.grp === g).map((p) => html`<label class="field"><span>${p.label} <span class="leaf">${p.rule}</span></span>
        ${p.key === 'emergency_contact' ? html`<textarea name="${p.key}" rows="2">${p.value}</textarea>` : html`<input name="${p.key}" value="${p.value}" ${p.key === 'demo_date' ? 'type=date' : ''}>`}<span class="hint">${p.unit}</span></label>`)}</div>`)}</form></div>
    <div class="card"><h2>Peta hasil → program (BR-04)</h2><p class="small muted">Urutan program per kategori. <code>CALC</code> dan <code>EDU-FIN</code> otomatis disesuaikan dengan tahap masa kerja (BR-05). Klik untuk mengubah.</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Dimensi</th>${Object.keys(CAT).map((c) => html`<th>${CAT[c].label}</th>`)}</tr></thead><tbody>
      ${DIMS.map((d) => html`<tr><td><b style="color:${DIM[d].color}">${DIM[d].label}</b></td>${Object.keys(CAT).map((c) => html`<td><button class="link-btn small" style="text-align:left;font-weight:500" data-map="${d}|${c}">${mapping.map.filter((m) => m.dimension === d && m.category === c).map((m) => m.program_code).join(' → ') || '—'}</button></td>`)}</tr>`)}</tbody></table></div></div>
    <div class="card"><div class="card-head"><div><h2 class="mb0">Penjadwal notifikasi</h2><p class="small muted mb0">Berjalan otomatis setiap 15 menit: ${jobs.jobs.join(', ')}.</p></div><button class="btn" data-run>${icon('refresh', 18)} Jalankan sekarang</button></div>
      <div class="tbl-wrap"><table class="tbl"><tbody>${jobs.runs.slice(0, 6).map((r) => html`<tr><td class="small">${fmtDateTime(r.ran_at)}</td><td class="xs"><code>${r.result}</code></td></tr>`)}</tbody></table></div></div></div>`;
  on(view, 'click', '[data-save]', async () => { try { await api.put('/api/admin/params', formData($('[data-params]', view))); toast('Parameter tersimpan.', 'success'); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'click', '[data-run]', async () => { const r = await api.post('/api/admin/jobs/run'); toast('Job selesai: ' + Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')); rerender(); });
  on(view, 'click', '[data-map]', (e, b) => {
    const [dim, cat] = b.dataset.map.split('|');
    const cur = mapping.map.filter((m) => m.dimension === dim && m.category === cat).map((m) => m.program_code);
    const opts = [{ code: 'CALC', name: 'Kalkulator sesuai tahap masa kerja' }, { code: 'EDU-FIN', name: 'Edukasi finansial sesuai tahap' }, ...mapping.programs];
    modal(html`<h2>${DIM[dim].label} · ${CAT[cat].label}</h2><p class="small muted">Masukkan kode program berurutan (prioritas tertinggi di atas), satu per baris.</p>
      <textarea rows="5" data-codes>${cur.join('\n')}</textarea><details class="mt"><summary class="small">Daftar kode</summary><div class="xs">${opts.map((p) => html`<div><code>${p.code}</code> — ${p.name}</div>`)}</div></details>
      <button class="btn primary block mt" data-ok>Simpan</button>`, { label: 'Peta rekomendasi', onMount: (m, close) => {
      $('[data-ok]', m).onclick = async () => {
        const codes = $('[data-codes]', m).value.split(/\s+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
        const bad = codes.filter((c) => !opts.find((o) => o.code === c)); if (bad.length) return toast('Kode tidak dikenal: ' + bad.join(', '), 'error');
        await api.put('/api/admin/mapping', { dimension: dim, category: cat, codes }); close(); toast('Peta rekomendasi diperbarui.', 'success'); rerender();
      };
    } });
  });
}

// ================= Konten =================
export async function contentAdmin(view) {
  const list = await api.get('/api/admin/contents');
  view.innerHTML = html`<div class="grid g-main"><div class="card"><h2>Konten edukasi (${list.length})</h2><div class="tbl-wrap"><table class="tbl"><tbody>
    ${list.map((c) => html`<tr><td><b>${c.title}</b><div class="xs muted">${c.type} · ${DIM[c.dimension].label}${c.series ? ' · ' + c.series : ''}${c.career_stage ? ' · ' + c.career_stage : ''}</div></td><td class="xs">${fmtDate(c.published_at)}</td><td><button class="btn sm ghost" data-del="${c.id}">${icon('trash', 16)}</button></td></tr>`)}</tbody></table></div></div>
    <form class="card"><h3>Terbitkan konten</h3><label class="field"><span>Judul</span><input name="title" required></label>
      <div class="grid g2"><label class="field"><span>Format</span><select name="type">${['ARTIKEL', 'VIDEO', 'AUDIO', 'PODCAST'].map((t) => html`<option>${t}</option>`)}</select></label><label class="field"><span>Aspek</span><select name="dimension" required>${dimOpts()}</select></label>
      <label class="field"><span>Durasi (menit)</span><input type="number" name="duration_min" min="1"></label><label class="field"><span>Tahap karier</span><select name="career_stage"><option value="">Semua</option><option value="EARLY">Early</option><option value="MID">Mid</option><option value="PRE">Pre-retirement</option></select></label></div>
      <label class="field"><span>Ringkasan</span><input name="summary"></label><label class="field"><span>Isi</span><textarea name="body" rows="5"></textarea></label>
      <label class="field"><span>Seri (opsional)</span><input name="series" placeholder="BRILiaN Talks / Financial Series"></label><button class="btn primary block">Terbitkan</button></form></div>`;
  $('form', view).addEventListener('submit', async (e) => { e.preventDefault(); try { await api.post('/api/admin/contents', formData(e.target)); toast('Konten terbit.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'click', '[data-del]', async (e, b) => { if (await confirmBox('Hapus konten ini?', { danger: true, ok: 'Hapus' })) { await api.del(`/api/admin/contents/${b.dataset.del}`); rerender(); } });
}

// ================= Pengguna & role =================
export async function usersAdmin(view, params, query) {
  const [d, units] = await Promise.all([api.get(`/api/admin/users?q=${encodeURIComponent(query.q || '')}`), api.get('/api/admin/units')]);
  view.innerHTML = html`<div class="card"><div class="card-head"><div><h2 class="mb0">Pengguna & hak akses</h2><p class="small muted mb0">Data pegawai disinkronkan dari HRIS. Halaman ini hanya mengatur role aplikasi — tidak menampilkan data wellbeing.</p></div>
    <form data-search class="row"><input name="q" value="${query.q || ''}" placeholder="Cari PN atau nama" style="width:240px"><button class="btn">${icon('search', 18)}</button></form></div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>PN</th><th>Nama</th><th>Unit / wilayah</th><th>Role</th><th></th></tr></thead><tbody>
    ${d.users.map((u) => html`<tr style="${u.is_active ? '' : 'opacity:.5'}"><td><code>${u.pn}</code></td><td><b>${u.name}</b>${u.account_type === 'FUNGSIONAL' ? html` <span class="badge">Akun fungsional</span>` : ''}<div class="xs muted">${u.position}</div></td><td class="small">${u.unit_name || u.provider_type || '-'}<div class="xs muted">${u.ro_name || ''}</div></td>
      <td>${u.roles.map((r) => html`<span class="badge ${r === 'PEKERJA' ? 'gray' : ''}" style="margin:1px">${d.roleLabels[r]}</span>`)}${u.leads_unit_id ? html`<div class="xs muted">memimpin ${u.leads_unit_id}</div>` : ''}</td><td><button class="btn sm ghost" data-edit="${u.id}">${icon('edit', 16)}</button></td></tr>`)}</tbody></table></div></div>`;
  $('[data-search]', view).addEventListener('submit', (e) => { e.preventDefault(); location.hash = `#/ctr/users?q=${encodeURIComponent(e.target.q.value)}`; });
  on(view, 'click', '[data-edit]', (e, b) => {
    const u = d.users.find((x) => x.id === Number(b.dataset.edit));
    modal(html`<h2>${u.name}</h2><p class="small muted">${u.account_type === 'FUNGSIONAL' ? 'ID akun fungsional' : 'PN'} ${u.pn}</p><p class="xs muted">Peran Super Admin & Admin RO hanya untuk akun fungsional; akun pribadi pegawai memegang peran Pekerja/Atasan/Pihak Ketiga.</p><form>${Object.entries(d.roleLabels).map(([k, l]) => html`<label class="check"><input type="checkbox" name="r_${k}" ${u.roles.includes(k) ? 'checked' : ''}> ${l}</label>`)}
      <label class="field"><span>Unit yang dipimpin (untuk Atasan)</span><select name="leads_unit_id"><option value="">—</option>${units.filter((x) => x.type !== 'KC' || true).map((x) => html`<option value="${x.id}" ${u.leads_unit_id === x.id ? 'selected' : ''}>${x.name}</option>`)}</select></label>
      <label class="field"><span>Jenis pihak ketiga</span><select name="provider_type"><option value="">—</option>${['HSC', 'CFP', 'DOKTER'].map((x) => html`<option ${u.provider_type === x ? 'selected' : ''}>${x}</option>`)}</select></label>
      <label class="check"><input type="checkbox" name="is_active" ${u.is_active ? 'checked' : ''}> Akun aktif</label><button class="btn primary block">Simpan</button></form>`, { label: 'Ubah role', onMount: (m, close) => {
      $('form', m).addEventListener('submit', async (ev) => {
        ev.preventDefault(); const f = formData(ev.target);
        const roles = Object.keys(d.roleLabels).filter((k) => f['r_' + k]);
        try { await api.put(`/api/admin/users/${u.id}`, { roles, leads_unit_id: f.leads_unit_id, provider_type: f.provider_type, is_active: f.is_active }); close(); toast('Hak akses diperbarui.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
      });
    } });
  });
}

// ================= Privasi, izin akses, audit =================
export async function privacyAdmin(view) {
  const [reqs, grants, audit] = await Promise.all([api.get('/api/admin/deletion-requests'), api.get('/api/admin/grants'), api.get('/api/admin/audit')]);
  view.innerHTML = html`<div class="stack">
    <div class="grid g2"><div class="card"><h2>Permintaan penghapusan data</h2>${reqs.length ? html`<table class="tbl">${reqs.map((r) => html`<tr><td><b>${r.name}</b><div class="xs muted">PN ${r.pn} · ${fmtDateTime(r.requested_at)}</div>${r.reason ? html`<div class="xs">“${r.reason}”</div>` : ''}</td>
      <td>${r.status === 'DIAJUKAN' ? html`<button class="btn sm danger" data-proc="${r.id}">Proses hapus</button>` : html`<span class="badge ok">Diproses ${fmtDate(r.processed_at)}</span>`}</td></tr>`)}</table>` : empty('Tidak ada permintaan.')}</div>
      <div class="card"><h2>Izin akses data RHCBP (BR-11)</h2><p class="small muted">CTR sebagai pemilik data dapat memberi izin RHCBP melihat rincian agregat demografis RO-nya (tetap n ≥ 5), berbatas waktu.</p>
        <form class="grid g2" data-grant><label class="field"><span>Akun Admin RO</span><select name="grantee_id" required>${grants.candidates.map((c) => html`<option value="${c.id}">${c.name}</option>`)}</select></label>
          <label class="field"><span>Durasi (hari)</span><input type="number" name="days" value="30" min="1" max="180"></label><label class="field" style="grid-column:1/-1"><span>Alasan / tujuan</span><input name="reason" required placeholder="mis. perancangan intervensi burnout RO"></label>
          <button class="btn primary">Beri izin</button></form>
        <table class="tbl mt">${grants.grants.map((g) => html`<tr><td class="small"><b>${g.grantee}</b> · ${g.ro_name}<div class="xs muted">${g.reason} · s.d. ${fmtDate(g.expires_at)}</div></td><td>${g.revoked_at ? html`<span class="badge gray">Dicabut</span>` : new Date(g.expires_at) < today() ? html`<span class="badge gray">Kedaluwarsa</span>` : html`<button class="btn sm ghost" data-revoke="${g.id}">Cabut</button>`}</td></tr>`)}</table></div></div>
    <div class="card"><div class="card-head"><h2 class="mb0">Audit log — siapa membuka data apa</h2><input data-aq placeholder="Filter aksi / PN / nama" style="width:260px"></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Subjek</th><th>Detail</th></tr></thead><tbody data-audit>${auditRows(audit)}</tbody></table></div></div></div>`;
  on(view, 'click', '[data-proc]', async (e, b) => { if (await confirmBox('Hapus permanen data assessment & mood pegawai ini? Tindakan tidak dapat dibatalkan.', { danger: true, ok: 'Hapus data' })) { await api.post(`/api/admin/deletion-requests/${b.dataset.proc}/process`); toast('Data dihapus.', 'success'); rerender(); } });
  on(view, 'click', '[data-revoke]', async (e, b) => { await api.del(`/api/admin/grants/${b.dataset.revoke}`); toast('Izin dicabut.'); rerender(); });
  $('[data-grant]', view).addEventListener('submit', async (e) => { e.preventDefault(); try { await api.post('/api/admin/grants', formData(e.target)); toast('Izin diberikan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  let t; $('[data-aq]', view).addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(async () => { $('[data-audit]', view).innerHTML = auditRows(await api.get(`/api/admin/audit?q=${encodeURIComponent(e.target.value)}`)); }, 300); });
}
const auditRows = (rows) => html`${rows.map((a) => html`<tr><td class="xs">${fmtDateTime(a.created_at)}</td><td class="small">${a.actor_name || a.actor_pn || '-'}</td><td><code class="xs">${a.action}</code></td><td class="small">${a.target_name || '-'}</td><td class="xs muted" style="max-width:320px;word-break:break-word">${a.detail || ''}</td></tr>`)}`;
