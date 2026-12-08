// Baca & tulis Excel (.xlsx) sederhana tanpa dependensi — memakai mesin ZIP di pptx.js.
// Dipakai untuk format unggah kuesioner (template berkelanjutan) dan ekspor butir.
import { readZip, writeZip, esc } from './pptx.js';

const dec = new TextDecoder();
const unesc = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&');
const colIndex = (ref) => { const m = /^([A-Z]+)/.exec(ref); let n = 0; for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
const colName = (i) => { let s = ''; i += 1; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

/** Baca workbook → { sheets: [{ name, rows: string[][] }] } */
export async function readXlsx(buf) {
  const z = await readZip(buf);
  const txt = (n) => (z.has(n) ? dec.decode(z.get(n)) : '');
  const shared = [...txt('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => unesc(t[1])).join(''));
  const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
  const rels = Object.fromEntries([...txt('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b[^>]*>/g)].map((m) => [attr(m[0], 'Id'), attr(m[0], 'Target')]));
  const sheets = [...txt('xl/workbook.xml').matchAll(/<sheet\b[^>]*>/g)].map((m) => [attr(m[0], 'name'), attr(m[0], 'r:id')]).map((m) => {
    const target = rels[m[1]] || ''; const path = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
    const rows = [];
    for (const r of txt(path).matchAll(/<row[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const row = [];
      for (const c of (r[1] || '').matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = c[1]; const body = c[2] || ''; const ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1]; const t = /t="(\w+)"/.exec(attrs)?.[1];
        let v = '';
        if (t === 's') v = shared[Number(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1])] ?? '';
        else if (t === 'inlineStr') v = [...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => unesc(x[1])).join('');
        else v = unesc(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '');
        row[ref ? colIndex(ref) : row.length] = v;
      }
      rows.push([...row].map((x) => x ?? ''));
    }
    return { name: unesc(m[0] || ''), rows };
  });
  return { sheets };
}

/** CSV sederhana (koma/titik koma, tanda kutip). */
export function readCsv(text) {
  const t = String(text).replace(/^﻿/, ''); const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; continue; }
    if (ch === '"') q = true; else if (ch === sep) { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return { sheets: [{ name: 'CSV', rows }] };
}

/**
 * Tulis workbook. sheets: [{ name, rows: (string|number)[][], widths?: number[], header?: true, validations?: [{ col, list: string[] }] }]
 * Baris pertama ditebalkan & dibekukan bila header=true.
 */
export async function writeXlsx(sheets) {
  const files = new Map();
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  files.set('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  files.set('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  files.set('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  files.set('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`);
  // style 0 = normal (wrap), 1 = header tebal putih di biru BRI, 2 = judul tebal
  files.set('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="13"/><color rgb="FF00529C"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF00529C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  sheets.forEach((s, i) => {
    const cols = s.widths?.length ? `<cols>${s.widths.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
    const pane = s.header ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '';
    const data = s.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
      if (v === '' || v == null) return '';
      const ref = `${colName(ci)}${ri + 1}`; const st = (s.header && ri === 0) ? ' s="1"' : s.titleRows?.includes(ri) ? ' s="2"' : '';
      return typeof v === 'number' ? `<c r="${ref}"${st}><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const dv = s.validations?.length ? `<dataValidations count="${s.validations.length}">${s.validations.map((x) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${colName(x.col)}2:${colName(x.col)}1000"><formula1>"${esc(x.list.join(','))}"</formula1></dataValidation>`).join('')}</dataValidations>` : '';
    files.set(`xl/worksheets/sheet${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}">${pane}${cols}<sheetData>${data}</sheetData>${dv}</worksheet>`);
  });
  return writeZip(files);
}

// ---------- Format Kuesioner BRIVANA (berkelanjutan) ----------
export const KUESIONER_VERSION = 'BRIVANA-KUESIONER v2';
export const KUESIONER_COLUMNS = [
  ['kode', 'Kode unik butir/pertanyaan (maks. 10 karakter), mis. P1, S12, F3', 12],
  ['dimensi', 'PHYSIC · SOUL · SOCIAL · FINANCIAL · CONTEXT (konteks kerja, tidak masuk indeks). Boleh kosong bila subdimensi diisi.', 13],
  ['indikator', 'Nama singkat indikator yang diukur (tampil di hasil pegawai)', 26],
  ['pertanyaan', 'Teks pertanyaan yang dibaca pegawai (maks. 400 karakter)', 60],
  ['arah', 'POSITIF (setuju = baik) atau REVERSE (setuju = kurang baik, skor dibalik)', 11],
  ['ambang_red_flag', 'Kosongkan, atau 1–jumlah poin skala: jawaban ≥ ambang memicu tindak lanjut HSC (ditetapkan HSC)', 15],
  ['tips', 'Saran singkat bila indikator ini perlu perhatian (tampil di hasil & laporan pribadi)', 40],
  ['tipe_jawaban', 'LIKERT5 (instrumen & survei) · PILIHAN · TEKS (khusus survei)', 14],
  ['pilihan_jawaban', 'Khusus PILIHAN: opsi dipisah tanda | (mis. Ya | Tidak | Ragu-ragu)', 30],
  ['urutan', 'Opsional: nomor urut tampil', 8],
  ['aktif', 'YA atau TIDAK (default YA)', 8],
  ['subdimensi', 'Instrumen assessment: EH · PB · FS · PH · SC · PS · WDD · WDR (lihat sheet Referensi). Kosongkan bila butir langsung ke pilar.', 12],
  ['skala', 'Instrumen assessment: AGREE4 (STS–SS, 4 poin) · FREQ4 (Tidak Pernah–Selalu) · LIKERT5. Kosong = LIKERT5.', 10],
];
const HEADER_ALIAS = { kode: 'code', code: 'code', id: 'code', dimensi: 'dimension', aspek: 'dimension', dimension: 'dimension', pilar: 'dimension', indikator: 'indicator', indicator: 'indicator',
  pertanyaan: 'text', butir: 'text', item: 'text', teks: 'text', question: 'text', arah: 'reverse', reverse: 'reverse', ambangredflag: 'red_flag_threshold', redflag: 'red_flag_threshold',
  tips: 'tip', tip: 'tip', saran: 'tip', tipejawaban: 'type', tipe: 'type', type: 'type', pilihanjawaban: 'options', pilihan: 'options', opsi: 'options', options: 'options', urutan: 'order_no', no: 'order_no', aktif: 'is_active', status: 'is_active', subdimensi: 'facet', facet: 'facet', subdimension: 'facet', skala: 'scale', scale: 'scale', skalajawaban: 'scale' };

/** Template .xlsx: sheet Butir (contoh), Petunjuk, Referensi. */
export async function kuesionerTemplate(exampleRows = []) {
  const head = KUESIONER_COLUMNS.map((c) => c[0]);
  const sample = exampleRows.length ? exampleRows : [
    ['PH_1', 'PHYSIC', 'Kondisi fisik', 'Saya merasa kondisi fisik saya cukup baik untuk menjalani pekerjaan sehari-hari.', 'POSITIF', '', 'Jaga ritme tidur dan sempatkan bergerak 15 menit setiap hari.', 'LIKERT5', '', 1, 'YA', 'PH', 'AGREE4'],
    ['PB_1_R', 'SOUL', 'Kelelahan kerja', 'Saya merasa terkuras secara emosional karena pekerjaan.', 'REVERSE', '', 'Ambil jeda singkat di sela pekerjaan dan bicarakan beban kerja dengan atasan.', 'LIKERT5', '', 2, 'YA', 'PB', 'FREQ4'],
    ['WDD_1', 'CONTEXT', 'Tuntutan kerja', 'Saya memiliki waktu yang cukup untuk menyelesaikan pekerjaan saya.', 'POSITIF', '', '', 'LIKERT5', '', 3, 'YA', 'WDD', 'AGREE4'],
  ];
  return writeXlsx([
    { name: 'Butir', header: true, rows: [head, ...sample], widths: KUESIONER_COLUMNS.map((c) => c[2]),
      validations: [{ col: 1, list: ['PHYSIC', 'SOUL', 'SOCIAL', 'FINANCIAL', 'CONTEXT'] }, { col: 4, list: ['POSITIF', 'REVERSE'] }, { col: 7, list: ['LIKERT5', 'PILIHAN', 'TEKS'] }, { col: 10, list: ['YA', 'TIDAK'] }, { col: 11, list: ['EH', 'PB', 'FS', 'PH', 'SC', 'PS', 'WDD', 'WDR'] }, { col: 12, list: ['AGREE4', 'FREQ4', 'LIKERT5'] }] },
    { name: 'Petunjuk', titleRows: [0, 4], widths: [24, 90], rows: [
      ['Format Kuesioner BRIVANA'], ['Versi format', KUESIONER_VERSION], ['Kegunaan', 'Satu format untuk menambah/memperbarui butir instrumen assessment dan pertanyaan survei. Simpan file ini sebagai master; unggah ulang kapan saja.'],
      ['Skala AGREE4', '1 = Sangat Tidak Setuju · 2 = Tidak Setuju · 3 = Setuju · 4 = Sangat Setuju (instrumen WBA-34 & WB-MINI)'],
      ['Skala FREQ4', '1 = Tidak Pernah · 2 = Pernah · 3 = Sering · 4 = Selalu (butir kelelahan kerja/PB)'],
      ['Skala LIKERT5', '1 = Sangat tidak setuju · 2 = Tidak setuju · 3 = Netral · 4 = Setuju · 5 = Sangat setuju'],
      ['Kolom', 'Penjelasan'], ...KUESIONER_COLUMNS.map((c) => [c[0], c[1]]),
      [''], ['Aturan', '• Isi mulai baris 2 pada sheet "Butir"; jangan mengubah nama kolom baris 1 (urutan kolom boleh berbeda).'],
      ['', '• Kode yang sama dengan butir yang sudah ada dapat diperbarui (pilih mode "Perbarui" saat unggah).'],
      ['', '• Instrumen berstatus FINAL terkunci — buat versi baru terlebih dahulu.'],
      ['', '• Kolom tambahan di luar daftar di atas akan diabaikan, sehingga format tetap kompatibel bila kelak ada kolom baru.'],
      ['', '• Butir REVERSE dibalik saat penilaian: skor = (jumlah poin + 1) − jawaban. Skor subdimensi = rata-rata butir (0–100); skor pilar = rata-rata subdimensinya.'],
      ['', '• Subdimensi CONTEXT (WDD/WDR) dilaporkan sebagai konteks kerja dan tidak masuk indeks wellbeing.'] ] },
    { name: 'Referensi', header: true, widths: [18, 22, 18, 14, 12, 36, 12], rows: [['dimensi', 'arah', 'tipe_jawaban', 'aktif', 'subdimensi', 'nama subdimensi (pilar)', 'skala'],
      ['PHYSIC', 'POSITIF', 'LIKERT5', 'YA', 'PH', 'Kesehatan Fisik (PHYSIC)', 'AGREE4'], ['SOUL', 'REVERSE', 'PILIHAN', 'TIDAK', 'EH', 'Kesejahteraan Emosional (SOUL)', 'FREQ4'], ['SOCIAL', '', 'TEKS', '', 'PB', 'Kelelahan Kerja (SOUL)', 'LIKERT5'],
      ['FINANCIAL', '', '', '', 'FS', 'Keamanan Finansial (FINANCIAL)', ''], ['CONTEXT', '', '', '', 'SC', 'Koneksi Sosial (SOCIAL)', ''], ['', '', '', '', 'PS', 'Rasa Aman Psikologis (SOCIAL)', ''],
      ['', '', '', '', 'WDD', 'Tuntutan Kerja (CONTEXT)', ''], ['', '', '', '', 'WDR', 'Sumber Daya Kerja (CONTEXT)', '']] },
  ]);
}

/** Ubah workbook/CSV → baris butir ternormalisasi { code, dimension, indicator, text, reverse, red_flag_threshold, tip, type, options, order_no, is_active, __row }. */
export function parseKuesioner(book) {
  const sheet = book.sheets.find((s) => /^butir$/i.test(s.name.trim())) || book.sheets.find((s) => s.rows.some((r) => r.some((c) => /pertanyaan|butir/i.test(String(c))))) || book.sheets[0];
  if (!sheet) return { rows: [], error: 'File kosong.' };
  const hi = sheet.rows.findIndex((r) => r.some((c) => HEADER_ALIAS[String(c).toLowerCase().replace(/[^a-z]/g, '')] === 'text'));
  if (hi < 0) return { rows: [], error: 'Kolom "pertanyaan" tidak ditemukan. Gunakan format yang disediakan.' };
  const map = sheet.rows[hi].map((c) => HEADER_ALIAS[String(c).toLowerCase().replace(/[^a-z]/g, '')] || null);
  const rows = [];
  sheet.rows.slice(hi + 1).forEach((r, k) => {
    if (!r.some((c) => String(c).trim())) return;
    const o = { __row: hi + k + 2 };
    map.forEach((key, ci) => { if (key) o[key] = String(r[ci] ?? '').trim(); });
    rows.push(o);
  });
  return { rows, sheet: sheet.name };
}
