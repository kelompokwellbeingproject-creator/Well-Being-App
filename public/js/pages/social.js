// Happy Social — Program Inisiatif 2.0: BRILiaN Talks Center (agenda, on demand, challenge & quiz) dan Si SoBat BRILiaN (poin, badge, peringkat).
import { api, html, state, $, $$, on, toast, modal, DIM, fmtDate, fmtTime, fmtDateTime, relTime, today, empty } from '../core.js';
import { icon, mascot } from '../art.js';
import { rerender } from '../app.js';
import { openQuiz } from './soul.js';

const D = DIM.SOCIAL;
const BADGE = { NONE: ['🌱', 'Belum ada badge', '#8A94A6'], BRONZE: ['🥉', 'Bronze', '#B8733B'], SILVER: ['🥈', 'Silver', '#8C9AAE'], GOLD: ['🥇', 'Gold', '#D9A400'] };
const hero = (title, sub, extra = '') => html`<div class="card hub-hero" style="background:${D.soft};border:0"><div class="row gap nowrap">${mascot('SOCIAL', 76, 'bounce')}<div class="grow" style="min-width:0">
  <h1 class="mb0" style="color:${D.color}">${title}</h1><p class="mb0 small">${sub}</p></div></div>${extra}</div>`;
const tabsNav = (base, list, cur) => html`<nav class="tabs" aria-label="Bagian">${list.map(([k, l]) => html`<a class="tab ${k === cur ? 'active' : ''}" href="${base}?tab=${k}" aria-current="${k === cur ? 'page' : 'false'}">${l}</a>`)}</nav>`;

/** Cuplikan Si SoBat (dipakai Talks Center, Komunitas, Beranda). */
export const sobatSnippet = (s) => html`<a class="sobat-snip" href="#/sobat"><span class="sb-badge" style="--b:${BADGE[s.badge.key][2]}" aria-hidden="true">${BADGE[s.badge.key][0]}</span>
  <span class="grow" style="min-width:0"><b>Si SoBat BRILiaN</b><small>${s.total} poin · ${s.badge.label}${s.badge.next ? ` · ${s.badge.need} lagi ke ${s.badge.next}` : ''}${s.rank ? ` · peringkat #${s.rank}` : ''}</small>
  <span class="pbar"><span style="width:${Math.min(100, Math.round((s.today / s.target) * 100))}%"></span></span><small>Target hari ini ${Math.min(s.today, s.target)}/${s.target}</small></span>${icon('right', 16)}</a>`;

// ---------------- BRILiaN Talks Center ----------------
export async function talks(view, params, query = {}) {
  const d = await api.get('/api/talks');
  const tab = ['agenda', 'ondemand', 'challenge'].includes(query.tab) ? query.tab : 'agenda';
  const P = d.points;
  let body;
  if (tab === 'agenda') {
    body = html`<section class="card"><div class="card-head"><h3 class="mb0">Agenda mendatang</h3><span class="xs muted">Hadir = +${P.attend} poin</span></div>${d.upcoming.length ? html`<div class="list">${d.upcoming.map((e) => html`<div class="talk-item">
      <div class="ev-date"><small>${new Date(e.start_at).toLocaleDateString('id-ID', { month: 'short' })}</small><b>${new Date(e.start_at).getDate()}</b></div>
      <div class="grow" style="min-width:0"><b>${e.title}</b><div class="xs muted">${fmtDate(e.start_at, { weekday: 'long' })} · ${fmtTime(e.start_at)} · ${e.location}</div>${e.description ? html`<p class="small mb0 clamp2">${e.description}</p>` : ''}
        <div class="row gap wrap mt-xs">${e.my_status === 'HADIR' ? html`<span class="badge ok xs">Hadir ✓</span>` : e.my_status === 'TERDAFTAR' ? html`<span class="badge xs">Terdaftar · masuk kalender</span>${e.checkin_open ? html`<button class="btn sm primary" data-checkin="${e.id}">Isi kode hadir</button>` : html`<span class="xs muted">Pengingat H-1 aktif</span>`}<button class="btn sm ghost" data-unreg="${e.id}">Batal</button>`
          : html`<button class="btn sm primary" data-reg="${e.id}">Daftar</button>${e.checkin_open ? html`<button class="btn sm" data-checkin="${e.id}">Isi kode hadir</button>` : ''}`}<span class="xs muted">${e.registered} terdaftar</span></div></div></div>`)}</div>` : empty('Belum ada agenda BRILiaN Talks.', '🎤')}</section>`;
  } else if (tab === 'ondemand') {
    body = html`<section class="card"><div class="card-head"><div><h3 class="mb0">On demand</h3><p class="xs muted mb0">+${P.watch} poin per video bila ditonton ≥ 80% (maks. ${P.watch_daily} video/hari, sekali per video). Posisi terakhir tersimpan.</p></div></div>
      <div class="grid g-auto">${d.ondemand.map((c) => html`<a class="vod" href="#/content/${c.id}"><div class="vod-thumb">${icon('play', 30)}<span>${c.duration_min} mnt</span>${c.pct ? html`<i style="width:${c.pct}%"></i>` : ''}</div>
        <b class="small">${c.title}</b><small class="muted clamp2">${c.summary}</small><span class="row gap xs">${c.earned ? html`<span class="badge ok xs">+${P.watch} poin ✓</span>` : c.pct ? html`<span class="badge xs">Lanjutkan ${c.pct}%</span>` : ''}${c.quiz ? html`<span class="leaf">Ada quiz</span>` : ''}</span></a>`)}</div></section>`;
  } else {
    body = html`<div class="grid g2"><section class="card"><h3>Challenge pasca-sesi</h3><p class="xs muted">Berlaku 2 minggu setelah sesi · +${P.challenge} poin</p>${d.past.length || d.upcoming.length ? html`<div class="list">${[...d.past, ...d.upcoming.filter((e) => new Date(e.start_at) <= today())].map((e) => html`<div class="ch-card">
        <b class="small">${e.title}</b><div class="xs muted">Sesi ${fmtDate(e.start_at)} · berlaku s.d. ${fmtDate(e.challenge_until)}</div><p class="small">🎯 ${e.challenge}</p>
        ${e.ch_done ? html`<span class="badge ok xs">Selesai ✓</span>` : html`<button class="btn sm primary" data-chal="${e.id}">Saya sudah melakukannya</button>`}</div>`)}</div>` : html`<p class="small muted">Challenge muncul setelah sesi dimulai.</p>`}</section>
      <section class="card"><h3>Quiz</h3><p class="xs muted">Poin sesuai skor (maks. ${P.quiz}) — hanya percobaan pertama.</p><div class="list">${d.quizzes.map((q) => html`<div class="quiz-cta"><div class="grow"><b class="small">${q.title}</b><div class="xs muted">${q.questions} soal${q.first ? ` · skor pertama ${Math.round((q.first.correct / q.first.total) * 100)}%` : ''}</div></div><button class="btn sm ${q.attempts ? 'ghost' : 'primary'}" data-quiz="${q.code}">${q.attempts ? 'Ulangi' : 'Mulai'}</button></div>`)}</div></section></div>`;
  }
  view.innerHTML = html`<div class="stack">
    ${hero('BRILiaN Talks Center', 'Agenda inspiratif, rekaman on demand, challenge & quiz dalam satu tempat. Setiap aktivitas menambah poin Si SoBat BRILiaN.', html`<div class="mt">${sobatSnippet(d.sobat)}</div>`)}
    ${tabsNav('#/talks', [['agenda', 'Agenda'], ['ondemand', 'On demand'], ['challenge', 'Challenge & quiz']], tab)}${body}</div>`;
  on(view, 'click', '[data-reg]', async (e, b) => { b.disabled = true; try { await api.post(`/api/events/${b.dataset.reg}/register`); toast('Terdaftar! Agenda masuk ke kalendermu & pengingat H-1 aktif.', 'success'); rerender(); } catch (ex) { b.disabled = false; toast(ex.message, 'error'); } });
  on(view, 'click', '[data-unreg]', async (e, b) => { b.disabled = true; try { await api.post(`/api/events/${b.dataset.unreg}/cancel`); toast('Pendaftaran dibatalkan.'); rerender(); } catch (ex) { b.disabled = false; toast(ex.message, 'error'); } });
  on(view, 'click', '[data-checkin]', (e, b) => modal(html`<h2>Kode kehadiran</h2><p class="small muted">Masukkan kode atau pindai QR yang ditampilkan host di layar sesi.</p>
    <form data-f><label class="field"><span>Kode</span><input name="code" required maxlength="12" autocomplete="off" style="text-transform:uppercase;letter-spacing:.15em" placeholder="TALK1234"></label><button class="btn primary block">Konfirmasi hadir</button></form>`, { label: 'Kode kehadiran', onMount: (m, close) => {
    $('[data-f]', m).addEventListener('submit', async (ev) => { ev.preventDefault(); try { const r = await api.post(`/api/talks/${b.dataset.checkin}/checkin`, { code: ev.target.code.value }); close(); toast(`Kehadiran tercatat${r.points ? ` · +${r.points} poin` : ''} 🎉`, 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  } }));
  on(view, 'click', '[data-chal]', (e, b) => modal(html`<h2>Challenge selesai?</h2><form data-f><label class="field"><span>Ceritakan singkat apa yang kamu lakukan</span><textarea name="reflection" rows="4" minlength="10" maxlength="1000" required></textarea></label><button class="btn primary block">Kirim</button></form>`, { label: 'Challenge', onMount: (m, close) => {
    $('[data-f]', m).addEventListener('submit', async (ev) => { ev.preventDefault(); try { const r = await api.post(`/api/talks/${b.dataset.chal}/challenge`, { reflection: ev.target.reflection.value }); close(); toast(`Challenge selesai${r.points ? ` · +${r.points} poin` : ''} 🎯`, 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  } }));
  on(view, 'click', '[data-quiz]', (e, b) => openQuiz(b.dataset.quiz, () => rerender()));
}

// ---------------- Si SoBat BRILiaN ----------------
export async function sobat(view, params, query = {}) {
  const scope = ['NASIONAL', 'RO', 'UNIT'].includes(query.scope) ? query.scope : 'NASIONAL';
  const d = await api.get(`/api/sobat?scope=${scope}`);
  const b = BADGE[d.badge.key];
  const t = d.thresholds;
  const max = t.gold;
  const SRC = { TALKS: 'BRILiaN Talks Center', COMMUNITY: 'BRILiaN Community', ADMIN: 'Koreksi admin' };
  const row = (r) => html`<li class="lb-row ${r.me ? 'me' : ''}"><span class="lb-rank">${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : '#' + r.rank}</span><span class="grow" style="min-width:0"><b class="small">${r.name}${r.me ? ' (kamu)' : ''}</b><small class="muted">${r.unit || ''}</small></span><span>${BADGE[r.badge][0]}</span><b>${r.total}</b></li>`;
  view.innerHTML = html`<div class="stack">
    ${hero('Si SoBat BRILiaN', 'Si Sosial Bersemangat: kumpulkan poin dari BRILiaN Talks Center & BRILiaN Community, naik badge, dan raih peringkat tahunan.')}
    <div class="grid g-main">
      <section class="card sobat-main"><div class="row gap nowrap"><span class="sb-badge lg" style="--b:${b[2]}" aria-hidden="true">${b[0]}</span><div class="grow"><small class="muted">Total poin ${d.year}</small><div class="big-num">${d.total}</div>
        <b>${d.badge.label}</b>${d.badge.next ? html`<div class="small muted">${d.badge.need} poin lagi menuju ${d.badge.next}</div>` : html`<div class="small">Badge tertinggi tercapai 🎉</div>`}</div>${d.rank ? html`<div class="center"><small class="muted">Peringkat nasional</small><div class="big-num">#${d.rank}</div><small class="muted">dari ${d.participants}</small></div>` : ''}</div>
        <div class="tier-bar mt" aria-label="Kemajuan badge"><span style="width:${Math.min(100, (d.total / max) * 100)}%"></span>${[['🥉', t.bronze], ['🥈', t.silver], ['🥇', t.gold]].map(([e, v]) => html`<i style="left:${(v / max) * 100}%" title="${v} poin">${e}<small>${v}</small></i>`)}</div>
        <div class="daily mt"><div class="row gap nowrap"><b class="small grow">Target harian</b><b>${Math.min(d.today, d.target)}/${d.target}</b></div><div class="pbar"><span style="width:${Math.min(100, (d.today / d.target) * 100)}%"></span></div>
          <small class="muted">${d.today >= d.target ? 'Target hari ini tercapai — poin tambahan hari ini tidak dihitung. Reset besok pukul 00.00 WIB.' : 'Setelah target tercapai, poin tambahan hari itu tidak dihitung. Reset setiap hari pukul 00.00 WIB.'}</small></div></section>
      <section class="card"><div class="card-head"><h3 class="mb0">Papan peringkat ${d.year}</h3></div>
        <div class="seg-mini mb">${[['NASIONAL', 'Nasional'], ['RO', 'RO'], ['UNIT', 'Unit']].map(([k, l]) => html`<a href="#/sobat?scope=${k}" class="${k === scope ? 'on' : ''}" aria-current="${k === scope ? 'true' : 'false'}">${l}</a>`)}</div>
        ${d.board.top.length ? html`<ol class="lb">${d.board.top.map(row)}${d.board.me && d.board.me.rank > 3 ? html`<li class="lb-gap" aria-hidden="true">⋯</li>${row(d.board.me)}` : ''}</ol>` : empty('Belum ada peserta di cakupan ini.', '🏆')}
        <p class="xs muted mt mb0">${d.board.participants} peserta · peringkat direset setiap 1 Januari. ${d.show_name ? html`Namamu tampil di peringkat — <a href="#/profile?s=tampilan">ubah</a>.` : html`Namamu disamarkan bagi pegawai lain — <a href="#/profile?s=tampilan">ubah</a>.`}</p></section></div>
    ${d.winners.length ? html`<section class="card"><h3>🏆 Pemenang diumumkan</h3><div class="list">${d.winners.map((w) => html`<div class="log-item"><span>${['🥇', '🥈', '🥉'][w.rank - 1] || '🏅'}</span><div class="grow"><b class="small">${w.year} · ${w.scope === 'NASIONAL' ? 'Nasional' : 'Regional Office-mu'} · peringkat ${w.rank}${w.me ? ' — kamu! 🎉' : ''}</b><div class="xs muted">${w.total} poin</div></div></div>`)}</div></section>` : ''}
    <div class="grid g2">
      <section class="card"><h3>Cara mendapatkan poin</h3><div class="list">${d.how.map(([src, what, pts, href]) => html`<a class="rec" href="${href}"><div class="grow"><b class="small">${what}</b><div class="xs muted">${src}</div></div><span class="badge">${typeof pts === 'number' ? '+' + pts : pts}</span></a>`)}</div>
        <ul class="xs muted mt mb0"><li>Satu aktivitas hanya menghasilkan poin sekali.</li><li>Keluar dari komunitas tidak menghapus poin yang sudah diperoleh; postingan yang dihapus/disembunyikan membatalkan poinnya.</li><li>Perubahan nilai poin oleh admin hanya berlaku ke depan.</li></ul></section>
      <section class="card"><h3>Rincian poin</h3>${Object.keys(d.by_source).length ? html`<div class="list">${Object.entries(d.by_source).map(([k, v]) => html`<div class="row gap nowrap"><span class="grow small">${SRC[k] || k}</span><b>${v}</b></div>`)}</div>` : ''}
        <h3 class="mt">Riwayat badge</h3>${d.badges.length ? html`<div class="chips">${d.badges.map((x) => html`<span class="leaf">${BADGE[x.key][0]} ${x.label} · ${fmtDate(x.at)}</span>`)}</div>` : html`<p class="small muted">Belum ada badge tahun ini.</p>`}
        <h3 class="mt">Aktivitas terakhir</h3>${d.history.length ? html`<div class="list">${d.history.slice(0, 12).map((h) => html`<div class="row gap nowrap small"><span class="grow" style="min-width:0">${h.label}<div class="xs muted">${relTime(h.created_at)}${h.voided ? ' · dibatalkan' : h.points < h.raw ? ' · melewati target harian' : ''}</div></span><b class="${h.voided ? 'muted' : ''}">${h.points >= 0 ? '+' : ''}${h.voided ? 0 : h.points}</b></div>`)}</div>` : empty('Belum ada poin. Yuk ikut BRILiaN Talks atau komunitas!', '✨')}</section></div></div>`;
}
