// Program Builder — blok halaman program yang dapat dipakai ulang.
// Halaman program pegawai & pratinjau admin dirender dari daftar blok yang sama (programs.config.blocks),
// sehingga program baru cukup dikonfigurasi, tanpa menambah kode. Jenis blok baru: tambahkan di BLOCK_DEFS + renderer.
import { html, DIM, fmtDateTime, safeHref } from './core.js';
import { icon } from './art.js';

export const SERVICES = { HSC: 'Konseling HSC — Teman Cerita', CFP: 'Konsultasi Certified Financial Planner', KESEHATAN: 'Konsultasi Kesehatan BRIMEDIKA', RHCBP: 'Ngobrol dengan RHCBP' };
export const CALCS = { darurat: 'Dana Darurat', cicilan: 'Kesehatan Cicilan', tabungan: 'Rencana Tabungan', pendidikan: 'Dana Pendidikan Anak', asuransi: 'Kebutuhan Proteksi', investasi: 'Investasi', pensiun: 'Dana Pensiun', aruskas: 'Arus Kas Pensiun' };
const JOIN = { TERTARIK: 'Tandai saya tertarik', DAFTAR: 'Ikut program ini', PENGINGAT: 'Aktifkan pengingat' };

/** Definisi blok: label, ikon, penjelasan, dan isian di builder. */
export const BLOCK_DEFS = {
  teks: { label: 'Teks & panduan', icon: 'file', desc: 'Penjelasan, langkah, atau poin penting.', fields: [['title', 'Judul bagian', 'text'], ['body', 'Isi — baris diawali "- " menjadi poin, "1. " menjadi langkah', 'textarea']] },
  jadwal: { label: 'Jadwal kegiatan', icon: 'calendar', desc: 'Otomatis menampilkan agenda kalender yang terhubung ke program ini (pegawai bisa langsung daftar).', fields: [['title', 'Judul', 'text']] },
  ikut: { label: 'Tombol ikut / pengingat', icon: 'bell', desc: 'Pegawai menandai ikut atau mengaktifkan pengingat — tercatat sebagai partisipasi.', fields: [['mode', 'Jenis tombol', 'select', Object.entries(JOIN)], ['label', 'Teks tombol (opsional)', 'text']] },
  challenge: { label: 'Challenge & leaderboard', icon: 'trophy', desc: 'Pencatatan aktivitas harian, poin, dan papan peringkat (pakai template Challenge).', fields: [['label', 'Teks tombol', 'text'], ['note', 'Catatan aturan singkat', 'text']] },
  layanan: { label: 'Booking layanan', icon: 'phone', desc: 'Tombol menuju jadwal konsultasi HSC / CFP / dokter / RHCBP.', fields: [['service', 'Layanan', 'select', Object.entries(SERVICES)], ['label', 'Teks tombol (opsional)', 'text']] },
  konten: { label: 'Konten terkait', icon: 'book', desc: 'Artikel, video, dan audio (berdasarkan seri atau aspek program).', fields: [['title', 'Judul', 'text'], ['series', 'Seri konten (opsional, mis. BRILiaN Talks)', 'text']] },
  komunitas: { label: 'Komunitas', icon: 'users', desc: 'Kartu komunitas yang bisa langsung diikuti.', fields: [['title', 'Judul', 'text'], ['ids', 'Pilih komunitas', 'communities']] },
  kalkulator: { label: 'Kalkulator finansial', icon: 'wallet', desc: 'Tombol menuju kalkulator finansial.', fields: [['calc', 'Kalkulator', 'select', Object.entries(CALCS)], ['label', 'Teks tombol (opsional)', 'text']] },
  tautan: { label: 'Tombol tautan', icon: 'right', desc: 'Tautan ke halaman aplikasi (#/…) atau situs resmi (https://…).', fields: [['label', 'Teks tombol', 'text'], ['url', 'Alamat tautan', 'text']] },
  faq: { label: 'Tanya jawab (FAQ)', icon: 'chat', desc: 'Pertanyaan umum dalam bentuk lipatan.', fields: [['title', 'Judul', 'text'], ['items', 'Satu baris per pertanyaan: Pertanyaan? | Jawaban', 'faq']] },
};

/** Template siap pakai: titik awal yang langsung bisa diubah. */
export const TEMPLATES = [
  { key: 'EVENT', label: 'Kegiatan / event', icon: 'calendar', kind: 'EVENT', desc: 'Sesi rutin atau acara yang dijadwalkan di kalender.', blocks: [{ type: 'teks', title: 'Tentang kegiatan', body: '' }, { type: 'jadwal' }, { type: 'ikut', mode: 'TERTARIK' }] },
  { key: 'CHALLENGE', label: 'Challenge', icon: 'trophy', kind: 'CHALLENGE', desc: 'Tantangan dengan pencatatan aktivitas & leaderboard.', blocks: [{ type: 'teks', title: 'Cara ikut', body: '1. Tekan Buka challenge\n2. Catat aktivitasmu setiap hari\n3. Kumpulkan poin bersama tim' }, { type: 'challenge', label: 'Buka challenge' }, { type: 'jadwal' }] },
  { key: 'BOOKING', label: 'Layanan konsultasi', icon: 'phone', kind: 'BOOKING', desc: 'Konsultasi dengan psikolog, CFP, dokter, atau RHCBP.', blocks: [{ type: 'teks', title: 'Tentang layanan', body: '' }, { type: 'layanan', service: 'HSC' }, { type: 'faq', items: [{ q: 'Apakah rahasia?', a: 'Ya. Isi sesi tidak dibagikan kepada atasan maupun HC.' }] }] },
  { key: 'EDUKASI', label: 'Edukasi & konten', icon: 'book', kind: 'EDUKASI', desc: 'Kumpulan artikel, video, atau rekaman sesi.', blocks: [{ type: 'teks', title: 'Yang akan kamu pelajari', body: '- \n- ' }, { type: 'konten', limit: 6 }] },
  { key: 'KOMUNITAS', label: 'Komunitas', icon: 'users', kind: 'KOMUNITAS', desc: 'Ajak pegawai bergabung ke komunitas minat.', blocks: [{ type: 'teks', title: 'Tentang komunitas', body: '' }, { type: 'komunitas', ids: [] }, { type: 'jadwal' }] },
  { key: 'INFO', label: 'Informasi / panduan', icon: 'file', kind: 'INFO', desc: 'Panduan langkah demi langkah, kebijakan, atau prosedur.', blocks: [{ type: 'teks', title: 'Langkah-langkah', body: '1. \n2. \n3. ' }, { type: 'faq', items: [] }, { type: 'tautan', label: 'Buka layanan', url: '#/explore' }] },
  { key: 'PENGINGAT', label: 'Pengingat', icon: 'bell', kind: 'PENGINGAT', desc: 'Pegawai mengaktifkan pengingat (mis. jadwal MCU).', blocks: [{ type: 'teks', title: 'Mengapa penting', body: '' }, { type: 'ikut', mode: 'PENGINGAT' }] },
  { key: 'KOSONG', label: 'Rakit sendiri', icon: 'grid', kind: 'EVENT', desc: 'Mulai dari halaman kosong lalu tambahkan blok.', blocks: [{ type: 'teks', title: '', body: '' }] },
];

/** Susunan bawaan untuk program lama yang belum punya konfigurasi blok. */
const LEGACY_TEXT = {
  KLAIM: { title: 'Cara mengajukan klaim', body: '1. Simpan kuitansi asli, resume medis, dan resep dari fasilitas kesehatan.\n2. Ajukan klaim melalui BRILiaN Apps › Employee Services › Klaim Kesehatan maksimal 30 hari setelah perawatan.\n3. Pantau status klaim di menu yang sama. Hubungi HC unit kerja bila ada kendala.' },
  'MCU-REM': { title: 'Tentang pengingat', body: 'Aktifkan pengingat untuk mendapatkan notifikasi jadwal MCU tahunan. Ringkasan poin kritis hasil MCU (tekanan darah, kolesterol, gula darah, asam urat, mata) akan tampil setelah integrasi dengan data BRIMEDIKA.' },
};
export function defaultBlocks(p) {
  const b = [];
  if (LEGACY_TEXT[p.code]) b.push({ type: 'teks', ...LEGACY_TEXT[p.code] });
  const act = p.action || '';
  if (p.kind === 'CHALLENGE') b.push({ type: 'challenge', label: 'Buka challenge' });
  else if (p.kind === 'BOOKING') b.push({ type: 'layanan', service: (act.match(/#\/booking\/(\w+)/) || [])[1] || 'HSC' });
  else if (p.kind === 'KALKULATOR') b.push({ type: 'tautan', label: 'Buka kalkulator', url: act || '#/finance' });
  else if (p.kind === 'KOMUNITAS') b.push({ type: 'tautan', label: 'Pilih komunitas', url: '#/community' });
  else if (p.kind === 'EDUKASI') b.push({ type: 'tautan', label: 'Buka konten', url: act || '#/content' });
  if (['PENGINGAT', 'INFO', 'EVENT', 'MCU'].includes(p.kind)) b.push({ type: 'ikut', mode: p.kind === 'PENGINGAT' ? 'PENGINGAT' : 'TERTARIK' });
  b.push({ type: 'jadwal' }, { type: 'konten' });
  return b;
}
export const blocksOf = (p) => (p.config?.blocks?.length ? p.config.blocks : defaultBlocks(p));

// ---------- Renderer ----------
function richText(body) {
  const lines = String(body || '').split('\n'); const out = []; let list = null;
  const flush = () => { if (list) { out.push(list.type === 'ol' ? html`<ol class="small">${list.items.map((x) => html`<li>${x}</li>`)}</ol>` : html`<ul class="small">${list.items.map((x) => html`<li>${x}</li>`)}</ul>`); list = null; } };
  for (const raw of lines) {
    const l = raw.trim();
    const m = l.match(/^(\d+)[.)]\s+(.*)$/); const u = l.match(/^[-•*]\s+(.*)$/);
    if (m || u) { const type = m ? 'ol' : 'ul'; if (!list || list.type !== type) { flush(); list = { type, items: [] }; } const t = (m ? m[2] : u[1]).trim(); if (t) list.items.push(t); continue; }
    flush(); if (l) out.push(html`<p class="small">${l}</p>`);
  }
  flush(); return out;
}
const ACTION = new Set(['ikut', 'challenge', 'layanan', 'kalkulator', 'tautan']);
function actionBtn(b, p, ctx, primary) {
  const cls = `btn ${primary ? 'primary' : 'ghost'}`;
  if (b.type === 'ikut') return ctx.preview ? html`<button class="${cls}" type="button" disabled>${b.label || JOIN[b.mode] || JOIN.TERTARIK}</button>`
    : html`<button class="${cls}" data-join ${ctx.joined ? 'disabled' : ''}>${ctx.joined ? '✓ Sudah diikuti' : b.label || JOIN[b.mode] || JOIN.TERTARIK}</button>`;
  const link = (href, label) => html`<a class="${cls}" href="${ctx.preview ? '#' : href}" ${ctx.preview ? 'data-noop' : ''}>${label}</a>`;
  if (b.type === 'challenge') return link(`#/challenge/${encodeURIComponent(p.code || '')}`, b.label || 'Buka challenge');
  if (b.type === 'layanan') return link(`#/booking/${b.service}`, b.label || `Booking ${SERVICES[b.service] || 'layanan'}`);
  if (b.type === 'kalkulator') return link(`#/finance/${b.calc}`, b.label || `Kalkulator ${CALCS[b.calc] || ''}`);
  if (b.type === 'tautan') return link(safeHref(b.url, '#/explore'), b.label || 'Buka tautan');
  return '';
}
function blockCard(b, p, ctx) {
  if (b.type === 'teks') return (b.title || b.body) ? html`<div class="card">${b.title ? html`<h3>${b.title}</h3>` : ''}${richText(b.body)}${!b.body && ctx.preview ? html`<p class="small muted">Tulis isi bagian ini…</p>` : ''}</div>` : '';
  if (b.type === 'jadwal') {
    const evs = ctx.events || [];
    if (!evs.length) return ctx.preview ? html`<div class="card"><h3>${b.title || 'Jadwal kegiatan'}</h3><p class="small muted mb0">Agenda kalender yang dihubungkan ke program ini akan tampil di sini secara otomatis.</p></div>` : '';
    return html`<div class="card"><h3>${b.title || 'Jadwal kegiatan'}</h3><div class="list">${evs.map((e) => html`<div class="ev-item"><div class="ev-date"><small>${new Date(e.start_at).toLocaleDateString('id-ID', { month: 'short' })}</small><b>${new Date(e.start_at).getDate()}</b></div><div style="flex:1;min-width:0"><b>${e.title}</b><div class="small muted">${fmtDateTime(e.start_at)} · ${e.location}</div><div class="xs muted">${e.registered}${e.quota ? '/' + e.quota : ''} pendaftar</div></div>
      ${e.my_status && e.my_status !== 'BATAL' ? html`<span class="badge ok">${e.my_status === 'HADIR' ? 'Hadir' : 'Terdaftar'}</span>` : e.kind === 'DONOR' ? html`<a class="btn sm primary" href="#/donor">Pilih jam</a>` : e.kind === 'WELLNESS' ? html`<a class="btn sm primary" href="#/wellness-day">Daftar</a>` : html`<button class="btn sm primary" data-reg="${e.id}">Daftar</button>`}</div>`)}</div></div>`;
  }
  if (b.type === 'konten') {
    const cs = ctx.contents || [];
    if (!cs.length) return ctx.preview ? html`<div class="card"><h3>${b.title || 'Konten terkait'}</h3><p class="small muted mb0">${b.series ? `Konten seri "${b.series}"` : 'Konten aspek program ini'} akan tampil di sini.</p></div>` : '';
    return html`<div class="card"><h3>${b.title || 'Konten terkait'}</h3><div class="grid g2">${cs.map((c) => html`<a class="rec" href="#/content/${c.id}"><div class="rec-ico" style="background:${DIM[c.dimension]?.soft};color:${DIM[c.dimension]?.color}">${icon(c.type === 'VIDEO' ? 'play' : 'book', 20)}</div><div class="grow"><b class="small">${c.title}</b><div class="xs muted">${c.summary || ''}</div></div></a>`)}</div></div>`;
  }
  if (b.type === 'komunitas') {
    const cs = (ctx.communities || []).filter((c) => (b.ids || []).includes(c.id));
    if (!cs.length) return ctx.preview ? html`<div class="card"><h3>${b.title || 'Komunitas'}</h3><p class="small muted mb0">Pilih komunitas di pengaturan blok.</p></div>` : '';
    return html`<div class="card"><h3>${b.title || 'Komunitas'}</h3><div class="grid g2">${cs.map((c) => html`<div class="rec"><div class="rec-ico" style="background:${DIM[c.dimension]?.soft};font-size:1.4rem">${c.emoji}</div><div class="grow"><b class="small">${c.name}</b><div class="xs muted">${c.description || ''}</div></div>
      ${ctx.preview ? '' : c.joined ? html`<a class="btn sm" href="#/community/${c.id}">Buka chat</a>` : html`<button class="btn sm primary" data-join-comm="${c.id}">Gabung</button>`}</div>`)}</div></div>`;
  }
  if (b.type === 'faq') {
    const items = b.items || [];
    if (!items.length) return ctx.preview ? html`<div class="card"><h3>${b.title || 'Pertanyaan umum'}</h3><p class="small muted mb0">Tambahkan pertanyaan & jawaban.</p></div>` : '';
    return html`<div class="card"><h3>${b.title || 'Pertanyaan umum'}</h3>${items.map((x) => html`<details class="faq"><summary>${x.q}</summary><p class="small">${x.a}</p></details>`)}</div>`;
  }
  return '';
}
/** Render seluruh halaman program dari blok. ctx: { preview, events, contents, communities, joined } */
export function renderBlocks(p, blocks, ctx = {}) {
  const out = []; let row = [];
  const flush = () => { if (row.length) { out.push(html`<div class="row gap wrap">${row}</div>`); row = []; } };
  let firstAction = true;
  for (const b of blocks) {
    if (ACTION.has(b.type)) { row.push(actionBtn(b, p, ctx, firstAction)); firstAction = false; continue; }
    flush(); out.push(blockCard(b, p, ctx));
  }
  flush(); return out;
}
