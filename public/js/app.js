// Shell aplikasi: autentikasi, navigasi per role, router, mood check-in harian, notifikasi real-time.
import { api, html, state, $, on, toast, has, initials, ymd, today, syncClock, BRAND, wordmark } from './core.js';
import { mountNotifPanel } from './notif.js';
import { openFeatureSheet, startTour, tourDone } from './discover.js';
import { icon, mascot } from './art.js';
import { moodModal } from './pages/mood.js';

const P = (file, fn) => () => import(`./pages/${file}.js`).then((m) => m[fn]);
const ROUTES = [
  { path: '/login', page: P('auth', 'login'), bare: true, public: true },
  { path: '/welcome', page: P('auth', 'welcome'), bare: true, title: 'Selamat Datang' },
  { path: '/consent', page: P('auth', 'consent'), short: 'Persetujuan Data', title: 'Persetujuan Penggunaan Data' },
  { path: '/assessment', page: P('assess', 'assessment'), title: 'Wellbeing Assessment' },
  { path: '/result/:id', page: P('assess', 'result'), title: 'Hasil Wellbeing-mu', back: '#/history' },
  { path: '/result/:id/:dim', page: P('assess', 'dimDetail'), short: 'Rincian Hasil', title: 'Rincian Hasil per Pilar', back: '#/result/latest' },
  { path: '/history', page: P('assess', 'history'), title: 'Hasil & Riwayat' },
  { path: '/my-report', page: P('assess', 'myReport'), short: 'Laporan Pribadi', title: 'Laporan Wellbeing Pribadi', back: '#/history' },
  { path: '/support/:id', page: P('assess', 'support'), title: 'Kami di Sini untukmu' },
  { path: '/home', page: P('employee', 'home'), title: 'Beranda' },
  { path: '/explore', page: P('employee', 'explore'), short: 'Semua Program', title: 'Jelajahi Semua Program', back: '#/home' },
  { path: '/pillar/:dim', page: P('employee', 'pillar'), title: 'Wellbeing Corner' },
  { path: '/program/:code', page: P('employee', 'program'), title: 'Program', back: '#/explore' },
  { path: '/challenge/:code', page: P('employee', 'challenge'), title: 'Challenge', back: '#/explore' },
  { path: '/booking/:type', page: P('employee', 'booking'), title: 'Booking Layanan', back: '#/explore' },
  { path: '/my-bookings', page: P('employee', 'myBookings'), short: 'Booking Saya', title: 'Booking & Kegiatan Saya' },
  { path: '/content', page: P('employee', 'contents'), title: 'Konten Edukasi' },
  { path: '/content/:id', page: P('employee', 'contentDetail'), title: 'Konten Edukasi', back: '#/content' },
  { path: '/finance', page: P('finance', 'financeHome'), short: 'Happy Financial', title: 'Happy Financial Hub', back: '#/pillar/FINANCIAL?tab=ringkasan' },
  { path: '/finance/:calc', page: P('finance', 'calculator'), title: 'Kalkulator Finansial', back: '#/finance' },
  { path: '/community', page: P('community', 'communities'), short: 'Komunitas', title: 'BRILiaN Community' },
  { path: '/community/:id', page: P('community', 'communityProfile'), title: 'Komunitas', back: '#/community' },
  { path: '/community/:id/chat', page: P('employee', 'communityChat'), title: 'Saluran Komunitas', back: '#/community' },
  // Program Inisiatif 2.0 — Happy Physic
  { path: '/fit', page: P('initiative', 'fitHub'), short: 'FIT Journey', title: 'FIT Journey — Program per Tahap Karier', back: '#/pillar/PHYSIC?tab=ringkasan' },
  { path: '/gmcu', page: P('initiative', 'gmcu'), short: 'GMCU', title: 'GMCU — General Medical Check Up', back: '#/pillar/PHYSIC?tab=ringkasan' },
  { path: '/donor', page: P('initiative', 'donor'), short: 'Donor Darah', title: 'Donor Darah BRILiaN', back: '#/pillar/PHYSIC?tab=ringkasan' },
  { path: '/wellness-day', page: P('initiative', 'wellnessDay'), short: 'Wellness Day', title: 'Wellness Day', back: '#/pillar/PHYSIC?tab=ringkasan' },
  // Happy Soul
  { path: '/soul-profile', page: P('soul', 'soulProfile'), short: 'Soul Profile', title: 'Soul Profile', back: '#/pillar/SOUL?tab=ringkasan' },
  { path: '/soul-profile/:id', page: P('soul', 'soulResult'), short: 'Hasil Soul Profile', title: 'Hasil Soul Profile', back: '#/soul-profile' },
  { path: '/soul-journey', page: P('soul', 'soulJourney'), short: 'Soul Journey', title: 'Soul Journey — Self-care Harian', back: '#/pillar/SOUL?tab=ringkasan' },
  { path: '/teman-cerita', page: P('soul', 'temanCerita'), short: 'Teman Cerita', title: 'Teman Cerita — Konseling Psikolog', back: '#/pillar/SOUL?tab=ringkasan' },
  { path: '/learning/:dim', page: P('soul', 'learning'), short: 'Learning', title: 'Learning Center', back: '#/home' },
  { path: '/learning/:dim/:code', page: P('soul', 'learningModule'), short: 'Modul', title: 'Modul Belajar' },
  // Happy Social
  { path: '/talks', page: P('social', 'talks'), short: 'Talks Center', title: 'BRILiaN Talks Center', back: '#/pillar/SOCIAL?tab=ringkasan' },
  { path: '/sobat', page: P('social', 'sobat'), short: 'Si SoBat', title: 'Si SoBat — Poin & Peringkat', back: '#/pillar/SOCIAL?tab=ringkasan' },
  { path: '/calendar', page: P('employee', 'calendar'), title: 'Wellbeing Calendar' },
  { path: '/timeline', page: P('employee', 'timeline'), title: 'Timeline Wellbeing' },
  { path: '/notifications', page: P('employee', 'notifications'), title: 'Notifikasi' },
  { path: '/profile', page: P('employee', 'profile'), title: 'Profil Saya' },
  { path: '/unit', page: P('dash', 'unitDash'), title: 'Wellbeing Unit', roles: ['ATASAN'] },
  { path: '/unit/followup', page: P('monitoring', 'ukoFollowup'), title: 'Tugas Unit', roles: ['ATASAN'] },
  { path: '/admin/home', page: P('dash', 'adminHome'), title: 'Beranda', roles: ['SUPER_ADMIN', 'ADMIN_RO'] },
  { path: '/ro/monitoring', page: P('monitoring', 'roMonitoring'), title: 'Monitoring & Laporan', roles: ['ADMIN_RO'] },
  { path: '/ctr/monitoring', page: P('monitoring', 'ctrMonitoring'), title: 'Monitoring & Laporan', roles: ['SUPER_ADMIN'] },
  { path: '/report', page: P('monitoring', 'report'), short: 'Laporan Triwulan', title: 'Laporan Wellbeing per Triwulan', roles: ['ADMIN_RO', 'SUPER_ADMIN', 'ATASAN'] },
  { path: '/ro/dashboard', page: P('dash', 'roDash'), short: 'Dashboard RO', title: 'Dashboard Regional Office', roles: ['ADMIN_RO'] },
  { path: '/ops', page: P('admin', 'opsHub'), title: 'Program & Kegiatan', roles: ['ADMIN_RO', 'SUPER_ADMIN'] },
  { path: '/ro/events', page: P('admin', 'opsEvents'), title: 'Program & Kegiatan', roles: ['ADMIN_RO', 'SUPER_ADMIN'] },
  { path: '/ro/program-builder', page: P('admin', 'programBuilder'), title: 'Program Builder', roles: ['ADMIN_RO', 'SUPER_ADMIN'], back: '#/ops?tab=program' },
  { path: '/ro/programs', page: P('admin', 'opsPrograms'), title: 'Program & Kegiatan', roles: ['ADMIN_RO', 'SUPER_ADMIN'] },
  { path: '/ro/feedback', page: P('admin', 'opsFeedback'), title: 'Program & Kegiatan', roles: ['ADMIN_RO', 'SUPER_ADMIN'] },
  { path: '/broadcast', page: P('admin', 'opsBroadcast'), title: 'Program & Kegiatan', roles: ['ADMIN_RO', 'SUPER_ADMIN'] },
  { path: '/provider', page: P('admin', 'provider'), short: 'Klien & Jadwal', title: 'Klien & Jadwal Layanan', roles: ['PIHAK_KETIGA', 'ADMIN_RO'] },
  { path: '/ctr/dashboard', page: P('dash', 'ctrDash'), short: 'Dashboard HC', title: 'Dashboard HC — Monitoring Wellbeing', roles: ['SUPER_ADMIN'] },
  { path: '/ctr/lab', page: P('lab', 'lab'), title: 'Instrumen & Riset', roles: ['SUPER_ADMIN'] },
  { path: '/ctr/pilot', page: P('pilot', 'pilotDash'), short: 'Hasil Piloting', title: 'Dashboard Hasil Piloting', roles: ['SUPER_ADMIN'], back: '#/ctr/lab?tab=pilot' },
  { path: '/ctr/research', page: P('lab', 'labResearch'), title: 'Instrumen & Riset', roles: ['SUPER_ADMIN'] },
  { path: '/ctr/instrument', page: P('lab', 'labInstrument'), title: 'Instrumen & Riset', roles: ['SUPER_ADMIN'] },
  { path: '/ctr/rules', page: P('lab', 'labRules'), title: 'Instrumen & Riset', roles: ['SUPER_ADMIN'] },
  { path: '/survey/:id', page: P('survey', 'surveyPage'), title: 'Survei', back: '#/home' },
  // Rute lama (tautan notifikasi/bookmark) → kini tab di menu tunggal "Program & Kegiatan".
  { path: '/ctr/initiatives', page: () => Promise.resolve((v, p, q) => location.replace(`#/ops?tab=${q.tab === 'komunitas' ? 'komunitas' : 'inisiatif'}${q.tab === 'sobat' ? '&sub=sobat' : ''}`)), title: 'Program & Kegiatan', roles: ['SUPER_ADMIN', 'ADMIN_RO'] },
  { path: '/ctr/content', page: () => Promise.resolve(() => location.replace('#/ops?tab=konten')), title: 'Program & Kegiatan', roles: ['SUPER_ADMIN'] },
  { path: '/ctr/users', page: P('admin', 'usersAdmin'), short: 'Pengguna & Akses', title: 'Pengguna & Hak Akses', roles: ['SUPER_ADMIN'] },
  { path: '/ctr/privacy', page: P('admin', 'privacyAdmin'), short: 'Privasi & Audit', title: 'Privasi, Audit & Izin Akses', roles: ['SUPER_ADMIN'] },
];

// Satu menu per aspek: halaman pilar adalah pusat aspek (kondisi, program unggulan, program & kegiatan, konten).
// Halaman fitur di bawahnya (mis. #/fit, #/talks) ikut menyorot aspek induknya.
const ASPECTS = [
  ['PHYSIC', 'Happy Physic', ['#/fit', '#/gmcu', '#/donor', '#/wellness-day', '#/booking/KESEHATAN']],
  ['SOUL', 'Happy Soul', ['#/soul-profile', '#/soul-journey', '#/teman-cerita', '#/learning/SOUL', '#/booking/HSC', '#/support']],
  ['SOCIAL', 'Happy Social', ['#/talks', '#/sobat']],
  ['FINANCIAL', 'Happy Financial', ['#/finance', '#/learning/FINANCIAL', '#/booking/CFP']],
];
// Satu menu untuk kalender, program, umpan balik & siaran (tab di #/ops); rute lama ikut menyorot menu ini.
const OPS_LINK = ['#/ops', 'calendar', 'Program & Kegiatan', ['#/ro/events', '#/ro/programs', '#/ro/feedback', '#/broadcast', '#/ro/program-builder', '#/ctr/initiatives', '#/ctr/content']];
function navGroups() {
  const g = [];
  // "Tugas unit" hanya untuk pimpinan di wilayah (RO/KC/KCP/Kantor Kas/BRI Unit); unit Kantor Pusat dipantau langsung oleh CTR.
  const regional = state.me?.user?.leads_unit_path && !state.me.user.leads_unit_path.startsWith('/KP/');
  const leadsRegion = state.me?.user?.leads_unit_id && state.me.user.leads_unit_id === state.me.user.ro_id; // RCEO / Kepala RAO
  if (has('ATASAN')) g.push({ title: 'Atasan', items: [['#/unit', 'chart', 'Wellbeing Unit'], ...(regional ? [['#/unit/followup', 'clipboard', 'Tugas unit']] : []), ...(leadsRegion ? [['#/report', 'file', 'Laporan TW wilayah']] : [])] });
  if (has('ADMIN_RO')) g.push({ title: 'Admin Regional Office', items: [['#/admin/home', 'home', 'Beranda'], ['#/ro/monitoring', 'activity', 'Monitoring & Laporan', ['#/report']], ['#/ro/dashboard', 'chart', 'Dashboard'], OPS_LINK, ['#/provider', 'phone', 'Sesi Ngobrol RHCBP']] });
  if (has('PIHAK_KETIGA')) g.push({ title: 'Pihak Ketiga', items: [['#/provider', 'clipboard', 'Klien & Jadwal']] });
  if (has('SUPER_ADMIN')) g.push({ title: 'Super Admin · CTR', items: [
    ['#/admin/home', 'home', 'Beranda'], ['#/ctr/monitoring', 'activity', 'Monitoring & Laporan', ['#/report']], ['#/ctr/dashboard', 'chart', 'Dashboard HC'], ['#/ctr/lab', 'flask', 'Instrumen & Riset', ['#/ctr/research', '#/ctr/instrument', '#/ctr/rules', '#/ctr/pilot']],
    OPS_LINK, ['#/ctr/users', 'key', 'Pengguna & Role'], ['#/ctr/privacy', 'shield', 'Privasi & Audit']] });
  return g;
}
const navLink = ([h, i, l, also]) => html`<a class="nav-link" href="${h}" title="${l}"${also ? html` data-also="${also.join(' ')}"` : ''}>${icon(i, 18)}<span class="lbl">${l}</span></a>`;
function employeeNav() {
  if (!state.me?.user?.unit_id) return '';
  return html`<div class="nav-group">${navLink(['#/home', 'home', 'Beranda'])}</div>
    <div class="nav-group"><div class="nav-title">Wellbeing 4 Aspek</div>
      ${ASPECTS.map(([d, label, also]) => html`<a class="nav-link nav-aspect" href="#/pillar/${d}" title="${label}" data-also="${also.join(' ')}"><span class="acc-ico">${mascot(d, 24)}</span><span class="lbl">${label}</span></a>`)}</div>
    <div class="nav-group"><div class="nav-title">Aktivitas Saya</div>
      ${[['#/history', 'clipboard', 'Hasil assessment', ['#/result', '#/my-report']], ['#/calendar', 'calendar', 'Kalender & booking', ['#/my-bookings']], ['#/community', 'users', 'Komunitas saya'], ['#/timeline', 'activity', 'Kabar & timeline']].map(navLink)}</div>`;
}
function markActive(hash) {
  const path = hash.split('?')[0];
  // Hanya tautan yang paling spesifik yang aktif (mis. #/unit/followup tidak ikut menyorot #/unit).
  const links = [...document.querySelectorAll('.sidebar a.nav-link, .bottomnav a')];
  const score1 = (h) => (hash === h ? 1000 + h.length : !h.includes('?') && (path === h || path.startsWith(h + '/')) ? h.length : -1);
  // data-also: menu gabungan (mis. "Monitoring & Laporan" juga aktif di #/report)
  const score = (a) => Math.max(score1(a.getAttribute('href')), ...(a.dataset.also || '').split(' ').filter(Boolean).map(score1));
  const best = Math.max(...links.map(score));
  links.forEach((a) => { const sc = score(a); a.classList.toggle('active', sc >= 0 && sc === best); });
}
const homeRoute = () => (state.me?.user?.unit_id ? '#/home' : has('PIHAK_KETIGA') ? '#/provider' : has('SUPER_ADMIN') || has('ADMIN_RO') ? '#/admin/home' : '#/profile');

function applyPrefs() {
  const p = state.me?.user?.prefs || {};
  const r = document.documentElement;
  r.dataset.text = p.textSize || 'md'; r.dataset.contrast = p.contrast ? 'high' : ''; r.dataset.motion = p.reduceMotion ? 'reduce' : '';
}

function shell() {
  const u = state.me.user;
  const bottom = u.unit_id ? [['#/home', 'home', 'Beranda'], ['#/explore', 'compass', 'Program'], ['#/history', 'clipboard', 'Hasil'], ['#/community', 'users', 'Komunitas']]
    : has('SUPER_ADMIN') ? [['#/admin/home', 'home', 'Beranda'], ['#/ctr/monitoring', 'activity', 'Monitoring', ['#/report']], ['#/ops', 'calendar', 'Program', OPS_LINK[3]], ['#/ctr/dashboard', 'chart', 'Dashboard']]
    : has('ADMIN_RO') ? [['#/admin/home', 'home', 'Beranda'], ['#/ro/monitoring', 'activity', 'Monitoring', ['#/report']], ['#/ops', 'calendar', 'Program', OPS_LINK[3]], ['#/ro/dashboard', 'chart', 'Dashboard']]
    : [['#/provider', 'clipboard', 'Klien'], ['#/notifications', 'bell', 'Notifikasi'], ['#/profile', 'user', 'Profil']];
  $('#root').innerHTML = html`
  <div class="app" id="app">
    <aside class="sidebar" aria-label="Navigasi utama">
      <div class="brand"><img class="brand-icon" src="${BRAND.icon}" alt="BRIVANA" width="40" height="40"><div class="brand-name lbl">${wordmark(true)}<small>${BRAND.tagline}</small></div></div>
      ${employeeNav()}
      ${navGroups().map((grp) => html`<div class="nav-group"><div class="nav-title">${grp.title}</div>${grp.items.map(navLink)}</div>`)}
      <div class="nav-group nav-foot"><button class="nav-link link-btn nav-collapse" data-navmode style="width:100%;color:#E8F1FF" title="Ubah tampilan menu">${icon('sidebar', 18)}<span class="lbl">Ringkas menu</span></button></div>
      <div class="me-card hide-desktop"><div class="avatar">${initials(u.name)}</div><div class="small lbl" style="min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${u.name}</b><span style="opacity:.75">${u.account_type === 'FUNGSIONAL' ? `ID ${u.pn} · Akun fungsional` : `PN ${u.pn} · ${u.unit_name || u.position}`}</span></div></div>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="icon-btn" data-drawer aria-label="Buka/ringkas menu samping" title="Buka/ringkas menu samping">${icon('menu')}</button>
        <a class="icon-btn" data-back hidden aria-label="Kembali">${icon('back')}</a>
        <h1 id="page-title">Beranda</h1>
        <button type="button" class="icon-btn desk-only" data-allfeat aria-haspopup="dialog" aria-label="Semua fitur" title="Semua fitur">${icon('grid')}</button>
        <div class="npop-wrap"><button type="button" class="icon-btn bell" aria-label="Notifikasi" aria-haspopup="dialog" aria-expanded="false" data-bell>${icon('bell')}<span class="dot" data-unread hidden></span></button>
          <div class="npop" data-npop role="dialog" aria-label="Notifikasi" hidden></div></div>
        <div class="acct">
          <button type="button" class="acct-btn" data-acct aria-haspopup="menu" aria-expanded="false" aria-controls="acct-menu" title="Akun saya"><span class="avatar sm">${initials(u.name)}</span><span class="acct-name hide-sm">${u.name.split(' ')[0]}</span>${icon('right', 14)}</button>
          <div class="acct-menu" id="acct-menu" role="menu" hidden>
            <div class="acct-head"><span class="avatar">${initials(u.name)}</span><div style="min-width:0"><b>${u.name}</b><div class="xs muted">${u.account_type === 'FUNGSIONAL' ? `ID ${u.pn} · Akun fungsional` : `PN ${u.pn} · ${u.unit_name || u.position}`}</div></div></div>
            <a role="menuitem" href="#/profile">${icon('user', 16)} Profil saya</a>
            <button type="button" role="menuitem" data-open-notif>${icon('bell', 16)} Notifikasi <span class="count" data-unread hidden></span></button>
            <a role="menuitem" href="#/profile?s=tampilan">${icon('settings', 16)} Tampilan & aksesibilitas</a>
            ${u.unit_id ? html`<a role="menuitem" href="#/profile?s=privasi">${icon('shield', 16)} Privasi & data saya</a>` : ''}
            <button type="button" role="menuitem" data-tour>${icon('help', 16)} Panduan fitur</button>
            <hr><button type="button" role="menuitem" data-logout>${icon('logout', 16)} Keluar</button>
          </div></div>
      </header>
      <main id="view" tabindex="-1"></main>
    </div>
    <nav class="bottomnav" aria-label="Navigasi bawah" style="grid-template-columns:repeat(${bottom.length + 1},1fr)">${bottom.map(([h, i, l, also]) => html`<a href="${h}"${also ? html` data-also="${also.join(' ')}"` : ''}>${icon(i, 22)}<span>${l}</span></a>`)}<button type="button" data-allfeat aria-haspopup="dialog">${icon('grid', 22)}<span>Semua fitur</span></button></nav>
  </div>`;
  const app = $('#app');
  applyNavMode();
  // Desktop: tombol ☰ mengganti menu samping lengkap ⇄ ringkas (ikon). Mobile: membuka laci menu.
  on(app, 'click', '[data-drawer]', () => (isMobile() ? app.classList.toggle('drawer') : setNavMode(navMode() === 'mini' ? 'full' : 'mini')));
  on(app, 'click', '[data-navmode]', () => setNavMode(navMode() === 'mini' ? 'full' : 'mini'));
  on(app, 'click', '.sidebar a', () => app.classList.remove('drawer'));
  app.addEventListener('click', (e) => { if (app.classList.contains('drawer') && !e.target.closest('.sidebar') && !e.target.closest('[data-drawer]')) app.classList.remove('drawer'); });
  // Menu akun (pojok kanan atas): buka/tutup, tutup saat klik di luar, Esc, atau memilih item.
  const acctBtn = $('[data-acct]', app), acctMenu = $('#acct-menu', app);
  const setAcct = (open) => { acctMenu.hidden = !open; acctBtn.setAttribute('aria-expanded', open); if (open) acctMenu.querySelector('[role=menuitem]')?.focus(); };
  acctBtn.addEventListener('click', (e) => { e.stopPropagation(); setAcct(acctMenu.hidden); });
  shellAbort?.abort(); shellAbort = new AbortController(); // shell dibuat ulang tiap login: listener dokumen lama dilepas
  document.addEventListener('click', (e) => { if (!acctMenu.hidden && !e.target.closest('.acct')) setAcct(false); }, { signal: shellAbort.signal });
  acctMenu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setAcct(false); acctBtn.focus(); } });
  on(acctMenu, 'click', '[role=menuitem]', () => setAcct(false));
  // Panel notifikasi mengambang dari lonceng; menu akun "Notifikasi" membuka panel yang sama.
  const npanel = mountNotifPanel($('.npop-wrap', app), { setUnread, markSeen: markBellSeen, signal: shellAbort.signal });
  on(app, 'click', '[data-open-notif]', (e) => { e.stopPropagation(); setAcct(false); npanel.open(); });
  // Penemuan fitur: lembar "Semua fitur" + tur panduan (juga dapat diputar ulang).
  const tour = () => startTour(state.me);
  on(app, 'click', '[data-allfeat]', () => openFeatureSheet(state.me, navGroups(), tour));
  on(app, 'click', '[data-tour]', () => { setAcct(false); setTimeout(tour, 150); });
  on(app, 'click', '[data-logout]', logout);
  setUnread(state.me.unread);
}

// Mode menu samping: 'full' (lengkap) atau 'mini' (ikon saja). Disimpan di preferensi akun.
const isMobile = () => window.matchMedia('(max-width: 960px)').matches;
const navMode = () => state.me?.user?.prefs?.navMode || 'full';
function applyNavMode() {
  const app = document.getElementById('app'); if (!app) return;
  const mini = navMode() === 'mini';
  app.classList.toggle('mini', mini);
  const b = app.querySelector('[data-navmode] .lbl'); if (b) b.textContent = mini ? 'Perluas menu' : 'Ringkas menu';
}
export async function setNavMode(mode) {
  state.me.user.prefs = { ...(state.me.user.prefs || {}), navMode: mode };
  applyNavMode();
  try { await api.put('/api/profile/prefs', { navMode: mode }); } catch { /* preferensi tetap berlaku di sesi ini */ }
}

// Lonceng bergoyang selama ada notifikasi belum dibaca yang BELUM dilihat; berhenti setelah halaman/menu
// notifikasi dibuka, dan bergoyang lagi hanya bila ada notifikasi baru (jumlah naik melewati yang sudah dilihat).
const bellKey = () => `wb-bell-seen2-${state.me?.user?.id || 0}`; // v2: patokan lama direset agar lonceng terlihat bergoyang lagi
const bellSeen = () => { try { return Number(localStorage.getItem(bellKey())) || 0; } catch { return state.bellSeen || 0; } };
function markBellSeen() { state.bellSeen = state.unread || 0; try { localStorage.setItem(bellKey(), String(state.bellSeen)); } catch { /* penyimpanan diblokir: cukup di memori */ } updateBell(); }
function updateBell() {
  const ring = state.unread > 0 && state.unread > bellSeen() && !location.hash.startsWith('#/notifications');
  document.querySelectorAll('[data-bell]').forEach((b) => { b.classList.toggle('ring', ring); b.setAttribute('aria-label', state.unread ? `Notifikasi, ${state.unread} belum dibaca` : 'Notifikasi'); });
}
export function setUnread(n) {
  state.unread = Math.max(0, n);
  document.querySelectorAll('[data-unread]').forEach((el) => { el.hidden = !state.unread; el.textContent = state.unread > 99 ? '99+' : state.unread; });
  if (state.unread < bellSeen()) markBellSeen(); // sebagian sudah dibaca → patokan ikut turun agar notifikasi baru memicu goyang lagi
  if (location.hash.startsWith('#/notifications')) markBellSeen(); else updateBell();
}
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/notifications')) markBellSeen(); });

let es;
let shellAbort;
/** Keluar: sesi server dihapus dan aliran notifikasi ditutup agar notifikasi akun ini tidak muncul lagi di perangkat bersama. */
export async function logout() {
  try { await api.post('/api/auth/logout'); } catch (e) { toast(e.message, 'error'); return; }
  es?.close(); es = null; state.me = null; location.hash = '#/login';
}
function connectStream() {
  es?.close();
  if (window.WB_DEMO) {
    window.WB_DEMO.onEvent((type, data) => {
      if (type === 'notification') { setUnread(state.unread + 1); toast(`🔔 ${data.title}`); window.dispatchEvent(new CustomEvent('wb-notif')); }
      if (type === 'chat') window.dispatchEvent(new CustomEvent('wb-chat', { detail: data }));
    });
    return;
  }
  if (!window.EventSource) return;
  es = new EventSource('/api/stream');
  let opened = false; es.addEventListener('open', () => { if (opened) resync(); opened = true; }); // tersambung kembali → ambil yang terlewat
  es.addEventListener('notification', (e) => { const n = JSON.parse(e.data); setUnread(state.unread + 1); toast(`🔔 ${n.title}`); window.dispatchEvent(new CustomEvent('wb-notif')); });
  es.addEventListener('chat', (e) => window.dispatchEvent(new CustomEvent('wb-chat', { detail: JSON.parse(e.data) })));
}

export async function refreshMe() {
  state.me = await api.get('/api/me');
  lastSync = Date.now(); syncClock(state.me.today);
  applyPrefs();
  return state.me;
}
let lastSync = 0;
/** Selaraskan ulang setelah aplikasi lama di latar belakang atau koneksi sempat putus: lonceng, mood hari ini, dan pesan chat yang terlewat. */
async function resync(minMs = 0) {
  if (!state.me || Date.now() - lastSync < minMs) return;
  lastSync = Date.now();
  const day = ymd(new Date(state.me.today));
  try { await refreshMe(); } catch { return; } // sesi berakhir → api.js mengarahkan ke halaman masuk
  setUnread(state.me.unread);
  window.dispatchEvent(new CustomEvent('wb-resync'));
  if (ymd(today()) !== day && location.hash.startsWith('#/home') && !document.querySelector('.modal-wrap, .tour')) rerender(); // hari sudah berganti
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resync(60e3); });

const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
function match(hash) {
  const [path, qs] = hash.replace(/^#/, '').split('?');
  for (const r of ROUTES) {
    const keys = [];
    const re = new RegExp('^' + r.path.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
    const m = (path || '/home').match(re);
    if (m) return { route: r, params: Object.fromEntries(keys.map((k, i) => [k, dec(m[i + 1])])), query: Object.fromEntries(new URLSearchParams(qs || '')) };
  }
  return null;
}

let shellReady = false;
// Ganti #root dengan elemen baru agar listener halaman sebelumnya (login/welcoming) tidak tertinggal.
function freshRoot() { const old = $('#root'); const n = old.cloneNode(false); old.replaceWith(n); return n; }
async function router({ keep = false } = {}) {
  const hash = location.hash || '#/home';
  const m = match(hash);
  document.querySelectorAll('.modal-wrap').forEach((x) => x.remove()); document.body.classList.remove('no-scroll');
  if (!m) { location.hash = homeRoute(); return; }
  if (!state.me && !m.route.public) {
    try { await refreshMe(); } catch { location.hash = '#/login'; return; }
  }
  if (m.route.public) { shellReady = false; const root = freshRoot(); const fn = await m.route.page(); return fn(root, m.params, m.query); }
  if (state.me && ymd(today()) !== ymd(new Date(state.me.today))) { try { await refreshMe(); } catch { if (!state.me) return; } } // lewat tengah malam: mood & jadwal hari baru
  const me = state.me;
  const p = m.route.path;
  // Alur wajib: welcoming (pegawai baru) → consent → mini assessment (entrance)
  if (me.needsOnboarding && p !== '/welcome') { location.hash = '#/welcome'; return; }
  if (me.user.unit_id && !me.needsOnboarding) {
    if (me.needsConsent && !me.hasResult && !['/consent', '/profile', '/welcome'].includes(p)) { location.hash = '#/consent'; return; }
    let skipped = false; try { skipped = sessionStorage.getItem('wb-skip-entrance') === String(me.user.id); } catch { /* */ }
    if (!skipped && !me.needsConsent && !me.hasResult && !['/assessment', '/consent', '/profile', '/support/:id', '/result/:id', '/result/:id/:dim', '/welcome'].includes(p)) { location.hash = '#/assessment'; return; }
  }
  if (p === '/home' && !me.user.unit_id) { location.hash = homeRoute(); return; }
  if (m.route.roles && !m.route.roles.some(has)) { toast('Anda tidak memiliki akses ke halaman ini.', 'error'); location.hash = homeRoute(); return; }
  if (m.route.bare) { shellReady = false; const root = freshRoot(); const fn = await m.route.page(); return fn(root, m.params, m.query); }
  if (!shellReady || !$('#view')) { freshRoot(); shell(); shellReady = true; connectStream(); }
  markActive(hash);
  $('#page-title').textContent = (isMobile() && m.route.short) || m.route.title || 'BRIVANA';
  document.title = `${m.route.title || 'Beranda'} · BRIVANA`;
  const back = $('[data-back]'); back.hidden = !m.route.back; if (m.route.back) back.href = m.route.back;
  // Elemen #view diganti baru setiap navigasi agar event listener halaman sebelumnya tidak menumpuk.
  const old = $('#view'); const view = old.cloneNode(false); const y = window.scrollY, h = old.offsetHeight;
  view.style.minHeight = keep ? `${h}px` : ''; old.replaceWith(view);
  // Muat ulang di tempat (setelah menyimpan/membatalkan): tinggi & posisi gulir dipertahankan supaya halaman tidak melompat ke atas.
  view.classList.toggle('enter', !keep);
  view.innerHTML = '<div class="loading"><span class="spinner"></span> Memuat…</div>';
  if (!keep) window.scrollTo(0, 0);
  try {
    const fn = await m.route.page();
    await fn(view, m.params, m.query);
  } catch (e) {
    if (!view.isConnected) return; // pengguna sudah pindah halaman
    console.error(e);
    view.innerHTML = html`<div class="card"><div class="alert danger">${icon('x')}<div><b>Halaman tidak dapat dimuat.</b><br>${e.message}</div></div></div>`;
  }
  view.style.minHeight = '';
  if (keep && view.isConnected) window.scrollTo(0, y);
  if (!view.isConnected) { const t = $('#page-title'); const now = match(location.hash || '#/home'); if (t && now?.route.title && !now.route.path.includes(':')) t.textContent = (isMobile() && now.route.short) || now.route.title; return; } // halaman lambat yang sudah ditinggalkan: jangan ubah judul/pop-up halaman baru
  if (!tourDone(me) && ['/home', '/admin/home', '/provider', '/unit'].includes(p)) setTimeout(() => { if (!document.querySelector('.modal-wrap, .tour') && location.hash.split('?')[0] === hash.split('?')[0]) startTour(me); }, 700);
  else if (p === '/home' && me?.user?.unit_id) import('./pages/initiative.js').then((x) => x.dayHPopup(me)).then((shown) => { if (!shown) maybeMood(p); }).catch(() => maybeMood(p));
  else maybeMood(p);
}

// Petunjuk gulir horizontal: tabel dibungkus agar bisa digeser, dan tepi yang masih berlanjut diberi efek pudar.
const HS = '.tbl-wrap, .tabs, .chips.scroll, .seg-tabs';
function hsUpdate(el) { const max = el.scrollWidth - el.clientWidth; el.classList.toggle('more-r', max > 4 && el.scrollLeft < max - 4); el.classList.toggle('more-l', max > 4 && el.scrollLeft > 4); }
function enhanceScroll() {
  document.querySelectorAll('#view table, .modal table').forEach((t) => {
    if (t.closest('.tbl-wrap, .cal, .bk-page, [data-no-wrap]') || /auto|scroll/.test(getComputedStyle(t.parentElement).overflowX)) return;
    const w = document.createElement('div'); w.className = 'tbl-wrap'; t.replaceWith(w); w.append(t);
  });
  document.querySelectorAll(HS).forEach((el) => {
    if (!el.dataset.hs) {
      el.dataset.hs = '1'; el.addEventListener('scroll', () => hsUpdate(el), { passive: true });
      const act = el.querySelector('.active, .on, [aria-pressed="true"], [aria-current="page"]');
      const d = act ? act.getBoundingClientRect().right - el.getBoundingClientRect().right : 0;
      if (d > 0) el.scrollLeft += d + 32;
    }
    hsUpdate(el);
  });
}
let hsRaf = 0;
new MutationObserver(() => { cancelAnimationFrame(hsRaf); hsRaf = requestAnimationFrame(enhanceScroll); }).observe(document.body, { childList: true, subtree: true });
window.addEventListener('resize', () => document.querySelectorAll(HS).forEach(hsUpdate));

// BR-19: pulse/mood check-in muncul maksimal 1x per hari saat membuka app.
function maybeMood(path) {
  const me = state.me;
  if (!me?.user?.unit_id || me.moodToday || !me.hasResult || ['/assessment', '/consent', '/support/:id', '/result/:id'].includes(path)) return;
  const key = `wb-mood-asked-${me.user.id}-${ymd(new Date(me.today))}`;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* storage tidak tersedia */ }
  setTimeout(() => moodModal(), 600);
}

// Jaring pengaman: aksi yang gagal tanpa penanganan khusus tetap memberi tahu pengguna (bukan diam saja).
window.addEventListener('unhandledrejection', (e) => { if (e.reason && typeof e.reason.status === 'number') { e.preventDefault(); if (e.reason.status !== 401) toast(e.reason.message, 'error'); } });

export const rerender = () => router({ keep: true });
window.addEventListener('hashchange', () => router());
router();
