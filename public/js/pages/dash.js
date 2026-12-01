// Dashboard agregat: Wellbeing Unit (Atasan), Dashboard RO (RHCBP), Dashboard HC (CTR). Tanpa data individu.
import { api, html, state, $, on, chart, download, DIM, DIMS, MOODS, MOOD_KEYS, fmtNum, empty } from '../core.js';
import { icon } from '../art.js';

const heat = (v) => (v == null ? '' : v >= 70 ? 'background:var(--ok-bg);color:var(--ok)' : v >= 50 ? 'background:var(--mid-bg);color:var(--mid)' : 'background:var(--low-bg);color:var(--low)');
const GROUPS = { unit: 'Unit kerja', ukotype: 'Jenis UKO (KC/KCP/Kantor Kas/BRI Unit)', ro: 'Regional Office', gender: 'Jenis kelamin', age: 'Kelompok usia', tenure: 'Masa kerja', employment: 'Status kepegawaian' };
const ACT = { JOIN_CHALLENGE: 'Challenge', CHECKIN: 'Check-in kegiatan', MCU_REGISTER: 'Mini MCU', WATCH_TALKS: 'Rekaman Talks', USE_CALCULATOR: 'Kalkulator', READ_CONTENT: 'Konten', BOOKING: 'Booking layanan', JOIN_COMMUNITY: 'Komunitas', REGISTER_EVENT: 'Daftar kegiatan', JOIN_PROGRAM: 'Program', MCU_REMINDER_ON: 'Pengingat MCU' };

async function dashboard(view, cfg) {
  const q = { view: cfg.view, period: cfg.period || '', groupBy: cfg.groupBy || (cfg.view === 'ctr' ? 'ro' : 'unit'), unit: cfg.unit || '' };
  const units = cfg.view === 'ctr' || cfg.view === 'ro' ? await api.get('/api/admin/units') : [];
  const TYPE = { RO: 'RO', KC: 'KC', KCP: 'KCP', KK: 'Kantor Kas', UNIT: 'BRI Unit', KP: 'KP', DIREKTORAT: 'Direktorat', GROUP: 'Group', DIVISI: 'Desk' };
  const load = async () => {
    const d = await api.get('/api/analytics/overview?' + new URLSearchParams(q));
    render(d);
  };
  const groupOpts = cfg.view === 'unit' ? ['unit'] : cfg.view === 'ro' ? ['unit', 'ukotype', 'gender', 'age', 'tenure', 'employment'] : ['ro', 'unit', 'ukotype', 'gender', 'age', 'tenure', 'employment'];
  function render(d) {
    view.innerHTML = html`<div class="stack">${cfg.intro || ''}
      <div class="card pad-sm"><div class="row gap">
        <div><div class="xs muted bold">CAKUPAN</div><b>${d.label}</b></div><span class="spacer"></span>
        ${cfg.view === 'ctr' ? html`<label class="small">Unit <select data-q="unit" style="width:auto;min-width:200px"><option value="">Seluruh BRI</option>${units.filter((u) => ['KP', 'DIREKTORAT', 'GROUP', 'RO', 'KC'].includes(u.type)).map((u) => html`<option value="${u.id}" ${q.unit === u.id ? 'selected' : ''}>${'— '.repeat(Math.max(0, u.path.split('/').length - 3))}${u.name}</option>`)}</select></label>` : ''}
        ${cfg.view === 'ro' ? html`<label class="small">Drill-down UKO <select data-q="unit" style="width:auto;min-width:220px"><option value="">Seluruh wilayah</option>${units.filter((u) => u.type !== 'RO').map((u) => html`<option value="${u.id}" ${q.unit === u.id ? 'selected' : ''}>${'— '.repeat(Math.max(0, u.path.split('/').length - 3))}${TYPE[u.type] || u.type} ${u.name.replace(/^(KC|KCP|Kantor Kas|BRI Unit) /, '')}</option>`)}</select></label>` : ''}
        <label class="small">Periode <select data-q="period" style="width:auto">${d.periods.map((p) => html`<option value="${p.code}" ${p.code === d.period ? 'selected' : ''}>${p.label}</option>`)}</select></label>
        <label class="small">Rincian per <select data-q="groupBy" style="width:auto">${groupOpts.map((g) => html`<option value="${g}" ${q.groupBy === g ? 'selected' : ''}>${GROUPS[g]}</option>`)}</select></label>
        ${cfg.view !== 'unit' ? html`<button class="btn sm ghost" data-export>${icon('download', 16)} Ekspor CSV agregat</button>` : ''}</div>
        ${d.grant ? html`<p class="xs mt mb0"><span class="badge orange">Izin akses rinci dari CTR aktif s.d. ${new Date(d.grant.expires_at).toLocaleDateString('id-ID')}</span></p>` : ''}</div>
      ${d.suppressed ? html`<div class="card"><div class="alert warn">${icon('lock')}<div><b>Data belum dapat ditampilkan.</b> Jumlah responden pada cakupan & periode ini kurang dari ${d.minN} orang. Aturan anonimitas mencegah individu dapat ditebak.</div></div>
        <p class="small muted mt mb0">Populasi: ${d.population} pegawai.</p></div>` : html`
      <div class="grid g4">${[['Populasi pegawai', fmtNum(d.population)], ['Responden periode ini', fmtNum(d.n) + ` (${fmtNum(d.responseRate, 1)}%)`], ['Indeks wellbeing', fmtNum(d.overall, 1)], ['Partisipasi program (90 hr)', fmtNum(d.participation.rate, 1) + '%']].map(([l, v]) => html`<div class="card stat"><div class="v">${v}</div><div class="l">${l}</div></div>`)}</div>
      ${d.alerts.length ? html`<div class="alert danger">${icon('activity')}<div><b>Perlu intervensi</b> — ${d.alerts.map((a) => a.message).join(' ')} Pertimbangkan program pada aspek tersebut (lihat peta rekomendasi BR-04).</div></div>` : html`<div class="alert ok">${icon('check')}<div>Tidak ada aspek yang melewati ambang kondisi kritis pada periode ini.</div></div>`}
      <div class="grid g4">${DIMS.filter((k) => d.dims[k]).map((k) => html`<div class="card pad-sm"><div class="row between"><b style="color:${DIM[k].color}">${DIM[k].happy}</b><span style="font-size:1.4rem;font-weight:800">${fmtNum(d.dims[k].avg, 1)}</span></div>
        <div class="row nowrap" style="height:12px;border-radius:99px;overflow:hidden;margin:10px 0 6px;gap:0" role="img" aria-label="Distribusi kategori ${DIM[k].label}">
          <i style="width:${d.dims[k].pct.BAIK}%;background:var(--ok);height:100%"></i><i style="width:${d.dims[k].pct.PENGUATAN}%;background:#F2B34A;height:100%"></i><i style="width:${d.dims[k].pct.DUKUNGAN}%;background:var(--low);height:100%"></i></div>
        <div class="xs muted">Baik ${d.dims[k].pct.BAIK}% · Penguatan ${d.dims[k].pct.PENGUATAN}% · Dukungan ${d.dims[k].pct.DUKUNGAN}%</div></div>`)}</div>
      <div class="grid g2"><div class="card"><h3>Tren per periode</h3><div class="chart-box"><canvas id="c-trend"></canvas></div></div>
        <div class="card"><h3>Mood mingguan (pulse check)</h3><div class="chart-box"><canvas id="c-mood"></canvas></div><p class="xs muted mb0">Minggu dengan &lt; ${d.minN} pegawai check-in disembunyikan.</p></div></div>
      <div class="card"><div class="card-head"><h3>Rincian per ${GROUPS[q.groupBy].toLowerCase()}</h3><span class="xs muted">Skor rata-rata 0–100 · % = proporsi Perlu Dukungan</span></div>
        <div class="tbl-wrap"><table class="tbl heat"><thead><tr><th>Kelompok</th><th class="num">n</th><th class="num">Indeks</th>${DIMS.map((k) => html`<th class="num">${DIM[k].label}</th>`)}</tr></thead><tbody>
        ${d.breakdown.length ? d.breakdown.map((r) => r.suppressed ? html`<tr><td>${r.name}</td><td class="num muted">&lt;${d.minN}</td><td colspan="5" class="xs muted">🔒 Disembunyikan ${r.complementary ? '(supresi komplementer agar nilai kelompok kecil tidak dapat dihitung dari total)' : `(responden kurang dari ${d.minN})`}</td></tr>`
          : html`<tr><td>${(cfg.view === 'ro' || cfg.view === 'ctr') && q.groupBy === 'unit' && !String(r.id).includes(':') && units.some((u) => u.parent_id === r.id) ? html`<button class="link-btn" data-drill="${r.id}" title="Drill-down ke unit di bawahnya"><b>${r.name} ›</b></button>` : html`<b>${r.name}</b>`}<div class="xs muted">populasi ${r.population}</div></td><td class="num">${r.n}</td><td class="num"><b>${fmtNum(r.overall, 1)}</b></td>
            ${DIMS.map((k) => html`<td class="cell" style="${heat(r.dims[k]?.avg)}">${fmtNum(r.dims[k]?.avg, 1)}<div class="xs" style="font-weight:600">${r.dims[k]?.dukungan ?? '-'}%</div></td>`)}</tr>`) : html`<tr><td colspan="7">${empty('Tidak ada sub-kelompok.')}</td></tr>`}</tbody></table></div></div>
      <div class="grid g2"><div class="card"><h3>Partisipasi per aspek (90 hari)</h3><div class="chart-box sm"><canvas id="c-part"></canvas></div><p class="small muted mb0">${fmtNum(d.participation.participants)} pegawai berpartisipasi.</p></div>
        <div class="card"><h3>Program terpopuler</h3>${d.participation.topPrograms.length ? html`<table class="tbl">${d.participation.topPrograms.map((p) => html`<tr><td>${p.name}</td><td class="num"><b>${p.count}</b></td></tr>`)}</table>` : empty('Belum ada data.')}</div></div>
      ${d.referrals ? html`<div class="card"><h3>Layanan tindak lanjut HSC (total nasional, tanpa identitas)</h3><div class="row gap">${d.referrals.byStatus.map((r) => html`<span class="badge gray">Tingkat ${r.tier} · ${r.status.replaceAll('_', ' ').toLowerCase()}: ${r.n}</span>`)}</div>
        <p class="small mt mb0">Kepatuhan SLA kontak HSC: <b>${d.referrals.slaPct ?? '-'}%</b>. Rincian individu hanya dapat dilihat konselor HSC dengan persetujuan pegawai (BR-10).</p></div>` : ''}`}
      <p class="xs muted">${icon('lock', 14)} Seluruh angka adalah agregat. Kelompok dengan responden &lt; ${d.minN} disembunyikan. Satu hasil per pegawai per periode (hasil terakhir dalam periode). Pegawai yang menarik persetujuan tidak diikutkan. Data tidak boleh digunakan untuk penilaian kinerja.</p></div>`;
    if (d.suppressed) return;
    const tr = d.trend.filter((t) => !t.suppressed);
    chart($('#c-trend', view), { type: 'line', data: { labels: tr.map((t) => t.period), datasets: DIMS.map((k) => ({ label: DIM[k].label, data: tr.map((t) => t.dims[k] ?? null), borderColor: DIM[k].color, backgroundColor: DIM[k].color, tension: 0.3 })) }, options: { scales: { y: { min: 0, max: 100 } }, plugins: { legend: { position: 'bottom' } } } });
    chart($('#c-mood', view), { type: 'bar', data: { labels: d.mood.map((m) => m.week), datasets: MOOD_KEYS.map((k) => ({ label: MOODS[k].label, data: d.mood.map((m) => (m.suppressed ? null : m.pct[k] || 0)), backgroundColor: MOODS[k].color })) },
      options: { scales: { x: { stacked: true }, y: { stacked: true, max: 100, ticks: { callback: (v) => v + '%' } } }, plugins: { legend: { position: 'bottom' } } } });
    chart($('#c-part', view), { type: 'doughnut', data: { labels: DIMS.map((k) => DIM[k].label), datasets: [{ data: DIMS.map((k) => d.participation.byDimension[k] || 0), backgroundColor: DIMS.map((k) => DIM[k].color) }] }, options: { plugins: { legend: { position: 'right' } } } });
  }
  on(view, 'change', '[data-q]', (e, s) => { q[s.dataset.q] = s.value; if (s.dataset.q === 'unit' && s.value && q.groupBy === 'ro') q.groupBy = 'unit'; load().catch(err); });
  on(view, 'click', '[data-drill]', (e, b) => { q.unit = b.dataset.drill; q.groupBy = 'unit'; load().catch(err); });
  on(view, 'click', '[data-export]', () => download('/api/analytics/export.csv?' + new URLSearchParams(q)));
  const err = (e) => { view.innerHTML = html`<div class="card"><div class="alert danger">${icon('lock')}<div>${e.message}</div></div></div>`; };
  await load().catch(err);
}

export const unitDash = (view) => dashboard(view, { view: 'unit', intro: html`<div class="alert">${icon('users')}<div><b>Wellbeing Unit — ${state.me.user.leads_unit_name}</b><br><span class="small">Sebagai atasan, Anda hanya melihat data <b>agregat</b> unit kerja yang Anda pimpin. Hasil individu dan notifikasi risiko tinggi pegawai tidak pernah ditampilkan kepada atasan (BR-10).</span></div></div>` });
export const roDash = (view) => dashboard(view, { view: 'ro', intro: html`<div class="alert">${icon('chart')}<div><b>Dashboard RO & UKO.</b> <span class="small">Pantau hingga tingkat KC, KCP, Kantor Kas, dan BRI Unit (pilih <i>Drill-down UKO</i> atau klik nama unit). Untuk siklus analisis → validasi → tindak lanjut → evaluasi, buka <a href="#/ro/monitoring"><b>Monitoring wellbeing</b></a>.</span></div></div>` });
export const ctrDash = (view) => dashboard(view, { view: 'ctr' });
