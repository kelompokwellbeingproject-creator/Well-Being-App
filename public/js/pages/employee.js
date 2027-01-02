// Halaman pegawai: beranda, jelajahi, pilar, program, challenge, booking, konten, komunitas, kalender, timeline, notifikasi, profil.
import { api, html, raw, safeHref, state, $, $$, on, toast, modal, confirmBox, chart, formData, download, DIM, DIMS, CAT, MOODS, catBadge,
  fmtDate, fmtDateTime, fmtTime, fmtNum, ymd, relTime, initials, empty, today, statusLabel, MODE_LABEL } from '../core.js';
import { icon, mascot, weather, scene } from '../art.js';
import { moodModal } from './mood.js';
import { refreshMe, rerender, setUnread, logout } from '../app.js';
import { renderBlocks, blocksOf } from '../program-blocks.js';
import { itemHtml, detailHtml, markRead } from '../notif.js';

const KIND_ICON = { CHALLENGE: 'trophy', MCU: 'activity', PENGINGAT: 'bell', BOOKING: 'phone', KOMUNITAS: 'users', INFO: 'file', EDUKASI: 'book', EVENT: 'calendar', KALKULATOR: 'wallet', SCREENING: 'clipboard', PROGRAM: 'star' };
const KIND_LABEL = { CHALLENGE: 'Challenge', MCU: 'Pemeriksaan', PENGINGAT: 'Pengingat', BOOKING: 'Layanan', KOMUNITAS: 'Komunitas', INFO: 'Informasi', EDUKASI: 'Edukasi', EVENT: 'Kegiatan', KALKULATOR: 'Kalkulator', SCREENING: 'Skrining', PROGRAM: 'Program' };
const recCard = (p, extra = '') => html`<a class="rec" href="${safeHref(p.action, '#/program/' + p.code)}">
  <div class="rec-ico" style="background:${DIM[p.dimension].soft};color:${DIM[p.dimension].color}">${icon(KIND_ICON[p.kind] || 'sparkle', 22)}</div>
  <div class="grow"><h4>${p.name}</h4><p class="small muted mb0">${p.reason || p.description}</p>${extra}</div>${icon('right', 18)}</a>`;
const evDate = (d) => html`<div class="ev-date"><small>${new Date(d).toLocaleDateString('id-ID', { month: 'short' })}</small><b>${new Date(d).getDate()}</b></div>`;
const greet = () => { const h = today().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; };

// ================= Beranda (ringkas: kondisi, rekomendasi, agenda) =================
const SUPPORT_SHORT = { BAIK: 'Pertahankan!', PENGUATAN: 'Bisa makin kuat', DUKUNGAN: 'Butuh perhatian' };
export async function home(view) {
  const [d, me, surveys] = [await api.get('/api/home'), state.me, await api.get('/api/surveys').catch(() => [])];
  const openSurveys = surveys.filter((x) => !x.answered);
  const first = me.user.name.split(' ')[0];
  const recs = d.recommendations;
  const L = d.latest;
  const missing = DIMS.filter((k) => !L?.dims[k]);
  view.innerHTML = html`<div class="stack">
    ${me.birthdayToday ? html`<div class="alert ok">🎂<div><b>Selamat ulang tahun, ${first}!</b> Tetap sehat selalu ya! Semoga tahun ini penuh kebahagiaan dan energi positif.</div></div>` : ''}
    <div class="hero hero-compact"><div class="row gap" style="position:relative;z-index:1">
      <div style="flex:1;min-width:220px"><p class="small mb0" style="opacity:.85">${today().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 class="mb0">${greet()}, ${first} 👋</h1><p class="mb0" style="opacity:.92">Semoga harimu menyenangkan. Ini kondisi wellbeing dan program pilihan untukmu.</p></div>
      <button class="mood-chip" data-mood aria-label="Mood check-in hari ini">${weather(me.moodToday || 'BERAWAN', 44)}<span>${me.moodToday ? html`<b>${MOODS[me.moodToday].label}</b><br>${MOODS[me.moodToday].feel}` : html`<b>Mood hari ini?</b><br>Ketuk untuk check-in`}</span></button></div></div>
    ${openSurveys.slice(0, 1).map((x) => html`<a class="alert" href="#/survey/${x.id}" style="text-decoration:none">${icon('chat')}<div><b>Survei singkat untukmu: ${x.title}</b><div class="small">${x.count} pertanyaan · anonim · ±${Math.max(1, Math.round(x.count / 3))} menit. Bantu kami memahami kebutuhanmu.</div></div></a>`)}
    ${d.eligibility.allowed && d.eligibility.mode === 'PERIODIC' ? html`<a class="alert warn" href="#/assessment" style="text-decoration:none">${icon('clipboard')}<div><b>Saatnya cek wellbeing periode ${me.period.label}.</b> Hanya ±3 menit untuk melihat perkembanganmu. <u>Isi sekarang</u></div></a>` : ''}

    <section class="card"><div class="card-head"><div><h2 class="mb0">Kondisi wellbeing-mu</h2>
        <p class="small muted mb0">${L ? html`Berdasarkan assessment ${L.periodLabel}${recs.isPastPeriod ? ' · hasil periode lalu' : ''}. Ketuk pilar untuk melihat rinciannya.` : 'Kamu belum mengisi assessment. Isi dulu supaya kondisimu tampil di sini.'}</p></div>
        ${L ? html`<a class="small bold" href="#/history">Riwayat hasil</a>` : ''}</div>
      <div class="cond-grid">${DIMS.map((k) => L?.dims[k] ? html`<a class="cond" href="#/result/${L.id}/${k}" style="--c:${DIM[k].color};--s:${DIM[k].soft}">
          ${mascot(k, 46)}<div class="cond-body"><b>${DIM[k].happy}</b><div class="cond-score">${Math.round(L.dims[k].score)}<small>/100</small></div>${catBadge(L.dims[k].category)}</div>
          <div class="progress"><i style="width:${L.dims[k].score}%;background:${DIM[k].color}"></i></div><span class="cond-more">${SUPPORT_SHORT[L.dims[k].category]}<span class="hide-sm"> · Lihat rincian</span> ›</span></a>`
        : html`<a class="cond empty-cond" href="#/assessment" style="--c:${DIM[k].color};--s:${DIM[k].soft}">${mascot(k, 46)}<span class="dot-new" aria-hidden="true">!</span>
          <div class="cond-body"><b>${DIM[k].happy}</b><div class="small muted">Belum diisi</div></div><span class="cond-more">Isi assessment ›</span></a>`)}</div>
      ${missing.length === 4 ? html`<a class="btn orange mt" href="#/assessment">${icon('clipboard', 18)} Isi assessment (±3 menit)</a>` : ''}</section>

    <div class="grid g-main">
      <section class="card"><div class="card-head"><h2 class="mb0">✨ Rekomendasi untukmu</h2></div>
        <div class="list">${recs.items.length ? recs.items.map((p) => recCard(p)) : empty('Belum ada rekomendasi.')}</div>
        <div class="row between mt"><p class="xs muted mb0" style="max-width:420px">Rekomendasi hanya mengurutkan. Semua program tetap terbuka untukmu.</p>
          <a class="btn" href="#/explore">${icon('compass', 18)} Jelajahi semua program</a></div></section>
      <section class="card"><div class="card-head"><h3 class="mb0">Agenda terdekat</h3><a class="small bold" href="#/calendar">Kalender</a></div>
        <div class="list">${d.events.slice(0, 3).length ? d.events.slice(0, 3).map((e) => html`<a class="ev-item" href="#/calendar?event=${e.id}" style="color:inherit;text-decoration:none">${evDate(e.start_at)}<div style="min-width:0"><b class="small">${e.title}</b><div class="xs muted">${fmtTime(e.start_at)} · ${e.location}</div>${e.my_status === 'TERDAFTAR' ? html`<span class="badge ok xs">Terdaftar</span>` : ''}</div></a>`) : empty('Belum ada kegiatan.', '📅')}</div></section>
    </div>
  </div>`;
  on(view, 'click', '[data-mood]', () => moodModal());
  // Satu listener saja walau Beranda dibuka berulang kali (sebelumnya menumpuk dan memicu render ganda).
  if (!window.__wbMoodListener) { window.__wbMoodListener = true; window.addEventListener('wb-mood', () => { if (location.hash.startsWith('#/home')) rerender(); }); }
}

const contentCard = (c) => html`<a class="card flat pad-sm" href="#/content/${c.id}" style="color:inherit;text-decoration:none;display:block">
  <div class="row between"><span class="badge" style="background:${DIM[c.dimension].soft};color:${DIM[c.dimension].color}">${DIM[c.dimension].label}</span><span class="leaf">${c.type} · ${c.duration_min} mnt</span></div>
  <h4 class="mt" style="margin-top:8px">${c.viewed ? '✓ ' : ''}${c.title}</h4><p class="small muted mb0">${c.summary}</p></a>`;

// ================= Jelajahi & pilar =================
export async function explore(view, params, query) {
  const progs = await api.get('/api/programs');
  let dim = query.dim || '';
  const draw = () => {
    const list = progs.filter((p) => !dim || p.dimension === dim);
    $('[data-list]', view).innerHTML = html`${DIMS.filter((k) => !dim || k === dim).map((k) => html`<div class="mt"><div class="row gap mb">${mascot(k, 40)}<h3 class="mb0" style="color:${DIM[k].color}">${DIM[k].happy}</h3><a class="small bold" href="#/pillar/${k}?tab=ringkasan">Buka ${DIM[k].happy} →</a></div>
      <div class="grid g-auto">${list.filter((p) => p.dimension === k).map((p) => recCard(p, p.joined ? html`<span class="badge ok xs">Sudah diikuti</span>` : html`<span class="leaf">${KIND_LABEL[p.kind]}</span>`))}</div></div>`)}`;
  };
  view.innerHTML = html`<div class="card"><p class="muted">Semua program wellbeing BRI dalam satu daftar — terbuka untuk seluruh Insan BRILiaN. Pilih aspek untuk menyaring.</p>
    <div class="chips scroll"><button class="chip" aria-pressed="${!dim}" data-dim="">Semua</button>${DIMS.map((k) => html`<button class="chip" aria-pressed="${dim === k}" data-dim="${k}">${DIM[k].happy}</button>`)}</div>
    <div data-list></div></div>`;
  on(view, 'click', '[data-dim]', (e, b) => { dim = b.dataset.dim; $$('[data-dim]', view).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); });
  draw();
}

// Program unggulan (Kertas Kerja Program Inisiatif 2.0) — pintu masuk langsung dari ringkasan pilar.
const FEATURED = {
  PHYSIC: [['#/fit', '🏃', 'FIT Journey', 'Program sesuai tahap kariermu'], ['#/gmcu', '🩺', 'GMCU', 'Riwayat & saran MCU'], ['#/donor', '🩸', 'Donor Darah', 'Pilih jam & kuota'], ['#/wellness-day', '🌿', 'Wellness Day', 'Booth & kupon barcode'], ['#/community?dim=PHYSIC', '🤝', 'BRILiaN Community', 'Komunitas olahraga']],
  SOUL: [['#/soul-profile', '🧭', 'Soul Profile', 'Skrining kondisi psikologis'], ['#/learning/SOUL', '📚', 'Soul Library', '7 topik · video, modul, kuis'], ['#/soul-journey', '🌱', 'Soul Journey', 'Self-care & challenge harian'], ['#/teman-cerita', '💬', 'Teman Cerita', 'Konseling psikolog']],
  SOCIAL: [['#/talks', '🎤', 'BRILiaN Talks Center', 'Agenda, on-demand, challenge'], ['#/sobat', '🏅', 'Si SoBat', 'Poin, badge & peringkat'], ['#/community?dim=SOCIAL', '🎭', 'Komunitas Seni & Sosial', 'Penampilan, lomba, aksi sosial']],
  FINANCIAL: [['#/finance', '🧮', 'Happy Financial Hub', '6 kalkulator & simulasi'], ['#/learning/FINANCIAL', '🎓', 'Financial Learning', '4 journey sesuai tahap karier'], ['#/booking/CFP', '🤝', 'BRIght Future', 'Ngobrol dengan CFP/RFP']],
};
export const featuredHtml = (k) => html`<section class="card fp-card"><div class="card-head"><h3 class="mb0">Program unggulan ${DIM[k].happy}</h3></div>
  <div class="fp-grid">${FEATURED[k].map(([href, e, t, d]) => html`<a class="fp" href="${href}" style="--c:${DIM[k].color};--s:${DIM[k].soft}"><span class="fp-e" aria-hidden="true">${e}</span><b>${t}</b><small>${d}</small></a>`)}</div></section>`;

// Halaman pilar = pusat satu aspek. Tiga tab saja: Ringkasan (kondisi + program unggulan), Program & kegiatan, Konten.
const TABS = [['ringkasan', 'Ringkasan'], ['program', 'Program & kegiatan'], ['konten', 'Konten']];
const HAS_COMM = { PHYSIC: 'Komunitas olahraga', SOCIAL: 'Komunitas seni & sosial' };
const LIBRARY = { SOUL: ['#/learning/SOUL', 'Soul Library', '7 topik · video, modul & kuis'], FINANCIAL: ['#/learning/FINANCIAL', 'Financial Learning', '4 journey sesuai tahap karier + kuis'] };
export async function pillar(view, params, query) {
  const k = params.dim;
  if (!DIM[k]) { location.hash = '#/home'; return; }
  // Tautan lama: tab Kegiatan → Program & kegiatan; tab Komunitas → BRILiaN Community aspek ini.
  if (query.tab === 'komunitas') { location.replace(HAS_COMM[k] ? `#/community?dim=${k}` : `#/pillar/${k}?tab=program`); return; }
  const tab = query.tab === 'kegiatan' ? 'program' : TABS.find(([t]) => t === query.tab) ? query.tab : 'ringkasan';
  document.getElementById('page-title').textContent = DIM[k].happy;
  const head = html`<div class="pillar-head" style="--c:${DIM[k].color};--s:${DIM[k].soft}">${mascot(k, 64, 'bounce')}<div><h1 class="mb0" style="color:${DIM[k].color}">${DIM[k].happy}</h1><p class="mb0 muted">${DIM[k].tag}</p></div></div>
    <nav class="tabs tabs-fill" aria-label="Bagian ${DIM[k].happy}">${TABS.map(([t, l]) => html`<a class="tab ${t === tab ? 'active' : ''}" href="#/pillar/${k}?tab=${t}" aria-current="${t === tab ? 'page' : 'false'}">${l}</a>`)}</nav>`;
  const range = `from=${ymd(today())}&to=${ymd(new Date(+today() + 60 * 864e5))}`;
  const evRow = (e) => html`<a class="ev-item" href="#/calendar?event=${e.id}" style="color:inherit;text-decoration:none">${evDate(e.start_at)}<div style="min-width:0;flex:1"><b class="small">${e.emoji || ''} ${e.title}</b><div class="xs muted">${fmtTime(e.start_at)} · ${e.location}</div></div>${e.my_status && e.my_status !== 'BATAL' ? html`<span class="badge ok xs">${statusLabel(e.my_status)}</span>` : html`<span class="badge xs">Lihat & daftar</span>`}</a>`;
  let body;
  if (tab === 'ringkasan') {
    const [detail, progs] = await Promise.all([api.get(`/api/results/latest/dimension/${k}`).catch(() => null), api.get(`/api/programs?dim=${k}`)]);
    const recs = detail?.recommendations?.length ? detail.recommendations : progs.slice(0, 3);
    const weak = detail ? detail.indicators.filter((i) => i.status === 'PERHATIAN') : [];
    body = html`${featuredHtml(k)}<div class="grid g-main">
      <section class="card"><h3>Kondisimu di aspek ini</h3>
        ${detail ? html`<div class="row gap nowrap"><div class="score-ring" style="--v:${detail.score};--c:${DIM[k].color}"><span>${Math.round(detail.score)}</span></div>
            <div><div class="row">${catBadge(detail.category)}<span class="xs muted">${detail.periodLabel}</span></div>
            <p class="small mb0" style="margin-top:6px">${weak.length ? html`Yang paling perlu perhatian: <b>${weak.slice(0, 2).map((w) => w.indicator).join(', ')}</b>.` : 'Tidak ada indikator yang perlu perhatian khusus. Pertahankan!'}</p></div></div>
            <a class="btn sm mt" href="#/result/${detail.id}/${k}">Lihat rincian indikator</a>`
          : html`<div class="alert warn">${icon('clipboard')}<div>Aspek ini belum dinilai. <a href="#/assessment"><b>Isi assessment</b></a> untuk melihat kondisimu.</div></div>`}</section>
      <section class="card"><h3>Disarankan untukmu</h3><div class="list">${recs.map((p) => recCard(p))}</div>
        <a class="small bold mt" style="display:inline-block" href="#/pillar/${k}?tab=program">Lihat semua program & kegiatan →</a></section></div>`;
  } else if (tab === 'program') {
    const [progs, events] = await Promise.all([api.get(`/api/programs?dim=${k}`), api.get(`/api/events?${range}`)]);
    const evs = events.filter((e) => e.dimension === k);
    body = html`<div class="grid g-main"><section class="card"><h3>Program & layanan (${progs.length})</h3><p class="small muted">Semua program terbuka untuk seluruh Insan BRILiaN.</p>
        <div class="list">${progs.map((p) => recCard(p, p.joined ? html`<span class="badge ok xs">Sudah diikuti</span>` : html`<span class="leaf">${KIND_LABEL[p.kind] || 'Program'}</span>`))}</div></section>
      <aside class="stack"><section class="card"><div class="card-head"><h3 class="mb0">Kegiatan 60 hari ke depan</h3><a class="small bold" href="#/calendar">Kalender</a></div>
          <div class="list">${evs.length ? evs.slice(0, 12).map(evRow) : empty('Belum ada kegiatan dalam 60 hari ke depan.', '📅')}</div></section>
        ${HAS_COMM[k] ? html`<a class="rec" href="#/community?dim=${k}"><div class="rec-ico" style="background:${DIM[k].soft};color:${DIM[k].color}">${icon('users', 20)}</div><div class="grow"><b class="small">${HAS_COMM[k]}</b><div class="xs muted">Gabung, ikuti kegiatan & sparing/penampilan</div></div>${icon('right', 18)}</a>` : ''}</aside></div>`;
  } else {
    const contents = await api.get(`/api/contents?dim=${k}`);
    const lib = LIBRARY[k];
    body = html`${lib ? html`<a class="rec" href="${lib[0]}"><div class="rec-ico" style="background:${DIM[k].soft};color:${DIM[k].color}">${icon('book', 20)}</div><div class="grow"><b class="small">${lib[1]}</b><div class="xs muted">${lib[2]}</div></div>${icon('right', 18)}</a>` : ''}
      <section class="card"><div class="grid g3">${contents.map(contentCard)}</div>${contents.length ? '' : empty('Belum ada konten.')}</section>`;
  }
  view.innerHTML = html`<div class="stack">${head}${body}</div>`;
}

export async function program(view, params) {
  const p = await api.get(`/api/programs/${params.code}`);
  document.getElementById('page-title').textContent = p.name;
  // Halaman disusun dari blok (Program Builder) — program baru tidak memerlukan kode tambahan.
  view.innerHTML = html`<div class="stack" style="max-width:900px">
    <div class="card" style="background:${DIM[p.dimension].soft};border:0"><div class="row gap nowrap">${mascot(p.dimension, 80)}<div><span class="leaf">${KIND_LABEL[p.kind] || 'Program'} · ${DIM[p.dimension].happy}</span><h1 class="mt" style="margin-top:6px">${p.name}</h1><p class="mb0">${p.description}</p>${p.provider ? html`<p class="xs muted mb0">Penyelenggara: ${p.provider}</p>` : ''}${p.end_date ? html`<p class="xs muted mb0">Berlangsung s.d. ${fmtDate(p.end_date)}</p>` : ''}</div></div></div>
    ${renderBlocks(p, blocksOf(p), { events: p.events, contents: p.contents, communities: p.communities, joined: p.joined })}</div>`;
  on(view, 'click', '[data-join]', async () => { await api.post(`/api/programs/${p.code}/join`); toast('Tercatat di profil partisipasimu ✅', 'success'); rerender(); });
  on(view, 'click', '[data-reg]', async (e, b) => { try { await api.post(`/api/events/${b.dataset.reg}/register`); toast('Pendaftaran berhasil. Pengingat H-1 akan dikirim.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'click', '[data-join-comm]', (e, b) => joinCommunityFlow(b.dataset.joinComm));
}

// ================= Challenge =================
export async function challenge(view, params) {
  const c = await api.get(`/api/challenges/${params.code}`);
  document.getElementById('page-title').textContent = c.program.name;
  view.innerHTML = html`<div class="stack">
    <div class="card" style="background:${DIM[c.program.dimension].soft};border:0"><div class="row gap nowrap">${icon('trophy', 48)}<div><h2 class="mb0">${c.program.name}</h2><p class="mb0">${c.program.description}</p></div></div></div>
    <div class="grid g4">${[['Poin 30 hari', fmtNum(c.total.points)], ['Menit aktif', fmtNum(c.total.minutes)], ['Kalori terbakar', fmtNum(c.total.kcal) + ' kkal'], ['Jarak', fmtNum(c.total.km, 1) + ' km']].map(([l, v]) => html`<div class="card stat"><div class="v">${v}</div><div class="l">${l}</div></div>`)}</div>
    <div class="grid g-main">
      <div class="card"><h3>Catat aktivitas</h3>
        <form class="grid g2" data-log><label class="field"><span>Tanggal</span><input type="date" name="date" value="${ymd(today())}" max="${ymd(today())}" required></label>
          <label class="field"><span>Jenis aktivitas</span><select name="activity">${['Lari', 'Jalan cepat', 'Bersepeda', 'Senam', 'Yoga', 'Badminton', 'Renang', 'Gym', 'Lainnya'].map((a) => html`<option>${a}</option>`)}</select></label>
          <label class="field"><span>Durasi (menit)</span><input type="number" name="minutes" min="1" max="600" required></label>
          <label class="field"><span>Jarak (km, opsional)</span><input type="number" name="km" min="0" step="0.1"></label>
          <label class="field"><span>Kalori (kkal, opsional)</span><input type="number" name="kcal" min="0"><span class="hint">Kosongkan untuk estimasi otomatis (±6 kkal/menit).</span></label>
          <div style="align-self:end;margin-bottom:12px"><button class="btn primary block">${c.joined ? 'Simpan aktivitas' : 'Gabung & simpan aktivitas'}</button></div></form>
        <h4 class="mt">Riwayat aktivitasku</h4>
        ${c.mine.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Aktivitas</th><th class="num">Menit</th><th class="num">km</th><th class="num">kkal</th></tr></thead><tbody>${c.mine.map((l) => html`<tr><td>${fmtDate(l.date)}</td><td>${l.activity}</td><td class="num">${l.minutes}</td><td class="num">${l.km || '-'}</td><td class="num">${l.kcal}</td></tr>`)}</tbody></table></div>` : empty('Belum ada aktivitas. Yuk mulai hari ini!', '🏃')}
      </div>
      <div class="stack"><div class="card"><h3>🏆 Papan peringkat (30 hari)</h3><p class="xs muted">Poin = 60% kalori + 40% waktu aktif. Nama bisa disembunyikan di Profil › Tampilan.</p>
        <table class="tbl"><tbody>${c.board.map((b) => html`<tr class="lb-row ${b.me ? 'me' : ''}"><td style="width:30px"><b>${b.rank <= 3 ? ['🥇', '🥈', '🥉'][b.rank - 1] : b.rank}</b></td><td>${b.name}<div class="xs muted">${b.unit}</div></td><td class="num"><b>${fmtNum(b.points)}</b></td></tr>`)}</tbody></table></div>
        <div class="card" style="background:var(--bri-700);color:#fff"><h3 style="color:#fff">Bersama Insan BRILiaN</h3><p class="small mb0">${fmtNum(c.community.people)} peserta · ${fmtNum(c.community.minutes)} menit · ${fmtNum(c.community.kcal)} kkal · ${fmtNum(c.community.km, 1)} km dalam 30 hari terakhir.</p></div></div>
    </div></div>`;
  $('[data-log]', view).addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api.post(`/api/challenges/${params.code}/log`, formData(e.target)); toast('Aktivitas tercatat! 💪', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
  });
}

// ================= Booking =================
export async function booking(view, params) {
  const d = await api.get(`/api/booking/${params.type}`);
  document.getElementById('page-title').textContent = d.label;
  const privacy = { HSC: 'Sesi konseling bersifat rahasia. Konselor tidak membagikan isi sesi kepada atasan maupun pihak lain.', CFP: 'Konsultasi bersifat rahasia dan tidak terkait penilaian kinerja.', KESEHATAN: 'Data medis dikelola oleh BRIMEDIKA sesuai standar kerahasiaan medis.', RHCBP: 'RHCBP tidak menerima skor assessment-mu, hanya apa yang kamu ceritakan sendiri.' }[params.type];
  view.innerHTML = html`<div class="stack">
    <div class="alert">${icon('lock')}<div>${privacy}</div></div>
    ${d.providers.length ? d.providers.map((p) => {
      const byDay = {}; p.slots.forEach((s) => (byDay[ymd(s.start_at)] ||= []).push(s));
      return html`<div class="card"><div class="row gap nowrap mb"><div class="avatar lg">${initials(p.name)}</div><div><h3 class="mb0">${p.name}</h3><p class="small muted mb0">${p.position || ''}${p.ro_name ? ' · ' + p.ro_name : ''}</p></div></div>
        ${Object.keys(byDay).length ? Object.entries(byDay).slice(0, 8).map(([day, slots]) => html`<div class="row gap" style="margin-bottom:8px"><b class="small" style="width:130px">${fmtDate(day, { weekday: 'short', day: 'numeric', month: 'short' })}</b>
          <div class="chips">${slots.map((s) => html`<button class="chip" data-slot="${s.id}" data-at="${s.start_at}" data-mode="${s.mode}" data-p="${p.name}">${fmtTime(s.start_at)} · ${s.mode === 'CHAT' ? '💬' : s.mode === 'ONLINE' ? '💻' : '🏢'}</button>`)}</div></div>`) : html`<p class="small muted">Belum ada jadwal tersedia.</p>`}</div>`;
    }) : html`<div class="card">${empty('Belum ada penyedia layanan untuk jenis ini.')}</div>`}
    <p class="xs muted">💻 Online (video) · 🏢 Tatap muka · 💬 Chat</p></div>`;
  on(view, 'click', '[data-slot]', (e, b) => {
    modal(html`<h2>Konfirmasi booking</h2><dl class="kv"><dt>Layanan</dt><dd>${d.label}</dd><dt>Dengan</dt><dd>${b.dataset.p}</dd><dt>Waktu</dt><dd>${fmtDateTime(b.dataset.at)}</dd><dt>Mode</dt><dd>${MODE_LABEL[b.dataset.mode] || b.dataset.mode}</dd></dl>
      <form class="mt"><label class="field"><span>Topik singkat (opsional)</span><input name="topic" maxlength="120" placeholder="mis. beban kerja, rencana keuangan keluarga"></label>
      <label class="field"><span>Catatan untuk penyedia layanan (opsional, terenkripsi)</span><textarea name="notes" rows="3" maxlength="1000"></textarea></label>
      <button class="btn primary block">Konfirmasi booking</button></form>`, { label: 'Konfirmasi booking', onMount: (m, close) => {
      $('form', m).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try { await api.post('/api/bookings', { type: params.type, slotId: Number(b.dataset.slot), ...formData(ev.target) }); close(); toast('Booking berhasil ✅ — lihat di menu "Booking & kegiatan saya".', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); }
      });
    } });
  });
}

export async function myBookings(view) {
  const [bks, evs] = await Promise.all([api.get('/api/my/bookings'), api.get(`/api/events?from=${ymd(new Date(+today() - 30 * 864e5))}&to=${ymd(new Date(+today() + 90 * 864e5))}&mine=1`)]);
  const mine = evs.filter((e) => e.my_status && e.my_status !== 'BATAL');
  view.innerHTML = html`<div class="grid g2">
    <div class="card"><h3>Booking layanan</h3>${bks.length ? html`<div class="list">${bks.map((b) => html`<div class="ev-item">${evDate(b.start_at)}<div style="flex:1;min-width:0"><b>${b.label}</b><div class="small muted">${fmtTime(b.start_at)} · ${MODE_LABEL[b.mode] || b.mode} · ${b.provider}</div>${b.topic ? html`<div class="xs muted">${b.topic}</div>` : ''}</div>
      <div class="stack" style="text-align:right"><span class="badge ${b.status === 'DIJADWALKAN' ? '' : b.status === 'SELESAI' ? 'ok' : 'gray'}">${statusLabel(b.status)}</span>${b.status === 'DIJADWALKAN' && new Date(b.start_at) > today() ? html`<button class="link-btn small" data-cancel="${b.id}">Batalkan</button>` : ''}</div></div>`)}</div>` : empty('Belum ada booking.', '🗓️')}
      <div class="row gap mt"><a class="btn sm" href="#/booking/HSC">Konseling HSC</a><a class="btn sm" href="#/booking/CFP">Konsultasi CFP</a><a class="btn sm" href="#/booking/KESEHATAN">Dokter BRIMEDIKA</a><a class="btn sm" href="#/booking/RHCBP">RHCBP</a></div></div>
    <div class="card"><h3>Kegiatan yang saya ikuti</h3>${mine.length ? html`<div class="list">${mine.map((e) => html`<a class="ev-item" href="#/calendar?event=${e.id}" style="color:inherit;text-decoration:none">${evDate(e.start_at)}<div><b class="small">${e.title}</b><div class="xs muted">${fmtTime(e.start_at)} · ${e.location}</div><span class="badge ${e.my_status === 'HADIR' ? 'ok' : ''} xs">${statusLabel(e.my_status)}</span></div></a>`)}</div>` : empty('Belum ada kegiatan yang diikuti.', '📅')}</div></div>`;
  on(view, 'click', '[data-cancel]', async (e, b) => { if (await confirmBox('Batalkan booking ini?', { danger: true, ok: 'Batalkan booking' })) { await api.post(`/api/bookings/${b.dataset.cancel}/cancel`); toast('Booking dibatalkan.'); rerender(); } });
}

// ================= Konten =================
export async function contents(view, params, query) {
  const list = await api.get('/api/contents?' + new URLSearchParams(query));
  const f = { dim: query.dim || '', type: '' };
  view.innerHTML = html`<div class="card">
    ${query.series ? html`<p><span class="badge">Seri: ${query.series}</span> <a class="small" href="#/content">Hapus filter</a></p>` : ''}
    ${query.stage ? html`<p><span class="badge">Tahap: ${{ EARLY: 'Early Career', MID: 'Mid Career', PRE: 'Pre-retirement' }[query.stage]}</span> <a class="small" href="#/content">Hapus filter</a></p>` : ''}
    <div class="row gap mb"><input type="search" placeholder="Cari artikel, video, podcast…" data-q style="max-width:340px" aria-label="Cari konten">
      <div class="chips scroll">${['', ...DIMS].map((k) => html`<button class="chip" data-dim="${k}" aria-pressed="${f.dim === k}">${k ? DIM[k].label : 'Semua'}</button>`)}</div>
      <div class="chips scroll">${['', 'ARTIKEL', 'VIDEO', 'AUDIO', 'PODCAST'].map((t) => html`<button class="chip" data-type="${t}" aria-pressed="${!t}">${t || 'Semua format'}</button>`)}</div></div>
    <div class="grid g3" data-list></div></div>`;
  const draw = () => {
    const q = $('[data-q]', view).value.toLowerCase();
    const rows = list.filter((c) => (!f.dim || c.dimension === f.dim) && (!f.type || c.type === f.type) && (!q || (c.title + c.summary).toLowerCase().includes(q)));
    $('[data-list]', view).innerHTML = rows.length ? html`${rows.map(contentCard)}` : empty('Konten tidak ditemukan.');
  };
  on(view, 'click', '[data-dim]', (e, b) => { f.dim = b.dataset.dim; $$('[data-dim]', view).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); });
  on(view, 'click', '[data-type]', (e, b) => { f.type = b.dataset.type; $$('[data-type]', view).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); });
  $('[data-q]', view).addEventListener('input', draw);
  draw();
}
export async function contentDetail(view, params) {
  const c = await api.get(`/api/contents/${params.id}`);
  view.innerHTML = html`<article class="card" style="max-width:820px">
    <div class="row"><span class="badge" style="background:${DIM[c.dimension].soft};color:${DIM[c.dimension].color}">${DIM[c.dimension].happy}</span><span class="leaf">${c.type} · ${c.duration_min} menit</span>${c.series ? html`<span class="leaf">${c.series}</span>` : ''}</div>
    <h1 class="mt">${c.title}</h1><p class="muted small">${fmtDate(c.published_at, { dateStyle: 'long' })}</p>
    <div data-meta></div>
    ${c.type !== 'ARTIKEL' ? html`<div class="video-ph mb" data-player><div class="center">${icon('play', 48)}<p class="small mb0">Pemutar ${c.type.toLowerCase()} (prototipe — media dari BRILiaN TV/CMS)</p></div></div>` : ''}
    <div data-points></div>
    <div class="article-body">${c.body}</div>
    <div data-quizbox></div>
    <div class="row gap mt"><a class="btn ghost" href="#/content?dim=${c.dimension}">Konten ${DIM[c.dimension].label} lainnya</a></div></article>`;
  const meta = await api.get(`/api/contents/${c.id}/meta`).catch(() => null);
  if (meta) contentExtras(view, c, meta);
}

// Bookmark, poin penting, pemutar tersimulasi (posisi terakhir tersimpan + poin tonton Talks), progres baca & kuis.
function contentExtras(view, c, meta) {
  const dur = Math.max(60, (c.duration_min || 1) * 60);
  const fmtS = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
  let bm = meta.bookmarked, pos = Math.min(meta.progress?.pos_sec || 0, dur), done = (meta.progress?.pct || 0) >= 80;
  const paintMeta = () => { $('[data-meta]', view).innerHTML = String(html`<div class="row gap wrap mb"><button class="btn sm ${bm ? 'primary' : 'ghost'}" data-bm aria-pressed="${String(bm)}">🔖 ${bm ? 'Tersimpan' : 'Simpan'}</button>
    ${meta.progress ? html`<span class="badge ${done ? 'ok' : ''} xs">${done ? '✓ Selesai' : `Progres ${meta.progress.pct}%`}</span>` : ''}${meta.talks && meta.watch_points ? html`<span class="leaf">🏅 +${meta.watch_points} poin Si SoBat bila ditonton ≥ 80%</span>` : ''}</div>`); };
  paintMeta();
  on(view, 'click', '[data-bm]', async () => { try { bm = (await api.post(`/api/contents/${c.id}/bookmark`, { on: !bm })).bookmarked; paintMeta(); toast(bm ? 'Disimpan ke daftar bacaanmu.' : 'Dihapus dari simpanan.'); } catch (ex) { toast(ex.message, 'error'); } });
  if (meta.points?.length) $('[data-points]', view).innerHTML = String(html`<div class="keypoints"><b class="small">Poin penting</b><ul>${meta.points.map((x) => html`<li>${x}</li>`)}</ul></div>`);
  const save = async (pct) => { try { const r = await api.post(`/api/contents/${c.id}/progress`, { pct, pos_sec: Math.round(pos) }); if (r.points) toast(`+${r.points} poin Si SoBat — terima kasih sudah menonton!`, 'success'); else if (r.note && pct >= 80) toast(r.note); return r; } catch { return null; } };
  const box = $('[data-player]', view);
  if (box) {
    let timer = null, lastSave = 0;
    const speed = Math.max(1, Number(meta.demo_speed) || 1);
    const paint = () => { box.innerHTML = String(html`<div class="sim-player"><button class="sim-play" data-pp aria-label="${timer ? 'Jeda' : 'Putar'}">${timer ? '❚❚' : icon('play', 30)}</button>
      <div class="grow"><div class="sim-bar"><i style="width:${(pos / dur) * 100}%"></i></div><div class="row between xs"><span>${fmtS(pos)} / ${fmtS(dur)}</span><span class="muted">${pos > 0 && !timer ? 'Lanjutkan dari posisi terakhir' : `Prototipe · diputar ${speed}× lebih cepat`}</span></div></div></div>`); };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; save(Math.round((pos / dur) * 100)); } };
    const tick = () => {
      pos = Math.min(dur, pos + speed);
      const pct = Math.round((pos / dur) * 100);
      if (pos >= dur) { clearInterval(timer); timer = null; done = true; save(100).then(() => { meta.progress = { pct: 100 }; paintMeta(); }); }
      else if (Date.now() - lastSave > 5000) { lastSave = Date.now(); save(pct); }
      if (!box.isConnected) { clearInterval(timer); timer = null; return; }
      paint();
    };
    paint();
    on(box, 'click', '[data-pp]', () => { if (timer) stop(); else { if (pos >= dur) pos = 0; lastSave = Date.now(); if (!meta.progress) save(0); timer = setInterval(tick, 1000); } paint(); });
    window.addEventListener('hashchange', () => { if (timer) stop(); }, { once: true });
  } else if (!done) {
    // Artikel: tercatat selesai dibaca saat pembaca mencapai akhir tulisan.
    const end = $('[data-quizbox]', view);
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); done = true; save(100).then(() => { meta.progress = { pct: 100 }; paintMeta(); }); } });
    setTimeout(() => { if (end.isConnected) io.observe(end); }, 1500);
  }
  if (meta.quiz) {
    const q = meta.quiz;
    $('[data-quizbox]', view).innerHTML = String(html`<div class="quiz-cta mt"><div class="grow"><b>${q.title}</b><div class="xs muted">${q.questions} soal${q.attempts ? ` · terbaik ${q.best}%` : ''}</div></div><button class="btn primary sm" data-quiz="${q.code}">${q.attempts ? 'Ulangi kuis' : 'Kerjakan kuis'}</button></div>`);
    on(view, 'click', '[data-quiz]', async (e, b) => (await import('./soul.js')).openQuiz(b.dataset.quiz, () => rerender()));
  } else $('[data-quizbox]', view).innerHTML = '<span aria-hidden="true"></span>';
}

// ================= Komunitas =================
// Label platform tautan komunitas (validasi host dilakukan di server; di sini tetap lewat safeHref).
const PLAT = { WHATSAPP: 'WhatsApp', TELEGRAM: 'Telegram', DISCORD: 'Discord', INSTAGRAM: 'Instagram', TIKTOK: 'TikTok', YOUTUBE: 'YouTube', LINKEDIN: 'LinkedIn', FACEBOOK: 'Facebook', X: 'X', STRAVA: 'Strava', WEBSITE: 'Situs web' };
const extLink = (l, cls, label) => html`<a class="${cls}" href="${safeHref(l.url, '#/community')}" target="_blank" rel="noopener noreferrer">${label}${icon('right', 12)}</a>`;
const socialsHtml = (c) => (c.socials?.length ? html`<div class="soc-row">${c.socials.map((x) => extLink(x, `soc-chip p-${x.type.toLowerCase()}`, PLAT[x.type] || x.type))}</div>` : '');
const groupHtml = (c, sm = true) => (!c.group ? '' : c.group.locked
  ? html`<span class="xs muted">${icon('lock', 12)} Grup ${PLAT[c.group.type]} terbuka setelah bergabung</span>`
  : extLink(c.group, `btn ${sm ? 'sm' : ''} grp-btn p-${c.group.type.toLowerCase()}`, html`Gabung grup ${PLAT[c.group.type]} `));
const nextEv = (c) => (c.next_event ? html`<span class="xs">📅 ${fmtDate(c.next_event, { day: 'numeric', month: 'short' })}</span>` : '');

/** Alur gabung komunitas: formulir pendaftaran → persetujuan Humas (lihat pages/community.js). */
export async function joinCommunityFlow(id) { return (await import('./community.js')).joinFlow(id); }

export async function communities(view, params, query = {}) {
  const list = await api.get('/api/communities');
  const joined = list.filter((c) => c.joined);
  let tab = query.tab === 'jelajahi' || !joined.length ? 'jelajahi' : 'saya';
  let dim = '', find = '';
  const card = (c) => html`<article class="comm-card">
    <div class="row gap"><div class="rec-ico" style="background:${DIM[c.dimension].soft};font-size:1.5rem">${c.emoji}</div>
      <div class="grow" style="min-width:0"><b>${c.name}</b><div class="xs muted">${DIM[c.dimension].happy} · ${c.members} anggota</div></div>${c.joined ? html`<span class="badge ok xs">Bergabung</span>` : ''}</div>
    <p class="small clamp2 mb0">${c.joined && c.last_message ? html`<span class="muted">💬</span> ${c.last_message}` : c.description}</p>
    ${c.schedule || c.next_event ? html`<div class="row gap wrap xs muted">${c.schedule ? html`<span>🗓️ ${c.schedule}</span>` : ''}${nextEv(c)}</div>` : ''}
    ${socialsHtml(c)}
    <div class="row gap wrap comm-acts">${c.joined ? html`<a class="btn sm primary" href="#/community/${c.id}">${icon('chat', 14)} Buka chat</a>${groupHtml(c)}` : html`<button class="btn sm primary" data-joinc="${c.id}">Gabung</button>${groupHtml(c)}`}</div></article>`;
  const paint = () => {
    const src = tab === 'saya' ? joined : list.filter((c) => (!dim || c.dimension === dim) && (!find || `${c.name} ${c.description} ${c.category}`.toLowerCase().includes(find)));
    $('[data-list]', view).innerHTML = String(src.length ? html`<div class="comm-grid">${src.map(card)}</div>` : empty(tab === 'saya' ? 'Belum bergabung dengan komunitas mana pun. Yuk jelajahi!' : 'Tidak ada komunitas yang cocok.', '🤝'));
    $$('[data-ctab]', view).forEach((b) => b.classList.toggle('on', b.dataset.ctab === tab));
    $('[data-filters]', view).hidden = tab !== 'jelajahi';
  };
  view.innerHTML = html`<div class="stack">
    <div class="card"><div class="card-head"><div><h2 class="mb0">Komunitas BRILiaN 🤝</h2><p class="small muted mb0">Temukan teman satu hobi — ngobrol di aplikasi, gabung grup, dan ikuti kegiatannya.</p></div>
      <div class="seg-mini"><button type="button" data-ctab="saya">Komunitasku (${joined.length})</button><button type="button" data-ctab="jelajahi">Jelajahi (${list.length})</button></div></div>
      <div class="row gap wrap mt" data-filters><input type="search" data-find placeholder="Cari komunitas (lari, yoga, investasi…)" aria-label="Cari komunitas" style="flex:1;min-width:200px">
        <div class="chips scroll">${[['', 'Semua'], ...DIMS.map((d) => [d, DIM[d].happy.replace('Happy ', '')])].map(([k, l]) => html`<button type="button" class="chip" data-cdim="${k}" aria-pressed="${k === ''}">${l}</button>`)}</div></div></div>
    <div data-list></div>
    <p class="xs muted center">${icon('shield', 12)} Grup WhatsApp/Telegram & media sosial berada di luar aplikasi. Kebijakan media sosial BRI tetap berlaku.</p></div>`;
  paint();
  on(view, 'click', '[data-ctab]', (e, b) => { tab = b.dataset.ctab; paint(); });
  on(view, 'click', '[data-cdim]', (e, b) => { dim = b.dataset.cdim; $$('[data-cdim]', view).forEach((x) => x.setAttribute('aria-pressed', x === b)); paint(); });
  on(view, 'input', '[data-find]', (e, b) => { find = b.value.trim().toLowerCase(); paint(); });
  on(view, 'click', '[data-joinc]', (e, b) => joinCommunityFlow(b.dataset.joinc));
}
export async function communityChat(view, params) {
  let d;
  try { d = await api.get(`/api/communities/${params.id}/messages`); }
  catch (ex) { if (ex.status !== 403) throw ex; toast(ex.message); location.replace(`#/community/${params.id}`); return; } // belum bergabung → halaman profil komunitas
  document.getElementById('page-title').textContent = `${d.community.emoji} ${d.community.name}`;
  let last = d.messages.at(-1)?.id || 0;
  const msgHtml = (m) => html`<div class="msg ${m.mine || m.user_id === state.me.user.id ? 'mine' : ''}"><div class="who">${m.name}${m.unit ? ' · ' + m.unit : ''}</div>${m.body}<time>${relTime(m.created_at)}</time></div>`;
  view.innerHTML = html`<div class="grid g-main"><div class="card chat"><div class="chat-msgs" data-msgs aria-live="polite">${d.messages.length ? d.messages.map(msgHtml) : empty('Belum ada pesan. Sapa anggota lain!', '👋')}</div>
      <form class="chat-form"><input name="body" placeholder="Tulis pesan…" maxlength="1000" autocomplete="off" aria-label="Pesan"><button class="btn primary">Kirim</button></form></div>
    <div class="stack"><div class="card"><p class="small">${d.community.description}</p>
        <dl class="kv small">${d.community.members ? html`<dt>Anggota</dt><dd>${d.community.members}</dd>` : ''}${d.community.schedule ? html`<dt>Rutin</dt><dd>${d.community.schedule}</dd>` : ''}${d.community.pic ? html`<dt>PIC</dt><dd>${d.community.pic}</dd>` : ''}</dl>
        ${d.community.group ? html`<div class="mt">${groupHtml(d.community, false)}<div class="xs muted mt-xs">Nomor HP-mu akan terlihat oleh anggota grup.</div></div>` : ''}
        ${d.community.socials?.length ? html`<div class="mt"><b class="xs muted">Media sosial</b>${socialsHtml(d.community)}</div>` : ''}
        <details class="mt"><summary class="small bold" style="cursor:pointer">Aturan main</summary><ul class="small rules-list">${d.community.rules.split('\n').filter(Boolean).map((r) => html`<li>${r}</li>`)}</ul></details>
        <div class="row gap wrap mt"><a class="btn sm" href="#/community/${params.id}">${icon('users', 14)} Profil & timeline</a><button class="btn sm ghost" data-leave>Keluar dari komunitas</button></div></div>
      <div class="card"><h3>Kegiatan komunitas</h3>${d.events.length ? d.events.map((e) => html`<a class="ev-item mb" href="#/calendar?event=${e.id}" style="color:inherit;text-decoration:none;margin-bottom:8px">${evDate(e.start_at)}<div><b class="small">${e.title}</b><div class="xs muted">${fmtTime(e.start_at)} · ${e.location}</div></div></a>`) : html`<p class="small muted">Belum ada kegiatan terjadwal.</p>`}
        <p class="xs muted mb0">Pengingat H-1 otomatis dikirim untuk kegiatan komunitas yang kamu ikuti.</p></div>
      <div class="alert xs">${icon('shield', 16)}<div>Jaga etika berkomunikasi. Jangan membagikan data pribadi, data nasabah, atau informasi rahasia bank.</div></div></div></div>`;
  const box = $('[data-msgs]', view); box.scrollTop = box.scrollHeight;
  const add = (m) => { if (m.id <= last) return; last = m.id; if (box.querySelector('.empty')) box.innerHTML = ''; box.insertAdjacentHTML('beforeend', String(msgHtml(m))); box.scrollTop = box.scrollHeight; };
  const onChat = (e) => { if (e.detail.community_id === Number(params.id)) add(e.detail); };
  // Koneksi sempat putus / aplikasi di latar belakang: ambil pesan yang terlewat.
  const onResync = async () => { try { (await api.get(`/api/communities/${params.id}/messages?after=${last}`)).messages.forEach(add); } catch { /* dicoba lagi saat tersambung berikutnya */ } };
  window.addEventListener('wb-chat', onChat); window.addEventListener('wb-resync', onResync);
  window.addEventListener('hashchange', () => { window.removeEventListener('wb-chat', onChat); window.removeEventListener('wb-resync', onResync); }, { once: true });
  $('form', view).addEventListener('submit', async (e) => {
    e.preventDefault(); const input = e.target.body; const body = input.value.trim(); if (!body) return;
    input.value = '';
    try { add(await api.post(`/api/communities/${params.id}/messages`, { body })); } catch (ex) { toast(ex.message, 'error'); input.value = body; }
  });
  on(view, 'click', '[data-leave]', async () => { if (await confirmBox('Keluar dari komunitas ini?')) { await api.post(`/api/communities/${params.id}/leave`); location.hash = '#/community'; } });
}

// ================= Kalender =================
export async function calendar(view, params, query) {
  let cur = new Date(today().getFullYear(), today().getMonth(), 1);
  let filter = query.program ? 'program' : 'all';
  let sel = ymd(today());
  // Memuat seluruh 42 hari yang tampil (termasuk tanggal abu-abu bulan sebelah) agar harinya tidak terlihat kosong padahal ada kegiatan.
  const gridStart = () => new Date(cur.getFullYear(), cur.getMonth(), 1 - ((cur.getDay() + 6) % 7));
  const load = async () => { const s = gridStart(); return api.get(`/api/events?from=${ymd(s)}&to=${ymd(new Date(s.getFullYear(), s.getMonth(), s.getDate() + 42))}`); };
  let events = await load();
  const draw = () => {
    const list = events.filter((e) => filter === 'all' || (filter === 'mine' && (e.my_status && e.my_status !== 'BATAL' || e.my_comm)) || (filter === 'program' && e.program_code === query.program) || e.dimension === filter);
    const start = gridStart();
    const days = [...Array(42)].map((_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    const byDay = {}; list.forEach((e) => (byDay[ymd(e.start_at)] ||= []).push(e));
    const dayList = byDay[sel] || [];
    $('[data-cal]', view).innerHTML = html`<div class="card-head"><button class="icon-btn" data-m="-1" aria-label="Bulan sebelumnya">${icon('back')}</button>
        <h2 class="mb0">${cur.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</h2><button class="icon-btn" data-m="1" aria-label="Bulan berikutnya">${icon('right')}</button></div>
      <div class="cal">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => html`<div class="dow">${d}</div>`)}
      ${days.map((d) => { const k = ymd(d); const evs = byDay[k] || []; return html`<button class="day ${d.getMonth() !== cur.getMonth() ? 'out' : ''} ${k === ymd(today()) ? 'today' : ''} ${k === sel ? 'sel' : ''}" data-day="${k}" aria-label="${fmtDate(d, { dateStyle: 'full' })}, ${evs.length} kegiatan">
        <b>${d.getDate()}</b>${evs.slice(0, 3).map((e) => html`<span class="ev" style="background:${DIM[e.dimension]?.soft || '#eee'};color:${DIM[e.dimension]?.color || '#333'}">${e.emoji || ''}${e.title}</span>`)}${evs.length > 3 ? html`<span class="xs muted">+${evs.length - 3}</span>` : ''}</button>`; })}</div>`;
    $('[data-day-list]', view).innerHTML = html`<h3>${fmtDate(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>${dayList.length ? html`<div class="list">${dayList.map((e) => html`<button class="ev-item" data-ev="${e.id}" style="width:100%;text-align:left;font:inherit;cursor:pointer">${evDate(e.start_at)}<div style="min-width:0"><b class="small">${e.emoji || ''} ${e.title}</b><div class="xs muted">${fmtTime(e.start_at)} · ${e.location}</div>${e.target_label && !e.target_label.startsWith('Seluruh pegawai') ? html`<div class="xs" style="color:var(--bri-700)">Untuk: ${e.target_label}</div>` : ''}
      ${e.my_status && e.my_status !== 'BATAL' ? html`<span class="badge ok xs">${statusLabel(e.my_status)}</span>` : ''}${e.ro_name ? html` <span class="leaf">${e.ro_name}</span>` : ''}</div></button>`)}</div>` : empty('Tidak ada kegiatan di tanggal ini.', '📅')}`;
  };
  view.innerHTML = html`<div class="stack"><a class="rec" href="#/my-bookings"><div class="rec-ico" style="background:var(--bri-100);color:var(--bri-700)">${icon('list', 20)}</div><div class="grow"><b class="small">Booking & kegiatan saya</b><div class="xs muted">Jadwal konseling, konsultasi & kegiatan yang sudah kamu daftar</div></div>${icon('right', 18)}</a><div class="chips scroll">${[['all', 'Semua'], ['mine', 'Kegiatan saya'], ...(query.program ? [['program', 'Program terpilih']] : []), ...DIMS.map((k) => [k, DIM[k].happy])].map(([k, l]) => html`<button class="chip" data-f="${k}" aria-pressed="${filter === k}">${l}</button>`)}</div>
    <div class="grid g-main"><div class="card" data-cal></div><div class="card" data-day-list></div></div>
    <p class="xs muted">Kegiatan nasional, kegiatan Regional Office-mu, dan kegiatan komunitas. Pengingat H-1 dikirim otomatis untuk kegiatan yang kamu daftarkan.</p></div>`;
  on(view, 'click', '[data-f]', (e, b) => { filter = b.dataset.f; $$('[data-f]', view).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); });
  on(view, 'click', '[data-m]', async (e, b) => { const target = new Date(cur.getFullYear(), cur.getMonth() + Number(b.dataset.m), 1), prev = cur; cur = target;
    try { const list = await load(); if (cur !== target) return; events = list; draw(); } // klik cepat: hanya bulan terakhir yang dipakai
    catch (ex) { if (cur === target) cur = prev; toast(ex.message, 'error'); } });
  on(view, 'click', '[data-day]', (e, b) => { sel = b.dataset.day; draw(); });
  on(view, 'click', '[data-ev]', (e, b) => eventModal(events.find((x) => x.id === Number(b.dataset.ev)), async () => { events = await load(); draw(); }));
  draw();
  if (query.event) {
    let ev = events.find((x) => x.id === Number(query.event));
    if (!ev) { const all = await api.get(`/api/events?from=${ymd(new Date(+today() - 60 * 864e5))}&to=${ymd(new Date(+today() + 120 * 864e5))}`); ev = all.find((x) => x.id === Number(query.event)); }
    if (ev) { cur = new Date(new Date(ev.start_at).getFullYear(), new Date(ev.start_at).getMonth(), 1); sel = ymd(ev.start_at); events = await load(); draw(); eventModal(ev, async () => { events = await load(); draw(); }); }
  }
}
function eventModal(e, after) {
  const n = today(); const start = new Date(e.start_at); const end = new Date(e.end_at || +start + 72e5);
  const live = n >= new Date(+start - 36e5) && n <= new Date(+end + 864e5);
  const past = n > end;
  // Kegiatan dengan alur khusus (jam donor, kupon, kode kehadiran) diarahkan ke halamannya.
  const own = { DONOR: ['#/donor', 'Pilih jam donor', 'Pendaftaran donor dilakukan dengan memilih jam & kuota.'], WELLNESS: ['#/wellness-day', 'Buka Wellness Day', 'Pendaftaran menerbitkan kupon barcode untuk booth.'] }[e.kind] || (e.needs_code ? ['#/talks', 'Buka Talks Center', 'Kehadiran dicatat dengan kode yang ditampilkan host saat sesi.'] : null);
  modal(html`<span class="badge" style="background:${DIM[e.dimension]?.soft};color:${DIM[e.dimension]?.color}">${DIM[e.dimension]?.happy || 'Kegiatan'}</span>
    <h2 class="mt">${e.emoji || ''} ${e.title}</h2><p>${e.description}</p>
    <dl class="kv"><dt>Waktu</dt><dd>${fmtDateTime(e.start_at)}${e.end_at ? ' – ' + fmtTime(e.end_at) : ''}</dd><dt>Lokasi</dt><dd>${e.location} (${e.mode})</dd>
      ${e.ro_name ? html`<dt>Wilayah</dt><dd>${e.ro_name}</dd>` : ''}${e.community_name ? html`<dt>Komunitas</dt><dd>${e.community_name}</dd>` : ''}<dt>Peserta</dt><dd>${e.registered}${e.quota ? ' / ' + e.quota : ''}</dd></dl>
    ${own ? html`<p class="small muted mt mb0">${own[2]}</p>` : ''}
    <div class="row gap mt" data-actions>
      ${own && !past && e.my_status !== 'HADIR' ? html`<a class="btn primary" href="${own[0]}" data-close>${own[1]}</a>` : ''}
      ${!past && !['DONOR', 'WELLNESS'].includes(e.kind) && e.my_status !== 'TERDAFTAR' && e.my_status !== 'HADIR' ? html`<button class="btn primary" data-act="register">Daftar kegiatan</button>` : ''}
      ${!past && e.my_status === 'TERDAFTAR' ? html`<button class="btn ghost" data-act="cancel">Batalkan pendaftaran</button>` : ''}
      ${live && !e.needs_code && e.my_status !== 'HADIR' && (e.my_status === 'TERDAFTAR' || !['DONOR', 'WELLNESS'].includes(e.kind)) ? html`<button class="btn orange" data-act="checkin">Check-in kehadiran</button>` : ''}
      ${e.my_status === 'HADIR' ? html`<span class="badge ok">✓ Hadir</span>` : ''}</div>
    ${e.my_status === 'HADIR' && !e.my_rating ? html`<form class="card flat mt" data-fb><h4>Bagaimana kegiatannya? (opsional)</h4><div class="chips">${[1, 2, 3, 4, 5].map((v) => html`<label class="chip"><input type="radio" name="rating" value="${v}" style="width:16px;height:16px"> ${'⭐'.repeat(v)}</label>`)}</div>
      <label class="field mt"><span>Apa topik/kegiatan yang ingin kamu ikuti berikutnya?</span><input name="text" maxlength="500"></label><button class="btn sm primary">Kirim umpan balik</button></form>` : ''}
    ${e.my_rating ? html`<p class="small muted mt">Terima kasih atas umpan balikmu (${'⭐'.repeat(e.my_rating)}).</p>` : ''}`, {
    label: e.title, onMount: (m, close) => {
      on(m, 'click', '[data-act]', async (ev, b) => {
        try { await api.post(`/api/events/${e.id}/${b.dataset.act}`); toast({ register: 'Terdaftar! Pengingat H-1 akan dikirim 🔔', cancel: 'Pendaftaran dibatalkan.', checkin: 'Check-in berhasil ✅' }[b.dataset.act], 'success'); close(); after?.(); }
        catch (ex) { toast(ex.message, 'error'); }
      });
      $('[data-fb]', m)?.addEventListener('submit', async (ev) => { ev.preventDefault(); if (!formData(ev.target).rating) return toast('Pilih jumlah bintang terlebih dahulu.', 'error'); try { await api.post(`/api/events/${e.id}/feedback`, formData(ev.target)); toast('Terima kasih atas umpan balikmu!', 'success'); close(); after?.(); } catch (ex) { toast(ex.message, 'error'); } });
    },
  });
}

// ================= Timeline =================
export async function timeline(view) {
  const posts = await api.get('/api/timeline');
  let f = '';
  const draw = () => {
    const xs = posts.filter((p) => !f || p.dimension === f);
    $('[data-posts]', view).innerHTML = !xs.length ? empty('Belum ada kabar untuk aspek ini.', '📰') : html`${xs.map((p) => html`<article class="card post"><div class="row gap nowrap"><div class="avatar">${p.emoji || initials(p.author)}</div><div><b>${p.author}</b><div class="xs muted">${relTime(p.created_at)}${p.community ? ' · ' + p.community : ''}</div></div></div>
      <h3 class="mt" style="margin-top:10px">${p.title}</h3><p class="mb0">${p.body}</p>${scene(p.image)}
      <div class="row"><button class="like ${p.liked ? 'on' : ''}" data-like="${p.id}" aria-pressed="${!!p.liked}">${icon('heart', 18)} <span>${p.likes}</span></button></div></article>`)}`;
  };
  view.innerHTML = html`<div style="max-width:720px" class="stack"><div class="chips scroll">${['', ...DIMS].map((k) => html`<button class="chip" data-f="${k}" aria-pressed="${!k}">${k ? DIM[k].happy : 'Semua'}</button>`)}</div><div class="stack" data-posts></div></div>`;
  on(view, 'click', '[data-f]', (e, b) => { f = b.dataset.f; $$('[data-f]', view).forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); });
  on(view, 'click', '[data-like]', async (e, b) => { if (b.disabled) return; b.disabled = true; try { const r = await api.post(`/api/posts/${b.dataset.like}/like`); const p = posts.find((x) => x.id === Number(b.dataset.like)); p.liked = r.liked; p.likes += r.liked ? 1 : -1; draw(); const nb = $(`[data-like="${p.id}"]`, view); nb?.focus({ preventScroll: true }); if (r.liked) nb?.classList.add('pop'); } catch (ex) { b.disabled = false; toast(ex.message, 'error'); } });
  draw();
}

// ================= Notifikasi =================
export async function notifications(view) {
  const list = await api.get('/api/notifications');
  view.innerHTML = html`<div class="card" style="max-width:820px"><div class="card-head"><p class="muted mb0">Klik notifikasi untuk melihat rinciannya. Notifikasi juga bisa dibuka cepat dari lonceng di pojok kanan atas.</p>${state.unread ? html`<button class="btn sm ghost" data-all>Tandai semua dibaca</button>` : ''}</div>
    ${list.length ? html`<div class="n-list n-page">${list.map(itemHtml)}</div>` : empty('Belum ada notifikasi.', '🔔')}</div>`;
  // Rincian dibuka di jendela (tanpa pindah halaman); tombol "Buka halaman terkait" bila ada tautan.
  on(view, 'click', '[data-nid]', (e, b) => {
    const n = list.find((x) => x.id === Number(b.dataset.nid)); if (!n) return;
    markRead(n, setUnread); b.classList.remove('unread'); b.querySelector('.n-dot')?.remove();
    modal(detailHtml(n), { label: 'Rincian notifikasi', onMount: (m, close) => on(m, 'click', '[data-nclose]', () => close()) });
  });
  on(view, 'click', '[data-all]', async () => { await api.post('/api/notifications/read-all'); setUnread(0); rerender(); });
}

// ================= Profil, aksesibilitas, privasi =================
const ACT = { JOIN_CHALLENGE: 'Gabung challenge', CHECKIN: 'Check-in kegiatan', MCU_REGISTER: 'Daftar Mini MCU', WATCH_TALKS: 'Menonton rekaman BRILiaN Talks', USE_CALCULATOR: 'Menggunakan kalkulator finansial', READ_CONTENT: 'Membaca konten', BOOKING: 'Booking layanan', JOIN_COMMUNITY: 'Gabung komunitas', REGISTER_EVENT: 'Daftar kegiatan', JOIN_PROGRAM: 'Ikut program', MCU_REMINDER_ON: 'Aktifkan pengingat MCU', SCREENING: 'Mengisi Soul Profile', SELFCARE: 'Aktivitas self-care', QUIZ: 'Mengerjakan kuis', CHALLENGE_DONE: 'Menyelesaikan challenge Talks' };
export async function profile(view, params, query = {}) {
  await refreshMe();
  const me = state.me; const u = me.user;
  const p = u.unit_id ? await api.get('/api/profile') : { participations: [], counts: [], communities: [] };
  const mood = u.unit_id ? await api.get('/api/mood?days=14') : [];
  const prefs = u.prefs || {};
  view.innerHTML = html`<div class="grid g-main"><div class="stack">
    <div class="card"><div class="row gap nowrap"><div class="avatar lg">${initials(u.name)}</div><div><h2 class="mb0">${u.name}</h2><p class="muted mb0">${u.position}</p><div class="row" style="margin-top:6px">${u.roleLabels.map((r) => html`<span class="badge">${r}</span>`)}</div></div></div>
      ${u.account_type === 'FUNGSIONAL' ? html`<dl class="kv mt"><dt>ID akun fungsional</dt><dd>${u.pn}</dd><dt>Cakupan</dt><dd>${u.ro_name || 'Nasional'}</dd><dt>Jenis akun</dt><dd><span class="badge">Akun fungsional</span></dd></dl>
      <p class="xs muted mb0 mt">Akun ini terpisah dari akun pribadi pegawai: tidak memiliki data wellbeing pribadi dan hanya untuk tugas administrasi. Setiap aktivitas tetap tercatat di audit log.</p></div>`
      : html`<dl class="kv mt"><dt>Personal Number</dt><dd>${u.pn}</dd><dt>Unit kerja</dt><dd>${u.unit_name || '-'}</dd><dt>Wilayah</dt><dd>${u.ro_name || '-'}</dd><dt>Status</dt><dd>${u.employment_type}</dd>
        ${u.unit_id ? html`<dt>Tahap karier</dt><dd>${me.stageLabel}</dd>` : ''}${u.leads_unit_name ? html`<dt>Memimpin</dt><dd>${u.leads_unit_name}</dd>` : ''}</dl>
      <p class="xs muted mb0 mt">Data kepegawaian bersumber dari HRIS (dummy). Perubahan data dilakukan melalui HC.</p></div>`}
    ${u.unit_id ? html`<div class="card"><h3>Partisipasi wellbeing</h3><div class="row gap mb">${p.counts.map((c) => html`<span class="badge gray">${ACT[c.activity] || c.activity}: ${c.c}</span>`)}</div>
      ${p.participations.length ? html`<div class="tbl-wrap"><table class="tbl"><tbody>${p.participations.slice(0, 15).map((x) => html`<tr><td>${ACT[x.activity] || x.activity}</td><td>${x.program || x.ref || '-'}</td><td class="xs muted">${fmtDate(x.created_at)}</td></tr>`)}</tbody></table></div>` : empty('Belum ada partisipasi tercatat.')}</div>
    <div class="card"><h3>Mood 14 hari terakhir</h3><div class="mood-strip">${mood.map((m) => html`<div class="d" title="${m.date}: ${MOODS[m.mood].label}">${weather(m.mood, 30, false)}<br>${m.date.slice(8)}</div>`)}</div>${mood.length ? '' : html`<p class="small muted">Belum ada check-in.</p>`}</div>` : ''}
    </div>
    <div class="stack">
      <div class="card" id="sec-tampilan"><h3>Tampilan & aksesibilitas</h3><form data-prefs>
        <label class="field"><span>Ukuran teks</span><select name="textSize">${[['md', 'Normal'], ['lg', 'Besar'], ['xl', 'Sangat besar']].map(([v, l]) => html`<option value="${v}" ${(prefs.textSize || 'md') === v ? 'selected' : ''}>${l}</option>`)}</select></label>
        <label class="field"><span>Tampilan menu samping (layar lebar)</span><select name="navMode">${[['full', 'Sidebar lengkap (ikon + teks + sub-menu)'], ['mini', 'Sidebar ringkas (ikon saja)']].map(([v, l]) => html`<option value="${v}" ${(prefs.navMode || 'full') === v ? 'selected' : ''}>${l}</option>`)}</select></label>
        <label class="check"><input type="checkbox" name="contrast" ${prefs.contrast ? 'checked' : ''}> Kontras tinggi</label>
        <label class="check"><input type="checkbox" name="reduceMotion" ${prefs.reduceMotion ? 'checked' : ''}> Kurangi animasi</label>
        <label class="check"><input type="checkbox" name="leaderboard" ${prefs.leaderboard !== false ? 'checked' : ''}> Tampilkan nama saya di papan peringkat (challenge & Si SoBat)</label></form></div>
      ${u.unit_id ? html`<div class="card" id="sec-privasi"><h3>${icon('shield', 18)} Privasi data (UU PDP)</h3>
        ${me.consent && !me.consent.withdrawn_at ? html`<p class="small"><span class="badge ok">Persetujuan aktif</span> sejak ${fmtDate(me.consent.given_at)} · Tingkat 2: ${me.consent.allow_tier2 ? 'diizinkan' : 'tidak diizinkan'}</p>` : html`<p class="small"><span class="badge low">Persetujuan tidak aktif</span></p>`}
        <div class="list"><a class="btn ghost block" href="#/consent">Baca informed consent</a>
          <button class="btn ghost block" data-export-self>${icon('download', 18)} Unduh salinan dataku</button>
          ${me.consent && !me.consent.withdrawn_at ? html`<button class="btn ghost block" data-withdraw>Tarik persetujuan</button>` : html`<a class="btn primary block" href="#/consent">Berikan persetujuan kembali</a>`}
          <button class="btn ghost block" data-delete style="color:var(--low)">Ajukan penghapusan data</button></div></div>` : ''}
      <button class="btn ghost block" data-logout-p>${icon('logout', 18)} Keluar</button></div></div>`;
  $('[data-prefs]', view).addEventListener('change', async (e) => {
    const f = formData(e.currentTarget);
    const r = await api.put('/api/profile/prefs', f);
    state.me.user.prefs = r.prefs;
    document.getElementById('app')?.classList.toggle('mini', r.prefs.navMode === 'mini');
    const root = document.documentElement; root.dataset.text = r.prefs.textSize; root.dataset.contrast = r.prefs.contrast ? 'high' : ''; root.dataset.motion = r.prefs.reduceMotion ? 'reduce' : '';
    toast('Pengaturan tersimpan.', 'success');
  });
  on(view, 'click', '[data-export-self]', () => download('/api/privacy/export'));
  on(view, 'click', '[data-withdraw]', async () => {
    if (!(await confirmBox('Menarik persetujuan berarti kamu tidak dapat mengisi assessment baru dan datamu tidak lagi diikutkan dalam laporan agregat maupun riset. Lanjutkan?', { danger: true, ok: 'Tarik persetujuan' }))) return;
    await api.post('/api/consent/withdraw'); toast('Persetujuan ditarik.'); rerender();
  });
  on(view, 'click', '[data-delete]', async () => {
    if (!(await confirmBox('Ajukan penghapusan data assessment, Soul Profile, mood check-in, jurnal self-care, dan jawaban survei? Hasil MCU dikelola terpisah oleh penyelenggara GMCU. Permintaan akan diproses oleh admin data (CTR) dan tidak dapat dibatalkan setelah diproses.', { danger: true, ok: 'Ajukan penghapusan' }))) return;
    try { await api.post('/api/privacy/delete-request', {}); toast('Permintaan penghapusan diajukan.', 'success'); } catch (ex) { toast(ex.message, 'error'); }
  });
  on(view, 'click', '[data-logout-p]', logout);
  // Dari menu akun (pojok kanan atas): langsung ke bagian yang dipilih.
  const sec = query.s && document.getElementById(`sec-${query.s}`); if (sec) requestAnimationFrame(() => sec.scrollIntoView({ block: 'start' }));
}
