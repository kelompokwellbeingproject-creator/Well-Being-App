// Laporan Monitoring Wellbeing → PowerPoint dengan "Format Laporan KP dan RO" (template resmi BRI).
// Hanya memakai data agregat yang sama dengan halaman Cetak Laporan (tidak ada data individu).
// Struktur: Cover → Daftar isi → slide isi (layout White_No Line) → Penutup (layout Closing).
import { Slide, buildDeck, clip, textHeight } from './pptx.js';

const C = { blue: '0C57C2', navy: '0A2E6E', ink: '1F2A44', muted: '5B6785', soft: 'EAF2FC', line: 'D5DEEA', white: 'FFFFFF',
  ok: '1E8E5A', okBg: 'E3F5EC', mid: 'B7770A', midBg: 'FDF2DC', low: 'C93C3C', lowBg: 'FCE8E8', grayBg: 'F1F4F8' };
const X0 = 0.61; const W0 = 12.12; const Y0 = 2.05; const YMAX = 6.95; // area isi layout "White_No Line"
const STAGE_SHORT = ['Ringkasan wilayah', 'Tinjauan Pusat', 'Tindak lanjut', 'Pelaporan', 'Evaluasi'];
const PLAN_ST = { RENCANA: ['Belum mulai', C.muted, C.grayBg], BERJALAN: ['Berjalan', C.blue, C.soft], SELESAI: ['Selesai', C.ok, C.okBg], TERKENDALA: ['Ada kendala', C.low, C.lowBg] };
const VALID = { BELUM: 'Belum direview', VALID: 'Valid', PERLU_REVISI: 'Perlu revisi' };
const short = (n) => String(n || '').replace('Regional Office ', 'RO ').replace('Regional Audit Office ', 'RAO ');
let CUT = { baik: 66.7, penguatan: 33.3 };
const scoreColor = (v) => (v == null ? C.muted : v >= CUT.baik ? C.ok : v >= CUT.penguatan ? C.mid : C.low);
const scoreBg = (v) => (v == null ? null : v >= CUT.baik ? C.okBg : v >= CUT.penguatan ? C.midBg : C.lowBg);
const catNote = () => `Skala 0–100. Kategori: Baik ≥ ${String(CUT.baik).replace('.', ',')} · Perlu Penguatan ${String(CUT.penguatan).replace('.', ',')}–${String(CUT.baik).replace('.', ',')} · Perlu Dukungan < ${String(CUT.penguatan).replace('.', ',')}.`;

function chunk(arr, n) { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out.length ? out : [[]]; }

/** Pembentuk deck: menjaga daftar isi & judul halaman lanjutan. */
class Deck {
  constructor(ctx) { this.ctx = ctx; this.slides = []; this.toc = []; }
  content(title, subtitle, { toc = true, cont = false } = {}) {
    const s = new Slide('content');
    s.ph('title', cont ? `${title} (lanjutan)` : title);
    s.ph('subTitle', subtitle || this.ctx.subtitle);
    if (toc && !cont) this.toc.push(title);
    this.slides.push(s); return s;
  }
}

// ---------- Komponen visual ----------
function kpis(s, items, y = Y0) {
  const gap = 0.3; const w = (W0 - gap * (items.length - 1)) / items.length;
  items.forEach((it, i) => {
    const x = X0 + i * (w + gap);
    s.box(null, { x, y, w, h: 1.3, fill: it.bg || C.soft, radius: 0.12, name: 'Kartu KPI' });
    s.text(String(it.value), { x: x + 0.25, y: y + 0.18, w: w - 0.5, h: 0.6, size: 28, bold: true, color: it.color || C.blue, name: 'Nilai KPI' });
    s.text(it.label, { x: x + 0.25, y: y + 0.8, w: w - 0.5, h: 0.35, size: 12, color: C.muted, name: 'Label KPI' });
  });
  return y + 1.3;
}

/** Bar bertumpuk Baik / Perlu Penguatan / Perlu Dukungan per aspek. */
function aspectBars(s, o, ctx, { x = X0, y = Y0 + 0.45, w = 7.6 } = {}) {
  const { DIM, DIMS, fmtNum } = ctx;
  const keys = DIMS.filter((k) => o.dims?.[k]);
  const labelW = 1.95; const avgW = 0.9; const barX = x + labelW + avgW; const barW = w - labelW - avgW;
  // legenda
  [['Baik', C.ok], ['Perlu Penguatan', 'E0A21A'], ['Perlu Dukungan', C.low]].forEach(([l, c], i) => {
    const lx = barX + i * 1.9;
    s.box(null, { x: lx, y: y - 0.4, w: 0.16, h: 0.16, fill: c, shape: 'ellipse', name: 'Legenda' });
    s.text(l, { x: lx + 0.24, y: y - 0.45, w: 1.6, h: 0.26, size: 11, color: C.muted });
  });
  s.text('Rata-rata', { x: x + labelW, y: y - 0.45, w: avgW, h: 0.26, size: 11, color: C.muted });
  const rowH = 0.95;
  keys.forEach((k, i) => {
    const d = o.dims[k]; const ry = y + i * rowH;
    s.box(null, { x, y: ry + 0.2, w: 0.2, h: 0.2, fill: DIM[k].color, shape: 'ellipse', name: 'Penanda aspek' });
    s.text(DIM[k].happy, { x: x + 0.3, y: ry + 0.12, w: labelW - 0.3, h: 0.36, size: 14, bold: true, color: C.ink });
    s.text(fmtNum(d.avg, 1), { x: x + labelW, y: ry + 0.06, w: avgW, h: 0.45, size: 20, bold: true, color: scoreColor(d.avg) });
    let bx = barX;
    [['BAIK', C.ok], ['PENGUATAN', 'E0A21A'], ['DUKUNGAN', C.low]].forEach(([cat, col]) => {
      const pct = Math.max(0, Number(d.pct?.[cat]) || 0); const sw = barW * pct / 100;
      if (sw < 0.01) return;
      s.box(sw >= 0.55 ? `${fmtNum(pct, 0)}%` : '', { x: bx, y: ry + 0.08, w: sw, h: 0.44, fill: col, size: 11, bold: true, color: C.white, align: 'center', anchor: 'ctr', name: `Bar ${cat}` });
      bx += sw;
    });
  });
  return y + keys.length * rowH;
}

function note(s, text, { x = X0, y, w = W0, h = 0.4, size = 10 } = {}) {
  s.text(text, { x, y, w, h, size, color: C.muted, name: 'Catatan' });
}

function sidePanel(s, title, lines, { x, y, w, h, fill = C.soft }) {
  s.box(null, { x, y, w, h, fill, radius: 0.06, name: 'Panel' });
  s.text(title, { x: x + 0.25, y: y + 0.2, w: w - 0.5, h: 0.35, size: 14, bold: true, color: C.navy });
  let cy = y + 0.65;
  for (const l of lines) {
    const t = clip(l.text, w - 0.5, l.size || 12, l.maxLines || 6, l.bold);
    const hh = textHeight(t, w - 0.5, l.size || 12, l.bold) + 0.08;
    if (cy + hh > y + h - 0.1) break;
    s.text(t, { x: x + 0.25, y: cy, w: w - 0.5, h: hh, size: l.size || 12, bold: l.bold, color: l.color || C.ink });
    cy += hh + (l.gap ?? 0.12);
  }
}

/** Paragraf panjang dibagi ke beberapa slide bila perlu. */
function longText(deck, title, text, { size = 16, subtitle } = {}) {
  const paras = String(text || '—').split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const w = W0 - 0.5; const maxH = YMAX - Y0 - 0.5;
  let s = deck.content(title, subtitle); let buf = []; let used = 0; let page = 0;
  const flush = () => { s.box(buf.map((t) => ({ text: t, spaceAfter: 8 })), { x: X0, y: Y0, w: W0, h: Math.min(YMAX - Y0, Math.max(1.6, used + 0.5)), fill: C.soft, radius: 0.04, pad: 0.25, size, color: C.ink, lineSpacing: 115, name: 'Narasi' }); };
  for (const p0 of paras) {
    const p = clip(p0, w, size, 18);
    const h = textHeight(p, w, size, false, 1.4) + 0.14;
    if (used + h > maxH && buf.length) { flush(); page++; s = deck.content(title, subtitle, { cont: true }); buf = []; used = 0; }
    buf.push(p); used += h;
  }
  flush();
  return { s, bottom: Y0 + Math.min(YMAX - Y0, Math.max(1.6, used + 0.5)) };
}

/** Seperti tablePages, tetapi setiap blok (mis. satu variabel demografis) tidak dipotong antar-slide. */
function blockPages(deck, title, cols, head, blocks, opts) {
  const pages = []; let cur = [];
  for (const b of blocks) { if (cur.length && cur.length + b.length > opts.perPage) { pages.push(cur); cur = []; } cur.push(...b); }
  if (cur.length) pages.push(cur);
  tablePages(deck, title, cols, head, null, { ...opts, pages });
}
function tablePages(deck, title, cols, head, rows, { perPage = 12, rowH = 0.34, size = 11, subtitle, footer, pages } = {}) {
  (pages || chunk(rows, perPage)).forEach((part, i) => {
    const s = deck.content(title, subtitle, { cont: i > 0 });
    s.table(cols, [head, ...part], { x: X0, y: Y0, rowH, size, zebra: 'F6F8FB', name: 'Tabel' });
    if (footer) note(s, footer, { y: Math.min(YMAX - 0.3, Y0 + (Math.max(rowH, 0.3) + 0.03) * (part.length + 1) + 0.15), h: 0.3 });
  });
}

/** Rincian per aspek: aspek lalu subdimensinya (indented), sebaran kategori, dan pembanding hasil piloting bila ada. */
function detailSlide(deck, o, d, ctx) {
  const rows = ctx.aspectRows ? ctx.aspectRows(o, d.pilot) : [];
  if (!rows.length) return;
  const { fmtNum } = ctx; const num = { align: 'right' }; const p = d.pilot;
  const pc = (v) => (v == null ? '–' : `${fmtNum(v, 1)}%`);
  const cols = p ? [{ w: 4.1 }, { w: 1.2, ...num }, { w: 1.2, ...num }, { w: 1.35, ...num }, { w: 1.35, ...num }, { w: 1.55, ...num }, { w: 1.37, ...num }]
    : [{ w: 5.0 }, { w: 1.7, ...num }, { w: 1.8, ...num }, { w: 1.8, ...num }, { w: 1.82, ...num }];
  const head = ['Aspek / rincian', { text: 'Skor', align: 'right' }, { text: 'Baik', align: 'right' }, { text: 'Penguatan', align: 'right' }, { text: 'Dukungan', align: 'right' }, ...(p ? [{ text: `Piloting (n=${fmtNum(p.n, 0)})`, align: 'right' }, { text: 'Selisih', align: 'right' }] : [])];
  const body = rows.map((r) => (r.head ? [{ text: r.label, bold: true, color: C.muted, span: cols.length }, ...Array(cols.length - 1).fill('')]
    : [{ text: r.level ? `    ${r.label}` : r.label, bold: !r.level }, { text: fmtNum(r.now, 1), bold: true, color: scoreColor(r.now) }, pc(r.pct?.BAIK), pc(r.pct?.PENGUATAN), pc(r.pct?.DUKUNGAN),
      ...(p ? [fmtNum(r.base, 1), { text: r.diff == null ? '–' : `${r.diff > 0 ? '+' : ''}${fmtNum(r.diff, 1)}`, color: r.diff == null || Math.abs(r.diff) < 0.5 ? C.muted : r.diff > 0 ? C.ok : C.low }] : [])]));
  tablePages(deck, 'Rincian per Aspek Wellbeing', cols, head, body, { perPage: 16, rowH: 0.27, size: 10 });
}

// ---------- Laporan dari hasil piloting (data riil, agregat nasional) ----------
/** Hanya bagian kesimpulan yang penting untuk pimpinan: putusan & rekomendasi (rincian teknis ada di Dashboard). */
export const keyConclusion = (cs) => { const k = cs.filter((c) => /putusan|rekomendasi/i.test(c.title)); return k.length ? k : cs.slice(0, 1); };
function pilotSlides(deck, r, ctx) {
  const { DIM, DIMS, fmtNum } = ctx; const d = r.data; const o = ctx.pilotView(d);
  let s = deck.content('Ringkasan Eksekutif');
  let y = kpis(s, [
    { value: fmtNum(d.n, 0), label: 'Responden piloting' },
    { value: fmtNum(d.overall.index, 1), label: 'Indeks profil wellbeing', color: scoreColor(d.overall.index) },
    { value: `${fmtNum(d.kpi.perhatian.k0, 1)}%`, label: 'Tanpa dimensi Perlu Perhatian', color: C.ok },
    { value: `${fmtNum(d.overall.allBaikPct, 1)}%`, label: 'Baik di semua dimensi' },
  ]);
  y += 0.3;
  const facts = (ctx.pilotFacts || []).map((t) => `• ${t}`).join('\n');
  const t = clip(facts, W0 - 0.5, 13, 12);
  s.box(t, { x: X0, y, w: W0, h: Math.min(YMAX - y, textHeight(t, W0 - 0.5, 13, false, 1.3) + 0.4), fill: C.grayBg, radius: 0.04, pad: 0.25, size: 13, color: C.ink, lineSpacing: 110, name: 'Ringkasan' });

  s = deck.content('Kondisi per Aspek Wellbeing');
  aspectBars(s, o, ctx);
  const ent = DIMS.filter((k) => o.dims[k]).map((k) => [k, o.dims[k]]).sort((a, b) => b[1].avg - a[1].avg);
  if (ent.length) {
    const best = ent[0]; const worst = ent[ent.length - 1];
    sidePanel(s, 'Sorotan', [
      { text: 'Aspek terkuat', size: 11, color: C.muted, gap: 0 }, { text: `${DIM[best[0]].happy} · ${fmtNum(best[1].avg, 1)}`, size: 14, bold: true, color: C.ok },
      { text: 'Paling perlu perhatian', size: 11, color: C.muted, gap: 0 }, { text: `${DIM[worst[0]].happy} · ${fmtNum(worst[1].avg, 1)}`, size: 14, bold: true, color: C.low },
      { text: `${fmtNum(worst[1].pct.DUKUNGAN, 1)}% pegawai Perlu Dukungan di aspek ${DIM[worst[0]].label}.`, size: 12 },
    ], { x: 8.75, y: Y0, w: 3.98, h: 3.95 });
  }
  note(s, `${catNote()} Responden ${fmtNum(d.n, 0)} pegawai.`, { y: YMAX - 0.35, h: 0.3 });
  detailSlide(deck, o, {}, ctx);

  const num = { align: 'right' };
  tablePages(deck, 'Jumlah Dimensi Perlu Perhatian', [{ w: 4.12 }, { w: 4, ...num }, { w: 4, ...num }],
    ['Jumlah dimensi', { text: '% Perlu Dukungan', align: 'right' }, { text: '% belum Baik', align: 'right' }],
    [['0 dimensi', d.kpi.perhatian.k0, d.kpi.belumBaik.k0], ['1 dimensi', d.kpi.perhatian.k1, d.kpi.belumBaik.k1], ['2 dimensi', d.kpi.perhatian.k2, d.kpi.belumBaik.k2], ['3 dimensi atau lebih', null, d.kpi.belumBaik.k3]]
      .map(([l, a, b]) => [l, a == null ? '–' : `${fmtNum(a, 1)}%`, `${fmtNum(b, 1)}%`]), { footer: 'Persentase pegawai menurut jumlah dimensi yang Perlu Dukungan / belum Baik.' });

  const keys = DIMS.filter((k) => d.overall.pillars[k]);
  const scoreCells = (p) => [{ text: fmtNum(p.index, 1), bold: true, color: scoreColor(p.index), fill: scoreBg(p.index) }, ...keys.map((k) => { const v = p.pillars?.[k]?.score; return { text: fmtNum(v, 1), color: scoreColor(v), fill: scoreBg(v) }; })];
  const gcols = [{ w: 4.1 }, { w: 1.2, ...num }, { w: 1.3, ...num }, ...keys.map(() => ({ w: (W0 - 6.6) / keys.length, ...num }))];
  const ghead = ['Kelompok', { text: 'n', align: 'right' }, { text: 'Indeks', align: 'right' }, ...keys.map((k) => ({ text: DIM[k].label, align: 'right' }))];
  const blocks = d.groups.map((g) => [[{ text: g.variable, bold: true, color: C.navy, span: gcols.length }, ...Array(gcols.length - 1).fill('')], ...g.rows.map((x) => [`    ${x.group}`, fmtNum(x.n, 0), ...scoreCells(x)])]);
  if (blocks.length) blockPages(deck, 'Perbandingan Kelompok Demografis', gcols, ghead, blocks, { perPage: 12, rowH: 0.27, size: 10, footer: `Kelompok dengan responden < ${d.minN} orang disembunyikan (termasuk supresi komplementer).` });
  const urows = [...d.units].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((u) => [u.name, fmtNum(u.n, 0), ...scoreCells(u)]);
  if (urows.length) tablePages(deck, 'Kondisi per Unit Kerja', [{ w: 4.1 }, { w: 1.2, ...num }, { w: 1.3, ...num }, ...keys.map(() => ({ w: (W0 - 6.6) / keys.length, ...num }))],
    ['Unit kerja', { text: 'n', align: 'right' }, { text: 'Indeks', align: 'right' }, ...keys.map((k) => ({ text: DIM[k].label, align: 'right' }))], urows,
    { perPage: 12, rowH: 0.27, size: 10, footer: `Diurutkan dari indeks terendah. Hanya unit dengan ≥ ${d.minN} responden.` });
  const concl = keyConclusion(d.conclusion).map((c) => `${c.title}\n${c.points.map((p) => `• ${p}`).join('\n')}`).join('\n');
  if (concl) longText(deck, 'Kesimpulan & Rekomendasi Tim Psikometri', concl, { size: 13 });
}

// ---------- Cover, daftar isi, penutup ----------
function cover(ctx, title) {
  return new Slide('cover')
    .ph('title', title)
    .ph('subTitle', ctx.coverSub || `${ctx.tw.label} (${ctx.fmtDate(ctx.tw.start)} – ${ctx.fmtDate(ctx.tw.end)})${ctx.tw.partial ? ' · berjalan' : ''} · Periode assessment ${ctx.periodLabel}`)
    .ph('body', `Disusun oleh ${ctx.printedBy}${ctx.printedUnit ? ` · ${ctx.printedUnit}` : ''}`, { idx: 14 })
    .ph('body', new Date(ctx.now).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }), { idx: 13 })
    .ph('body', 'Rahasia · Data Agregat Wellbeing', { idx: 15 });
}
function agenda(toc) {
  const s = new Slide('agenda');
  s.text('Daftar Isi', { x: 6.9, y: 1.75, w: 5.3, h: 0.55, size: 24, bold: true, color: C.blue });
  const rowH = Math.min(0.5, 4.3 / Math.max(1, toc.length));
  toc.forEach((t, i) => {
    const y = 2.55 + i * rowH;
    s.box(String(i + 1), { x: 6.9, y: y + (rowH - 0.34) / 2, w: 0.34, h: 0.34, shape: 'ellipse', fill: C.blue, color: C.white, size: 11, bold: true, align: 'center', anchor: 'ctr', name: 'Nomor' });
    s.text(t, { x: 7.42, y, w: 4.8, h: rowH, size: rowH < 0.42 ? 12 : 14, color: C.ink, anchor: 'ctr', name: 'Butir daftar isi' });
  });
  return s;
}
const closing = () => new Slide('closing').ph('title', 'Terima Kasih');

// ---------- Aktivitas wellbeing selama triwulan ----------
const MOOD = [['CERAH', 'Cerah', 'F5B301'], ['BERAWAN', 'Berawan', '8FB3DE'], ['BERANGIN', 'Berangin', '71C5E8'], ['HUJAN', 'Hujan', '5B7DB1'], ['BADAI', 'Badai', '4B4F7A']];
function activitySlide(deck, d, ctx) {
  const { fmtNum, fmtDate, DIM } = ctx; const a = d.activity; const tw = d.tw;
  const s = deck.content(`Aktivitas Wellbeing ${tw.label}`);
  if (!a || a.suppressed) { s.box('Aktivitas tidak ditampilkan karena jumlah pegawai di bawah batas anonimitas.', { x: X0, y: Y0, w: W0, h: 1, fill: C.grayBg, pad: 0.25, size: 14, anchor: 'ctr' }); return; }
  const p = a.participation; const m = a.mood;
  const heavy = m.suppressed ? null : (m.pct.HUJAN || 0) + (m.pct.BADAI || 0);
  kpis(s, [
    { value: p.suppressed ? '–' : `${fmtNum(p.rate, 1)}%`, label: p.suppressed ? 'Pegawai ikut program (di bawah batas tampil)' : `Pegawai ikut program (${p.participants} orang)` },
    { value: fmtNum(p.activities, 0), label: 'Aktivitas program tercatat' },
    { value: m.suppressed ? '–' : `${fmtNum(m.rate, 1)}%`, label: m.suppressed ? 'Check-in suasana hati (di bawah batas)' : `Pegawai check-in suasana hati (${m.users})` },
    { value: heavy == null ? '–' : `${fmtNum(heavy, 1)}%`, label: 'Check-in Hujan/Badai', color: heavy == null ? C.muted : heavy >= 25 ? C.low : heavy >= 15 ? C.mid : C.ok },
  ]);
  const y = Y0 + 1.6; const leftW = 6.6;
  // Sebaran suasana hati (bar bertumpuk)
  s.text('Sebaran check-in suasana hati', { x: X0, y, w: leftW, h: 0.32, size: 14, bold: true, color: C.navy });
  if (m.suppressed) s.text('Belum mencapai batas tampil anonimitas.', { x: X0, y: y + 0.45, w: leftW, h: 0.3, size: 12, color: C.muted });
  else {
    let bx = X0;
    MOOD.forEach(([k, label, col]) => { const v = m.pct[k] || 0; const w = leftW * v / 100; if (w < 0.01) return;
      s.box(w >= 0.55 ? `${fmtNum(v, 0)}%` : '', { x: bx, y: y + 0.45, w, h: 0.48, fill: col, size: 11, bold: true, color: k === 'CERAH' || k === 'BERAWAN' || k === 'BERANGIN' ? C.ink : C.white, align: 'center', anchor: 'ctr', name: `Mood ${label}` }); bx += w; });
    MOOD.forEach(([, label, col], i) => { const lx = X0 + i * 1.32; s.box(null, { x: lx, y: y + 1.08, w: 0.16, h: 0.16, fill: col, shape: 'ellipse' }); s.text(label, { x: lx + 0.22, y: y + 1.03, w: 1.05, h: 0.26, size: 11, color: C.muted }); });
  }
  // Partisipasi per aspek
  const y2 = y + 1.45;
  s.text('Partisipasi program per aspek', { x: X0, y: y2, w: leftW, h: 0.32, size: 14, bold: true, color: C.navy });
  const dims = p.suppressed ? [] : Object.entries(p.byDimension).sort((q, r) => r[1] - q[1]);
  const maxV = Math.max(1, ...dims.map(([, v]) => v));
  if (!dims.length) s.text(p.suppressed ? 'Belum mencapai batas tampil anonimitas.' : 'Belum ada aktivitas tercatat.', { x: X0, y: y2 + 0.45, w: leftW, h: 0.3, size: 12, color: C.muted });
  dims.slice(0, 4).forEach(([k, v], i) => {
    const ry = y2 + 0.42 + i * 0.29; const col = (DIM[k]?.color || '#55648A').replace('#', '');
    s.text(DIM[k]?.happy || k, { x: X0, y: ry, w: 1.8, h: 0.3, size: 12, color: C.ink });
    s.box(null, { x: X0 + 1.85, y: ry + 0.05, w: Math.max(0.05, 3.9 * v / maxV), h: 0.22, fill: col, name: 'Bar partisipasi' });
    s.text(fmtNum(v, 0), { x: X0 + 1.95 + 3.9 * v / maxV, y: ry, w: 0.8, h: 0.3, size: 11, bold: true, color: C.ink });
  });
  // Panel kanan: program terbanyak + agenda monitoring
  const lines = [];
  if (!p.suppressed && p.topPrograms.length) { lines.push({ text: 'Program terbanyak diikuti', size: 11, color: C.muted, gap: 0.02 }); p.topPrograms.slice(0, 3).forEach((t) => lines.push({ text: `${t.name} · ${fmtNum(t.count, 0)}`, size: 12, bold: true, gap: 0.02, maxLines: 1 })); lines[lines.length - 1].gap = 0.14; }
  lines.push({ text: 'Agenda monitoring triwulan ini', size: 11, color: C.muted, gap: 0.02 });
  if (d.agenda?.length) d.agenda.slice(0, 3).forEach((g) => lines.push({ text: `${fmtDate(g.date)} — ${g.activity}`, size: 11, maxLines: 2, gap: 0.04 }));
  else lines.push({ text: d.cycle ? 'Tidak ada agenda terjadwal pada triwulan ini.' : 'Belum ada siklus monitoring pada triwulan ini.', size: 12, color: C.muted });
  sidePanel(s, 'Sorotan triwulan', lines, { x: 7.55, y, w: X0 + W0 - 7.55, h: YMAX - y });
  note(s, `Periode ${fmtDate(tw.start)} – ${fmtDate(tw.partial || tw.end)}${tw.partial ? ' (triwulan berjalan)' : ''}. Kelompok < ${a.minN} pegawai tidak ditampilkan.`, { y: YMAX - 0.3, h: 0.3, w: leftW });
}

// ---------- Laporan RO / RAO ----------
function roSlides(deck, d, ctx) {
  const { DIM, DIMS, fmtNum, fmtDate } = ctx; const o = d.overview; const c = d.case;
  // 1. Ringkasan eksekutif
  let s = deck.content('Ringkasan Eksekutif');
  let y = kpis(s, [
    { value: o.suppressed ? '–' : fmtNum(o.overall, 1), label: 'Indeks wellbeing', color: scoreColor(o.suppressed ? null : o.overall) },
    { value: o.suppressed ? '–' : `${fmtNum(o.responseRate, 1)}%`, label: `Partisipasi${o.suppressed ? '' : ` (${o.n} dari ${o.population})`}` },
    { value: d.issues.length, label: 'Isu teridentifikasi', color: d.issues.length ? C.low : C.ok },
    !c ? { value: '—', label: 'Belum ada siklus monitoring' } : { value: c.stage >= 6 ? 'Selesai' : `${c.stage}/5`, label: c.stage >= 6 ? 'Siklus monitoring' : `Tahap: ${STAGE_SHORT[c.stage - 1] || '-'}` },
  ]);
  y += 0.3;
  const concl = clip(d.autoConclusion, W0 - 0.5, 14, c?.priority ? 7 : 9);
  const hC = textHeight(concl, W0 - 0.5, 14, false, 1.3) + 0.4;
  s.box(concl, { x: X0, y, w: W0, h: hC, fill: C.grayBg, radius: 0.04, pad: 0.25, size: 14, color: C.ink, lineSpacing: 110, name: 'Ringkasan' });
  if (c?.priority) s.box([{ runs: [{ text: '⚑ Dalam perhatian khusus Pusat (CTR): ', bold: true, color: C.low }, { text: clip(c.priority_reason || '-', W0 - 4, 12, 1) }] }], { x: X0, y: Math.min(y + hC + 0.2, YMAX - 0.5), w: W0, h: 0.5, fill: C.lowBg, radius: 0.1, pad: [0.25, 0.08, 0.25, 0.08], size: 12, anchor: 'ctr', name: 'Perhatian khusus' });

  // 2. Kondisi per aspek
  s = deck.content('Kondisi per Aspek Wellbeing');
  if (o.suppressed) s.box(`Responden belum mencapai batas minimal anonimitas (${o.minN} orang), sehingga kondisi per aspek tidak ditampilkan.`, { x: X0, y: Y0, w: W0, h: 1, fill: C.grayBg, pad: 0.25, size: 14, anchor: 'ctr' });
  else {
    aspectBars(s, o, ctx);
    const ent = DIMS.filter((k) => o.dims[k]).map((k) => [k, o.dims[k]]).sort((a, b) => b[1].avg - a[1].avg);
    const best = ent[0]; const worst = ent[ent.length - 1];
    sidePanel(s, 'Sorotan', [
      { text: 'Aspek terkuat', size: 11, color: C.muted, gap: 0 }, { text: `${DIM[best[0]].happy} · ${fmtNum(best[1].avg, 1)}`, size: 14, bold: true, color: C.ok },
      { text: 'Paling perlu perhatian', size: 11, color: C.muted, gap: 0 }, { text: `${DIM[worst[0]].happy} · ${fmtNum(worst[1].avg, 1)}`, size: 14, bold: true, color: C.low },
      { text: `${fmtNum(worst[1].pct.DUKUNGAN, 1)}% pegawai berada pada kategori Perlu Dukungan di aspek ${DIM[worst[0]].label}.`, size: 12 },
    ], { x: 8.75, y: Y0, w: 3.98, h: 3.95 });
    note(s, `${catNote()} Responden ${o.n} pegawai.`, { y: YMAX - 0.35, h: 0.3 });
  }

  detailSlide(deck, o, d, ctx);
  activitySlide(deck, d, ctx);

  // 3. Per unit kerja (UKO)
  const rows = d.table.rows.map((r) => {
    const name = { text: `${'    '.repeat(r.depth)}${r.name}`, bold: r.depth === 0 };
    if (r.hidden) return [name, { text: 'Unit kecil — rincian disembunyikan', span: 6, color: C.muted }, '', '', '', '', ''];
    if (r.suppressed) return [name, `${fmtNum(r.rate, 1)}%`, { text: `Responden < ${d.table.minN} — disembunyikan`, span: 5, color: C.muted }, '', '', '', ''];
    return [name, `${fmtNum(r.rate, 1)}%`, { text: fmtNum(r.overall, 1), bold: true, color: scoreColor(r.overall) },
      ...DIMS.map((k) => ({ text: fmtNum(r.dims[k]?.avg, 1), color: scoreColor(r.dims[k]?.avg), fill: scoreBg(r.dims[k]?.avg) }))];
  });
  const num = { align: 'right' };
  tablePages(deck, 'Partisipasi & Kondisi per Unit Kerja', [{ w: 4.62 }, { w: 1.3, ...num }, { w: 1.2, ...num }, ...DIMS.map(() => ({ w: 1.25, ...num }))],
    ['Unit kerja', { text: 'Partisipasi', align: 'right' }, { text: 'Indeks', align: 'right' }, ...DIMS.map((k) => ({ text: DIM[k].label, align: 'right' }))], rows,
    { perPage: 11, footer: `Unit dengan responden < ${d.table.minN} orang disembunyikan (termasuk supresi komplementer) untuk menjaga anonimitas.` });

  // 4. Isu teridentifikasi + analisis wilayah
  const issues = d.issues.map((i) => ({ head: i.unit, sub: `${i.dimension === 'PARTISIPASI' ? 'Partisipasi' : DIM[i.dimension]?.label || i.dimension} · ${i.severity === 'TINGGI' ? 'Prioritas tinggi' : 'Perlu perhatian'}`, body: i.text, high: i.severity === 'TINGGI' }));
  chunk(issues, 6).forEach((part, pi) => {
    const s2 = deck.content('Isu Teridentifikasi', null, { cont: pi > 0 });
    if (!part.length) { s2.box('Tidak ada isu yang melewati ambang pada periode ini.', { x: X0, y: Y0, w: W0, h: 1, fill: C.okBg, pad: 0.25, size: 14, color: C.ok, anchor: 'ctr' }); return; }
    const cw = (W0 - 0.3) / 2; const ch = 1.4;
    part.forEach((it, i) => {
      const x = X0 + (i % 2) * (cw + 0.3); const yy = Y0 + Math.floor(i / 2) * (ch + 0.2);
      s2.box(null, { x, y: yy, w: cw, h: ch, fill: it.high ? C.lowBg : C.midBg, radius: 0.08, name: 'Kartu isu' });
      s2.text(clip(it.head, cw - 0.5, 14, 1, true), { x: x + 0.25, y: yy + 0.15, w: cw - 0.5, h: 0.3, size: 14, bold: true, color: C.ink });
      s2.text(it.sub, { x: x + 0.25, y: yy + 0.47, w: cw - 0.5, h: 0.26, size: 11, bold: true, color: it.high ? C.low : C.mid });
      s2.text(clip(it.body, cw - 0.5, 12, 2), { x: x + 0.25, y: yy + 0.78, w: cw - 0.5, h: 0.55, size: 12, color: C.ink });
    });
  });

  // 5. Analisis wilayah & arahan Pusat (dua kolom) — hanya bila ada siklus monitoring pada TW ini
  if (c) {
  s = deck.content('Analisis Wilayah & Arahan Pusat');
  const half = (W0 - 0.3) / 2; const ph = YMAX - Y0;
  sidePanel(s, 'Analisis RO/RAO', [{ text: c.ro_analysis || 'Belum diisi.', size: 13, maxLines: 16, color: c.ro_analysis ? C.ink : C.muted }], { x: X0, y: Y0, w: half, h: ph, fill: C.grayBg });
  sidePanel(s, 'Validasi & arahan CTR', [
    { text: 'Validasi', size: 11, color: C.muted, gap: 0 }, { text: `${VALID[c.ctr_validation] || '-'}${c.ctr_review ? ` — ${c.ctr_review}` : ''}`, size: 13, bold: true, maxLines: 3 },
    { text: 'Arahan', size: 11, color: C.muted, gap: 0 }, { text: c.directive || '—', size: 13, maxLines: 4 },
    { text: 'Target', size: 11, color: C.muted, gap: 0 }, { text: c.target || '—', size: 13, maxLines: 3 },
    { text: 'Standar tindak lanjut', size: 11, color: C.muted, gap: 0 }, { text: c.standard || '—', size: 13, maxLines: 3 },
  ], { x: X0 + half + 0.3, y: Y0, w: half, h: ph });
  }

  // 6. Rekomendasi ide intervensi (kartu per aspek)
  const groups = d.ideas.map((g) => ({ g, color: g.dimension === 'PARTISIPASI' ? '55648A' : (DIM[g.dimension]?.color || '#55648A').replace('#', '') }));
  chunk(groups, 3).forEach((part, pi) => {
    const s3 = deck.content('Rekomendasi Ide Program Intervensi', null, { cont: pi > 0 });
    if (!part.length) { s3.box('Tidak ada rekomendasi khusus — pertahankan program yang berjalan.', { x: X0, y: Y0, w: W0, h: 1, fill: C.grayBg, pad: 0.25, size: 14, anchor: 'ctr' }); return; }
    const cw = (W0 - 0.3 * (part.length - 1)) / part.length;
    part.forEach(({ g, color }, i) => {
      const x = X0 + i * (cw + 0.3); const h = YMAX - Y0 - 0.35;
      s3.box(null, { x, y: Y0, w: cw, h, fill: C.grayBg, radius: 0.05, name: 'Kartu ide' });
      s3.box(g.label, { x: x + 0.25, y: Y0 + 0.22, w: Math.min(cw - 0.5, 2.4), h: 0.36, fill: color, radius: 0.5, size: 12, bold: true, color: C.white, align: 'center', anchor: 'ctr', name: 'Label aspek' });
      s3.text(clip(`Unit: ${g.units.join(', ')}`, cw - 0.5, 11, 2), { x: x + 0.25, y: Y0 + 0.7, w: cw - 0.5, h: 0.4, size: 11, color: C.muted });
      let yy = Y0 + 1.2;
      for (const it of g.ideas) {
        const head = `[${it.level}] ${it.title}`; const body = clip(it.desc, cw - 0.5, 11, 3);
        const hh = textHeight(head, cw - 0.5, 12, true) + textHeight(body, cw - 0.5, 11) + 0.1;
        if (yy + hh > Y0 + h - 0.1) break;
        s3.text([{ text: head, bold: true, size: 12, color: C.ink }, { text: body, size: 11, color: C.muted }], { x: x + 0.25, y: yy, w: cw - 0.5, h: hh, size: 12 });
        yy += hh + 0.15;
      }
    });
    note(s3, 'Rekomendasi hanya mengurutkan prioritas; seluruh program wellbeing tetap terbuka bagi semua pegawai.', { y: YMAX - 0.3, h: 0.3 });
  });

  // 7. Action plan & progres
  const pr = d.plans.map((p) => {
    const st = PLAN_ST[p.status] || PLAN_ST.RENCANA;
    const extra = [p.report && `Laporan: ${p.report}`, p.benefit && `Benefit: ${p.benefit}`].filter(Boolean).join(' · ');
    return [clip(p.unit_name, 2.3, 11, 2), { lines: [clip(p.title, 4.3, 11, 2, true), ...(extra ? [clip(extra, 4.3, 9.5, 2)] : [])], bold: false },
      clip(p.target_metric || '-', 2.1, 11, 2), p.due_date ? fmtDate(p.due_date) : '-', { text: st[0], color: st[1], fill: st[2], bold: true }, { text: `${p.progress}%`, bold: true }];
  });
  if (!c) { const s4 = deck.content('Tindak Lanjut Monitoring'); s4.box(`Belum ada siklus monitoring yang berjalan pada ${d.tw.label}. Tindak lanjut wilayah dicatat pada siklus monitoring berikutnya.`, { x: X0, y: Y0, w: W0, h: 1.1, fill: C.grayBg, pad: 0.25, size: 14, anchor: 'ctr' }); }
  else if (pr.length) tablePages(deck, 'Action Plan & Progres', [{ w: 2.5 }, { w: 4.5 }, { w: 2.3 }, { w: 1.1 }, { w: 1.12 }, { w: 0.6, align: 'right' }], ['Unit', 'Action plan', 'Target', 'Tenggat', 'Status', { text: '%', align: 'right' }], pr, { perPage: 7, rowH: 0.6 });
  else { const s4 = deck.content('Action Plan & Progres'); s4.box('Belum ada action plan untuk siklus ini.', { x: X0, y: Y0, w: W0, h: 1, fill: C.grayBg, pad: 0.25, size: 14, anchor: 'ctr' }); }

  // 8. Kesimpulan (+ evaluasi CTR)
  const kes = [c?.ro_conclusion, d.autoConclusion, c?.evaluation && `Evaluasi CTR: ${c.evaluation}`, c?.next_cycle && `Next cycle: ${c.next_cycle}`].filter(Boolean).join('\n');
  const lt = longText(deck, 'Kesimpulan', kes);
  if (lt.bottom + 1.7 <= YMAX && !o.suppressed) {
    const worst = DIMS.filter((k) => o.dims[k]).sort((a, b) => o.dims[a].avg - o.dims[b].avg)[0];
    const done = d.plans.filter((p) => p.status === 'SELESAI').length;
    kpis(lt.s, [
      { value: DIM[worst].label, label: 'Aspek fokus intervensi berikutnya', color: C.low, bg: C.lowBg },
      c ? { value: `${done}/${d.plans.length}`, label: 'Action plan selesai', color: C.blue } : { value: d.activity?.participation?.rate != null ? `${fmtNum(d.activity.participation.rate, 1)}%` : '–', label: 'Pegawai ikut program triwulan ini', color: C.blue },
      { value: d.issues.filter((i) => i.severity === 'TINGGI').length, label: 'Isu prioritas tinggi', color: C.low },
    ], lt.bottom + 0.3);
  }
}

// ---------- Laporan Nasional (Kantor Pusat) ----------
function nasionalSlides(deck, b, ctx) {
  const { fmtNum } = ctx; const o = b.national;
  const prio = b.cases.filter((c) => c.priority);
  const plans = b.cases.reduce((a, c) => a + (c.plans || 0), 0); const done = b.cases.reduce((a, c) => a + (c.plansDone || 0), 0);
  let s = deck.content('Ringkasan Eksekutif');
  let y = kpis(s, [
    { value: o.suppressed ? '–' : fmtNum(o.overall, 1), label: 'Indeks wellbeing nasional', color: scoreColor(o.suppressed ? null : o.overall) },
    { value: o.suppressed ? '–' : `${fmtNum(o.responseRate, 1)}%`, label: `Partisipasi${o.suppressed ? '' : ` (${fmtNum(o.n, 0)} dari ${fmtNum(o.population, 0)})`}` },
    b.cycle ? { value: prio.length, label: 'RO/RAO perhatian khusus', color: prio.length ? C.low : C.ok } : { value: `${b.cases.filter((c) => !c.suppressed && c.overall < 60).length}`, label: 'RO/RAO dengan indeks < 60', color: C.mid },
    b.cycle ? { value: `${done}/${plans}`, label: 'Action plan selesai' } : { value: b.cases.reduce((a, c) => a + (c.critical || 0), 0), label: 'Isu kritis seluruh wilayah', color: C.low },
  ]);
  y += 0.3;
  const t = clip(b.autoText || ctx.autoText, W0 - 0.5, 14, 6);
  const hT = textHeight(t, W0 - 0.5, 14, false, 1.3) + 0.4;
  s.box(t, { x: X0, y, w: W0, h: hT, fill: C.grayBg, radius: 0.04, pad: 0.25, size: 14, lineSpacing: 110, name: 'Ringkasan' });
  y += hT + 0.3;
  const shown = b.cases.filter((c) => !c.suppressed && c.overall != null);
  const lowIdx = [...shown].sort((a, c) => a.overall - c.overall).slice(0, 3);
  const lowRate = b.cases.filter((c) => c.rate != null).sort((a, c) => a.rate - c.rate).slice(0, 3);
  if (y + 1.35 <= YMAX && lowIdx.length) {
    const half = (W0 - 0.3) / 2; const ph = Math.min(YMAX - y, 1.6);
    const list = (title, items, bg, x) => s.box([{ text: title, bold: true, color: C.navy, size: 13, spaceAfter: 4 }, ...items], { x, y, w: half, h: ph, fill: bg, radius: 0.06, pad: [0.25, 0.15, 0.25, 0.1], size: 14, spaceAfter: 3, name: 'Panel' });
    list('Indeks terendah', lowIdx.map((c) => ({ runs: [{ text: `${short(c.ro_name)}  ` }, { text: fmtNum(c.overall, 1), bold: true, color: scoreColor(c.overall) }] })), C.lowBg, X0);
    list('Partisipasi terendah', lowRate.map((c) => ({ runs: [{ text: `${short(c.ro_name)}  ` }, { text: `${fmtNum(c.rate, 0)}%`, bold: true, color: C.blue }] })), C.soft, X0 + half + 0.3);
  }

  s = deck.content('Kondisi per Aspek Wellbeing (Nasional)');
  if (o.suppressed) s.box('Responden nasional belum mencukupi.', { x: X0, y: Y0, w: W0, h: 1, fill: C.grayBg, pad: 0.25, size: 14, anchor: 'ctr' });
  else {
    aspectBars(s, o, ctx);
    // status siklus ringkas (bila ada siklus pada TW ini)
    const byStage = [1, 2, 3, 4, 5, 6].map((n) => b.cases.filter((c) => (n === 6 ? c.stage >= 6 : c.stage === n)).length);
    if (b.cycle) sidePanel(s, 'Progres siklus wilayah', [...STAGE_SHORT, 'Selesai'].map((l, i) => ({ text: `${l}: ${byStage[i]} wilayah`, size: 12, gap: 0.04 })), { x: 8.75, y: Y0, w: 3.98, h: 3.95 });
    else { const ent = ctx.DIMS.filter((k) => o.dims[k]).sort((q, r) => o.dims[q].avg - o.dims[r].avg); sidePanel(s, 'Sorotan', [{ text: 'Paling perlu perhatian', size: 11, color: C.muted, gap: 0 }, { text: `${ctx.DIM[ent[0]].happy} · ${fmtNum(o.dims[ent[0]].avg, 1)}`, size: 14, bold: true, color: C.low }, { text: 'Belum ada siklus monitoring pada triwulan ini.', size: 12, color: C.muted }], { x: 8.75, y: Y0, w: 3.98, h: 3.95 }); }
    note(s, `${catNote()} Responden ${fmtNum(o.n, 0)} pegawai.`, { y: YMAX - 0.35, h: 0.3 });
  }

  detailSlide(deck, o, b, ctx);
  activitySlide(deck, b, ctx);

  const stageLabel = (n) => (n == null ? '–' : n >= 6 ? 'Selesai' : STAGE_SHORT[n - 1] || '-');
  const rows = b.cases.map((c) => [{ text: `${c.priority ? '⚑ ' : ''}${short(c.ro_name)}`, bold: !!c.priority, color: c.priority ? C.low : undefined }, stageLabel(c.stage),
    c.suppressed ? { text: '–', color: C.muted } : { text: fmtNum(c.overall, 1), bold: true, color: scoreColor(c.overall), fill: scoreBg(c.overall) },
    `${fmtNum(c.rate, 0)}%`, { text: String(c.critical ?? 0), color: c.critical ? C.low : undefined, bold: !!c.critical },
    c.ctr_validation === 'VALID' ? 'Valid' : c.ctr_validation === 'PERLU_REVISI' ? 'Perlu revisi' : '–', `${c.plansDone}/${c.plans}`]);
  const R = { align: 'right' };
  if (!b.cycle) {
    tablePages(deck, 'Kondisi per RO/RAO', [{ w: 4.6 }, { w: 1.8, ...R }, { w: 1.9, ...R }, { w: 1.9, ...R }, { w: 1.92, ...R }],
      ['RO/RAO', { text: 'Indeks', align: 'right' }, { text: 'Periode lalu', align: 'right' }, { text: 'Partisipasi', align: 'right' }, { text: 'Isu kritis', align: 'right' }],
      b.cases.map((c) => [short(c.ro_name), c.suppressed ? { text: '–', color: C.muted } : { text: fmtNum(c.overall, 1), bold: true, color: scoreColor(c.overall), fill: scoreBg(c.overall) },
        c.prevOverall == null ? '–' : fmtNum(c.prevOverall, 1), `${fmtNum(c.rate, 0)}%`, { text: String(c.critical ?? 0), color: c.critical ? C.low : undefined, bold: !!c.critical }]),
      { perPage: 12, rowH: 0.33, footer: '"–" = responden di bawah batas anonimitas.' });
  } else tablePages(deck, 'Status Siklus per RO/RAO', [{ w: 3.3 }, { w: 2.4 }, { w: 1.2, ...R }, { w: 1.4, ...R }, { w: 1.2, ...R }, { w: 1.4 }, { w: 1.22, ...R }],
    ['RO/RAO', 'Tahap', { text: 'Indeks', align: 'right' }, { text: 'Partisipasi', align: 'right' }, { text: 'Isu kritis', align: 'right' }, 'Validasi', { text: 'Action plan', align: 'right' }], rows,
    { perPage: 12, rowH: 0.33, footer: '⚑ = ditetapkan dalam perhatian khusus. "–" = responden di bawah batas anonimitas.' });

  if (b.cycle) chunk(prio, 6).forEach((part, pi) => {
    const s2 = deck.content('RO/RAO dalam Perhatian Khusus', null, { cont: pi > 0 });
    if (!part.length) { s2.box('Tidak ada RO/RAO yang ditetapkan dalam perhatian khusus.', { x: X0, y: Y0, w: W0, h: 1, fill: C.okBg, pad: 0.25, size: 14, color: C.ok, anchor: 'ctr' }); return; }
    const cw = (W0 - 0.3) / 2; const ch = 1.4;
    part.forEach((c, i) => {
      const x = X0 + (i % 2) * (cw + 0.3); const yy = Y0 + Math.floor(i / 2) * (ch + 0.2);
      s2.box(null, { x, y: yy, w: cw, h: ch, fill: C.lowBg, radius: 0.08, name: 'Kartu wilayah' });
      s2.text(c.ro_name, { x: x + 0.25, y: yy + 0.15, w: cw - 0.5, h: 0.3, size: 14, bold: true, color: C.ink });
      s2.text(`Tahap: ${stageLabel(c.stage)} · Indeks ${c.suppressed ? '–' : fmtNum(c.overall, 1)} · Isu kritis ${c.critical ?? 0}`, { x: x + 0.25, y: yy + 0.47, w: cw - 0.5, h: 0.26, size: 11, bold: true, color: C.low });
      s2.text(clip(c.priority_reason || '-', cw - 0.5, 12, 2), { x: x + 0.25, y: yy + 0.78, w: cw - 0.5, h: 0.55, size: 12, color: C.ink });
    });
  });

  const lt = longText(deck, 'Kesimpulan & Rekomendasi', `${b.autoText || ctx.autoText}\nRekomendasi: lanjutkan intervensi pada aspek prioritas di wilayah perhatian khusus, pastikan pelaporan UKO berkala, dan evaluasi efektivitas pada periode assessment berikutnya.`);
  if (lt.bottom + 1.7 <= YMAX && !o.suppressed) {
    const { DIM, DIMS } = ctx;
    const worst = DIMS.filter((k) => o.dims[k]).sort((a, c) => o.dims[a].avg - o.dims[c].avg)[0];
    kpis(lt.s, [
      { value: DIM[worst].label, label: 'Aspek prioritas nasional', color: C.low, bg: C.lowBg },
      b.cycle ? { value: `${b.cases.filter((c) => c.stage >= 4).length}/${b.cases.length}`, label: 'Wilayah di tahap tindak lanjut atau lebih', color: C.blue } : { value: b.activity?.participation?.rate != null ? `${fmtNum(b.activity.participation.rate, 1)}%` : '–', label: 'Pegawai ikut program triwulan ini', color: C.blue },
      b.cycle ? { value: `${done}/${plans}`, label: 'Action plan selesai', color: C.blue } : { value: b.cases.reduce((a, c) => a + (c.critical || 0), 0), label: 'Isu kritis seluruh wilayah', color: C.low },
    ], lt.bottom + 0.3);
  }
}

/**
 * Susun file .pptx laporan.
 * @param {Uint8Array|ArrayBuffer} template  isi public/assets/laporan-template.pptx
 * @param {'RO'|'NASIONAL'} kind
 * @param {object} data  respons /api/monitoring/report?ro=&tw= (kind RO atau NASIONAL)
 * @param {object} ctx   { DIM, DIMS, fmtNum, fmtDate, printedBy, printedUnit, now, autoText (nasional) }
 * @returns {Promise<{ bytes: Uint8Array, filename: string, slides: number }>}
 */
export async function buildReportPptx(template, kind, data, ctx0) {
  const ctx = { ...ctx0, cycle: data.cycle, tw: data.tw, periodLabel: data.periodLabel, now: ctx0.now || new Date() };
  if (data.cutoffs) CUT = data.cutoffs;
  if (kind === 'PILOT') {
    const title = `Laporan Hasil Piloting Wellbeing ${data.periodLabel || ''}`.trim();
    ctx.subtitle = `Hasil piloting ${data.periodLabel || data.title} · n = ${ctx.fmtNum(data.data.n, 0)} · data riil (agregat)`;
    ctx.coverSub = `${data.title} · ${ctx.fmtNum(data.data.n, 0)} responden`;
    const deck = new Deck(ctx); pilotSlides(deck, data, ctx);
    const slides = [cover(ctx, title), agenda(deck.toc), ...deck.slides, closing()];
    const bytes = await buildDeck(template, slides, { title, subject: ctx.subtitle });
    const ymd = new Date(ctx.now).toISOString().slice(0, 10);
    return { bytes, filename: `Laporan-Hasil-Piloting-${String(data.periodLabel || data.id).replace(/[^A-Za-z0-9]+/g, '-')}-${ymd}.pptx`, slides: slides.length, slideModels: slides };
  }
  const title = kind === 'NASIONAL' ? `Laporan Wellbeing Nasional ${data.tw.label}` : `Laporan Wellbeing ${data.tw.label} ${data.ro.name}`;
  ctx.subtitle = `${kind === 'NASIONAL' ? 'Konsolidasi Nasional' : data.ro.name} · ${data.tw.label}${data.tw.partial ? ' (berjalan)' : ''} · Periode assessment ${data.periodLabel}`;
  if (data.cutoffs) CUT = data.cutoffs;
  const deck = new Deck(ctx);
  if (kind === 'NASIONAL') nasionalSlides(deck, data, ctx); else roSlides(deck, data, ctx);
  const slides = [cover(ctx, title), agenda(deck.toc), ...deck.slides, closing()];
  const bytes = await buildDeck(template, slides, { title, subject: ctx.subtitle });
  const slug = (kind === 'NASIONAL' ? 'Nasional' : short(data.ro.name)).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const ymd = new Date(ctx.now).toISOString().slice(0, 10);
  return { bytes, filename: `Laporan-Wellbeing-${data.tw.label.replace(/\s+/g, '-')}-${slug}-${ymd}.pptx`, slides: slides.length, slideModels: slides };
}
