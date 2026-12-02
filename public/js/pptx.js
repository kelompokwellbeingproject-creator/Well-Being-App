// Mesin PPTX ringan berbasis template resmi (public/assets/laporan-template.pptx).
// Tanpa dependensi & tanpa DOM: berjalan di browser (server maupun versi demo GitHub Pages) dan di Node ≥ 22 (uji).
// Template berisi 1 master + 4 layout: cover (Cover), agenda (2_White - Top Line), content (White_No Line), closing (Closing).
// Slide disusun dari layout tersebut sehingga logo, warna, latar, dan footer "Strictly Confidential" mengikuti format resmi.

export const LAYOUTS = { cover: 'slideLayout1.xml', content: 'slideLayout7.xml', closing: 'slideLayout12.xml', agenda: 'slideLayout14.xml' };
export const SLIDE_W = 13.333;
export const SLIDE_H = 7.5;
const EMU = 914400;
const e = (inch) => Math.round(inch * EMU);
const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- XML ----------
export function esc(s) {
  // Buang karakter kontrol yang tidak sah di XML 1.0, lalu escape.
  return String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const hex = (c) => { const v = String(c || '').replace('#', '').toUpperCase(); if (!/^[0-9A-F]{6}$/.test(v)) throw new Error('Warna tidak valid: ' + c); return v; };
const fill = (c) => (c ? `<a:solidFill><a:srgbClr val="${hex(c)}"/></a:solidFill>` : '<a:noFill/>');

/** Satu run teks. opt: { size, bold, italic, color } */
function run(text, o = {}) {
  const attrs = [`lang="id-ID"`, o.size ? `sz="${Math.round(o.size * 100)}"` : '', o.bold ? 'b="1"' : o.bold === false ? 'b="0"' : '', o.italic ? 'i="1"' : '', 'dirty="0"'].filter(Boolean).join(' ');
  return `<a:r><a:rPr ${attrs}>${o.color ? fill(o.color) : ''}</a:rPr><a:t>${esc(text)}</a:t></a:r>`;
}
/**
 * Paragraf. p: string | { text | runs:[{text,...opt}], bullet, align, spaceAfter, size, bold, color }
 * Nilai default (ukuran/warna) diwariskan dari `base`.
 */
function para(p, base = {}) {
  const o = Object.fromEntries(Object.entries(typeof p === 'string' ? { text: p } : p).filter(([, v]) => v !== undefined));
  const st = { ...base, ...o };
  const runs = (o.runs || [{ text: o.text ?? '' }]).map((r) => run(r.text, { ...st, ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) })).join('');
  const algn = st.align === 'center' ? 'ctr' : st.align === 'right' ? 'r' : 'l';
  const bullet = o.bullet ? `marL="228600" indent="-228600"` : 'marL="0" indent="0"';
  const bu = o.bullet ? `<a:buFont typeface="Arial"/><a:buChar char="${o.bullet === true ? '•' : esc(o.bullet)}"/>` : '<a:buNone/>';
  const sa = st.spaceAfter != null ? `<a:spcAft><a:spcPts val="${Math.round(st.spaceAfter * 100)}"/></a:spcAft>` : '';
  const ls = st.lineSpacing ? `<a:lnSpc><a:spcPct val="${Math.round(st.lineSpacing * 1000)}"/></a:lnSpc>` : '';
  return `<a:p><a:pPr ${bullet} algn="${algn}">${ls}<a:spcBef><a:spcPts val="0"/></a:spcBef>${sa}${bu}</a:pPr>${runs}<a:endParaRPr lang="id-ID" dirty="0"${st.size ? ` sz="${Math.round(st.size * 100)}"` : ''}/></a:p>`;
}
const paras = (list, base) => (Array.isArray(list) ? list : [list]).map((p) => para(p, base)).join('') || '<a:p><a:endParaRPr lang="id-ID"/></a:p>';

// ---------- Estimasi ruang teks (font Arial) ----------
/** Perkiraan jumlah baris teks pada lebar tertentu (inci) dan ukuran font (pt). Konservatif. */
export function lineCount(text, widthIn, sizePt, bold = false) {
  const cw = sizePt * (bold ? 0.56 : 0.52) / 72; // lebar rata-rata karakter (inci)
  const per = Math.max(1, Math.floor(widthIn / cw));
  return String(text ?? '').split('\n').reduce((n, line) => {
    if (!line) return n + 1;
    // bungkus per kata
    let lines = 1; let cur = 0;
    for (const w of line.split(/\s+/)) { const l = w.length; if (cur && cur + 1 + l > per) { lines++; cur = l; } else cur += (cur ? 1 : 0) + l; while (cur > per) { lines++; cur -= per; } }
    return n + lines;
  }, 0);
}
export const textHeight = (text, widthIn, sizePt, bold, spacing = 1.2) => lineCount(text, widthIn, sizePt, bold) * sizePt * spacing / 72;
/** Potong teks agar muat dalam maxLines baris. */
export function clip(text, widthIn, sizePt, maxLines, bold) {
  let t = String(text ?? '').trim();
  if (lineCount(t, widthIn, sizePt, bold) <= maxLines) return t;
  let lo = 0; let hi = t.length;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lineCount(t.slice(0, mid) + '…', widthIn, sizePt, bold) <= maxLines) lo = mid; else hi = mid - 1; }
  return t.slice(0, lo).replace(/\s+\S*$/, '') + '…';
}

// ---------- Slide builder ----------
export class Slide {
  constructor(layout) {
    if (!LAYOUTS[layout]) throw new Error('Layout tidak dikenal: ' + layout);
    this.layout = layout; this.shapes = []; this.model = []; this.nextId = 2; this.notes = null; // model: untuk pratinjau HTML
  }
  id() { return this.nextId++; }
  /** Isi placeholder layout. type: title | subTitle | body(idx) */
  ph(type, content, o = {}) {
    this.model.push({ kind: 'ph', type, idx: o.idx, content });
    const id = this.id();
    const ph = type === 'title' ? '<p:ph type="title"/>' : type === 'subTitle' ? '<p:ph type="subTitle" idx="1"/>' : `<p:ph type="body" sz="quarter" idx="${Number(o.idx)}"/>`;
    this.shapes.push(`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${esc(o.name || type)} ${id}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paras(content, o)}</p:txBody></p:sp>`);
    return this;
  }
  /**
   * Kotak teks / bentuk. o: { x,y,w,h, fill, line, radius (0–0.5), shape:'rect'|'roundRect'|'ellipse',
   *   pad (inci) atau [l,t,r,b], anchor:'t'|'ctr'|'b', size, color, bold, align, name }
   */
  box(content, o) {
    this.model.push({ kind: 'box', content, o: { ...o } });
    const id = this.id();
    const shape = o.shape || (o.radius ? 'roundRect' : 'rect');
    const av = shape === 'roundRect' ? `<a:gd name="adj" fmla="val ${Math.round((o.radius ?? 0.1) * 100000)}"/>` : '';
    const pad = Array.isArray(o.pad) ? o.pad : [o.pad ?? 0, o.pad ?? 0, o.pad ?? 0, o.pad ?? 0];
    const ln = o.line ? `<a:ln w="${Math.round((o.lineW || 0.75) * 12700)}">${fill(o.line)}</a:ln>` : '<a:ln><a:noFill/></a:ln>';
    const isText = content != null && content !== '';
    this.shapes.push(`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${esc(o.name || (isText ? 'Teks' : 'Bentuk'))} ${id}"/><p:cNvSpPr${isText && !o.fill && !o.line ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr>`
      + `<p:spPr><a:xfrm><a:off x="${e(o.x)}" y="${e(o.y)}"/><a:ext cx="${e(o.w)}" cy="${e(o.h)}"/></a:xfrm><a:prstGeom prst="${shape}"><a:avLst>${av}</a:avLst></a:prstGeom>${fill(o.fill)}${ln}</p:spPr>`
      + `<p:txBody><a:bodyPr wrap="square" lIns="${e(pad[0])}" tIns="${e(pad[1])}" rIns="${e(pad[2])}" bIns="${e(pad[3])}" anchor="${o.anchor || 't'}" rtlCol="0"><a:noAutofit/></a:bodyPr><a:lstStyle/>`
      + `${paras(isText ? content : '', { size: o.size || 14, color: o.color || '1F2A44', bold: o.bold, align: o.align, spaceAfter: o.spaceAfter, lineSpacing: o.lineSpacing })}</p:txBody></p:sp>`);
    return this;
  }
  text(content, o) { return this.box(content, { ...o, fill: null, line: null }); }
  /**
   * Tabel. cols: [{ w (inci), align }]; rows: array baris, sel = string | { text, bold, color, fill, span, align }.
   * o: { x, y, rowH, headFill, headColor, size, zebra }
   */
  table(cols, rows, o) {
    this.model.push({ kind: 'table', cols, rows, o: { ...o } });
    const id = this.id();
    const size = o.size || 11; const rowH = o.rowH || 0.32;
    const W = cols.reduce((a, c) => a + c.w, 0);
    const border = (side, c) => `<a:ln${side} w="${c ? 6350 : 0}" cap="flat" cmpd="sng" algn="ctr">${c ? fill(c) : '<a:noFill/>'}</a:ln${side}>`;
    const tr = rows.map((r, ri) => {
      const head = ri === 0 && o.header !== false;
      let cells = ''; let skip = 0;
      r.forEach((cell, ci) => {
        if (skip > 0) { skip--; return; }
        const c = typeof cell === 'object' && cell !== null ? cell : { text: cell };
        const span = Math.min(c.span || 1, cols.length - ci);
        const bg = c.fill || (head ? o.headFill || '0C57C2' : o.zebra && ri % 2 === 0 ? o.zebra : null);
        const col = c.color || (head ? o.headColor || 'FFFFFF' : '1F2A44');
        const algn = c.align || cols[ci].align;
        const body = paras((c.lines || [c.text ?? '']).map((t, k) => (typeof t === 'object' ? t : { text: t, size: k ? size - 1.5 : undefined, color: k ? '5B6785' : undefined })), { size, color: col, bold: c.bold ?? head, align: algn });
        cells += `<a:tc${span > 1 ? ` gridSpan="${span}"` : ''}><a:txBody><a:bodyPr/><a:lstStyle/>${body}</a:txBody><a:tcPr marL="${e(0.08)}" marR="${e(0.08)}" marT="${e(0.04)}" marB="${e(0.04)}" anchor="ctr">${border('L')}${border('R')}${border('T')}${border('B', 'D5DEEA')}${fill(bg)}</a:tcPr></a:tc>`;
        for (let k = 1; k < span; k++) cells += '<a:tc hMerge="1"><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="id-ID"/></a:p></a:txBody><a:tcPr/></a:tc>';
        skip = span - 1;
      });
      return `<a:tr h="${e(r.h || rowH)}">${cells}</a:tr>`;
    }).join('');
    const H = rows.reduce((a, r) => a + (r.h || rowH), 0);
    this.shapes.push(`<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="${esc(o.name || 'Tabel')} ${id}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>`
      + `<p:xfrm><a:off x="${e(o.x)}" y="${e(o.y)}"/><a:ext cx="${e(W)}" cy="${e(H)}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">`
      + `<a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${cols.map((c) => `<a:gridCol w="${e(c.w)}"/>`).join('')}</a:tblGrid>${tr}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`);
    return this;
  }
  xml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${this.shapes.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  }
}

// ---------- ZIP (baca: stored/deflate; tulis: stored/deflate) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function stream(bytes, Ctor, fmt) {
  const s = new Blob([bytes]).stream().pipeThrough(new Ctor(fmt));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export async function readZip(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Template laporan rusak (bukan ZIP).');
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const files = new Map();
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Template laporan rusak.');
    const method = dv.getUint16(p + 10, true); const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true); const xlen = dv.getUint16(p + 30, true); const clen = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true); const name = dec.decode(b.subarray(p + 46, p + 46 + nlen));
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
    const raw = b.subarray(start, start + csize);
    files.set(name, method === 0 ? raw.slice() : method === 8 ? await stream(raw, DecompressionStream, 'deflate-raw') : (() => { throw new Error('Kompresi ZIP tidak didukung'); })());
    p += 46 + nlen + xlen + clen;
  }
  return files;
}
export async function writeZip(files) {
  const parts = []; const central = []; let offset = 0;
  const u16 = (v) => [v & 0xFF, (v >>> 8) & 0xFF]; const u32 = (v) => [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF];
  for (const [name, data0] of files) {
    const data = typeof data0 === 'string' ? enc.encode(data0) : data0;
    const nb = enc.encode(name); const crc = crc32(data);
    const compress = /\.(xml|rels)$/.test(name) && data.length > 256;
    const body = compress ? await stream(data, CompressionStream, 'deflate-raw') : data;
    const method = compress ? 8 : 0;
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(method), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(body.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
    parts.push(new Uint8Array(head), nb, body);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(method), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(body.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), nb);
    offset += head.length + nb.length + body.length;
  }
  const cdSize = central.reduce((a, x) => a + x.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.size), ...u16(files.size), ...u32(cdSize), ...u32(offset), ...u16(0)]);
  const all = [...parts, ...central, end]; const out = new Uint8Array(all.reduce((a, x) => a + x.length, 0));
  let o = 0; for (const x of all) { out.set(x, o); o += x.length; }
  return out;
}

// ---------- Rakit deck dari template ----------
/** Gabungkan slide ke template. meta: { title, subject } → Uint8Array (.pptx) */
export async function buildDeck(templateBytes, slides, meta = {}) {
  const files = await readZip(templateBytes);
  const txt = (n) => dec.decode(files.get(n));
  for (const n of [...files.keys()]) if (/^ppt\/slides\//.test(n)) files.delete(n); // jaga-jaga: template tanpa slide
  let ct = txt('[Content_Types].xml').replace(/<Override PartName="\/ppt\/slides\/[^"]+"[^>]*\/>/g, '');
  let rels = txt('ppt/_rels/presentation.xml.rels').replace(/<Relationship [^>]*\/slide"[^>]*\/>/g, '');
  let pres = txt('ppt/presentation.xml').replace(/<p:sldIdLst>.*?<\/p:sldIdLst>/s, '');
  const ids = []; const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  slides.forEach((s, i) => {
    const n = i + 1;
    files.set(`ppt/slides/slide${n}.xml`, enc.encode(s.xml()));
    files.set(`ppt/slides/_rels/slide${n}.xml.rels`, enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/slideLayout" Target="../slideLayouts/${LAYOUTS[s.layout]}"/></Relationships>`));
    ct = ct.replace('</Types>', `<Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`);
    rels = rels.replace('</Relationships>', `<Relationship Id="rIdS${n}" Type="${R}/slide" Target="slides/slide${n}.xml"/></Relationships>`);
    ids.push(`<p:sldId id="${255 + n}" r:id="rIdS${n}"/>`);
  });
  pres = pres.replace('</p:sldMasterIdLst>', `</p:sldMasterIdLst><p:sldIdLst>${ids.join('')}</p:sldIdLst>`);
  files.set('[Content_Types].xml', enc.encode(ct));
  files.set('ppt/_rels/presentation.xml.rels', enc.encode(rels));
  files.set('ppt/presentation.xml', enc.encode(pres));
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  if (files.has('docProps/core.xml')) files.set('docProps/core.xml', enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(meta.title || 'Laporan')}</dc:title><dc:subject>${esc(meta.subject || '')}</dc:subject><dc:creator>BRIVANA Wellbeing Hub</dc:creator><cp:lastModifiedBy>BRIVANA Wellbeing Hub</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`));
  if (files.has('docProps/app.xml')) files.set('docProps/app.xml', enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Microsoft Office PowerPoint</Application><PresentationFormat>Widescreen</PresentationFormat><Slides>${slides.length}</Slides><Company>BRI</Company></Properties>`));
  // Urutan: [Content_Types].xml harus paling awal.
  const ordered = new Map([['[Content_Types].xml', files.get('[Content_Types].xml')], ...[...files].filter(([k]) => k !== '[Content_Types].xml')]);
  return writeZip(ordered);
}
