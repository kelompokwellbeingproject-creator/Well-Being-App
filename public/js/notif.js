// Panel notifikasi mengambang (dibuka dari lonceng di pojok kanan atas).
// Daftar ringkas → klik satu notifikasi → rincian lengkap di panel yang sama (ditandai dibaca).
// Tautan notifikasi selalu lewat safeHref (CLAUDE.md aturan 8).
import { api, html, safeHref, on, $, fmtDateTime, relTime, empty } from './core.js';
import { icon } from './art.js';
import { state } from './core.js';

export const NTYPE = { EVENT: ['📅', 'Kegiatan'], BIRTHDAY: ['🎂', 'Ulang tahun'], NUDGE: ['🌱', 'Pengingat'], SUPPORT_REMINDER: ['💙', 'Dukungan'], ASSESSMENT: ['📝', 'Assessment'], UNIT_ALERT: ['⚠️', 'Perlu intervensi'], REFERRAL: ['🩺', 'Rujukan'], BOOKING: ['🗓️', 'Booking'], INFO: ['📣', 'Informasi'], PROGRAM: ['✨', 'Program'], KOMUNITAS: ['🤝', 'Komunitas'], SOBAT: ['🏅', 'Si SoBat'] };
const typeOf = (n) => NTYPE[n.type] || ['🔔', 'Notifikasi'];
const ico = (n) => html`<span class="n-ico ${n.type === 'UNIT_ALERT' ? 'warn' : ''}" aria-hidden="true">${typeOf(n)[0]}</span>`;
/** Tautan yang layak ditawarkan sebagai "Buka halaman terkait" (bukan halaman notifikasi itu sendiri). */
export const relatedLink = (n) => { const h = safeHref(n.link, ''); return h && !h.startsWith('#/notifications') ? h : ''; };

export const itemHtml = (n) => html`<button type="button" class="n-item ${n.read_at ? '' : 'unread'}" data-nid="${n.id}">
  ${ico(n)}<span class="n-main"><span class="n-top"><b>${n.title}</b><time>${relTime(n.created_at)}</time></span><span class="n-body">${n.body || ''}</span></span>${n.read_at ? '' : html`<i class="n-dot" aria-label="belum dibaca"></i>`}</button>`;

export const detailHtml = (n) => html`<article class="n-detail">
  <div class="n-detail-head">${ico(n)}<div><span class="leaf">${typeOf(n)[1]}</span><h3>${n.title}</h3><time class="xs muted">${fmtDateTime(n.created_at)}</time></div></div>
  <p class="n-detail-body">${n.body || 'Tidak ada rincian tambahan.'}</p>
  ${relatedLink(n) ? html`<a class="btn primary sm" href="${relatedLink(n)}" data-nclose>${icon('right', 14)} Buka halaman terkait</a>` : ''}</article>`;

/** Tandai satu notifikasi dibaca (sekali saja) dan perbarui penghitung. */
export async function markRead(n, setUnread) {
  if (n.read_at) return;
  n.read_at = new Date().toISOString();
  setUnread(state.unread - 1);
  try { await api.post(`/api/notifications/${n.id}/read`); } catch { /* koneksi putus: ditandai lagi saat dibuka berikutnya */ }
}

/** Pasang panel pada wadah lonceng. hooks: { setUnread, markSeen } dari app.js. */
export function mountNotifPanel(wrap, hooks) {
  const btn = $('[data-bell]', wrap), pop = $('[data-npop]', wrap);
  let list = [], view = 'list', current = null;
  const paintList = () => {
    view = 'list';
    pop.innerHTML = String(html`<header class="n-head"><b>Notifikasi</b>${state.unread ? html`<span class="badge orange xs">${state.unread} baru</span>` : ''}<span class="spacer"></span>
        ${state.unread ? html`<button type="button" class="link-btn small" data-nall>Tandai semua dibaca</button>` : ''}<button type="button" class="icon-btn sm" data-nx aria-label="Tutup">${icon('x', 16)}</button></header>
      <div class="n-list">${list.length ? list.map(itemHtml) : empty('Belum ada notifikasi.', '🔔')}</div>
      <footer class="n-foot"><a href="#/notifications" data-nclose>Lihat semua notifikasi</a></footer>`);
  };
  const paintDetail = (n) => {
    view = 'detail'; current = n;
    pop.innerHTML = String(html`<header class="n-head"><button type="button" class="icon-btn sm" data-nback aria-label="Kembali ke daftar">${icon('back', 16)}</button><b>Rincian notifikasi</b><span class="spacer"></span><button type="button" class="icon-btn sm" data-nx aria-label="Tutup">${icon('x', 16)}</button></header>
      <div class="n-scroll">${detailHtml(n)}</div>`);
    $('[data-nback]', pop)?.focus();
  };
  const load = async () => { try { list = await api.get('/api/notifications'); } catch { list = []; } if (view === 'list' && !pop.hidden) paintList(); };
  const open = async () => {
    pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); hooks.markSeen();
    pop.innerHTML = String(html`<div class="n-loading small muted">Memuat notifikasi…</div>`); view = 'list';
    await load(); $('.n-item, [data-nx]', pop)?.focus();
  };
  const close = () => { if (pop.hidden) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); pop.hidden ? open() : close(); });
  // Klik di luar menutup panel. Elemen yang baru saja diganti isinya (mis. item yang diklik) sudah lepas dari
  // dokumen, jadi bukan klik di luar.
  document.addEventListener('click', (e) => { if (pop.hidden || !e.target.isConnected || e.target.closest('.npop-wrap') || e.target.closest('[data-open-notif]')) return; close(); }, { signal: hooks.signal });
  pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (view === 'detail') paintList(); else { close(); btn.focus(); } } });
  on(pop, 'click', '[data-nx]', () => { close(); btn.focus(); });
  on(pop, 'click', '[data-nclose]', () => close());
  on(pop, 'click', '[data-nback]', () => { paintList(); $(`[data-nid="${current?.id}"]`, pop)?.focus(); });
  on(pop, 'click', '[data-nid]', (e, b) => { const n = list.find((x) => x.id === Number(b.dataset.nid)); if (!n) return; markRead(n, hooks.setUnread); paintDetail(n); });
  on(pop, 'click', '[data-nall]', async () => { await api.post('/api/notifications/read-all'); list.forEach((n) => { n.read_at = n.read_at || new Date().toISOString(); }); hooks.setUnread(0); paintList(); });
  // Notifikasi baru masuk saat panel terbuka → daftar diperbarui.
  window.addEventListener('wb-notif', () => { if (!pop.hidden && view === 'list') load(); }, { signal: hooks.signal });
  return { open, close };
}
