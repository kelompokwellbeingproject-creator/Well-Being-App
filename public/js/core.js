// Inti SPA: API client, templating aman (auto-escape), router hash, toast, modal, format.
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s ?? ''));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rend = (v) => (v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(rend).join('') : esc(v));
// Lapis kedua anti-XSS: href dari data hanya boleh rute aplikasi (#/...) atau https://.
export const safeHref = (u, fallback = '#/home') => (typeof u === 'string' && (/^#\/[\w\-/?=&%.,]*$/.test(u) || /^https:\/\/[^\s"'<>]+$/i.test(u)) ? u : fallback);
export function html(strs, ...vals) { let o = strs[0]; vals.forEach((v, i) => { o += rend(v) + strs[i + 1]; }); return new Raw(o); }

export const state = { me: null, unread: 0 };

// Identitas aplikasi — satu tempat untuk mengganti logo/nama (mis. logo BRIVana: taruh file di public/assets/ lalu ubah `logo`).
export const BRAND = {
  name: 'BRIVANA', tagline: 'Your Journey to Better Living',
  icon: 'assets/brivana-icon.svg', iconSmall: 'assets/brivana-icon-small.svg', mark: 'assets/brivana-mark.svg', markWhite: 'assets/brivana-mark-white.svg',
};
// Wordmark: "BRI" biru tua + "VANA" biru cerah (versi negatif di latar gelap).
export const wordmark = (negative = false, cls = '') => raw(`<span class="wordmark ${negative ? 'neg' : ''} ${cls}" aria-label="BRIVANA"><b>BRI</b><i>VANA</i></span>`);

// Klik ganda / kirim ganda: permintaan ubah-data yang identik dan masih berjalan memakai hasil yang sama, tidak dikirim dua kali.
const inflight = new Map();
function request(method, url, body) {
  if (method === 'GET') return send(method, url, body);
  const k = `${method} ${url} ${JSON.stringify(body ?? null)}`;
  if (!inflight.has(k)) inflight.set(k, send(method, url, body).finally(() => inflight.delete(k)));
  return inflight.get(k);
}
async function send(method, url, body) {
  // Versi HTML statis: permintaan dilayani oleh "server" yang berjalan di browser (lihat demo/).
  if (window.WB_DEMO) {
    const r = await window.WB_DEMO.request(method, url, body);
    if (r.status === 401 && !url.includes('/auth/')) { state.me = null; location.hash = '#/login'; throw new Error(r.data?.error || 'Sesi berakhir'); }
    if (r.status >= 400) { const e = new Error(r.data?.error || `Kesalahan ${r.status}`); e.status = r.status; e.data = r.data; throw e; }
    return r.data;
  }
  let res;
  try { res = await fetch(url, {
    method, credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'wellbeing-hub' },
    body: body ? JSON.stringify(body) : undefined,
  }); } catch { const e = new Error('Koneksi terputus. Periksa jaringanmu lalu coba lagi.'); e.status = 0; throw e; }
  let data = null;
  try { data = await res.json(); } catch { /* kosong */ }
  if (res.status === 401 && !url.includes('/auth/')) { state.me = null; location.hash = '#/login'; const e = new Error(data?.error || 'Sesi berakhir'); e.status = 401; throw e; }
  if (!res.ok) { const e = new Error(data?.error || `Kesalahan ${res.status}`); e.status = res.status; e.data = data; throw e; }
  return data;
}
export const api = {
  get: (u) => request('GET', u), post: (u, b = {}) => request('POST', u, b), put: (u, b = {}) => request('PUT', u, b), del: (u) => request('DELETE', u),
};

// ---------- Format ----------
export const DIM = {
  PHYSIC: { label: 'Physic', happy: 'Happy Physic', color: '#307FE2', soft: '#E6F0FC', tag: 'Tubuh sehat, energi untuk melangkah lebih jauh' },
  SOUL: { label: 'Soul', happy: 'Happy Soul', color: '#E8578A', soft: '#FDE9F0', tag: 'Pikiran tenang, hati yang lebih kuat' },
  SOCIAL: { label: 'Social', happy: 'Happy Social', color: '#22A447', soft: '#E5F7E8', tag: 'Bersama, kita ciptakan dampak lebih luas' },
  FINANCIAL: { label: 'Financial', happy: 'Happy Financial', color: '#E59A12', soft: '#FDF2DC', tag: 'Kelola keuangan bijak untuk masa depan cerah' },
};
export const DIMS = ['PHYSIC', 'SOUL', 'SOCIAL', 'FINANCIAL'];
export const CAT = {
  BAIK: { label: 'Baik', cls: 'ok', alt: 'Tinggi' },
  PENGUATAN: { label: 'Perlu Penguatan', cls: 'mid', alt: 'Sedang' },
  DUKUNGAN: { label: 'Perlu Dukungan', cls: 'low', alt: 'Rendah' },
};
export const MOODS = {
  CERAH: { label: 'Cerah', feel: 'Bahagia', color: '#F5B301' },
  BERAWAN: { label: 'Berawan', feel: 'Tenang / netral', color: '#8FB3DE' },
  BERANGIN: { label: 'Berangin', feel: 'Cemas / gelisah', color: '#71C5E8' },
  HUJAN: { label: 'Hujan', feel: 'Sedih / lelah', color: '#5B7DB1' },
  BADAI: { label: 'Badai', feel: 'Marah / stres berat', color: '#4B4F7A' },
};
export const MOOD_KEYS = Object.keys(MOODS);
const LOCALE = 'id-ID';
export const fmtDate = (d, o = { dateStyle: 'medium' }) => (d ? new Date(d).toLocaleDateString(LOCALE, o) : '-');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');
export const fmtTime = (d) => new Date(d).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
export const fmtRp = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString(LOCALE);
export const fmtNum = (n, d = 0) => (n == null ? '-' : Number(n).toLocaleString(LOCALE, { maximumFractionDigits: d, minimumFractionDigits: d }));
export const ymd = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
// Jam mengikuti server (termasuk tanggal simulasi) dan terus berjalan selama aplikasi terbuka, bukan berhenti di waktu masuk.
let clockOffset = 0;
export const syncClock = (serverIso) => { const t = Date.parse(serverIso); clockOffset = Number.isNaN(t) ? 0 : t - Date.now(); };
export const today = () => new Date(Date.now() + clockOffset);
export const relTime = (d) => {
  const s = (today() - new Date(d)) / 1000;
  if (s < 60) return 'baru saja'; if (s < 3600) return `${Math.floor(s / 60)} menit lalu`; if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} hari lalu`; return fmtDate(d);
};
export const initials = (n = '') => n.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const has = (role) => state.me?.user?.roles?.includes(role);

// ---------- DOM helpers ----------
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function on(root, type, sel, fn) { root.addEventListener(type, (e) => { const t = e.target.closest(sel); if (t && root.contains(t)) fn(e, t); }); }
export function formData(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  }
  return o;
}

export function toast(msg, type = 'info') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  const t = document.createElement('div');
  t.className = `toast ${type}`; t.textContent = msg;
  box.append(t);
  setTimeout(() => t.classList.add('out'), 3600); setTimeout(() => t.remove(), 4000);
}

export const reducedMotion = () => document.documentElement.dataset.motion === 'reduce' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
export function modal(content, { onMount, onClose, size = '', dismissible = true, label = 'Dialog' } = {}) {
  const opener = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" tabindex="-1" aria-label="${esc(label)}">${dismissible ? '<button class="modal-x" data-close aria-label="Tutup">×</button>' : ''}${rend(content)}</div>`;
  document.body.append(wrap);
  document.body.classList.add('no-scroll');
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    document.removeEventListener('keydown', onKey, true);
    wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180);
    if (!document.querySelector('.modal-wrap:not(.out)')) document.body.classList.remove('no-scroll'); // dialog lain masih terbuka → latar tetap terkunci
    if (opener?.isConnected) opener.focus?.({ preventScroll: true }); // fokus kembali ke tombol pembuka
    onClose?.();
  };
  // Keyboard: Esc menutup dialog teratas, Tab berputar di dalam dialog.
  const onKey = (e) => {
    if (!wrap.isConnected) { document.removeEventListener('keydown', onKey, true); return; }
    if ([...document.querySelectorAll('.modal-wrap:not(.out)')].at(-1) !== wrap) return;
    if (e.key === 'Escape' && dismissible) { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...m.querySelectorAll(FOCUSABLE)].filter((x) => x.getClientRects().length); if (!f.length) return;
    const inside = m.contains(document.activeElement);
    if (e.shiftKey && (!inside || document.activeElement === f[0])) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && (!inside || document.activeElement === f.at(-1))) { e.preventDefault(); f[0].focus(); }
  };
  const m = wrap.querySelector('.modal');
  document.addEventListener('keydown', onKey, true);
  if (dismissible) wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  onMount?.(m, close);
  setTimeout(() => !closed && !m.contains(document.activeElement) && (m.querySelector('[autofocus], button:not(.modal-x), input, select, textarea') || m).focus?.(), 50);
  return { el: m, close };
}
export function confirmBox(message, { ok = 'Ya, lanjutkan', cancel = 'Batal', danger = false } = {}) {
  return new Promise((resolve) => {
    modal(html`<p class="lead">${message}</p><div class="row end gap"><button class="btn ghost" data-no>${cancel}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${ok}</button></div>`, {
      label: 'Konfirmasi', onClose: () => resolve(false), // tombol ×, Esc, atau klik latar = batal
      onMount: (m, close) => { m.querySelector('[data-yes]').onclick = () => { resolve(true); close(); }; m.querySelector('[data-no]').onclick = close; },
    });
  });
}

export function download(url) { if (window.WB_DEMO) return window.WB_DEMO.download(url); const a = document.createElement('a'); a.href = url; a.download = ''; document.body.append(a); a.click(); a.remove(); }

/** Simpan Blob yang dibuat di peramban sebagai file unduhan. */
export function saveFile(blob, filename) {
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = String(filename).replace(/[\\/:*?"<>|]+/g, '-').replace(/[—–]/g, '-'); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// ---------- Charts (Chart.js global) ----------
const charts = new WeakMap();
export function chart(canvas, config) {
  if (!canvas || !window.Chart) return null;
  charts.get(canvas)?.destroy();
  const reduce = reducedMotion();
  window.Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  window.Chart.defaults.color = '#4A5878';
  // Layar sempit: label sumbu tidak dimiringkan & huruf sedikit lebih kecil agar grafik tetap terbaca.
  const narrow = window.innerWidth < 600;
  window.Chart.defaults.font.size = narrow ? 11 : 12;
  if (window.Chart.defaults.scale?.ticks) { window.Chart.defaults.scale.ticks.maxRotation = narrow ? 0 : 50; window.Chart.defaults.scale.ticks.autoSkipPadding = narrow ? 10 : 3; }
  if (window.Chart.defaults.plugins?.legend?.labels) window.Chart.defaults.plugins.legend.labels.boxWidth = narrow ? 10 : 40;
  const c = new window.Chart(canvas, { ...config, options: { responsive: true, maintainAspectRatio: false, animation: reduce ? false : { duration: 600 }, ...config.options } });
  charts.set(canvas, c);
  return c;
}

export const empty = (text, icon = '🌱') => html`<div class="empty"><div class="empty-ico" aria-hidden="true">${icon}</div><p>${text}</p></div>`;
export const loading = () => html`<div class="loading" aria-busy="true"><span class="spinner"></span> Memuat…</div>`;
// Status kegiatan & sesi dalam bahasa yang ramah (kode mentah seperti TIDAK_HADIR tidak ditampilkan).
const STATUS = { DIJADWALKAN: 'Dijadwalkan', SELESAI: 'Selesai', DIBATALKAN: 'Dibatalkan', TIDAK_HADIR: 'Tidak hadir', TERDAFTAR: 'Terdaftar', HADIR: 'Hadir', BATAL: 'Batal' };
export const statusLabel = (s) => STATUS[s] || s || '-';
export const MODE_LABEL = { ONLINE: 'Online (video)', OFFLINE: 'Tatap muka', CHAT: 'Chat', HYBRID: 'Hybrid' };
export const catBadge = (cat) => html`<span class="badge ${CAT[cat]?.cls}">${CAT[cat]?.label || cat}</span>`;
