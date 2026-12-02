// Pratinjau slide PowerPoint di browser (tanpa unduh). Slide digambar ulang dari model yang sama dengan file .pptx
// di atas gambar latar layout template resmi (public/assets/laporan-bg-*.jpg), sehingga tampilannya mendekati file asli.
import { html } from './core.js';

const W = 13.333; const H = 7.5;
const px = (v) => `${(v / W) * 100}cqw`;       // posisi/ukuran horizontal & vertikal relatif lebar slide
const pt = (n) => `${(n / 72 / W) * 100}cqw`;  // ukuran font (pt) relatif lebar slide
const col = (c) => (c ? `#${String(c).replace('#', '')}` : 'transparent');
const clean = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== undefined));

// Posisi placeholder layout template (inci) & gaya bawaannya.
const PH = {
  cover: { title: [1.18, 2.19, 6.41, 1.14, 28, true, '0657C3', 'b'], subTitle: [1.18, 3.45, 6.41, 0.6, 18, false, '0C57C2', 't'], 14: [1.18, 4.72, 6.41, 0.3, 16, false, '0C57C2', 't'], 13: [1.18, 5.98, 6.41, 0.25, 12, false, '0C57C2', 't'], 15: [1.18, 6.33, 6.41, 0.25, 12, false, '0C57C2', 't'] },
  content: { title: [0.61, 0.66, 12.12, 0.8, 24, true, '0C57C2', 'b'], subTitle: [0.61, 1.48, 12.12, 0.3, 16, false, '000000', 't'] },
  closing: { title: [1.18, 3.11, 5.15, 0.8, 24, true, 'FFFFFF', 'ctr'] },
};

function paras(content, base) {
  const list = Array.isArray(content) ? content : [content];
  return list.map((p) => {
    const o = clean(typeof p === 'string' ? { text: p } : p);
    const st = { ...base, ...o };
    const runs = (o.runs || [{ text: o.text ?? '' }]).map((r) => { const rs = { ...st, ...clean(r) };
      return html`<span style="font-size:${pt(rs.size || 14)};font-weight:${rs.bold ? 700 : 400};${rs.italic ? 'font-style:italic;' : ''}color:${col(rs.color || '1F2A44')}">${r.text ?? ''}</span>`; });
    const mb = st.spaceAfter != null ? pt(st.spaceAfter) : '0';
    const lh = st.lineSpacing ? st.lineSpacing / 100 * 1.17 : 1.17;
    return html`<p style="margin:0 0 ${mb};text-align:${st.align || 'left'};line-height:${lh};${o.bullet ? `padding-left:${pt(14)};text-indent:-${pt(10)};` : ''}white-space:pre-wrap">${o.bullet ? '• ' : ''}${runs}</p>`;
  });
}
function boxHtml({ content, o }) {
  const pad = Array.isArray(o.pad) ? o.pad : [o.pad ?? 0, o.pad ?? 0, o.pad ?? 0, o.pad ?? 0];
  const radius = o.shape === 'ellipse' ? '50%' : o.radius ? px(o.radius * Math.min(o.w, o.h)) : '0';
  const just = o.anchor === 'ctr' ? 'center' : o.anchor === 'b' ? 'flex-end' : 'flex-start';
  const body = content == null || content === '' ? '' : paras(content, { size: o.size || 14, color: o.color || '1F2A44', bold: o.bold, align: o.align, spaceAfter: o.spaceAfter, lineSpacing: o.lineSpacing });
  return html`<div style="position:absolute;left:${px(o.x)};top:${px(o.y)};width:${px(o.w)};height:${px(o.h)};background:${col(o.fill)};border-radius:${radius};${o.line ? `border:1px solid ${col(o.line)};` : ''}padding:${px(pad[1])} ${px(pad[2])} ${px(pad[3])} ${px(pad[0])};box-sizing:border-box;display:flex;flex-direction:column;justify-content:${just};overflow:visible">${body}</div>`;
}
function tableHtml({ cols, rows, o }) {
  const size = o.size || 11; const rowH = o.rowH || 0.32; const Wt = cols.reduce((a, c) => a + c.w, 0);
  const tr = rows.map((r, ri) => {
    const head = ri === 0 && o.header !== false; let skip = 0; const cells = [];
    r.forEach((cell, ci) => {
      if (skip > 0) { skip--; return; }
      const c = typeof cell === 'object' && cell !== null ? cell : { text: cell };
      const span = Math.min(c.span || 1, cols.length - ci); skip = span - 1;
      const bg = c.fill || (head ? o.headFill || '0C57C2' : o.zebra && ri % 2 === 0 ? o.zebra : null);
      const color = c.color || (head ? o.headColor || 'FFFFFF' : '1F2A44');
      const lines = (c.lines || [c.text ?? '']).map((t, k) => (typeof t === 'object' ? t : { text: t, size: k ? size - 1.5 : undefined, color: k ? '5B6785' : undefined }));
      cells.push(html`<td colspan="${span}" style="background:${col(bg)};padding:${px(0.04)} ${px(0.08)};border-bottom:1px solid #D5DEEA;vertical-align:middle">${paras(lines, { size, color, bold: c.bold ?? head, align: c.align || cols[ci].align })}</td>`);
    });
    return html`<tr style="height:${px(r.h || rowH)}">${cells}</tr>`;
  });
  return html`<table style="position:absolute;left:${px(o.x)};top:${px(o.y)};width:${px(Wt)};border-collapse:collapse;table-layout:fixed"><colgroup>${cols.map((c) => html`<col style="width:${(c.w / Wt) * 100}%">`)}</colgroup>${tr}</table>`;
}
function phHtml(layout, { type, idx, content }) {
  const g = PH[layout]?.[type === 'body' ? idx : type]; if (!g) return '';
  const [x, y, w, h, size, bold, color, anchor] = g;
  return boxHtml({ content, o: { x, y, w, h, size, bold, color, anchor: anchor === 'b' ? 'b' : anchor === 'ctr' ? 'ctr' : 't' } });
}
/** HTML satu slide (lebar mengikuti wadah, rasio 16:9). */
export function slideHtml(slide, n) {
  const parts = slide.model.map((m) => (m.kind === 'ph' ? phHtml(slide.layout, m) : m.kind === 'table' ? tableHtml(m) : boxHtml(m)));
  const num = slide.layout === 'content' ? html`<div style="position:absolute;left:${px(10.98)};top:${px(7.25)};width:${px(0.3)};text-align:right;font-size:${pt(9)};color:#1F2A44">${n}</div>` : '';
  return html`<div class="pv-slide" style="background-image:url(assets/laporan-bg-${slide.layout}.jpg)"><div class="pv-inner">${parts}${num}</div></div>`;
}
export const SLIDE_RATIO = W / H;
