// BRILiaN Community (Program Inisiatif 2.0): explore logo, timeline komunitas yang diikuti, profil komunitas,
// pendaftaran → persetujuan Humas (via WhatsApp), kegiatan & check-in, postingan anggota, kelola Humas/pengurus.
import { api, html, safeHref, state, $, $$, on, toast, modal, confirmBox, DIM, fmtDate, fmtTime, relTime, today, empty } from '../core.js';
import { icon } from '../art.js';
import { rerender } from '../app.js';
import { sobatSnippet } from './social.js';

const PLAT = { WHATSAPP: 'WhatsApp', TELEGRAM: 'Telegram', DISCORD: 'Discord', INSTAGRAM: 'Instagram', TIKTOK: 'TikTok', YOUTUBE: 'YouTube', LINKEDIN: 'LinkedIn', FACEBOOK: 'Facebook', X: 'X', STRAVA: 'Strava', WEBSITE: 'Situs web' };
const KIND = { LATIHAN: ['Latihan', '🏋️'], KEGIATAN: ['Kegiatan', '📌'], SPARING: ['Sparing', '⚔️'], TURNAMEN: ['Turnamen', '🏆'], PENAMPILAN: ['Penampilan', '🎭'], LOMBA: ['Lomba', '🏅'] };
const CAT = { OLAHRAGA: 'Olahraga', SENI: 'Seni', SOSIAL: 'Sosial', KEAGAMAAN: 'Keagamaan', HOBI: 'Hobi', MENTAL: 'Mental', FINANSIAL: 'Finansial' };
const DIMLBL = { PHYSIC: 'Olahraga · Happy Physic', SOCIAL: 'Seni & Sosial · Happy Social' };
const logo = (c, size = 56) => html`<span class="c-logo" style="--s:${size}px;background:${DIM[c.dimension]?.soft || '#EEF2F8'}" aria-hidden="true">${c.emoji}</span>`;
const extLink = (l, cls, label) => html`<a class="${cls}" href="${safeHref(l.url, '#/community')}" target="_blank" rel="noopener noreferrer">${label}${icon('right', 12)}</a>`;
const statusChip = (c) => (c.my_status === 'ANGGOTA' ? html`<span class="badge ok xs">Anggota</span>` : c.my_status === 'MENUNGGU' ? html`<span class="badge mid xs">Menunggu persetujuan</span>`
  : c.my_status === 'DITOLAK' ? html`<span class="badge gray xs">Daftar ulang ${fmtDate(c.request.reapply_at, { day: 'numeric', month: 'short' })}</span>` : '');
const filtersFor = (dim) => [['SEMUA', 'Semua'], ['SPARING', dim === 'SOCIAL' ? 'Penampilan & lomba' : dim === 'PHYSIC' ? 'Sparing & turnamen' : 'Sparing / penampilan'], ['LATIHAN', 'Latihan & kegiatan'], ['POST', 'Postingan']];

function eventCard(e, opts = {}) {
  const [kl, ke] = KIND[e.kind] || KIND.KEGIATAN;
  return html`<article class="feed-item ev"><div class="feed-head">${opts.showComm ? html`<a href="#/community/${e.community_id}" class="feed-comm">${e.emoji} ${e.community}</a>` : ''}<span class="leaf">${ke} ${kl}</span></div>
    <div class="row gap nowrap"><div class="ev-date"><small>${new Date(e.start_at).toLocaleDateString('id-ID', { month: 'short' })}</small><b>${new Date(e.start_at).getDate()}</b></div>
      <div class="grow" style="min-width:0"><b>${e.title}</b><div class="xs muted">${fmtDate(e.start_at, { weekday: 'long' })} · ${fmtTime(e.start_at)} · ${e.location}</div><div class="xs muted">${e.registered} ikut${e.quota ? ` / ${e.quota}` : ''}</div></div></div>
    <div class="row gap wrap mt-xs">${e.my_status === 'HADIR' ? html`<span class="badge ok xs">Hadir ✓</span>` : e.my_status === 'TERDAFTAR' ? html`<span class="badge xs">Ikut · masuk kalender</span><button class="btn sm ghost" data-evcancel="${e.id}">Batal</button>`
      : new Date(e.start_at) > today() ? html`<button class="btn sm primary" data-evjoin="${e.id}">Ikut</button>` : ''}</div></article>`;
}
function postCard(p, opts = {}) {
  return html`<article class="feed-item post ${p.official ? 'official' : ''}"><div class="feed-head">${opts.showComm ? html`<a href="#/community/${p.community_id}" class="feed-comm">${p.emoji} ${p.community}</a>` : ''}${p.official ? html`<span class="badge xs">📣 Info pengurus</span>` : ''}<span class="xs muted">${relTime(p.created_at)}</span></div>
    <p class="mb0">${p.body}</p><div class="row gap nowrap mt-xs"><span class="xs muted grow">${p.author}${p.unit ? ' · ' + p.unit : ''}</span>
    ${p.mine || opts.moderate ? html`<button class="link-btn xs" data-hide="${p.id}">${p.mine ? 'Hapus' : 'Sembunyikan'}</button>` : ''}${!p.mine ? (p.reported ? html`<span class="xs muted">Dilaporkan</span>` : html`<button class="link-btn xs" data-report="${p.id}">Laporkan</button>`) : ''}</div></article>`;
}
function bindFeed(root) {
  on(root, 'click', '[data-evjoin]', async (e, b) => { b.disabled = true; try { await api.post(`/api/events/${b.dataset.evjoin}/register`); toast('Kamu ikut! Kegiatan masuk kalender & pengingat H-1 aktif.', 'success'); rerender(); } catch (ex) { b.disabled = false; toast(ex.message, 'error'); } });
  on(root, 'click', '[data-evcancel]', async (e, b) => { b.disabled = true; try { await api.post(`/api/events/${b.dataset.evcancel}/cancel`); toast('Keikutsertaan dibatalkan.'); rerender(); } catch (ex) { b.disabled = false; toast(ex.message, 'error'); } });
  on(root, 'click', '[data-report]', (e, b) => modal(html`<h2>Laporkan postingan</h2><form data-f><label class="field"><span>Alasan</span><select name="reason">${['Tidak sesuai aturan main', 'Promosi/jualan', 'Ujaran tidak pantas', 'Membagikan data pribadi/nasabah', 'Lainnya'].map((r) => html`<option>${r}</option>`)}</select></label><button class="btn primary block">Kirim laporan ke Humas</button></form>`,
    { label: 'Laporkan', onMount: (m, close) => $('[data-f]', m).addEventListener('submit', async (ev) => { ev.preventDefault(); try { await api.post(`/api/community-posts/${b.dataset.report}/report`, { reason: ev.target.reason.value }); close(); toast('Terima kasih, laporan dikirim ke Humas.', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } }) }));
  on(root, 'click', '[data-hide]', async (e, b) => { if (await confirmBox('Sembunyikan postingan ini? Poin dari postingan ini dibatalkan.', { danger: true })) { try { await api.post(`/api/community-posts/${b.dataset.hide}/hide`); toast('Postingan disembunyikan.'); rerender(); } catch (ex) { toast(ex.message, 'error'); } } });
}

// ---------------- Pendaftaran ----------------
export async function joinFlow(id) {
  const p = await api.get(`/api/communities/${id}/profile`);
  const c = p.community;
  if (p.my_status === 'ANGGOTA') { location.hash = `#/community/${c.id}`; return; }
  if (p.my_status === 'MENUNGGU') return toast('Pendaftaranmu masih menunggu persetujuan Humas.', 'info');
  if (p.my_status === 'DITOLAK') return toast(`Kamu dapat mendaftar kembali mulai ${fmtDate(p.request.reapply_at, { dateStyle: 'long' })}.`, 'info');
  modal(html`<div data-step><div class="row gap nowrap">${logo(c, 52)}<div><h2 class="mb0">Gabung ${c.name}</h2><p class="small muted mb0">${c.members} anggota · disetujui oleh Humas komunitas</p></div></div>
    <form data-f class="mt"><div class="grid g3 ro-fields"><label class="field"><span>Nama</span><input value="${p.me.name}" readonly></label><label class="field"><span>PN</span><input value="${p.me.pn}" readonly></label><label class="field"><span>Unit kerja</span><input value="${p.me.unit || '-'}" readonly></label></div>
      <label class="field"><span>Nomor WhatsApp aktif</span><input name="wa" inputmode="tel" required maxlength="16" placeholder="0812xxxxxxxx" value="${p.me.phone || ''}"></label>
      <label class="field"><span>Pengalaman ${c.dimension === 'PHYSIC' ? 'olahraga' : 'terkait'} (opsional)</span><input name="experience" maxlength="300" placeholder="mis. rutin lari 5K, pemula, pernah ikut lomba…"></label>
      <label class="field"><span>Alasan bergabung</span><textarea name="reason" rows="2" required minlength="5" maxlength="300"></textarea></label>
      <details class="rules-box" open><summary class="small bold">Aturan main komunitas</summary><ul>${c.rules.split('\n').filter(Boolean).map((r) => html`<li>${r}</li>`)}</ul></details>
      <label class="agree mt small"><input type="checkbox" name="agree" required> <span>Saya sudah membaca dan menyetujui aturan main komunitas.</span></label>
      <button class="btn primary block mt" data-send>${icon('chat', 16)} Kirim & hubungi Humas via WhatsApp</button>
      <p class="xs muted mt-xs mb0">Nomor WhatsApp hanya diteruskan ke Humas komunitas untuk koordinasi.</p></form></div>`, { size: 'lg', label: `Gabung ${c.name}`, onMount: (m, close) => {
    $('[data-f]', m).addEventListener('submit', async (ev) => {
      ev.preventDefault(); const f = ev.target; const b = $('[data-send]', m); b.disabled = true;
      try {
        const r = await api.post(`/api/communities/${c.id}/join`, { wa: f.wa.value, experience: f.experience.value, reason: f.reason.value, agree: f.agree.checked });
        $('[data-step]', m).innerHTML = String((r.status === 'ANGGOTA' || !r.status) ? html`<div class="center"><div style="font-size:2.4rem">🎉</div><h2>Kamu sudah bergabung!</h2><a class="btn primary" href="#/community/${c.id}" data-close>Buka komunitas</a></div>`
          : html`<div class="center"><div style="font-size:2.4rem">⏳</div><h2>Pendaftaran terkirim</h2><p>Status: <span class="badge mid">Menunggu persetujuan</span></p>
            <p class="small muted">${r.humas ? html`Humas <b>${r.humas}</b>` : 'Humas komunitas'} akan meninjau pendaftaranmu. Kamu akan menerima notifikasi saat disetujui atau ditolak.</p>
            <div class="row gap wrap" style="justify-content:center">${r.wa_link ? html`<a class="btn wa" href="${safeHref(r.wa_link, '#/community')}" target="_blank" rel="noopener noreferrer">${icon('chat', 16)} Hubungi Humas via WhatsApp</a>` : ''}<button class="btn ghost" data-close>Tutup</button></div></div>`);
        m.querySelector('.btn[data-close], a[data-close]')?.focus(); // fokus tetap di dialog agar Esc/keyboard berfungsi
        // Muat ulang halaman setelah dialog ditutup (rerender langsung akan ikut menutup dialog ini).
        const wrap = m.parentElement;
        new MutationObserver((_, o) => { if (!wrap.isConnected) { o.disconnect(); if (location.hash.startsWith('#/community') || location.hash.startsWith('#/pillar')) rerender(); } }).observe(document.body, { childList: true });
      } catch (ex) { b.disabled = false; toast(ex.message, 'error'); }
    });
  } });
}

// ---------------- Beranda komunitas ----------------
export async function communities(view, params, query = {}) {
  const dim = ['PHYSIC', 'SOCIAL'].includes(query.dim) ? query.dim : '';
  const filter = ['SEMUA', 'SPARING', 'LATIHAN', 'POST'].includes(query.f) ? query.f : 'SEMUA';
  const [list, feed] = await Promise.all([api.get('/api/communities'), api.get(`/api/community-feed?filter=${filter}${dim ? `&dim=${dim}` : ''}`)]);
  const inDim = list.filter((c) => !dim || c.dimension === dim);
  const mine = list.filter((c) => c.joined);
  const explore = inDim.filter((c) => !c.joined);
  const humasPending = list.filter((c) => c.is_humas && c.pending).reduce((s, c) => s + c.pending, 0);
  const href = (o) => `#/community?${new URLSearchParams({ ...(dim ? { dim } : {}), ...(filter !== 'SEMUA' ? { f: filter } : {}), ...o }).toString()}`;
  const cats = [...new Set(inDim.map((c) => c.category))];
  const hasMineInDim = feed.communities.length > 0;
  view.innerHTML = html`<div class="stack comm-hub">
    <div class="card"><div class="card-head"><div><h2 class="mb0">BRILiaN Community 🤝</h2><p class="small muted mb0">${dim ? DIMLBL[dim] : 'Olahraga, seni, sosial & keagamaan'} — ${list.length} komunitas resmi. Boleh ikut lebih dari satu.</p></div>
      <div class="seg-mini">${[['', 'Semua'], ['PHYSIC', 'Olahraga'], ['SOCIAL', 'Seni & Sosial']].map(([k, l]) => html`<a href="#/community${k ? `?dim=${k}` : ''}" class="${k === dim ? 'on' : ''}">${l}</a>`)}</div></div>
      ${humasPending ? html`<a class="alert warn mt" href="#/community/${list.find((c) => c.is_humas && c.pending).id}?tab=kelola" style="text-decoration:none;color:inherit">${icon('bell', 18)}<div class="small"><b>${humasPending} pendaftar</b> menunggu persetujuanmu sebagai Humas.</div></a>` : ''}
      <h3 class="mt">Explore ${explore.length ? html`<span class="xs muted">· belum kamu ikuti</span>` : ''}</h3>
      <div class="logo-row" role="list">${explore.map((c) => html`<a class="logo-item" role="listitem" href="#/community/${c.id}">${logo(c, 58)}<span>${c.name.replace(/^BRILiaN /, '').replace(/ Club$/, '')}</span>${c.my_status ? html`<i class="dot ${c.my_status === 'MENUNGGU' ? 'mid' : 'gray'}" title="${c.my_status}"></i>` : ''}</a>`)}${explore.length ? '' : html`<p class="small muted">Kamu sudah mengikuti semua komunitas di kategori ini 🎉</p>`}</div></div>
    ${feed.pending.length ? html`<div class="chips">${feed.pending.map((p) => html`<a class="leaf" href="#/community/${p.community_id}">${p.emoji} ${p.name} · menunggu persetujuan</a>`)}</div>` : ''}
    <div class="grid g-main">
      <section class="card"><div class="card-head"><h3 class="mb0">Timeline komunitasku</h3></div>
        <nav class="chips scroll mb" aria-label="Filter timeline">${filtersFor(dim).map(([k, l]) => html`<a class="chip" href="${href({ f: k })}" aria-pressed="${String(k === filter)}">${l}</a>`)}</nav>
        <div data-feed>${hasMineInDim ? (feed.items.length ? html`${feed.items.map((x, i) => html`<div class="feed-wrap" ${i >= 10 ? 'hidden' : ''}>${x.type === 'EVENT' ? eventCard(x, { showComm: true }) : postCard(x, { showComm: true })}</div>`)}${feed.items.length > 10 ? html`<button class="btn ghost block" data-more>Tampilkan lebih banyak (${feed.items.length - 10})</button>` : ''}` : empty('Belum ada kabar untuk filter ini.', '📭'))
          : html`<div class="invite"><div style="font-size:2rem">🧭</div><b>Belum mengikuti komunitas${dim ? ' di kategori ini' : ''}</b><p class="small muted">Temukan komunitas sesuai minatmu:</p>
            <div class="chips" style="justify-content:center">${cats.map((k) => html`<a class="chip" href="#all-${k}" data-jump="all-${k}">${CAT[k] || k}</a>`)}</div></div>`}</div></section>
      <aside class="stack">${sobatSnippet(feed.sobat)}
        <div class="card"><h3>Komunitasku (${mine.length})</h3>${mine.length ? html`<div class="list">${mine.map((c) => html`<a class="rec" href="#/community/${c.id}">${logo(c, 40)}<div class="grow" style="min-width:0"><b class="small">${c.name}</b><div class="xs muted">${c.members} anggota${c.is_humas ? ' · kamu Humas' : c.is_pengurus ? ' · pengurus' : ''}</div></div>${c.pending ? html`<span class="badge mid xs">${c.pending}</span>` : ''}</a>`)}</div>` : html`<p class="small muted">Belum ada. Pilih dari Explore di atas.</p>`}</div></aside></div>
    <section class="card"><h3>Semua komunitas</h3>${cats.map((k) => html`<h4 class="mt" id="all-${k}">${CAT[k] || k}</h4><div class="grid g-auto">${inDim.filter((c) => c.category === k).map((c) => html`<a class="rec" href="#/community/${c.id}">${logo(c, 44)}<div class="grow" style="min-width:0"><b class="small">${c.name}</b><p class="xs muted mb0 clamp2">${c.description}</p><div class="row gap xs">${statusChip(c)}<span class="muted">${c.members} anggota</span></div></div></a>`)}</div>`)}</section>
    <button type="button" class="fab" data-mine aria-label="Komunitasku">${icon('users', 20)}<span>My Community</span>${mine.length ? html`<b>${mine.length}</b>` : ''}</button>
    <p class="xs muted center">${icon('shield', 12)} Grup WhatsApp/Telegram & media sosial berada di luar aplikasi. Kebijakan media sosial BRI tetap berlaku.</p></div>`;
  bindFeed(view);
  on(view, 'click', '[data-more]', (e, b) => { view.querySelectorAll('.feed-wrap[hidden]').forEach((x, i) => { if (i < 10) x.hidden = false; }); const left = view.querySelectorAll('.feed-wrap[hidden]').length; if (left) b.textContent = `Tampilkan lebih banyak (${left})`; else b.remove(); });
  on(view, 'click', '[data-jump]', (e, a) => { e.preventDefault(); document.getElementById(a.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  on(view, 'click', '[data-mine]', () => modal(html`<h2>My Community</h2>${mine.length ? html`<div class="list">${mine.map((c) => html`<a class="rec" href="#/community/${c.id}" data-close>${logo(c, 40)}<div class="grow"><b class="small">${c.name}</b><div class="xs muted">${c.last_message ? `💬 ${c.last_message}` : `${c.members} anggota`}</div></div>${c.pending ? html`<span class="badge mid xs">${c.pending} pendaftar</span>` : ''}</a>`)}</div>` : empty('Belum mengikuti komunitas.', '🤝')}`, { size: 'sheet', label: 'My Community' }));
}

// ---------------- Profil komunitas ----------------
export async function communityProfile(view, params, query = {}) {
  const p = await api.get(`/api/communities/${params.id}/profile`);
  const c = p.community; const member = p.my_status === 'ANGGOTA';
  const canManage = p.is_humas || p.is_pengurus;
  const tabs = [...(member ? [['timeline', 'Timeline']] : []), ['kegiatan', 'Kegiatan'], ['tentang', 'Tentang'], ...(member ? [['chat', 'Chat']] : []), ...(canManage ? [['kelola', `Kelola${p.pending ? ` (${p.pending})` : ''}`]] : [])];
  const tab = tabs.some(([k]) => k === query.tab) ? query.tab : member ? 'timeline' : 'tentang';
  if (tab === 'chat') { location.hash = `#/community/${c.id}/chat`; return; }
  document.getElementById('page-title').textContent = c.name;
  const action = member ? html`<span class="badge ok">✓ Anggota</span>${c.group && !c.group.locked ? extLink(c.group, `btn sm grp-btn p-${c.group.type.toLowerCase()}`, `Grup ${PLAT[c.group.type]} `) : ''}`
    : p.my_status === 'MENUNGGU' ? html`<span class="badge mid">⏳ Menunggu persetujuan Humas</span><button class="btn sm ghost" data-cancelreq>Batalkan</button>`
      : p.my_status === 'DITOLAK' ? html`<span class="badge gray">Belum disetujui</span><span class="xs muted">Alasan: ${p.request.reject_reason} · daftar ulang mulai ${fmtDate(p.request.reapply_at, { dateStyle: 'medium' })}</span>`
        : html`<button class="btn primary" data-join>${icon('plus', 16)} Gabung</button>`;
  let body = '';
  if (tab === 'timeline') {
    body = html`<section class="card"><form class="compose" data-post><textarea name="body" aria-label="Tulis postingan komunitas" rows="2" maxlength="1000" placeholder="Bagikan kabar, ajakan latihan, atau foto kegiatan (teks)…" required minlength="3"></textarea>
      <div class="row gap wrap">${p.is_pengurus ? html`<label class="xs"><input type="checkbox" name="official"> Tandai sebagai info pengurus</label>` : ''}<span class="grow"></span><button class="btn primary sm">Posting</button></div></form>
      <div class="mt">${p.posts.length ? p.posts.map((x) => postCard(x, { moderate: p.is_pengurus })) : empty('Belum ada postingan. Jadilah yang pertama!', '✍️')}</div></section>`;
  } else if (tab === 'kegiatan') {
    body = html`<section class="card">${p.events.length ? p.events.map((e) => eventCard(e)) : empty('Belum ada kegiatan terjadwal.', '📅')}<p class="xs muted mt mb0">Kegiatan & sparing dapat langsung diikuti dan masuk ke kalendermu. Kehadiran dicatat Humas melalui check-in.</p></section>`;
  } else if (tab === 'tentang') {
    body = html`<div class="grid g2"><section class="card"><h3>Tentang</h3><p>${c.description}</p><dl class="kv small">${c.schedule ? html`<dt>Jadwal rutin</dt><dd>${c.schedule}</dd>` : ''}<dt>Kategori</dt><dd>${CAT[c.category] || c.category} · ${DIM[c.dimension].happy}</dd><dt>Anggota</dt><dd>${c.members}</dd></dl>
        ${c.socials?.length ? html`<div class="soc-row mt">${c.socials.map((x) => extLink(x, `soc-chip p-${x.type.toLowerCase()}`, PLAT[x.type] || x.type))}</div>` : ''}
        ${c.group ? html`<p class="xs muted mt mb0">${c.group.locked ? html`${icon('lock', 12)} Undangan grup ${PLAT[c.group.type]} terbuka setelah keanggotaan disetujui.` : ''}</p>` : ''}
        <h3 class="mt">Struktur kepengurusan</h3>${p.structure.length ? html`<div class="org">${p.structure.map((s) => html`<div class="org-item ${s.role === 'HUMAS' ? 'humas' : ''}"><small>${s.role_label}</small><b class="small">${s.name}</b><span class="xs muted">${s.unit || ''}</span></div>`)}<div class="org-item"><small>Anggota</small><b class="small">${c.members} orang</b></div></div>` : html`<p class="small muted">Belum ditetapkan.</p>`}</section>
      <section class="card"><h3>🏆 Wall of Fame</h3>${p.wall.length ? html`<div class="list">${p.wall.map((w) => html`<div class="wof"><b class="small">${w.title}</b><span class="badge xs">${w.year}</span>${w.note ? html`<div class="xs muted">${w.note}</div>` : ''}</div>`)}</div>` : html`<p class="small muted">Prestasi komunitas akan tampil di sini.</p>`}
        <h3 class="mt">Aturan main</h3><ul class="small rules-list">${c.rules.split('\n').filter(Boolean).map((r) => html`<li>${r}</li>`)}</ul>
        ${member ? html`<button class="btn sm ghost mt" data-leave>Keluar dari komunitas</button><p class="xs muted mb0">Poin yang sudah kamu peroleh tetap tersimpan.</p>` : ''}</section></div>`;
  } else if (tab === 'kelola') {
    body = html`<div data-manage>${'Memuat…'}</div>`;
  }
  view.innerHTML = html`<div class="stack">
    <div class="card c-banner" style="--c:${DIM[c.dimension].color};--s:${DIM[c.dimension].soft}"><div class="c-banner-bg" aria-hidden="true">${c.emoji}</div>
      <div class="c-banner-main">${logo(c, 76)}<div class="grow" style="min-width:0"><h1 class="mb0">${c.name}</h1><p class="small mb0">${CAT[c.category] || c.category} · ${c.members} anggota${c.schedule ? ` · ${c.schedule}` : ''}</p></div></div>
      <div class="row gap wrap mt">${action}</div></div>
    <nav class="tabs" aria-label="Bagian komunitas">${tabs.map(([k, l]) => html`<a class="tab ${k === tab ? 'active' : ''}" href="#/community/${c.id}?tab=${k}">${l}</a>`)}</nav>
    ${body}</div>`;
  bindFeed(view);
  on(view, 'click', '[data-join]', () => joinFlow(c.id));
  on(view, 'click', '[data-cancelreq]', async () => { if (await confirmBox('Batalkan pendaftaran?')) { await api.post(`/api/communities/${c.id}/cancel-request`); rerender(); } });
  on(view, 'click', '[data-leave]', async () => { if (await confirmBox('Keluar dari komunitas ini? Saluran chat & timeline akan tertutup, poin tetap tersimpan.', { danger: true })) { await api.post(`/api/communities/${c.id}/leave`); toast('Kamu keluar dari komunitas.'); location.hash = '#/community'; } });
  const form = $('[data-post]', view);
  if (form) form.addEventListener('submit', async (e) => { e.preventDefault(); try { const r = await api.post(`/api/communities/${c.id}/posts`, { body: form.body.value, official: !!form.official?.checked }); toast(r.points ? `Terposting · +${r.points} poin Si SoBat` : 'Terposting', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); } });
  if (tab === 'kelola') manage($('[data-manage]', view), c, p);
}

async function manage(box, c, p) {
  const m = await api.get(`/api/communities/${c.id}/manage`);
  { const nb = box.cloneNode(false); box.replaceWith(nb); box = nb; } // elemen baru tiap muat ulang agar listener tidak menumpuk
  const pend = m.requests.filter((r) => r.status === 'MENUNGGU'); const hist = m.requests.filter((r) => r.status !== 'MENUNGGU');
  box.innerHTML = String(html`<div class="stack">
    ${m.is_humas ? html`<section class="card"><div class="card-head"><h3 class="mb0">Pendaftar menunggu (${pend.length})</h3><span class="xs muted">Pengingat otomatis bila > ${m.approval_days} hari</span></div>
      ${pend.length ? html`<div class="list">${pend.map((r) => html`<div class="req ${r.overdue ? 'overdue' : ''}"><div class="row gap nowrap"><b class="grow">${r.name}</b>${r.overdue ? html`<span class="badge low xs">> ${m.approval_days} hari</span>` : ''}<span class="xs muted">${relTime(r.created_at)}</span></div>
        <div class="xs muted">PN ${r.pn} · ${r.unit || '-'}</div>${r.experience ? html`<div class="small"><b>Pengalaman:</b> ${r.experience}</div>` : ''}<div class="small"><b>Alasan:</b> ${r.reason}</div>
        <div class="row gap wrap mt-xs"><button class="btn sm primary" data-ok="${r.id}">Setujui</button><button class="btn sm ghost" data-no="${r.id}">Tolak</button>${r.wa_link ? html`<a class="btn sm wa" href="${safeHref(r.wa_link, '#/community')}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}</div></div>`)}</div>` : html`<p class="small muted">Tidak ada pendaftar menunggu.</p>`}
      ${hist.length ? html`<details class="mt"><summary class="small bold" style="cursor:pointer">Riwayat persetujuan (${hist.length})</summary><table class="tbl mt-xs"><thead><tr><th>Pendaftar</th><th>Status</th><th>Diproses oleh</th><th>Tanggal</th></tr></thead><tbody>${hist.map((r) => html`<tr><td class="small">${r.name}</td><td><span class="badge ${r.status === 'DISETUJUI' ? 'ok' : r.status === 'DITOLAK' ? 'gray' : ''} xs">${r.status}</span>${r.reject_reason ? html`<div class="xs muted">${r.reject_reason}</div>` : ''}</td><td class="small">${r.decided_by || '-'}</td><td class="small">${fmtDate(r.decided_at || r.created_at)}</td></tr>`)}</tbody></table></details>` : ''}</section>` : ''}
    ${m.reported.length ? html`<section class="card"><h3>Postingan dilaporkan</h3>${m.reported.map((r) => html`<div class="req"><p class="small mb0">${r.body}</p><div class="xs muted">${r.author} · ${r.reports} laporan: ${r.reasons}</div><div class="row gap mt-xs"><button class="btn sm danger" data-hide="${r.id}">Sembunyikan</button></div></div>`)}</section>` : ''}
    <section class="card"><div class="card-head"><h3 class="mb0">Kegiatan & kehadiran</h3><button class="btn sm primary" data-newev>${icon('plus', 14)} Kegiatan baru</button></div>
      ${m.events.length ? m.events.map((e) => html`<details class="att"><summary><b class="small">${KIND[e.kind]?.[1] || '📌'} ${e.title}</b> <span class="xs muted">${fmtDate(e.start_at)} ${fmtTime(e.start_at)} · ${e.attendees.filter((a) => a.status === 'HADIR').length} hadir</span></summary>
        ${!m.is_humas ? html`<p class="xs muted">Kehadiran dicatat oleh Humas.</p>` : !e.started ? html`<p class="xs muted">Check-in kehadiran dibuka saat kegiatan berlangsung.</p>` : html`<input type="search" class="mt-xs" placeholder="Cari anggota…" data-attq aria-label="Cari anggota"><div class="att-list">${e.attendees.map((a) => html`<label class="att-row" data-n="${a.name.toLowerCase()}"><input type="checkbox" data-att="${e.id}" value="${a.user_id}" ${a.status === 'HADIR' ? 'checked' : ''}><span class="grow small">${a.name}<small class="muted"> · ${a.unit || ''}${a.status === 'TERDAFTAR' ? ' · daftar' : ''}</small></span></label>`)}</div>`}</details>`) : html`<p class="small muted">Belum ada kegiatan.</p>`}</section>
    <section class="card"><h3>Profil komunitas</h3><form data-prof><label class="field"><span>Deskripsi</span><textarea name="description" rows="2" maxlength="300" required>${m.profile.description}</textarea></label>
      <label class="field"><span>Jadwal rutin</span><input name="schedule" maxlength="120" value="${m.profile.schedule || ''}"></label>
      <label class="field"><span>Aturan main (satu per baris)</span><textarea name="rules" rows="4" maxlength="1500">${m.profile.rules}</textarea></label>
      <label class="field"><span>Wall of Fame (satu per baris: judul | tahun | catatan)</span><textarea name="wall" rows="3">${m.profile.wall.map((w) => [w.title, w.year, w.note].join(' | ')).join('\n')}</textarea></label>
      <button class="btn primary">Simpan profil</button><p class="xs muted mt-xs mb0">Perubahan struktur pengurus & penetapan Humas dilakukan oleh admin divisi.</p></form></section></div>`);
  const refresh = () => manage(box, c, p);
  on(box, 'click', '[data-ok]', async (e, b) => { b.disabled = true; try { await api.post(`/api/community-requests/${b.dataset.ok}/decide`, { approve: true }); toast('Pendaftar disetujui & diberi notifikasi.', 'success'); refresh(); } catch (ex) { b.disabled = false; toast(ex.message, 'error'); } });
  on(box, 'click', '[data-no]', (e, b) => modal(html`<h2>Tolak pendaftaran</h2><form data-f><label class="field"><span>Alasan (dikirim ke pendaftar)</span><textarea name="reason" rows="3" required minlength="5" maxlength="300"></textarea></label><button class="btn danger block">Tolak & kirim notifikasi</button></form>`,
    { label: 'Tolak', onMount: (mm, close) => $('[data-f]', mm).addEventListener('submit', async (ev) => { ev.preventDefault(); try { await api.post(`/api/community-requests/${b.dataset.no}/decide`, { approve: false, reason: ev.target.reason.value }); close(); toast('Pendaftar diberi tahu.'); refresh(); } catch (ex) { toast(ex.message, 'error'); } }) }));
  on(box, 'change', '[data-att]', async (e, cb) => { try { const r = await api.post(`/api/communities/${c.id}/attend`, { event_id: Number(cb.dataset.att), user_id: Number(cb.value), present: cb.checked }); toast(cb.checked ? `Hadir tercatat${r.points ? ` · +${r.points} poin` : ''}` : 'Kehadiran dibatalkan'); } catch (ex) { cb.checked = !cb.checked; toast(ex.message, 'error'); } });
  on(box, 'input', '[data-attq]', (e, inp) => { const q = inp.value.toLowerCase(); $$('[data-n]', inp.parentElement).forEach((r) => { r.hidden = q && !r.dataset.n.includes(q); }); });
  on(box, 'click', '[data-newev]', () => modal(html`<h2>Kegiatan baru</h2><form data-f><label class="field"><span>Judul</span><input name="title" required minlength="3" maxlength="120"></label>
    <div class="grid g2"><label class="field"><span>Jenis</span><select name="kind">${m.kinds.map((k) => html`<option value="${k}">${KIND[k][1]} ${KIND[k][0]}</option>`)}</select></label><label class="field"><span>Kuota (opsional)</span><input name="quota" type="number" min="1" max="5000"></label>
    <label class="field"><span>Tanggal</span><input name="date" type="date" required></label><label class="field"><span>Jam mulai</span><input name="time" type="time" required value="16:00"></label></div>
    <label class="field"><span>Lokasi</span><input name="location" maxlength="120" required></label><label class="field"><span>Keterangan</span><textarea name="description" rows="2" maxlength="500"></textarea></label><button class="btn primary block">Simpan & beri tahu anggota</button></form>`,
  { label: 'Kegiatan baru', onMount: (mm, close) => $('[data-f]', mm).addEventListener('submit', async (ev) => { ev.preventDefault(); const f = ev.target; try { await api.post(`/api/communities/${c.id}/events`, { title: f.title.value, kind: f.kind.value, quota: f.quota.value || null, date: f.date.value, time: f.time.value, location: f.location.value, description: f.description.value }); close(); toast('Kegiatan dibuat & anggota diberi tahu.', 'success'); refresh(); } catch (ex) { toast(ex.message, 'error'); } }) }));
  const pf = $('[data-prof]', box);
  pf.addEventListener('submit', async (e) => { e.preventDefault(); const wall = pf.wall.value.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((x) => x[0]).map(([title, year, note]) => ({ title, year: year || '', note: note || '' }));
    try { await api.put(`/api/communities/${c.id}/profile-edit`, { description: pf.description.value, schedule: pf.schedule.value, rules: pf.rules.value, wall }); toast('Profil komunitas disimpan.', 'success'); } catch (ex) { toast(ex.message, 'error'); } });
}
