// Penemuan fitur tanpa perlu diberi tahu: lembar "Semua fitur" (dengan pencarian) + tur panduan singkat
// yang muncul sekali untuk pengguna baru dan dapat diputar ulang dari menu akun / lembar fitur.
import { html, modal } from './core.js';
import { icon, mascot } from './art.js';

const DIMS = [['PHYSIC', 'Happy Physic', 'Gerak, tidur, gizi & cek kesehatan'], ['SOUL', 'Happy Soul', 'Kesehatan mental, konseling & relaksasi'],
  ['SOCIAL', 'Happy Social', 'Komunitas, relasi & kegiatan bersama'], ['FINANCIAL', 'Happy Financial', 'Kalkulator, edukasi & konsultasi keuangan']];

// Deskripsi singkat untuk menu admin/atasan (diambil dari navGroups agar selalu sinkron dengan hak akses).
const DESC = {
  '#/unit': 'Kondisi wellbeing unit (agregat, anonim)', '#/unit/followup': 'Tindak lanjut & rencana aksi unit', '#/report': 'Laporan triwulan siap unduh',
  '#/admin/home': 'Ringkasan & hal yang perlu ditindaklanjuti', '#/ro/monitoring': 'Siklus monitoring & laporan wilayah', '#/ctr/monitoring': 'Siklus monitoring & laporan nasional',
  '#/ctr/initiatives': 'BRILiaN Talks, Si SoBat & pengurus komunitas', '#/ro/dashboard': 'Dashboard agregat wilayah', '#/ctr/dashboard': 'Dashboard agregat seluruh BRI', '#/ctr/lab': 'Instrumen, butir, piloting, survei & parameter',
  '#/ops': 'Kalender, program, komunitas, umpan balik & siaran', '#/provider': 'Klien rujukan & jadwal sesi', '#/ctr/content': 'Artikel, video & podcast edukasi',
  '#/ctr/users': 'Akun, peran & hak akses', '#/ctr/privacy': 'Consent, audit log & izin akses',
};

export function featureGroups(me, adminGroups = []) {
  const u = me.user; const g = [];
  if (u.unit_id) {
    g.push({ title: 'Mulai di sini', items: [
      ['#/home', 'home', 'Beranda', 'Kondisi 4 aspek & program pilihanmu'],
      ['#/assessment', 'clipboard', 'Cek wellbeing', 'Isi assessment ±3 menit'],
      ['#/history', 'chart', 'Hasil & riwayat', 'Perkembangan skor dari waktu ke waktu'],
      ['#/my-report', 'file', 'Laporan pribadi', 'Ringkasan + rencana 30 hari (PDF)'],
    ] });
    g.push({ title: 'Wellbeing 4 aspek', aspects: true, items: DIMS.map(([d, l, s]) => [`#/pillar/${d}?tab=ringkasan`, d, l, s]) });
    g.push({ title: 'Program unggulan', items: [
      ['#/fit', 'activity', 'FIT Journey', 'Program olahraga sesuai tahap kariermu'],
      ['#/gmcu', 'heart', 'GMCU & mini MCU', 'Riwayat MCU & saran pencegahan'],
      ['#/donor', 'heart', 'Donor darah', 'Pilih jam donor & lihat kuota'],
      ['#/wellness-day', 'sparkle', 'Wellness Day', 'Daftar online, kupon barcode'],
      ['#/soul-profile', 'clipboard', 'Soul Profile', 'Skrining stres, cemas & suasana hati'],
      ['#/soul-journey', 'sparkle', 'Soul Journey', 'Napas, mindfulness, syukur, challenge'],
      ['#/learning/SOUL', 'book', 'Soul Library', 'Video, modul & kuis kesehatan mental'],
      ['#/talks', 'megaphone', 'BRILiaN Talks Center', 'Agenda, on-demand & challenge'],
      ['#/sobat', 'trophy', 'Si SoBat', 'Poin, badge & peringkat'],
      ['#/learning/FINANCIAL', 'wallet', 'Financial Learning', '4 journey + kuis 10 soal'],
    ] });
    g.push({ title: 'Layanan & dukungan', items: [
      ['#/teman-cerita', 'heart', 'Konseling Teman Cerita', 'Psikolog online / in-house, rahasia'],
      ['#/booking/CFP', 'wallet', 'BRIght Future (CFP)', 'Ngobrol dengan perencana keuangan'],
      ['#/booking/KESEHATAN', 'activity', 'Dokter BRIMEDIKA', 'Konsultasi kesehatan'],
      ['#/finance', 'sliders', 'Happy Financial Hub', 'Budget, darurat, investasi, utang, pensiun'],
    ] });
    g.push({ title: 'Aktivitas saya', items: [
      ['#/explore', 'compass', 'Semua program', 'Program & challenge yang bisa diikuti'],
      ['#/calendar', 'calendar', 'Kalender kegiatan', 'Daftar kegiatan & pengingat H-1'],
      ['#/community', 'users', 'BRILiaN Community', '29 komunitas olahraga, seni & sosial'],
      ['#/my-bookings', 'list', 'Booking & kegiatan saya', 'Jadwal yang sudah kamu daftar'],
      ['#/timeline', 'megaphone', 'Kabar & timeline', 'Info & cerita terbaru'],
      ['#/content', 'book', 'Konten edukasi', 'Artikel, video & podcast'],
    ] });
  }
  for (const grp of adminGroups) g.push({ title: grp.title, items: grp.items.map(([h, i, l]) => [h, i, l, DESC[h] || '']) });
  g.push({ title: 'Akun', items: [
    ['#/profile', 'user', 'Profil saya', 'Data diri & partisipasi'],
    ['#/notifications', 'bell', 'Notifikasi', 'Semua pemberitahuan'],
    ['#/profile?s=tampilan', 'settings', 'Tampilan & aksesibilitas', 'Ukuran teks, kontras, animasi'],
    ...(u.unit_id ? [['#/profile?s=privasi', 'shield', 'Privasi & data saya', 'Kelola persetujuan data']] : []),
    ['tour', 'help', 'Putar panduan', 'Tur singkat mengenal aplikasi'],
  ] });
  return g;
}

const tile = ([h, i, l, s], aspects) => html`<a class="feat" ${h === 'tour' ? html`href="#" data-tour` : html`href="${h}"`} data-feat="${(l + ' ' + s).toLowerCase()}">
  <span class="feat-ico">${aspects ? mascot(i, 34) : icon(i, 20)}</span><span class="feat-t"><b>${l}</b>${s ? html`<small>${s}</small>` : ''}</span></a>`;

export function openFeatureSheet(me, adminGroups, onTour) {
  const groups = featureGroups(me, adminGroups);
  modal(html`<div class="feat-sheet"><h2 class="mb0">Semua fitur</h2><p class="small muted">Semua yang bisa kamu lakukan di BRIVANA, dalam satu tempat.</p>
    <label class="feat-search">${icon('search', 18)}<input type="search" placeholder="Cari fitur… (mis. konseling, kalender)" aria-label="Cari fitur" data-fq></label>
    ${groups.map((grp) => html`<section class="feat-grp"><h3>${grp.title}</h3><div class="feat-grid">${grp.items.map((it) => tile(it, grp.aspects))}</div></section>`)}
    <p class="small muted center" data-fnone hidden>Fitur tidak ditemukan. Coba kata lain.</p></div>`, {
    size: 'sheet', label: 'Semua fitur', onMount: (m, close) => {
      const q = m.querySelector('[data-fq]');
      q.addEventListener('input', () => {
        const v = q.value.trim().toLowerCase(); let any = false;
        m.querySelectorAll('.feat-grp').forEach((s) => { let n = 0; s.querySelectorAll('.feat').forEach((a) => { const ok = !v || a.dataset.feat.includes(v); a.hidden = !ok; n += ok; }); s.hidden = !n; any ||= n > 0; });
        m.querySelector('[data-fnone]').hidden = any;
      });
      m.addEventListener('click', (e) => { const a = e.target.closest('.feat'); if (!a) return; if (a.hasAttribute('data-tour')) { e.preventDefault(); close(); setTimeout(onTour, 200); } else close(); });
    },
  });
}

// ---------- Tur panduan (coach marks) ----------
const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
const tourKey = (me) => `wb-tour1-${me.user.id}`;
export const tourDone = (me) => { try { return localStorage.getItem(tourKey(me)) === '1'; } catch { return true; } };
const setDone = (me) => { try { localStorage.setItem(tourKey(me), '1'); } catch { /* penyimpanan diblokir: tur tetap bisa ditutup */ } };

function steps(me) {
  const mobile = matchMedia('(max-width: 960px)').matches;
  const s = [];
  if (me.user.unit_id) {
    s.push(['.cond-grid', 'Kondisi 4 aspek wellbeing', 'Ketuk kartu aspek untuk melihat rincian, makna hasil, dan saran yang cocok untukmu.']);
    s.push(['[data-mood]', 'Check-in mood harian', 'Cukup satu ketukan setiap hari. Polanya membantumu mengenali suasana hati.']);
  }
  s.push(mobile ? ['.bottomnav', 'Menu utama', 'Pindah halaman dengan cepat dari bilah bawah ini.'] : ['.sidebar', 'Menu utama', 'Semua halaman utama ada di menu samping. Tombol ☰ meringkas menu.']);
  s.push([mobile ? '.bottomnav [data-allfeat]' : '.topbar [data-allfeat]', 'Semua fitur', 'Belum tahu harus ke mana? Buka di sini — semua fitur lengkap dengan kolom pencarian.']);
  s.push(['[data-bell]', 'Notifikasi', 'Lonceng bergoyang bila ada kabar baru. Ketuk untuk membaca tanpa meninggalkan halaman.']);
  s.push(['[data-acct]', 'Akun kamu', 'Profil, tampilan & aksesibilitas, privasi, dan panduan ini bisa diputar ulang dari sini.']);
  return s;
}

export function startTour(me) {
  document.querySelector('.tour')?.remove();
  const list = steps(me).filter(([sel]) => vis(document.querySelector(sel)));
  if (!list.length) return;
  const first = me.user.name.split(' ')[0];
  const root = document.createElement('div');
  root.className = 'tour'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Panduan fitur');
  root.innerHTML = '<div class="tour-hole"></div><div class="tour-tip" tabindex="-1"></div>';
  document.body.append(root);
  const hole = root.querySelector('.tour-hole'), tip = root.querySelector('.tour-tip');
  let i = -1;
  const end = () => { setDone(me); root.remove(); removeEventListener('resize', place); document.removeEventListener('keydown', key, true); };
  const place = () => {
    if (i < 0) { hole.style.cssText = 'left:50%;top:50%;width:0;height:0'; tip.style.cssText = ''; tip.classList.add('center'); return; }
    tip.classList.remove('center');
    const el = document.querySelector(list[i][0]); if (!el) return;
    const r = el.getBoundingClientRect(), pad = 6;
    const top = Math.max(4, r.top - pad), h = Math.min(r.height + pad * 2, innerHeight - top - 4);
    hole.style.cssText = `left:${Math.max(4, r.left - pad)}px;top:${top}px;width:${Math.min(r.width + pad * 2, innerWidth - 8)}px;height:${h}px`;
    const tw = Math.min(340, innerWidth - 24); tip.style.width = tw + 'px';
    const th = tip.offsetHeight; const below = top + h + 12;
    const y = below + th < innerHeight - 8 ? below : Math.max(8, top - th - 12);
    const x = Math.min(Math.max(12, r.left + r.width / 2 - tw / 2), innerWidth - tw - 12);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  const show = (n) => {
    i = n;
    if (i >= 0) { const el = document.querySelector(list[i][0]); const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 10) el.scrollIntoView({ block: 'center' }); }
    tip.innerHTML = String(i < 0
      ? html`<div class="tour-mascots">${['PHYSIC', 'SOUL', 'SOCIAL', 'FINANCIAL'].map((d) => mascot(d, 40))}</div><h3>Hai ${first}, selamat datang! 👋</h3><p>Yuk kenali BRIVANA dalam ${list.length} langkah singkat (±30 detik).</p>
        <div class="tour-act"><button class="btn ghost sm" data-tskip>Lewati</button><button class="btn primary sm" data-tnext>Mulai tur</button></div>`
      : html`<div class="tour-step">${i + 1} / ${list.length}</div><h3>${list[i][1]}</h3><p>${list[i][2]}</p>
        <div class="tour-act"><button class="btn ghost sm" data-tskip>${i === list.length - 1 ? 'Tutup' : 'Lewati'}</button>${i > 0 ? html`<button class="btn sm" data-tprev>Kembali</button>` : ''}<button class="btn primary sm" data-tnext>${i === list.length - 1 ? 'Selesai' : 'Lanjut'}</button></div>`);
    requestAnimationFrame(() => { place(); tip.querySelector('[data-tnext]')?.focus(); });
  };
  const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); end(); } else if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft' && i > 0) show(i - 1); };
  const next = () => (i >= list.length - 1 ? end() : show(i + 1));
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-tskip]')) end(); else if (e.target.closest('[data-tnext]')) next(); else if (e.target.closest('[data-tprev]')) show(i - 1);
  });
  addEventListener('resize', place); document.addEventListener('keydown', key, true);
  show(-1);
}
