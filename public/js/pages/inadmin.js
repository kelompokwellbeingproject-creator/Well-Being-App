// Admin Program Inisiatif: BRILiaN Talks (agenda, kode check-in, agregat), Si SoBat (nilai poin, koreksi, pemenang),
// dan struktur pengurus / Humas BRILiaN Community (admin divisi = Super Admin CTR). Hanya agregat & data poin — tanpa data wellbeing individu.
import { api, html, $, on, toast, modal, confirmBox, has, fmtDate, fmtTime, fmtDateTime, empty } from '../core.js';
import { icon } from '../art.js';
import { rerender } from '../app.js';

const TABS = [['talks', 'BRILiaN Talks'], ['sobat', 'Si SoBat'], ['komunitas', 'Pengurus komunitas']];
const BADGE = { NONE: ['Belum', '#94A3B8'], BRONZE: ['Bronze', '#B7791F'], SILVER: ['Silver', '#718096'], GOLD: ['Gold', '#D69E2E'] };
const SRC = { TALKS: 'Talks Center', COMMUNITY: 'Komunitas', ADMIN: 'Koreksi admin' };
const VAL = { sobat_daily_target: 'Target/batas harian', sobat_badge_bronze: 'Badge Bronze', sobat_badge_silver: 'Badge Silver', sobat_badge_gold: 'Badge Gold', pts_talks_attend: 'Hadir Talks', pts_talks_watch: 'Tonton video', pts_talks_challenge: 'Challenge', pts_talks_quiz_max: 'Kuis (maks.)', pts_comm_join: 'Gabung komunitas', pts_comm_attend: 'Hadir kegiatan', pts_comm_compete: 'Sparing/turnamen/penampilan', pts_comm_post: 'Postingan (1/hari)' };

export async function initiativesAdmin(view, params, query = {}) {
  const sup = has('SUPER_ADMIN');
  const tabs = TABS.filter(([k]) => sup || k !== 'komunitas');
  const tab = tabs.some(([k]) => k === query.tab) ? query.tab : 'talks';
  view.innerHTML = html`<div class="stack"><div class="card"><h2 class="mb0">Program Inisiatif</h2><p class="small muted mb0">Kelola BRILiaN Talks, Si SoBat BRILiaN, dan pengurus komunitas. Data partisipasi ditampilkan agregat; nilai rata-rata hanya bila peserta cukup.</p></div>
    <nav class="tabs">${tabs.map(([k, l]) => html`<a class="tab ${k === tab ? 'active' : ''}" href="#/ctr/initiatives?tab=${k}">${l}</a>`)}</nav><div data-body>Memuat…</div></div>`;
  const box = $('[data-body]', view);
  if (tab === 'talks') return talksTab(box);
  if (tab === 'sobat') return sobatTab(box);
  return commTab(box);
}

async function talksTab(box) {
  const d = await api.get('/api/admin/initiatives/talks');
  const up = d.events.filter((e) => new Date(e.end_at || e.start_at) >= new Date());
  const past = d.events.filter((e) => !up.includes(e));
  const row = (e) => html`<tr><td><b class="small">${e.title}</b>${e.challenge ? html`<div class="xs muted">Challenge: ${e.challenge}</div>` : ''}</td><td class="small">${fmtDate(e.start_at)} ${fmtTime(e.start_at)}<div class="xs muted">${e.mode} · ${e.location}</div></td>
    <td class="small">${e.registered}</td><td class="small">${e.attended}</td><td class="small">${e.challenges}</td>${d.canEdit ? html`<td><code class="small">${e.checkin_code || '-'}</code></td>` : ''}</tr>`;
  const head = html`<thead><tr><th>Agenda</th><th>Waktu</th><th>Daftar</th><th>Hadir</th><th>Challenge</th>${d.canEdit ? html`<th>Kode check-in</th>` : ''}</tr></thead>`;
  box.innerHTML = String(html`<div class="stack">
    <section class="card"><div class="card-head"><h3 class="mb0">Agenda mendatang</h3>${d.canEdit ? html`<button class="btn sm primary" data-new>${icon('plus', 14)} Agenda baru</button>` : ''}</div>
      ${up.length ? html`<table class="tbl">${head}<tbody>${up.map(row)}</tbody></table>` : empty('Belum ada agenda mendatang.', '🎤')}
      <p class="xs muted mt mb0">Kode check-in dibacakan/ditampilkan pembawa acara saat sesi; peserta memasukkannya di Talks Center untuk mencatat kehadiran (+poin).</p></section>
    ${past.length ? html`<section class="card"><h3>Agenda 60 hari terakhir</h3><table class="tbl">${head}<tbody>${past.map(row)}</tbody></table></section>` : ''}
    <div class="grid g2"><section class="card"><h3>Video on-demand</h3><table class="tbl"><thead><tr><th>Video</th><th>Mulai tonton</th><th>Selesai ≥80%</th></tr></thead><tbody>${d.videos.map((v) => html`<tr><td class="small">${v.title}<div class="xs muted">${v.duration_min} menit</div></td><td class="small">${v.started}</td><td class="small">${v.completed}</td></tr>`)}</tbody></table></section>
      <section class="card"><h3>Kuis</h3><table class="tbl"><thead><tr><th>Kuis</th><th>Peserta</th><th>Rerata skor (percobaan pertama)</th></tr></thead><tbody>${d.quizzes.map((q) => html`<tr><td class="small">${q.title}</td><td class="small">${q.participants}</td><td class="small">${q.avg == null ? html`<span class="muted">n &lt; ${d.min_n}</span>` : `${q.avg}%`}</td></tr>`)}</tbody></table></section></div></div>`);
  on(box, 'click', '[data-new]', () => modal(html`<h2>Agenda BRILiaN Talks baru</h2><form data-f>
    <label class="field"><span>Judul</span><input name="title" required minlength="5" maxlength="120"></label>
    <div class="grid g2"><label class="field"><span>Seri</span><select name="series"><option value="">BRILiaN Talks (Social)</option><option value="FIN">BRILiaN Talks Finansial</option></select></label><label class="field"><span>Mode</span><select name="mode"><option>ONLINE</option><option>HYBRID</option><option>OFFLINE</option></select></label>
    <label class="field"><span>Tanggal</span><input type="date" name="date" required></label><label class="field"><span>Jam</span><input type="time" name="time" value="14:00" required></label>
    <label class="field"><span>Durasi (menit)</span><input type="number" name="minutes" value="90" min="15" max="480"></label><label class="field"><span>Lokasi / tautan</span><input name="location" value="Online (BRILiaN TV)" maxlength="120"></label></div>
    <label class="field"><span>Deskripsi</span><textarea name="description" rows="2" maxlength="600"></textarea></label>
    <label class="field"><span>Challenge pasca-sesi (opsional, berlaku 2 minggu)</span><input name="challenge" maxlength="300" placeholder="mis. Terapkan 1 tips komunikasi & tulis refleksinya"></label>
    <button class="btn primary block">Simpan & buat kode check-in</button></form>`, { size: 'lg', label: 'Agenda baru', onMount: (m, close) => $('[data-f]', m).addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target;
    try { const r = await api.post('/api/admin/initiatives/talks', { title: f.title.value, series: f.series.value, mode: f.mode.value, date: f.date.value, time: f.time.value, minutes: Number(f.minutes.value), location: f.location.value, description: f.description.value, challenge: f.challenge.value }); close(); toast(`Agenda dibuat · kode check-in ${r.checkin_code}`, 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  }) }));
}

async function sobatTab(box) {
  const d = await api.get('/api/admin/initiatives/sobat');
  const tot = Object.values(d.distribution).reduce((a, b) => a + b, 0) || 1;
  box.innerHTML = String(html`<div class="stack">
    <div class="grid g3 stat-row"><div class="card stat"><small>Peserta ${d.year}</small><b>${d.participants}</b></div>${d.by_source.map((s) => html`<div class="card stat"><small>${SRC[s.source] || s.source}</small><b>${s.points}</b><span class="xs muted">poin · ${s.people} orang</span></div>`)}</div>
    <div class="grid g2"><section class="card"><h3>Sebaran badge</h3>${Object.entries(d.distribution).map(([k, n]) => html`<div class="row gap nowrap mb-xs"><span class="small" style="width:70px">${BADGE[k][0]}</span><div class="pbar grow"><span style="width:${(n / tot) * 100}%;background:${BADGE[k][1]}"></span></div><b class="small">${n}</b></div>`)}</section>
      <section class="card"><h3>10 teratas ${d.canEdit ? 'nasional' : 'di RO-mu'}</h3>${d.top.length ? html`<table class="tbl"><tbody>${d.top.map((r) => html`<tr><td class="small">#${r.rank}</td><td class="small">${r.name}<div class="xs muted">${r.ro || ''}</div></td><td class="small">${BADGE[r.badge][0]}</td><td class="small"><b>${r.total}</b></td></tr>`)}</tbody></table>` : empty('Belum ada poin tahun ini.', '🏅')}
        <p class="xs muted mb0">Nama pegawai yang memilih privasi papan peringkat ditampilkan sebagai "Insan BRILiaN".</p></section></div>
    <section class="card"><div class="card-head"><h3 class="mb0">Nilai poin berlaku</h3>${d.canEdit ? html`<a class="btn sm" href="#/ctr/rules">${icon('sliders', 14)} Ubah di Parameter</a>` : ''}</div>
      <div class="grid g-auto">${Object.entries(d.values).map(([k, v]) => html`<div class="kv-tile"><small>${VAL[k] || k}</small><b>${v}</b></div>`)}</div>
      <p class="xs muted mt mb0">Perubahan nilai berlaku untuk aktivitas berikutnya; poin yang sudah diperoleh tidak dihitung ulang.</p></section>
    ${d.canEdit ? html`<div class="grid g2"><section class="card"><h3>Koreksi poin</h3><form data-adj><div class="grid g2"><label class="field"><span>PN pegawai</span><input name="pn" required inputmode="numeric" maxlength="12"></label><label class="field"><span>Poin (+/−)</span><input name="points" type="number" min="-1000" max="1000" required></label></div>
        <label class="field"><span>Alasan</span><input name="reason" required minlength="5" maxlength="200"></label><button class="btn primary">Simpan koreksi</button></form>
        ${d.adjustments.length ? html`<table class="tbl mt"><tbody>${d.adjustments.map((a) => html`<tr><td class="small">${a.name}<div class="xs muted">${a.pn}</div></td><td class="small"><b>${a.points > 0 ? '+' : ''}${a.points}</b></td><td class="xs">${a.label}<div class="muted">${fmtDateTime(a.created_at)}</div></td></tr>`)}</tbody></table>` : ''}</section>
      <section class="card"><h3>Umumkan pemenang</h3><p class="small muted">Pemenang tahunan tingkat nasional & setiap Regional Office berdasarkan total poin. Pegawai pemenang mendapat notifikasi.</p>
        <form data-win class="row gap wrap"><label class="field"><span>Tahun</span><input name="year" type="number" value="${d.year}" min="2024" max="2100"></label><label class="field"><span>Jumlah pemenang per cakupan</span><input name="n" type="number" value="3" min="1" max="10"></label><button class="btn orange" style="align-self:flex-end">${icon('trophy', 16)} Tetapkan & umumkan</button></form>
        ${d.winners.length ? html`<table class="tbl mt"><thead><tr><th>Tahun</th><th>Cakupan</th><th>#</th><th>Nama</th><th>Poin</th></tr></thead><tbody>${d.winners.map((w) => html`<tr><td class="small">${w.year}</td><td class="small">${w.scope === 'NASIONAL' ? 'Nasional' : w.ro || 'RO'}</td><td class="small">${w.rank}</td><td class="small">${w.name}</td><td class="small">${w.total}</td></tr>`)}</tbody></table>` : ''}</section></div>` : ''}</div>`);
  const adj = $('[data-adj]', box);
  if (adj) adj.addEventListener('submit', async (e) => { e.preventDefault(); try { await api.post('/api/admin/initiatives/sobat/adjust', { pn: adj.pn.value, points: Number(adj.points.value), reason: adj.reason.value }); toast('Koreksi poin disimpan & pegawai diberi tahu.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  const win = $('[data-win]', box);
  if (win) win.addEventListener('submit', async (e) => { e.preventDefault(); if (!(await confirmBox(`Tetapkan pemenang Si SoBat ${win.year.value}? Daftar pemenang tahun tersebut akan diganti dan pemenang diberi notifikasi.`))) return;
    try { const r = await api.post('/api/admin/initiatives/sobat/winners', { year: Number(win.year.value), n: Number(win.n.value) }); toast(`Pemenang diumumkan untuk ${r.scopes} cakupan.`, 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
}

async function commTab(box) {
  const d = await api.get('/api/admin/communities');
  const list = d.communities.filter((c) => c.is_active);
  box.innerHTML = String(html`<section class="card"><p class="small muted">Sebagai admin divisi, tetapkan Ketua, Wakil, Sekretaris, Bendahara, dan Humas (dengan PN). Humas memproses pendaftaran anggota & mencatat kehadiran. Riwayat persetujuan tetap tersimpan saat Humas berganti.</p>
    <table class="tbl"><thead><tr><th>Komunitas</th><th>Anggota</th><th>Pengurus</th><th>Menunggu</th><th></th></tr></thead><tbody>${list.map((c) => html`<tr><td class="small">${c.emoji} <b>${c.name}</b><div class="xs muted">${c.category}</div></td><td class="small">${c.members}</td>
      <td class="xs">${c.pengurus.length ? c.pengurus.map((p) => html`<div><b>${p.role_label}:</b> ${p.name}</div>`) : html`<span class="badge low xs">Belum ada Humas</span>`}</td><td class="small">${c.pending ? html`<span class="badge mid xs">${c.pending}</span>` : '0'}</td>
      <td><button class="btn sm" data-edit="${c.id}">${icon('edit', 14)} Atur</button></td></tr>`)}</tbody></table></section>`);
  on(box, 'click', '[data-edit]', async (e, b) => {
    const c = list.find((x) => x.id === Number(b.dataset.edit));
    const s = await api.get(`/api/admin/communities/${c.id}/structure`);
    const rows = s.structure.length ? s.structure : [{ role: 'HUMAS', pn: '' }];
    const rowHtml = (r) => html`<div class="row gap nowrap st-row"><select name="role" aria-label="Jabatan">${Object.entries(s.roles).map(([k, l]) => html`<option value="${k}" ${k === r.role ? 'selected' : ''}>${l}</option>`)}</select><input name="pn" value="${r.pn || ''}" placeholder="PN" inputmode="numeric" maxlength="12" aria-label="PN" required>${r.name ? html`<span class="xs muted grow">${r.name}</span>` : html`<span class="grow"></span>`}<button type="button" class="btn sm ghost" data-rm aria-label="Hapus baris">${icon('x', 14)}</button></div>`;
    modal(html`<h2>Pengurus ${c.name}</h2><p class="xs muted">${s.decided} keputusan pendaftaran tercatat di riwayat.</p><form data-f><div data-rows class="stack">${rows.map(rowHtml)}</div>
      <button type="button" class="btn sm ghost mt" data-add>${icon('plus', 14)} Tambah pengurus</button><button class="btn primary block mt">Simpan struktur</button></form>`, { size: 'lg', label: 'Pengurus', onMount: (m, close) => {
      on(m, 'click', '[data-add]', () => $('[data-rows]', m).insertAdjacentHTML('beforeend', String(rowHtml({ role: 'KETUA' }))));
      on(m, 'click', '[data-rm]', (ev, x) => x.closest('.st-row').remove());
      $('[data-f]', m).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const structure = [...m.querySelectorAll('.st-row')].map((r) => ({ role: r.querySelector('[name=role]').value, pn: r.querySelector('[name=pn]').value.trim() }));
        try { await api.put(`/api/admin/communities/${c.id}/structure`, { structure }); close(); toast('Struktur pengurus disimpan.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
      });
    } });
  });
}
