// Dashboard HC (Super Admin · CTR) & Dashboard wilayah (Admin RO) — sumber "Data sistem".
// 4 tab: Ringkasan · Aspek · Unit kerja · Program & Mood. Diagram SVG ringan (tanpa pustaka baru, aman CSP).
// Semua angka agregat dari /api/analytics/story (kelompok < anonymity_min_n disupresi di server). Sumber "Hasil piloting" tetap memakai pilot.js.
import { api, html, raw, $, $$, on, toast, DIM, DIMS, MOODS, MOOD_KEYS, fmtNum, empty, saveFile } from '../core.js';
import { icon, mascot } from '../art.js';
import { writeXlsx } from '../xlsx.js';
import { pilotFacts } from './pilot.js';
import { CATL, CATC, f1, storyFacts, ASPECT_FACETS, CONTEXT, facetName, facetRows, sourceSelect, txt, tsv, csv, tools } from './dash.js';

const GROUPS = { ro: 'Wilayah (RO/RAO)', unit: 'Unit di bawahnya', uko: 'Setiap unit kerja (UKO)', ukotype: 'Jenis unit kerja', gender: 'Jenis kelamin', age: 'Kelompok usia', tenure: 'Masa kerja', jabatan: 'Kelompok jabatan', employment: 'Status kepegawaian' };
const TABS = [['ringkasan', 'chart', 'Ringkasan'], ['aspek', 'heart', 'Aspek'], ['unit', 'compass', 'Unit kerja'], ['program', 'calendar', 'Program & Mood']];
const TABS_P = [...TABS.slice(0, 3), ['kelompok', 'users', 'Kelompok']]; // sumber Hasil piloting: tanpa program/mood, ada perbandingan kelompok
const QUAD = { TT: ['Teladan', '#1E8E5A', '#E8F7EF', 'Bagikan praktik baiknya ke unit lain'], TR: ['Indeks baik · partisipasi rendah', '#B07800', '#FFF6E5', 'Dorong partisipasi agar gambaran lebih utuh'],
  RT: ['Partisipasi tinggi · indeks rendah', '#0A68C0', '#EEF4FD', 'Fokus ke program aspek terlemah'], RR: ['Prioritas pendampingan', '#C93C3C', '#FDECEF', 'Kunjungan & pendampingan RHCBP'] };
// Kota kantor wilayah (lintang, bujur) untuk peta — kunci = kode unit setelah "RO-".
const GEO = { MDN: [3.59, 98.67], PKU: [0.51, 101.45], PDG: [-0.95, 100.35], PLG: [-2.99, 104.76], BDL: [-5.43, 105.26], JKT1: [-6.13, 106.83], JKT2: [-6.24, 107.02], JKT3: [-6.36, 106.72],
  BDG: [-6.91, 107.61], SMG: [-6.97, 110.42], YOG: [-7.8, 110.36], SBY: [-7.25, 112.75], MLG: [-7.98, 112.63], DPS: [-8.65, 115.22], BJM: [-3.32, 114.59], MKS: [-5.15, 119.43], MND: [1.47, 124.84], JYP: [-2.53, 140.72] };
// Kuadran sumber Hasil piloting: Y = indeks profil, X = Tuntutan kerja terkelola (WDD) dibanding rata-rata piloting.
const QUAD_P = { TT: ['Praktik baik', '#1E8E5A', '#E8F7EF', 'Pelajari & tularkan ke unit lain'], TR: ['Indeks baik · beban kerja berat', '#B07800', '#FFF6E5', 'Jaga sebelum menurun — tinjau beban kerja'],
  RT: ['Beban terkelola · indeks rendah', '#0A68C0', '#EEF4FD', 'Telusuri faktor pribadi & finansial'], RR: ['Prioritas intervensi', '#C93C3C', '#FDECEF', 'Prioritaskan dukungan & tinjau beban kerja'] };
// Kartu unduhan → kartu yang diizinkan di log unduhan piloting (audit PILOT_EXPORT).
const PCARD = { story: 'story', kpi: 'kpi', overall: 'aspects', dist: 'aspects', facets: 'aspects', kpidist: 'kpidist', quad: 'quad', units: 'units', map: 'units', heat: 'heatu', heatj: 'heatj', groups: 'heatg', xlsx: 'xlsx' };
/** Dataset agregat hasil piloting → bentuk data yang sama dengan /api/analytics/story (tanpa TW pembanding, program, mood). */
function fromPilot(pd) {
  const m = (x) => (x && x.score != null ? { avg: x.score, pct: x.pct } : null);
  const map = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, m(v)]).filter(([, v]) => v));
  const conv = (u, i, pre) => ({ id: pre + i, name: u.name ?? u.group, type: u.type, n: u.n, population: null, overall: u.index ?? null, dims: map(u.pillars), facets: map(u.facets), suppressed: u.index == null, pilotUnit: pre === 'u' });
  const jab = pd.groups.find((g) => /jabatan/i.test(g.variable));
  return { pilot: pd, label: 'Hasil piloting', tw: { code: 'pilot', label: pd.periodLabel || pd.title }, tws: [], periodLabel: pd.periodLabel, minN: pd.minN, cutoffs: { baik: pd.scale.baik, penguatan: pd.scale.penguatan }, compare: null,
    current: { n: pd.n, population: null, responseRate: null, overall: pd.overall.index, dims: map(pd.overall.pillars), facets: map(pd.overall.facets), breakdown: pd.units.map((u, i) => conv(u, i, 'u')), suppressed: false, participation: null },
    groups: pd.groups.map((g) => ({ variable: g.variable, rows: g.rows.map((r, i) => conv(r, i, 'g')) })),
    byJabatan: jab ? jab.rows.map((r, i) => conv(r, i, 'j')) : null, twTrend: [], programTrend: { months: [], programs: [] }, mood: [], eventFunnel: null, programImpact: null, hsc: null };
}
// Kota (lintang, bujur, perkiraan pusat kota) untuk memetakan unit kerja hasil piloting dari namanya, mis. "Bo Klaten" → Klaten.
// Kunci ditulis tanpa spasi; yang lebih panjang dicocokkan lebih dulu (mis. "solobaru" sebelum "solo").
const CITY = { klaten: [-7.71, 110.6], kepanjen: [-8.13, 112.57], masamba: [-2.55, 120.33], sendawar: [-0.24, 115.71], sarolangun: [-2.3, 102.7], tembilahan: [-0.32, 103.16], barru: [-4.42, 119.62],
  pamanukan: [-6.28, 107.81], sumenep: [-7.01, 113.86], salatiga: [-7.33, 110.5], sintang: [0.07, 111.5], gombong: [-7.61, 109.51], pagaralam: [-4.02, 103.25], ampana: [-0.87, 121.58], kabanjahe: [3.1, 98.49],
  bandungkopo: [-6.96, 107.57], kopo: [-6.96, 107.57], banjarnegara: [-7.4, 109.69], sungailiat: [-1.85, 106.12], bangko: [-2.08, 102.28], solobaru: [-7.6, 110.82], tangerang: [-6.18, 106.63], argamakmur: [-3.44, 102.2],
  atambua: [-9.11, 124.89], kupang: [-10.18, 123.6], polewali: [-3.42, 119.33], pangkalpinang: [-2.13, 106.11], magelang: [-7.47, 110.22], jakarta: [-6.2, 106.83], bandung: [-6.91, 107.61], surabaya: [-7.25, 112.75],
  medan: [3.59, 98.67], semarang: [-6.97, 110.42], yogyakarta: [-7.8, 110.36], malang: [-7.98, 112.63], denpasar: [-8.65, 115.22], makassar: [-5.15, 119.43], palembang: [-2.99, 104.76], pekanbaru: [0.51, 101.45],
  padang: [-0.95, 100.35], banjarmasin: [-3.32, 114.59], manado: [1.47, 124.84], jayapura: [-2.53, 140.72], lampung: [-5.43, 105.26], pontianak: [-0.03, 109.33], balikpapan: [-1.24, 116.85], samarinda: [-0.5, 117.15],
  ambon: [-3.7, 128.18], mataram: [-8.58, 116.12], kendari: [-3.97, 122.51], palu: [-0.9, 119.87], jambi: [-1.61, 103.61], bengkulu: [-3.8, 102.27], bandaaceh: [5.55, 95.32], batam: [1.13, 104.05], bogor: [-6.6, 106.8],
  bekasi: [-6.24, 107.0], depok: [-6.4, 106.82], cirebon: [-6.71, 108.55], tasikmalaya: [-7.33, 108.22], surakarta: [-7.57, 110.82], solo: [-7.57, 110.82], kediri: [-7.82, 112.01], jember: [-8.17, 113.7], sorong: [-0.88, 131.25] };
const KP_GEO = [-6.21, 106.82]; // Kantor Pusat BRI (Jakarta) — unit tipe "Kantor Pusat / Divisi"
const CITY_KEYS = Object.keys(CITY).sort((a, b) => b.length - a.length);
/** [lat, lon] untuk baris peta: kantor wilayah (RO-xxx) atau unit piloting yang namanya memuat nama kota; null bila tidak dikenal. */
const geoOf = (r) => { const c = codeOf(r); if (c && GEO[c]) return GEO[c]; if (!r.pilotUnit) return null; if (/kantor pusat|divisi/i.test(r.type || '')) return KP_GEO; const nm = String(r.name).toLowerCase().replace(/^(bo|kc|kcp|kanca|bri unit)\s+/, '').replace(/[^a-z]/g, ''); const k = nm && CITY_KEYS.find((x) => nm.includes(x)); return k ? CITY[k] : null; };
const JAVA = new Set(['JKT1', 'JKT2', 'JKT3', 'BDG', 'SMG', 'YOG', 'SBY', 'MLG', 'DPS']);
const PRESENT_KEY = 'wb-hc-tab';

const delta = (v, unit = ' poin', dp = 1) => (v == null ? '' : v >= 0.05 ? `▲ ${fmtNum(v, dp)}${unit}` : v <= -0.05 ? `▼ ${fmtNum(Math.abs(v), dp)}${unit}` : '● stabil');
const dcls = (v, invert = false) => (v == null || Math.abs(v) < 0.05 ? 'flat' : (v > 0) !== invert ? 'up' : 'down');
const short = (n) => String(n).replace(/^Regional Office /, 'RO ').replace(/^Regional Audit Office /, 'RAO ');
const codeOf = (r) => (/^RO-/.test(r.id) ? r.id.slice(3) : r.id === 'KP' ? 'KP' : null);
const tagOf = (r) => codeOf(r) || (/^RAO-/.test(r.id) ? 'A·' + r.id.slice(4) : null); // label gelembung (A· = RAO)
const dodge = (ys, gap) => { const o = ys.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); for (let k = 1; k < o.length; k++) if (o[k][0] - o[k - 1][0] < gap) o[k][0] = o[k - 1][0] + gap; const r = []; o.forEach(([v, i]) => { r[i] = v; }); return r; };
const sv = (s) => raw(String(s)); // potongan SVG yang dibangun dari angka (bukan teks pengguna)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let mapData = null; // aset peta Indonesia (Natural Earth, domain publik) — dimuat sekali
const loadMap = () => mapData || (mapData = fetch('assets/indonesia-map.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));

// ---------- Komponen SVG ----------
function spark(vals, col, w = 104, h = 32) {
  const v = vals.filter((x) => x != null); if (v.length < 2) return '';
  const mn = Math.min(...v), mx = Math.max(...v), n = vals.length, x = (i) => (i * w) / (n - 1), y = (t) => h - 4 - ((t - mn) / (mx - mn || 1)) * (h - 8);
  const pts = vals.map((t, i) => (t == null ? null : `${x(i).toFixed(1)},${y(t).toFixed(1)}`)).filter(Boolean);
  const lastI = vals.map((t, i) => (t == null ? -1 : i)).reduce((a, b) => Math.max(a, b), -1);
  return sv(`<svg class="hc-spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(lastI)}" cy="${y(vals[lastI])}" r="3.5" fill="${col}"/></svg>`);
}
function gauge(v, cut) {
  const R = 92, cx = 110, cy = 108, a = (p) => Math.PI * (1 - p / 100), pt = (p, r = R) => [cx + r * Math.cos(a(p)), cy - r * Math.sin(a(p))];
  const arc = (p0, p1, col, w = 18, cap = 'butt') => { const [x0, y0] = pt(p0), [x1, y1] = pt(Math.max(p0 + 0.01, p1)); return `<path d="M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="${cap}"/>`; };
  const col = v >= cut.baik ? CATC.BAIK : v >= cut.penguatan ? CATC.PENGUATAN : CATC.DUKUNGAN;
  const [tx0, ty0] = pt(cut.baik, R - 14), [tx1, ty1] = pt(cut.baik, R + 14);
  return sv(`<svg viewBox="0 0 220 132" width="220" height="132" role="img" aria-label="Indeks ${f1(v)} dari 100">${arc(0, cut.penguatan, '#F6D3D3')}${arc(cut.penguatan, cut.baik, '#FBE9C6')}${arc(cut.baik, 100, '#CFEBDD')}${arc(0, v, col, 18, 'round')}
    <line x1="${tx0}" y1="${ty0}" x2="${tx1}" y2="${ty1}" stroke="#14254A" stroke-width="2.5"/><text x="${tx1 + 3}" y="${ty1 - 3}" font-size="9.5" fill="#55648A">Baik ${f1(cut.baik)}</text>
    <text x="110" y="100" text-anchor="middle" font-size="40" font-weight="800" fill="#14254A">${f1(v)}</text><text x="110" y="122" text-anchor="middle" font-size="11" fill="#55648A">dari 100</text></svg>`);
}
function ring(v, col, s = 58) {
  const r = s / 2 - 6, L = 2 * Math.PI * r;
  return sv(`<svg width="${s}" height="${s}" aria-hidden="true"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" stroke="#EEF2F8" stroke-width="7" fill="none"/><circle cx="${s / 2}" cy="${s / 2}" r="${r}" stroke="${col}" stroke-width="7" fill="none" stroke-dasharray="${(L * Math.max(0, Math.min(100, v))) / 100} ${L}" stroke-linecap="round" transform="rotate(-90 ${s / 2} ${s / 2})"/></svg>`);
}
function diverging(c) {
  const ks = DIMS.filter((k) => c.dims[k]); const x0 = 300, sc = 3.6, rowH = 50;
  const rows = ks.map((k, i) => { const p = c.dims[k].pct, y = 34 + i * rowH, du = p.DUKUNGAN * sc, pe = p.PENGUATAN * sc, ba = p.BAIK * sc;
    return `<text x="0" y="${y + 20}" font-size="14" font-weight="700" fill="${DIM[k].color}">${DIM[k].happy}</text>
      <rect x="${x0 - Math.max(du, 2)}" y="${y}" width="${Math.max(du, 2)}" height="30" rx="5" fill="${CATC.DUKUNGAN}"/><text x="${x0 - Math.max(du, 2) - 8}" y="${y + 20}" text-anchor="end" font-size="13" font-weight="800" fill="${CATC.DUKUNGAN}">${f1(p.DUKUNGAN)}%</text>
      <rect x="${x0}" y="${y}" width="${pe}" height="30" fill="${CATC.PENGUATAN}"/><rect x="${x0 + pe}" y="${y}" width="${ba}" height="30" rx="5" fill="${CATC.BAIK}"/>
      ${pe > 46 ? `<text x="${x0 + pe / 2}" y="${y + 20}" text-anchor="middle" font-size="12" font-weight="700" fill="#5B3A00">${f1(p.PENGUATAN)}%</text>` : ''}${ba > 46 ? `<text x="${x0 + pe + ba / 2}" y="${y + 20}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#fff">${f1(p.BAIK)}%</text>` : ''}`; }).join('');
  return sv(`<svg viewBox="0 0 680 ${44 + ks.length * rowH}" width="100%" style="max-width:860px;display:block;margin:0 auto" role="img" aria-label="Sebaran kategori per aspek"><text x="${x0 - 8}" y="16" text-anchor="end" font-size="11.5" fill="#55648A">◀ Perlu Dukungan</text><text x="${x0 + 8}" y="16" font-size="11.5" fill="#55648A">Perlu Penguatan · Baik ▶</text>
    <line x1="${x0}" y1="24" x2="${x0}" y2="${34 + ks.length * rowH - 10}" stroke="#14254A" stroke-width="1.5"/>${rows}</svg>`);
}
function dumbbell(items, col) { // items: [label, prev|null, cur]
  const vals = items.flatMap(([, a, b]) => [a, b]).filter((v) => v != null); const lo = Math.floor(Math.min(...vals) / 5) * 5 - 5, hi = Math.ceil(Math.max(...vals) / 5) * 5 + 5;
  const W = 600, x = (v) => 240 + ((v - lo) / (hi - lo || 1)) * (W - 330), H = items.length * 34 + 22;
  const ticks = []; for (let t = lo; t <= hi; t += 5) ticks.push(t);
  return sv(`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Perbandingan rincian">${ticks.map((t) => `<line x1="${x(t)}" x2="${x(t)}" y1="4" y2="${H - 18}" stroke="#EEF2F8"/><text x="${x(t)}" y="${H - 4}" text-anchor="middle" font-size="10" fill="#8A97B5">${t}</text>`).join('')}
    ${items.map(([l, a, b], i) => { const y = 20 + i * 34; const up = a == null || b >= a; const d = a == null ? null : b - a;
      return `<text x="0" y="${y + 4}" font-size="12.5" fill="#14254A">${esc(l)}</text>${a != null ? `<line x1="${x(a)}" x2="${x(b)}" y1="${y}" y2="${y}" stroke="${up ? '#9ED9BE' : '#F3B3BE'}" stroke-width="5" stroke-linecap="round"/><circle cx="${x(a)}" cy="${y}" r="5" fill="#C9D3E6"/>` : ''}
        <circle cx="${x(b)}" cy="${y}" r="6.5" fill="${col}"/><text x="${x(a == null ? b : Math.max(a, b)) + 11}" y="${y + 4}" font-size="11.5" font-weight="700" text-anchor="start" fill="${d == null ? '#14254A' : up ? '#1E8E5A' : '#C93C3C'}">${f1(b)}${d == null ? '' : ` (${d >= 0 ? '+' : ''}${f1(d)})`}</text>`; }).join('')}</svg>`);
}
function trendChart(tr, cut, show) {
  const series = [['IDX', 'Indeks', '#14254A', 3.5, tr.map((t) => t.overall)], ...DIMS.map((k) => [k, DIM[k].label, DIM[k].color, 2.2, tr.map((t) => t.dims[k] ?? null)])].filter(([k]) => show === 'ALL' || show === k);
  const all = series.flatMap((s) => s[4]).filter((v) => v != null); if (!all.length) return empty('Belum ada data tren.');
  const lo = Math.max(0, Math.floor((Math.min(...all) - 3) / 5) * 5), hi = Math.min(100, Math.ceil((Math.max(...all) + 3) / 5) * 5);
  const W = 1100, H = 300, L = 40, R = 140, x = (i) => L + (tr.length > 1 ? (i * (W - L - R)) / (tr.length - 1) : (W - L - R) / 2), y = (v) => H - 32 - ((v - lo) / (hi - lo || 1)) * (H - 52);
  const ticks = []; for (let t = lo; t <= hi; t += 5) ticks.push(t);
  const zone = cut.baik < hi ? `<rect x="${L}" y="${y(hi)}" width="${W - L - R}" height="${y(Math.max(cut.baik, lo)) - y(hi)}" fill="#E3F6EF" opacity=".75"/><text x="${L + 6}" y="${y(hi) + 14}" font-size="11" fill="#1E8E5A">zona Baik ≥ ${f1(cut.baik)}</text>` : '';
  const last = series.map((s) => { let i = s[4].length - 1; while (i >= 0 && s[4][i] == null) i--; return i; });
  const ly = dodge(series.map((s, j) => (last[j] >= 0 ? y(s[4][last[j]]) : -99)), 16);
  const lines = series.map(([, , col, w, v]) => { const segs = []; let cur = []; v.forEach((t, i) => { if (t == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(`${x(i)},${y(t)}`); }); if (cur.length) segs.push(cur);
    return segs.map((s) => (s.length > 1 ? `<polyline points="${s.join(' ')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>` : '')).join('') + v.map((t, i) => (t == null ? '' : `<circle cx="${x(i)}" cy="${y(t)}" r="${w > 3 ? 4 : 3}" fill="${col}"/>`)).join(''); }).join('');
  const labels = series.map(([, l, col, , v], j) => (last[j] < 0 ? '' : `<text x="${x(last[j]) + 10}" y="${ly[j] + 4}" font-size="12.5" font-weight="700" fill="${col}">${l} ${f1(v[last[j]])}</text>`)).join('');
  return sv(`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Tren per triwulan">${zone}${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="#EEF2F8"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="#8A97B5">${t}</text>`).join('')}
    ${tr.map((t, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#8A97B5">${esc(t.tw)}</text>`).join('')}${lines}${labels}</svg>`);
}
function moodArea(mood) {
  const wk = mood.filter((m) => !m.suppressed); if (wk.length < 2) return empty('Minggu dengan check-in cukup (≥ batas anonimitas) belum tersedia.', '🌤️');
  const W = 1100, H = 240, L = 30, R = 150, x = (i) => L + (i * (W - L - R)) / (wk.length - 1), y = (p) => 10 + ((100 - p) / 100) * (H - 44);
  let acc = wk.map(() => 0); let out = ''; const mids = [];
  MOOD_KEYS.forEach((k) => { const top = wk.map((m, i) => acc[i] + (m.pct[k] || 0)); out += `<polygon points="${[...top.map((t, i) => `${x(i)},${y(t)}`), ...acc.map((a, i) => `${x(i)},${y(a)}`).reverse()].join(' ')}" fill="${MOODS[k].color}"/>`; mids.push(y((acc[wk.length - 1] + top[wk.length - 1]) / 2)); acc = top; });
  const ly = dodge(mids.map((v) => -v), 15).map((v) => -v);
  out += MOOD_KEYS.map((k, j) => `<text x="${x(wk.length - 1) + 10}" y="${ly[j] + 4}" font-size="12.5" font-weight="700" fill="#14254A">${esc(MOODS[k].label)} ${f1(wk[wk.length - 1].pct[k] || 0)}%</text>`).join('');
  const step = Math.max(1, Math.ceil(wk.length / 6));
  out += wk.map((m, i) => (i % step === 0 || i === wk.length - 1 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#8A97B5">${esc(m.week)}</text>` : '')).join('');
  return sv(`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Tren mood mingguan">${out}</svg>`);
}
function funnel(fn) {
  const st = [['Mendaftar', fn.registered, '#0A7BD8'], ['Hadir', fn.attended, '#3E9BF0'], ['Memberi ulasan', fn.reviewed, '#7CC8F2']];
  return sv(`<svg viewBox="0 0 360 200" width="100%" style="max-width:460px;display:block;margin:0 auto" role="img" aria-label="Corong peserta kegiatan">${st.map(([n, v, c], i) => { const w = v == null ? 120 : 140 + 180 * (v / fn.registered), x = (360 - w) / 2, y = i * 64;
    const pct = i && v != null && st[i - 1][1] ? ` · ${Math.round((v / st[i - 1][1]) * 100)}%` : '';
    return `<path d="M${x} ${y}h${w}l-14 56h${-(w - 28)}z" fill="${v == null ? '#DCE5F2' : c}"/><text x="180" y="${y + 25}" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">${v == null ? '—' : fmtNum(v, 0)}</text><text x="180" y="${y + 43}" text-anchor="middle" font-size="11.5" fill="#fff">${n}${pct}</text>`; }).join('')}</svg>`);
}

// ---------- Peta Indonesia ----------
const proj = (lon0, lon1, lat0, lat1, W) => { const k = W / (lon1 - lon0); return { P: (lon, lat) => [(lon - lon0) * k, (lat1 - lat) * k], H: (lat1 - lat0) * k }; };
const pathOf = (rings, P) => rings.map((r) => { let d = ''; for (let i = 0; i < r.length; i += 2) { const [x, y] = P(r[i], r[i + 1]); d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; } return d + 'Z'; }).join('');
const HALO = 'paint-order="stroke" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"';
const HATCH = '<defs><pattern id="hc-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#EEF2F8"/><line x1="0" y1="0" x2="0" y2="6" stroke="#C9D3E6" stroke-width="3"/></pattern></defs>';
function marker(r, x, y, k, colOf) {
  const rad = (5 + Math.sqrt(r.population || (r.n || 1) * 3) / 6) * k;
  const tip = esc(`${short(r.name)}: ${r.suppressed || r.overall == null ? 'disembunyikan (responden kurang dari batas anonimitas)' : `indeks ${f1(r.overall)} · ${r.pilotUnit ? `${r.n} responden` : `partisipasi ${f1(r.rate)}%`}`}`);
  return r.suppressed || r.overall == null ? `<circle class="hc-pick" data-pick="${esc(r.id)}" cx="${x}" cy="${y}" r="${rad}" fill="url(#hc-hatch)" stroke="#9AA6C2" stroke-width="1.5"><title>${tip}</title></circle>`
    : `<circle class="hc-pick" data-pick="${esc(r.id)}" cx="${x}" cy="${y}" r="${rad}" fill="${colOf(r.overall)}" stroke="#fff" stroke-width="2"><title>${tip}</title></circle>`;
}
function indoMap(geo, rows, colOf, compact) {
  const W = 1000; const { P, H } = proj(94.6, 141.4, -11.2, 6.6, W);
  const seen = {}; // unit di titik yang sama (mis. beberapa divisi Kantor Pusat) digeser sedikit agar semuanya terlihat
  const pts = rows.map((r) => [r, geoOf(r)]).filter(([, g]) => g).map(([r, g]) => { const [x, y] = P(g[1], g[0]); const key = g.join(','); const i = (seen[key] = (seen[key] ?? -1) + 1); const a = i * 2.4; const dd = i ? (compact ? 14 : 9) : 0;
    return [r, codeOf(r) || r.id, x + dd * Math.cos(a), y + dd * Math.sin(a)]; });
  // Unit piloting: hanya 5 unit dengan indeks terendah yang diberi label (lainnya lewat tooltip) agar peta tetap bersih.
  const pilotLbl = new Set(pts.filter(([r]) => r.pilotUnit && r.overall != null).sort((a, b) => a[0].overall - b[0].overall).slice(0, 5).map(([r]) => r.id));
  // Label di luar pulau: wilayah Jawa & Bali disebar ke laut utara/selatan dengan garis penunjuk agar tidak bertumpuk.
  const off = { MDN: [12, -8], PDG: [-12, 10, 'end'], BDL: [-12, 14, 'end'], JYP: [-14, 18, 'end'],
    JKT1: [-34, -34, 'end'], JKT2: [6, -46, 'start'], JKT3: [-40, 26, 'end'], BDG: [-4, 52, 'middle'], SMG: [0, -34, 'middle'], YOG: [-10, 44, 'middle'], SBY: [12, -34, 'start'], MLG: [10, 44, 'middle'], DPS: [16, 34, 'start'] };
  // Posisi label unit piloting: Jawa–Nusa Tenggara → laut selatan (garis penunjuk, digeser agar tidak bertumpuk); barat Sumatra → kiri; lainnya → kanan.
  const pl = pts.filter(([r]) => r.pilotUnit && !compact && pilotLbl.has(r.id)).sort((a, b) => a[2] - b[2]); let lastX = -1e9;
  pl.forEach(([r, , x, y]) => { const g = geoOf(r); if (g[0] < -5.8 && g[0] > -9 && g[1] < 116.5) { const lx = Math.max(x, lastX + 120); lastX = lx; off[r.id] = [lx - x, 60, 'middle']; } else if (g[1] < 105) off[r.id] = [-12, -10, 'end']; else off[r.id] = [12, 5]; });
  const lbl = pts.filter(([r]) => !r.pilotUnit || (!compact && pilotLbl.has(r.id))).map(([r, c, x, y]) => { const java = JAVA.has(c) || (r.pilotUnit && off[r.id]?.[1] === 60); const k = compact ? 1.6 : 1; const o = off[c] || [12, 4]; const dx = o[0] * k, dy = o[1] * k, a = o[2] || 'start';
    const val = r.suppressed || r.overall == null ? 'n kecil' : f1(r.overall); const name = r.pilotUnit ? r.name.replace(/^Bo /, '') : compact || java ? c : short(r.name).replace(/^RO /, '');
    const line = java ? `<line x1="${x}" y1="${y}" x2="${x + dx * 0.8}" y2="${y + dy * 0.8 + (dy < 0 ? 4 : -10)}" stroke="#9AA6C2" stroke-width="1"/>` : '';
    return `${line}<text x="${x + dx}" y="${y + dy}" text-anchor="${a}" font-size="${compact ? 22 : java ? 12.5 : 14}" fill="#14254A" ${HALO}><tspan font-weight="800">${esc(name)}</tspan>${compact ? '' : ` ${val}`}</text>`; }).join('');
  return sv(`<svg viewBox="0 0 ${W} ${H.toFixed(0)}" width="100%" role="img" aria-label="Peta indeks wellbeing per kantor wilayah">${HATCH}<rect width="${W}" height="${H}" fill="#F7FAFE" rx="12"/>
    <path d="${pathOf(geo.NB || [], P)}" fill="#EEF1F6"/><path d="${pathOf(geo.ID || [], P)}" fill="#DCE6F4" stroke="#C3D2E8" stroke-width=".8"/>
    ${lbl}${pts.map(([r, c, x, y]) => marker(r, x, y, (JAVA.has(c) || r.pilotUnit ? 0.75 : 1) * (compact ? 1.7 : 1), colOf)).join('')}</svg>`);
}

// ---------- Halaman ----------
export async function hcDash(view, cfg) {
  const ctr = cfg.view === 'ctr';
  const q = { view: cfg.view, tw: '', unit: '', groupBy: ctr ? 'ro' : 'uko' };
  const f = { target: 80, trend: 'ALL', rk: 'all', sort: 'desc', find: '', hm: new Set(['SOUL']), gv: '' };
  const PSRC = cfg.pilot !== undefined; const PAPI = ctr ? '/api/admin/lab/pilots' : '/api/analytics/pilots'; let pid = null;
  let tab = (() => { try { return sessionStorage.getItem(PRESENT_KEY) || 'ringkasan'; } catch { return 'ringkasan'; } })();
  if (cfg.pilot !== undefined) { const meta = await api.get(ctr ? '/api/admin/lab/pilots' : '/api/analytics/pilots').catch(() => ({ datasets: [] }));
    if (!meta.datasets.length) return (await import('./pilot.js')).pilotDash(view, {}, { id: cfg.pilot }, { embed: true, role: ctr ? undefined : 'ro' }); }
  const [units, pilots] = await Promise.all([api.get('/api/admin/units'), api.get(ctr ? '/api/admin/lab/pilots' : '/api/analytics/pilots').then((x) => x.datasets).catch(() => [])]);
  const picks = new Set((ctr ? units.filter((u) => ['KP', 'GROUP', 'RO', 'RAO', 'KC'].includes(u.type)) : units.filter((u) => u.id !== u.ro_id)).map((u) => u.id));
  let d = null, rows = [], hist = {}, histFor = '', geo = null; const exportsReg = {};
  const qs = (extra = {}) => new URLSearchParams({ ...q, ...extra });

  async function load() {
    if (PSRC) { pid = pilots.some((x) => x.id === cfg.pilot) ? cfg.pilot : pilots[0].id; const r = await api.get(`${PAPI}/${pid}`); d = fromPilot(r.data); f.gv = f.gv || d.groups[0]?.variable || ''; hist = {}; render(); return; }
    d = await api.get('/api/analytics/story?' + qs()); hist = {}; render();
    // Riwayat TW sebelumnya (data agregat yang sama, TW berbeda) untuk perubahan per unit, tren 4 TW & sparkline KPI.
    const key = JSON.stringify(q); histFor = key;
    const codes = d.twTrend.filter((t) => t.code !== d.tw.code && t.period && t.period !== d.period).map((t) => t.code).slice(-3);
    const got = await Promise.all(codes.map((c) => api.get('/api/analytics/story?' + qs({ tw: c })).catch(() => null)));
    if (histFor !== key) return; // filter berubah selama memuat
    codes.forEach((c, i) => { if (got[i]) hist[c] = got[i]; }); rows = rowsOf(); paintTab();
  }
  const cut = () => d.cutoffs;
  const catOf = (v) => (v == null ? null : v >= cut().baik ? 'BAIK' : v >= cut().penguatan ? 'PENGUATAN' : 'DUKUNGAN');
  const colOf = (v) => CATC[catOf(v)] || '#C9D3E6';
  const Q = () => (d.pilot ? QUAD_P : QUAD);
  const xLine = () => (d.pilot ? d.current.facets?.WDD?.avg ?? null : f.target); // garis vertikal kuadran
  const xText = (r) => (d.pilot ? `tuntutan kerja ${f1(r.x)}` : `partisipasi ${f1(r.rate)}%`);
  const logExport = (card) => (d.pilot ? api.post(`${PAPI}/${pid}/export-log`, { card: PCARD[card] || 'aspects' }) : api.post('/api/analytics/export-log', { card, view: q.view })).catch(() => {});
  const prevStory = () => (d.compare ? hist[d.compare.tw.code] : null);
  function rowsOf() {
    const prev = prevStory(); const pmap = new Map((prev?.current.breakdown || []).map((r) => [r.id, r]));
    const hcodes = Object.keys(hist).sort();
    return (d.current.breakdown || []).map((r) => { const rate = r.population ? (r.n / r.population) * 100 : 0; const p = pmap.get(r.id);
      const ok = !r.suppressed && r.overall != null;
      const x = d.pilot ? r.facets?.WDD?.avg ?? null : rate;
      return { ...r, rate, x, cat: ok ? catOf(r.overall) : null, prev: p && !p.suppressed ? p.overall : null, d: ok && p && !p.suppressed && p.overall != null ? r.overall - p.overall : null,
        series: [...hcodes.map((c) => { const x = hist[c].current.breakdown?.find((b) => b.id === r.id); return x && !x.suppressed ? x.overall : null; }), ok ? r.overall : null],
        quad: ok && x != null && xLine() != null ? `${r.overall >= d.current.overall ? 'T' : 'R'}${x >= xLine() ? 'T' : 'R'}` : null };
    });
  }

  // ----- kerangka -----
  function render() {
    if (!d) return; rows = rowsOf();
    view.innerHTML = html`<div class="stack dash2 hc">${cfg.intro || ''}
      <div class="hc-sticky"><div class="card pad-sm dash-filter hc-filter">
        ${d.pilot ? html`<div><div class="xs muted bold">HASIL PILOTING · DATA RIIL</div><b>${d.pilot.title}</b></div>${sourceSelect(pilots, pid)}${ctr ? html`<a class="btn sm ghost hide-sm" href="#/ctr/lab?tab=pilot">${icon('settings', 16)} Kelola dataset</a>` : ''}` : html`${ctr ? html`<label class="small">Cakupan <select data-q="unit"><option value="">Seluruh BRI</option>${units.filter((u) => picks.has(u.id)).map((u) => html`<option value="${u.id}" ${q.unit === u.id ? 'selected' : ''}>${u.name}</option>`)}</select></label>`
          : html`<label class="small">Cakupan <select data-q="unit"><option value="">Seluruh wilayah</option>${units.filter((u) => picks.has(u.id)).map((u) => html`<option value="${u.id}" ${q.unit === u.id ? 'selected' : ''}>${u.name}</option>`)}</select></label>`}
        <label class="small">Triwulan <select data-q="tw">${d.tws.map((t, i) => html`<option value="${t.code}" ${t.code === d.tw.code ? 'selected' : ''}>${t.label}${i === 0 ? ' · berjalan' : ''}</option>`)}</select></label>
        ${sourceSelect(pilots, null)}`}
        <span class="spacer"></span>
        <button class="btn sm ghost hide-sm" data-present>${icon('play', 16)} Mode presentasi</button>
        <button class="btn sm primary" data-xlsx>${icon('download', 16)} Unduh (Excel)</button></div>
        <nav class="seg-tabs hc-tabs" role="tablist" aria-label="Bagian dashboard">${(d.pilot ? TABS_P : TABS).map(([k, i, l]) => html`<button type="button" role="tab" data-tab="${k}" aria-selected="${String(k === tab)}" class="${k === tab ? 'on' : ''}">${icon(i, 16)} ${l}</button>`)}</nav></div>
      <p class="xs muted mb0">${d.pilot ? html`${fmtNum(d.current.n, 0)} responden · Baik ≥ ${f1(cut().baik)} · Perlu Dukungan &lt; ${f1(cut().penguatan)}` : html`${d.label} · ${d.tw.label} · assessment ${d.periodLabel}${d.compare ? ` · dibanding ${d.compare.tw.label}` : ''}${d.carried ? ` · belum ada assessment baru pada triwulan ini` : ''}`}</p>
      <div data-pane></div>
      <p class="xs muted">${icon('lock', 14)} Data agregat · kelompok &lt; ${d.minN} orang disembunyikan · tidak untuk penilaian kinerja.</p></div>`;
    paintTab();
  }
  function paintTab() {
    const box = $('[data-pane]', view); if (!box || !d) return;
    if (!(d.pilot ? TABS_P : TABS).some(([k]) => k === tab)) tab = d.pilot && tab === 'program' ? 'kelompok' : !d.pilot && tab === 'kelompok' ? 'program' : 'ringkasan';
    $$('[data-tab]', view).forEach((b) => { if (b.getAttribute('role') === 'tab') { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', String(b.dataset.tab === tab)); } });
    const c = d.current;
    if (c.suppressed) { box.innerHTML = String(html`<div class="card"><div class="alert warn">${icon('lock')}<div><b>Data belum dapat ditampilkan.</b> Responden pada cakupan & TW ini kurang dari ${d.minN} orang.</div></div></div>`); return; }
    box.innerHTML = String(({ ringkasan: paneSummary, aspek: paneAspect, unit: paneUnit, program: paneProgram, kelompok: paneGroups })[tab]());
    if (tab === 'ringkasan' || tab === 'unit') drawMaps();
    registerExports();
  }

  // ----- Ringkasan -----
  function highlights() {
    const c = d.current; const ks = DIMS.filter((k) => c.dims[k]); const out = [];
    const ch = d.compare ? ks.map((k) => [k, c.dims[k].avg - (d.compare.dims[k]?.avg ?? c.dims[k].avg)]) : [];
    const best = ch.length ? [...ch].sort((a, b) => b[1] - a[1])[0] : null; const worst = ch.length ? [...ch].sort((a, b) => a[1] - b[1])[0] : null;
    const hi = [...ks].sort((a, b) => c.dims[b].avg - c.dims[a].avg)[0]; const lo = [...ks].sort((a, b) => c.dims[a].avg - c.dims[b].avg)[0];
    out.push(['good', '🌱 Kabar baik', best && best[1] >= 0.05 ? html`${DIM[best[0]].happy} naik ${f1(best[1])} poin` : html`${DIM[hi].happy} jadi kekuatan utama`,
      best && best[1] >= 0.05 ? html`Skornya kini ${f1(c.dims[best[0]].avg)} dibanding ${d.compare.tw.label}.` : html`Skor tertinggi di antara 4 aspek: ${f1(c.dims[hi].avg)}.`]);
    const prio = rows.filter((r) => r.quad === 'RR');
    out.push(['warn', '⚠️ Perlu perhatian', worst && worst[1] <= -0.05 ? html`${DIM[worst[0]].happy} turun ${f1(Math.abs(worst[1]))} poin` : html`${DIM[lo].happy} paling rendah (${f1(c.dims[lo].avg)})`,
      prio.length ? html`${prio.length} unit di kuadran ${Q().RR[0]}: ${prio.slice(0, 3).map((r) => short(r.name)).join(', ')}${prio.length > 3 ? ', dll.' : '.'}` : html`${f1(c.dims[lo].pct.DUKUNGAN)}% pegawai Perlu Dukungan di aspek ini.`]);
    const top = d.programTrend.programs.find((p) => p.dimension === lo);
    out.push(['idea', '💡 Saran tindak lanjut', html`Perkuat ${DIM[lo].happy}`, top ? html`Program ${DIM[lo].label} yang paling diminati: <b>${top.name}</b> (${fmtNum(top.total, 0)} pegawai). Dorong lewat Siaran Info di menu Program & Kegiatan.` : d.pilot ? html`Pilih program ${DIM[lo].label} di menu Program & Kegiatan untuk unit di kuadran ${Q().RR[0]}.` : html`Promosikan program ${DIM[lo].label} lewat Siaran Info di menu Program & Kegiatan.`]);
    return out;
  }
  function kpis() {
    const c = d.current; const hs = Object.keys(hist).sort().map((k) => hist[k].current);
    if (d.pilot) { const k = d.pilot.kpi; return [['Responden piloting', fmtNum(c.n, 0), null, '', [], '', `${rows.length} unit kerja`], ['Tanpa dimensi Perlu Perhatian', `${f1(k.perhatian.k0)}%`, null, '', [], '', 'KPI utama'],
      ['Baik di semua dimensi', `${f1(d.pilot.overall.allBaikPct)}%`, null, '', [], '', ''], ['Belum Baik di ≥ 3 dimensi', `${f1(k.belumBaik.k3)}%`, null, '', [], '', '']]; }
    const out = [['Partisipasi assessment', `${f1(c.responseRate)}%`, prevStory() ? c.responseRate - prevStory().current.responseRate : null, ' poin', [...hs.map((x) => (x.suppressed ? null : x.responseRate)), c.responseRate], '#7A5AF8', `${fmtNum(c.n, 0)} dari ${fmtNum(c.population, 0)} pegawai mengisi`],
      ['Pegawai ikut program (90 hr)', c.participation ? `${f1(c.participation.rate)}%` : '—', null, '%', [], '#1E8E5A', c.participation ? `${fmtNum(c.participation.participants, 0)} pegawai aktif` : ''],
      ['Responden', fmtNum(c.n, 0), d.compare ? c.n - d.compare.n : null, ' orang', [...hs.map((x) => (x.suppressed ? null : x.n)), c.n], '#0A7BD8', '']];
    if (d.hsc) out.push(['Kepatuhan SLA HSC', d.hsc.slaPct == null ? '—' : `${f1(d.hsc.slaPct)}%`, null, '%', [], '#E59A12', `${fmtNum(d.hsc.total, 0)} rujukan (total nasional)`]);
    else out.push(['Unit di bawah target partisipasi', fmtNum(rows.filter((r) => !r.suppressed && r.rate < f.target).length, 0), null, '', [], '#C93C3C', `target ${f.target}% · dari ${rows.length} unit`]);
    return out;
  }
  function overallCard() {
    const c = d.current;
    return html`<section class="card" data-cardid="overall"><div class="card-head"><div><h3 class="mb0">Hasil keseluruhan wellbeing · ${d.tw.label}</h3><p class="xs muted mb0">Skor 0–100 dan sebaran kategori pegawai per aspek.</p></div>${tools('overall', false)}</div>
      <div class="grid g4">${DIMS.filter((k) => c.dims[k]).map((k) => { const x = c.dims[k]; const p = d.compare?.dims[k]; const dv = p ? x.avg - p.avg : null; const ds = p ? x.pct.DUKUNGAN - p.pct.DUKUNGAN : null;
        return html`<div class="asp-card hc-asp" style="--c:${DIM[k].color};--s:${DIM[k].soft}"><div class="hc-asp-top">${mascot(k, 46)}<b style="color:${DIM[k].color}">${DIM[k].happy}</b><span class="hc-ring">${ring(x.avg, DIM[k].color)}<span class="asp-score">${f1(x.avg)}</span></span></div>
          <div class="asp-legend"><span><i style="background:${CATC.BAIK}"></i>Baik ${f1(x.pct.BAIK)}%</span><span><i style="background:${CATC.PENGUATAN}"></i>Penguatan ${f1(x.pct.PENGUATAN)}%</span><span><i style="background:${CATC.DUKUNGAN}"></i>Dukungan ${f1(x.pct.DUKUNGAN)}%</span></div>
          <div class="asp-bar" role="img" aria-label="Sebaran ${DIM[k].label}"><i style="width:${x.pct.BAIK}%;background:${CATC.BAIK}"></i><i style="width:${x.pct.PENGUATAN}%;background:${CATC.PENGUATAN}"></i><i style="width:${x.pct.DUKUNGAN}%;background:${CATC.DUKUNGAN}"></i></div>
          ${d.pilot ? '' : html`<div class="asp-cmp">${p ? html`<span class="${dcls(dv)}">${delta(dv)}</span> · Perlu Dukungan <span class="${dcls(ds, true)}">${ds >= 0 ? '+' : ''}${f1(ds)}%</span><br><span class="muted">dibanding ${d.compare.tw.label} (${f1(p.avg)})</span>` : html`<span class="muted">Belum ada TW pembanding.</span>`}</div>`}
          ${facetRows(ASPECT_FACETS[k], (fk) => c.facets?.[fk], d.compare?.facets ? (fk) => d.compare.facets[fk]?.avg : null)}</div>`; })}</div>
      ${ASPECT_FACETS.CONTEXT.some((fk) => c.facets?.[fk]) ? html`<div class="asp-ctx"><div><b style="color:${CONTEXT.color}">${CONTEXT.label}</b><div class="xs muted">Tidak masuk indeks · menjelaskan kondisi kerja</div></div>
        ${facetRows(ASPECT_FACETS.CONTEXT, (fk) => c.facets?.[fk], d.compare?.facets ? (fk) => d.compare.facets[fk]?.avg : null)}</div>` : ''}</section>`;
  }
  function moversSvg() {
    const m = rows.filter((r) => r.d != null).sort((a, b) => b.d - a.d); if (!m.length) return Object.keys(hist).length || !d.compare ? empty('Belum ada pembanding per unit.') : html`<p class="small muted">Memuat pembanding TW lalu…</p>`;
    const sel = [...m.slice(0, 3).filter((r) => r.d > 0), ...m.slice(-3).filter((r) => r.d < 0)].filter((r, i, a) => a.indexOf(r) === i);
    if (!sel.length) return empty('Tidak ada perubahan berarti dibanding TW lalu.');
    const vals = sel.flatMap((r) => [r.prev, r.overall]); const lo = Math.min(...vals) - 1, hi = Math.max(...vals) + 1;
    const W = 460, H = 270, xa = 110, xb = 270, y = (v) => 26 + ((hi - v) / (hi - lo || 1)) * (H - 46);
    const la = dodge(sel.map((r) => y(r.prev)), 16), lb = dodge(sel.map((r) => y(r.overall)), 16);
    return sv(`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Unit paling naik dan paling turun"><text x="${xa}" y="12" text-anchor="middle" font-size="11" fill="#8A97B5">${esc(d.compare.tw.label)}</text><text x="${xb}" y="12" text-anchor="middle" font-size="11" fill="#8A97B5">${esc(d.tw.label)}</text>
      <line x1="${xa}" x2="${xa}" y1="18" y2="${H - 8}" stroke="#EEF2F8" stroke-width="2"/><line x1="${xb}" x2="${xb}" y1="18" y2="${H - 8}" stroke="#EEF2F8" stroke-width="2"/>
      ${sel.map((r, i) => { const up = r.d > 0, col = up ? '#1E8E5A' : '#C93C3C'; return `<g class="hc-pick" data-pick="${esc(r.id)}"><title>${esc(short(r.name))}: ${f1(r.prev)} → ${f1(r.overall)}</title><line x1="${xa}" y1="${y(r.prev)}" x2="${xb}" y2="${y(r.overall)}" stroke="${col}" stroke-width="3"/><circle cx="${xa}" cy="${y(r.prev)}" r="4.5" fill="${col}"/><circle cx="${xb}" cy="${y(r.overall)}" r="5.5" fill="${col}"/>
        <text x="${xa - 10}" y="${la[i] + 4}" text-anchor="end" font-size="11" fill="#55648A">${f1(r.prev)}</text><text x="${xb + 10}" y="${lb[i] + 4}" font-size="11.5" font-weight="700" fill="${col}">${esc(short(r.name).replace(/^RO /, ''))} ${up ? '+' : ''}${f1(r.d)}</text></g>`; }).join('')}</svg>`);
  }
  const showMap = () => (d.pilot ? true : ctr && !q.unit && q.groupBy === 'ro');
  const mapLegend = () => html`<div class="hc-mlg"><span><i style="background:${CATC.BAIK}"></i>Baik ≥ ${f1(cut().baik)}</span><span><i style="background:${CATC.PENGUATAN}"></i>Penguatan</span><span><i style="background:${CATC.DUKUNGAN}"></i>Dukungan &lt; ${f1(cut().penguatan)}</span>${d.pilot ? '' : html`<span><i class="hz"></i>Disembunyikan (n kecil)</span>`}<span class="muted">● besar = jumlah ${d.pilot ? 'responden' : 'pegawai'}</span></div>`;
  function visitList(limit = 6) {
    const list = rows.filter((r) => r.quad === 'RR' || r.quad === 'RT').sort((a, b) => a.overall - b.overall).slice(0, limit);
    return list.length ? html`<div class="list">${list.map((r) => html`<button type="button" class="rec hc-pick" data-pick="${r.id}"><span class="qdot" style="background:${Q()[r.quad][1]}"></span><div class="grow"><b class="small">${short(r.name)}</b><div class="xs muted">Indeks ${f1(r.overall)} · ${xText(r)} · ${Q()[r.quad][0]}</div></div>${icon('right', 16)}</button>`)}</div>
      ${d.pilot ? '' : html`<a class="small bold mt" style="display:inline-block" href="#/${cfg.view}/monitoring">Susun tindak lanjut di Monitoring & Laporan →</a>`}` : empty('Tidak ada unit di kuadran prioritas. 👏');
  }
  const facts = () => (d.pilot ? pilotFacts(d.pilot, (k) => d.pilot.facets.find((x) => x.code === k)?.label || DIM[k]?.happy || k, rows) : storyFacts(d, rows, f.target));
  function kpiDist() {
    const k = d.pilot.kpi; const bars = [['Perlu Dukungan', '#C93C3C', [['0', k.perhatian.k0], ['1', k.perhatian.k1], ['≥ 2', k.perhatian.k2]]], ['Belum Baik', '#E9A93A', [['0', k.belumBaik.k0], ['1', k.belumBaik.k1], ['2', k.belumBaik.k2], ['≥ 3', k.belumBaik.k3]]]];
    return html`<div class="hc-pb">${bars.map(([t, col, list]) => html`<div class="xs bold muted mt">${t} di … dimensi</div>${list.map(([n, v]) => html`<div class="pb" style="grid-template-columns:86px 1fr 50px"><span>${n} dimensi</span><div class="pb-t"><i style="width:${v}%;background:${col}"></i></div><b>${f1(v)}%</b></div>`)}`)}</div>`;
  }
  function paneSummary() {
    const c = d.current;
    return html`<div class="hc-hero"><section class="card hc-gauge" data-cardid="kpi"><h3>Indeks wellbeing · ${d.label}</h3>${gauge(c.overall, cut())}
        <div class="row center">${d.compare ? html`<b class="${dcls(c.overall - d.compare.overall)}">${delta(c.overall - d.compare.overall)}</b><span class="xs muted">vs ${d.compare.tw.label}</span>` : html`<span class="xs muted">${d.pilot ? 'Indeks profil · data riil' : 'Belum ada TW pembanding'}</span>`}</div>
        <p class="xs muted center mb0">Kategori ${CATL[catOf(c.overall)]} · ${fmtNum(c.n, 0)} responden</p></section>
      <div class="hc-kpis">${kpis().map(([l, v, dv, u, s, col, sub]) => html`<section class="card hc-kpi"><div class="l">${l}</div><div class="hc-kpi-row"><div><div class="v">${v}</div>${dv != null ? html`<div class="xs" title="▲ naik · ▼ turun · ● stabil, dibanding ${d.compare?.tw.label || 'TW lalu'}"><b class="${dcls(dv)}">${delta(dv, u, u === ' orang' ? 0 : 1)}</b> <span class="muted">vs ${d.compare?.tw.label || 'TW lalu'}</span></div>` : html`<div class="xs muted">${sub}</div>`}</div>${spark(s, col)}</div>${dv != null && sub ? html`<div class="xs muted">${sub}</div>` : ''}</section>`)}</div></div>
      ${d.compare ? html`<p class="xs muted mb0 hc-sym"><b>▲</b> naik · <b>▼</b> turun · <b>●</b> stabil, dibanding ${d.compare.tw.label}.${prevStory() ? html` Partisipasi ${f1(prevStory().current.responseRate)}% → ${f1(c.responseRate)}%, jadi selisihnya ditulis dalam poin.` : ''}</p>` : ''}
      ${overallCard()}
      <div class="grid g3 hc-hl">${highlights().map(([k, h, t, p]) => html`<section class="card hl ${k}"><div class="hl-h">${h}</div><b>${t}</b><p>${p}</p></section>`)}</div>
      <details class="card hc-story" data-cardid="story"><summary><b>${icon('sparkle', 16)} Semua cerita dari data</b> <span class="xs muted">— siap disalin ke laporan</span></summary>
        <div class="row" style="justify-content:flex-end">${tools('story', false)}</div><ol class="story-list">${facts().map(([ic, t]) => html`<li><span class="story-ico">${MOODS[ic] ? '🌤️' : icon(ic, 16)}</span><span>${t}</span></li>`)}</ol></details>
      <div class="grid g2">
        <section class="card">${showMap() ? html`<div class="card-head"><h3 class="mb0">Peta wilayah</h3><button type="button" class="link-btn small bold" data-tab="unit">Buka tab Unit kerja →</button></div><div data-map="compact"><p class="small muted">Memuat peta…</p></div>${mapLegend()}`
          : html`<div class="card-head"><h3 class="mb0">${d.pilot ? 'Unit prioritas' : 'Unit yang perlu dikunjungi'}</h3></div>${visitList()}`}</section>
        ${d.pilot ? html`<section class="card" data-cardid="kpidist"><div class="card-head"><h3 class="mb0">Jumlah dimensi Perlu Perhatian</h3>${tools('kpidist', false)}</div>${kpiDist()}</section>`
          : html`<section class="card" data-cardid="movers"><div class="card-head"><div><h3 class="mb0">Paling naik & paling turun</h3><p class="xs muted mb0">dibanding ${d.compare?.tw.label || 'TW lalu'}</p></div></div>${moversSvg()}</section>`}</div>`;
  }

  // ----- Aspek -----
  function paneAspect() {
    const c = d.current; const pf = d.compare?.facets; const pd = d.compare?.dims;
    const panels = [...DIMS.filter((k) => c.dims[k]).map((k) => { const fs = ASPECT_FACETS[k].filter((fk) => c.facets?.[fk]);
      const items = fs.length > 1 ? fs.map((fk) => [facetName(fk), pf?.[fk]?.avg ?? null, c.facets[fk].avg]) : [[fs.length ? facetName(fs[0]) : `Skor ${DIM[k].label}`, pd?.[k]?.avg ?? null, c.dims[k].avg]];
      return [k, DIM[k].happy, DIM[k].color, items]; }),
      ...(ASPECT_FACETS.CONTEXT.some((fk) => c.facets?.[fk]) ? [['CONTEXT', `${CONTEXT.label} (tidak masuk indeks)`, CONTEXT.color, ASPECT_FACETS.CONTEXT.filter((fk) => c.facets?.[fk]).map((fk) => [facetName(fk), pf?.[fk]?.avg ?? null, c.facets[fk].avg])]] : [])];
    return html`<section class="card" data-cardid="dist"><div class="card-head"><div><h3 class="mb0">Sebaran kategori per aspek</h3><p class="xs muted mb0">Makin panjang ke kiri, makin perlu perhatian.</p></div>${tools('dist')}</div>${diverging(c)}</section>
      <section class="card" data-cardid="facets"><div class="card-head"><div><h3 class="mb0">Rincian aspek${d.compare ? html`: ${d.compare.tw.label} → ${d.tw.label}` : ''}</h3>${d.compare ? html`<p class="xs muted mb0"><span class="lg-dot" style="background:#C9D3E6"></span> ${d.compare.tw.label} &nbsp;<span class="lg-dot" style="background:#0A7BD8"></span> ${d.tw.label} · hijau = naik, merah = turun</p>` : ''}</div>${tools('facets', false)}</div>
        <div class="hc-dumb">${panels.map(([k, l, col, items]) => html`<div><div class="row gap nowrap mb">${k === 'CONTEXT' ? icon('briefcase', 22) : mascot(k, 30)}<b style="color:${col}">${l}</b></div>${dumbbell(items, col)}</div>`)}</div></section>
      ${d.twTrend.length ? html`<section class="card" data-cardid="trend"><div class="card-head"><div><h3 class="mb0">Tren per triwulan</h3><p class="xs muted mb0">Pita hijau = zona Baik.</p></div>
        <div class="row gap"><div class="seg-mini" role="group" aria-label="Pilih garis">${[['ALL', 'Semua'], ['IDX', 'Indeks'], ...DIMS.map((k) => [k, DIM[k].label])].map(([k, l]) => html`<button type="button" data-trend="${k}" class="${f.trend === k ? 'on' : ''}" aria-pressed="${String(f.trend === k)}">${l}</button>`)}</div>${tools('trend')}</div></div>
        <div data-trendbox>${trendChart(d.twTrend, cut(), f.trend)}</div></section>` : ''}`;
  }

  // ----- Unit kerja -----
  function quadSvg() {
    const pts = rows.filter((r) => r.quad); if (!pts.length) return empty('Belum ada unit dengan responden cukup.');
    const ys = pts.map((r) => r.overall); const ylo = Math.floor(Math.min(...ys, d.current.overall) - 2), yhi = Math.ceil(Math.max(...ys, d.current.overall) + 2);
    const P = !!d.pilot, xl = xLine(); const xs = pts.map((r) => r.x);
    const xlo = P ? Math.floor((Math.min(...xs, xl) - 3) / 5) * 5 : Math.max(0, Math.floor(Math.min(...xs, f.target) / 10) * 10 - 5), xhi = P ? Math.ceil((Math.max(...xs, xl) + 3) / 5) * 5 : 100, step = P ? 5 : 10;
    const W = 760, H = 460, L = 54, B = 46, T = 16, Rr = 34, x = (v) => L + ((v - xlo) / (xhi - xlo)) * (W - L - Rr), y = (v) => H - B - ((v - ylo) / (yhi - ylo || 1)) * (H - B - T), tx = x(xl), ty = y(d.current.overall);
    const q4 = [['TR', L, T, tx - L, ty - T, 'start', 'top'], ['TT', tx, T, W - Rr - tx, ty - T, 'end', 'top'], ['RR', L, ty, tx - L, H - B - ty, 'start', 'bottom'], ['RT', tx, ty, W - Rr - tx, H - B - ty, 'end', 'bottom']];
    const cnt = (k) => pts.filter((r) => r.quad === k).length; const xt = []; for (let t = Math.ceil(xlo / step) * step; t <= xhi; t += step) xt.push(t); const yt = []; for (let t = Math.ceil(ylo / 5) * 5; t <= yhi; t += 5) yt.push(t);
    const lab = (r, i) => tagOf(r) || String(i + 1);
    return sv(`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Kuadran pencapaian">${q4.map(([k, a, b, w, h, ax, ay]) => `<rect x="${a}" y="${b}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" fill="${Q()[k][2]}"/>${w > 120 && h > 30 ? `<text x="${ax === 'end' ? a + w - 10 : a + 10}" y="${ay === 'top' ? b + 20 : b + h - 10}" text-anchor="${ax}" font-size="13" font-weight="800" fill="${Q()[k][1]}">${Q()[k][0]} · ${cnt(k)}</text>` : ''}`).join('')}
      ${xt.map((v) => `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - B}" stroke="#fff" stroke-width="1.5"/><text x="${x(v)}" y="${H - B + 18}" text-anchor="middle" font-size="12" fill="#8A97B5">${v}${P ? '' : '%'}</text>`).join('')}
      ${yt.map((v) => `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" stroke-width="1.5"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#8A97B5">${v}</text>`).join('')}
      <line x1="${tx}" x2="${tx}" y1="${T}" y2="${H - B}" stroke="#14254A" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${tx + 6}" y="${T + 40}" font-size="11.5" font-weight="700" fill="#14254A" ${HALO}>${P ? `rata-rata ${f1(xl)}` : `target ${f.target}%`}</text>
      <line x1="${L}" x2="${W - Rr}" y1="${ty}" y2="${ty}" stroke="#14254A" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W - Rr - 6}" y="${ty + 16}" text-anchor="end" font-size="11.5" font-weight="700" fill="#14254A" ${HALO}>rata-rata ${esc(d.label)} ${f1(d.current.overall)}</text>
      <text x="${(W + L) / 2}" y="${H - 6}" text-anchor="middle" font-size="12.5" fill="#55648A">${P ? 'Tuntutan kerja terkelola (WDD) — makin kanan makin terkelola →' : 'Partisipasi assessment →'}</text><text transform="translate(16 ${(H - B) / 2}) rotate(-90)" text-anchor="middle" font-size="12.5" fill="#55648A">Indeks wellbeing →</text>
      ${pts.map((r, i) => { const rad = Math.min(24, 11 + Math.sqrt(r.population || r.n || 1) / 4); const t = lab(r, i);
        return `<g class="hc-pick" data-pick="${esc(r.id)}"><circle cx="${x(r.x)}" cy="${y(r.overall)}" r="${rad}" fill="${Q()[r.quad][1]}" fill-opacity=".86" stroke="#fff" stroke-width="2"/><text x="${x(r.x)}" y="${y(r.overall) + 4}" text-anchor="middle" font-size="${t.length > 4 ? 8.5 : t.length > 3 ? 9.5 : 11}" font-weight="800" fill="#fff">${esc(t)}</text><title>${esc(short(r.name))} · indeks ${f1(r.overall)} · ${xText(r)} · ${Q()[r.quad][0]}</title></g>`; }).join('')}</svg>`);
  }
  function quadList() {
    const pts = rows.filter((r) => r.quad); const num = new Map(pts.map((r, i) => [r.id, tagOf(r) || String(i + 1)]));
    return [html`<p class="xs muted mb">Format: <b>kode</b> indeks · ${d.pilot ? 'skor tuntutan kerja (WDD)' : 'partisipasi'}${pts.some((r) => /^RAO-/.test(r.id)) ? ' · A· = RAO' : ''}</p>`, ...['RR', 'RT', 'TR', 'TT'].map((k) => { const list = pts.filter((r) => r.quad === k).sort((a, b) => a.overall - b.overall);
      return html`<div class="ql" style="--q:${Q()[k][1]};--qs:${Q()[k][2]}"><div class="ql-h"><b>${Q()[k][0]}</b><span>${list.length} unit</span></div><div class="xs muted">${Q()[k][3]}</div>
        ${list.length ? html`<div class="ql-items">${list.map((r) => html`<button type="button" class="hc-pick" data-pick="${r.id}" title="${r.name}: indeks ${f1(r.overall)} · ${xText(r)}"><b>${num.get(r.id)}</b> ${tagOf(r) ? '' : short(r.name) + ' · '}${f1(r.overall)} · ${d.pilot ? f1(r.x) : `${f1(r.rate)}%`}</button>`)}</div>` : ''}</div>`; })];
  }
  // Partisipasi sebagai lingkaran persentase; tren sebagai panah + selisih poin (satu kolom, tanpa duplikasi Δ).
  const donut = (v, ok, s = 38) => { const r = s / 2 - 4, L = 2 * Math.PI * r, col = ok ? '#0A7BD8' : '#9AA6BD';
    return sv(`<svg class="hc-donut" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" role="img" aria-label="Partisipasi ${f1(v)}%"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="#EEF2F8" stroke-width="${s > 30 ? 5 : 4}"/><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="${s > 30 ? 5 : 4}" stroke-linecap="round" stroke-dasharray="${(L * Math.max(0, Math.min(100, v))) / 100} ${L}" transform="rotate(-90 ${s / 2} ${s / 2})"/>${s > 30 ? `<text x="${s / 2}" y="${s / 2 + 3.5}" text-anchor="middle" font-size="10" font-weight="800" fill="#14254A">${Math.round(v)}%</text>` : ''}</svg>`); };
  const trendCell = (dv, prev) => { const c = dcls(dv); const ar = c === 'up' ? '▲' : c === 'down' ? '▼' : '▬';
    return html`<span class="hc-trend ${c}" title="${prev != null ? `${f1(prev)} → ${f1(prev + dv)}` : ''}"><b class="ar">${ar}</b><b>${c === 'flat' ? 'stabil' : `${dv > 0 ? '+' : '−'}${f1(Math.abs(dv))}`}</b></span>`; };
  function rankFiltered() {
    let list = rows.filter((r) => !r.suppressed && r.overall != null);
    if (f.rk === 'up') list = list.filter((r) => r.d != null && r.d >= 0.05); if (f.rk === 'down') list = list.filter((r) => r.d != null && r.d <= -0.05);
    if (f.rk === 'duk') list = list.filter((r) => r.cat === 'DUKUNGAN'); if (f.rk === 'low') list = list.filter((r) => r.rate < f.target); if (f.rk === 'pen') list = list.filter((r) => r.cat === 'PENGUATAN');
    if (f.find) list = list.filter((r) => r.name.toLowerCase().includes(f.find.toLowerCase()));
    const s = { desc: (a, b) => b.overall - a.overall, asc: (a, b) => a.overall - b.overall, delta: (a, b) => (b.d ?? -99) - (a.d ?? -99), rate: (a, b) => b.rate - a.rate, n: (a, b) => b.n - a.n, name: (a, b) => a.name.localeCompare(b.name) }[f.sort];
    return list.sort(s);
  }
  function rankTable() {
    const all = rows.filter((r) => !r.suppressed && r.overall != null); const list = rankFiltered(); const hidden = rows.filter((r) => r.suppressed || r.overall == null);
    const order = [...all].sort((a, b) => b.overall - a.overall).map((r) => r.id); const medal = ['🥇', '🥈', '🥉'];
    const n = (fn) => all.filter(fn).length;
    const lo = Math.max(0, Math.floor(Math.min(...all.map((r) => r.overall), 100) - 5)), hi = Math.min(100, Math.ceil(Math.max(...all.map((r) => r.overall), 0) + 2));
    const P = !!d.pilot;
    const chips = P ? [['all', `Semua (${all.length})`], ['duk', `Perlu Dukungan (${n((r) => r.cat === 'DUKUNGAN')})`], ['pen', `Perlu Penguatan (${n((r) => r.cat === 'PENGUATAN')})`]] : [['all', `Semua (${all.length})`], ['up', `▲ Naik (${n((r) => r.d != null && r.d >= 0.05)})`], ['down', `▼ Turun (${n((r) => r.d != null && r.d <= -0.05)})`], ['duk', `Perlu Dukungan (${n((r) => r.cat === 'DUKUNGAN')})`], ['low', `Di bawah target partisipasi (${n((r) => r.rate < f.target)})`]];
    return html`<div class="rk-tools"><div class="seg-mini" role="group" aria-label="Saring ranking">${chips.map(([k, l]) => html`<button type="button" data-rk="${k}" class="${f.rk === k ? 'on' : ''}" aria-pressed="${String(f.rk === k)}">${l}</button>`)}</div>
        <span class="spacer"></span><input type="search" data-find placeholder="Cari unit…" value="${f.find}" aria-label="Cari unit" style="width:180px">
        <label class="small">Urutkan <select data-sort style="width:auto">${[['desc', 'Indeks tertinggi'], ['asc', 'Indeks terendah'], ...(P ? [['n', 'Responden']] : [['delta', 'Perubahan terbesar'], ['rate', 'Partisipasi']]), ['name', 'Nama']].map(([v, l]) => html`<option value="${v}" ${f.sort === v ? 'selected' : ''}>${l}</option>`)}</select></label></div>
      <div class="tbl-wrap"><table class="tbl rk"><thead><tr><th>#</th><th>${P ? 'Unit kerja' : GROUPS[q.groupBy]}</th><th class="w-bar">Indeks</th>${P ? html`<th>Tuntutan kerja (WDD)</th>` : html`<th title="Perubahan indeks dibanding ${d.compare?.tw.label || 'TW lalu'}">Tren vs ${d.compare?.tw.label || 'TW lalu'}</th><th title="Lingkaran penuh = 100% pegawai mengisi; biru = mencapai target ${f.target}%, abu = di bawah target">Partisipasi</th>`}<th>Kategori</th><th>Kuadran</th></tr></thead><tbody>
      ${list.length ? list.map((r) => { const rank = order.indexOf(r.id); return html`<tr class="hc-pick" data-pick="${r.id}"><td class="rk-n">${medal[rank] || rank + 1}</td><td><b>${short(r.name)}</b><div class="xs muted">${P ? `${fmtNum(r.n, 0)} responden${r.type ? ' · ' + r.type : ''}` : `${fmtNum(r.n, 0)} dari ${fmtNum(r.population, 0)} pegawai`}</div></td>
        <td><div class="ibar"><i style="width:${Math.max(4, ((r.overall - lo) / (hi - lo || 1)) * 100)}%;background:${CATC[r.cat]}"></i><b>${f1(r.overall)}</b></div></td>
        ${P ? html`<td>${r.x == null ? '—' : html`<b style="color:${colOf(r.x)}">${f1(r.x)}</b>`}</td>` : html`<td>${r.d == null ? html`<span class="xs muted">${Object.keys(hist).length || !d.compare ? '—' : '…'}</span>` : trendCell(r.d, r.prev)}</td>
        <td>${donut(r.rate, r.rate >= f.target)}</td>`}
        <td><span class="badge xs ${r.cat === 'BAIK' ? 'ok' : r.cat === 'PENGUATAN' ? 'mid' : 'low'}">${CATL[r.cat]}</span></td>
        <td><span class="qdot" style="background:${Q()[r.quad][1]}"></span><span class="xs">${Q()[r.quad][0]}</span></td></tr>`; }) : html`<tr><td colspan="7">${empty('Tidak ada unit pada filter ini.')}</td></tr>`}
      ${f.rk === 'all' && !f.find && !P ? hidden.map((r) => html`<tr class="hid"><td>–</td><td><b>${short(r.name)}</b>${r.population ? html`<div class="xs muted">${fmtNum(r.population, 0)} pegawai</div>` : ''}</td><td colspan="5" class="xs muted">🔒 Disembunyikan — responden kurang dari ${d.minN} orang. Dorong pengisian assessment.</td></tr>`) : ''}</tbody></table></div>
      <div class="hc-mlg">${P ? html`<span>Hanya unit dengan ≥ ${d.minN} responden${d.pilot.unitsHidden ? ` · ${d.pilot.unitsHidden} unit disembunyikan` : ''}</span>` : html`<span><b class="up">▲</b> naik · <b class="down">▼</b> turun · <b class="flat">▬</b> stabil (selisih indeks vs ${d.compare?.tw.label || 'TW lalu'})</span><span>${donut(85, true, 20)} partisipasi ≥ target ${f.target}%</span><span>${donut(60, false, 20)} di bawah target</span>`}</div>`;
  }
  function heatTable(list, rowHead, id) {
    const c = d.current; const cols = d.pilot ? [['overall', 'Indeks']] : [['overall', 'Indeks'], ['rate', 'Partisipasi']];
    const groups = [...DIMS.filter((k) => c.dims[k]).map((k) => [k, DIM[k].label, DIM[k].color, ASPECT_FACETS[k].filter((fk) => c.facets?.[fk])]), ['CONTEXT', 'Konteks kerja', CONTEXT.color, ASPECT_FACETS.CONTEXT.filter((fk) => c.facets?.[fk])]];
    const val = (r, key) => (key === 'overall' ? r.overall : key === 'rate' ? (r.population ? (r.n / r.population) * 100 : null) : key.startsWith('f:') ? r.facets?.[key.slice(2)]?.avg ?? null : r.dims?.[key]?.avg ?? null);
    const base = { overall: c.overall, rate: c.responseRate, ...Object.fromEntries(DIMS.map((k) => [k, c.dims[k]?.avg])), ...Object.fromEntries(Object.keys(c.facets || {}).map((fk) => [`f:${fk}`, c.facets[fk].avg])) };
    const head = []; const keys = [];
    cols.forEach(([k, l]) => { head.push(html`<th class="hm-fix">${l}</th>`); keys.push([k, 'fix']); });
    for (const [k, l, col, fs] of groups) {
      const expandable = fs.length > 1 || (k === 'CONTEXT' && fs.length); const open = f.hm.has(k);
      if (k !== 'CONTEXT') { head.push(html`<th class="hm-a" style="color:${col};border-bottom:3px solid ${col}">${expandable ? html`<button type="button" class="link-btn" data-hm="${k}" aria-expanded="${String(open)}" style="color:${col}">${l} ${open ? '▾' : '▸'}</button>` : l}</th>`); keys.push([k, 'asp']); }
      else if (fs.length) { head.push(html`<th class="hm-a" style="color:${col};border-bottom:3px solid ${col}"><button type="button" class="link-btn" data-hm="CONTEXT" aria-expanded="${String(open)}" style="color:${col}">Konteks ${open ? '▾' : '▸'}</button></th>`); keys.push(['ctx', 'ctxhead']); }
      if (expandable && open) fs.forEach((fk) => { head.push(html`<th class="hm-f" style="color:${col}" title="${facetName(fk)}"><span>${facetName(fk)}</span></th>`); keys.push([`f:${fk}`, 'fac']); });
    }
    const bg = (dv) => (dv == null ? '' : dv >= 4 ? '#A9E0C4' : dv >= 1.5 ? '#D5F0E2' : dv > -1.5 ? '#F5F7FB' : dv > -4 ? '#FBDDE2' : '#F4B8C3');
    const cell = (r, [k, kind]) => { if (kind === 'ctxhead') { const v = ASPECT_FACETS.CONTEXT.map((fk) => r.facets?.[fk]?.avg).filter((x) => x != null); const m = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; return html`<td class="hm-a">${m == null ? '—' : f1(m)}</td>`; }
      const v = r.suppressed ? null : val(r, k); if (v == null) return html`<td class="${kind === 'fac' ? 'hm-f' : ''}" title="Disembunyikan (n kecil)">—</td>`;
      const style = k === 'rate' ? `background:${v >= f.target ? '#DCEBFB' : '#F5F7FB'}` : `background:${bg(base[k] != null ? v - base[k] : null)}`;
      return html`<td class="${kind === 'asp' ? 'hm-a' : kind === 'fac' ? 'hm-f' : ''}" style="${style}">${k === 'rate' ? `${f1(v)}%` : f1(v)}</td>`; };
    const sorted = [...list].sort((a, b) => (a.suppressed - b.suppressed) || ((b.overall ?? -1) - (a.overall ?? -1)));
    return html`<div class="rk-tools"><span class="xs muted">Klik nama aspek untuk membuka/menutup rinciannya.</span><span class="spacer"></span><div class="seg-mini" role="group" aria-label="Rincian heatmap"><button type="button" data-hmall="open">Buka semua rincian</button><button type="button" data-hmall="close">Tutup semua</button></div></div>
      <div class="tbl-wrap"><table class="hm" data-hmid="${id}"><thead><tr><th class="hm-ro">${rowHead}</th>${head}</tr></thead><tbody>
      ${sorted.map((r) => html`<tr><td class="hm-ro"><b>${short(r.name)}</b>${r.suppressed ? html` <span class="xs muted">(n kecil)</span>` : ''}</td>${keys.map((k) => cell(r, k))}</tr>`)}
      <tr class="hm-avg"><td class="hm-ro">${d.label}</td>${keys.map(([k, kind]) => html`<td>${kind === 'ctxhead' ? '' : base[k] == null ? '' : k === 'rate' ? `${f1(base[k])}%` : f1(base[k])}</td>`)}</tr></tbody></table></div>
      <div class="hc-mlg"><span><i style="background:#A9E0C4"></i>≥ 4 poin di atas rata-rata</span><span><i style="background:#D5F0E2"></i>sedikit di atas</span><span><i style="background:#F5F7FB;border:1px solid #DCE5F2"></i>setara</span><span><i style="background:#FBDDE2"></i>sedikit di bawah</span><span><i style="background:#F4B8C3"></i>≥ 4 poin di bawah</span>${d.pilot ? '' : html`<span><i style="background:#DCEBFB"></i>partisipasi ≥ target ${f.target}%</span>`}</div>`;
  }
  function paneUnit() {
    const groupOpts = ctr ? ['ro', 'unit', 'uko', 'ukotype', 'jabatan', 'gender', 'age', 'tenure', 'employment'] : ['uko', 'unit', 'ukotype', 'jabatan', 'gender', 'age', 'tenure', 'employment'];
    const shown = rows.filter((r) => !r.suppressed && r.overall != null); const P = !!d.pilot; const gl = P ? 'Unit kerja' : GROUPS[q.groupBy];
    const onMap = (r) => (P ? !!geoOf(r) : /^RO-/.test(r.id)); const roN = (fn) => rows.filter((r) => onMap(r) && fn(r)).length; const U = P ? 'unit' : 'RO';
    const offMap = P ? rows.filter((r) => !geoOf(r)).map((r) => r.name) : [];
    return html`${P ? '' : html`<div class="hc-crumb">${icon('home', 14)} ${q.unit ? html`<button type="button" class="link-btn bold" data-q-reset>${ctr ? 'Seluruh BRI' : 'Seluruh wilayah'}</button> › <b>${d.label}</b>` : html`<b>${d.label}</b>`}
        <span class="xs muted hide-sm">· klik titik, gelembung, atau baris untuk masuk ke unit</span><span class="spacer"></span>
        <label class="small">Rincian per <select data-q="groupBy" style="width:auto">${groupOpts.map((g) => html`<option value="${g}" ${q.groupBy === g ? 'selected' : ''}>${GROUPS[g]}</option>`)}</select></label>
        <label class="small">Target partisipasi <input data-target type="number" min="10" max="100" value="${f.target}" style="width:70px">%</label></div>`}
      ${showMap() ? html`<section class="card" data-cardid="map"><div class="card-head"><div><h3 class="mb0">Peta wilayah Indonesia</h3><p class="xs muted mb0">${P ? html`Titik = unit kerja piloting (lokasi kota; divisi Kantor Pusat di Jakarta), besar = jumlah responden. Label = 5 unit dengan indeks terendah.` : 'Titik = kantor wilayah (RO). Kantor Pusat & RAO ada di ranking.'}</p></div>${tools('map')}</div>
        <div data-map="full"><p class="small muted">Memuat peta…</p></div>
        <div class="hc-map-foot">${mapLegend()}<div class="hc-map-sum"><div><b>${roN((r) => !r.suppressed && r.cat === 'BAIK')}</b>${U} Baik</div><div><b>${roN((r) => !r.suppressed && r.overall != null && r.cat !== 'BAIK')}</b>${U} di bawah Baik</div><div><b>${P ? offMap.length : roN((r) => r.suppressed || r.overall == null)}</b>${P ? 'unit di luar peta' : 'RO disembunyikan'}</div></div></div>${offMap.length ? html`<p class="xs muted mb0">Belum terpetakan (lokasi tidak diketahui): ${offMap.join(', ')}.</p>` : ''}</section>`
        : !ctr && !P ? html`<section class="card"><div class="card-head"><h3 class="mb0">Unit yang perlu dikunjungi</h3></div>${visitList(10)}</section>` : ''}
      <section class="card" data-cardid="quad"><div class="card-head"><div><h3 class="mb0">Kuadran ${P ? 'unit kerja' : 'pencapaian'}</h3><p class="xs muted mb0">${P ? 'Garis putus = rata-rata piloting.' : html`Garis putus = target partisipasi ${f.target}% & rata-rata indeks.`} Besar gelembung = jumlah ${P ? 'responden' : 'pegawai'}.</p></div>${tools('quad')}</div>
        <div class="hc-quad-grid"><div>${quadSvg()}</div><div>${quadList()}</div></div></section>
      <section class="card" data-cardid="units"><div class="card-head"><h3 class="mb0">Ranking ${gl.toLowerCase()}</h3>${tools('units', false)}</div><div data-rank>${rankTable()}</div></section>
      <section class="card" data-cardid="heat"><div class="card-head"><div><h3 class="mb0">Heatmap per ${gl.replace(/^\w/, (x) => x.toLowerCase())}</h3><p class="xs muted mb0">Warna dibanding rata-rata ${d.label}.</p></div>${tools('heat', false)}</div><div data-heat>${heatTable(rows, gl, 'main')}</div></section>
      ${d.byJabatan ? html`<section class="card" data-cardid="heatj"><div class="card-head"><h3 class="mb0">Heatmap per kelompok jabatan</h3>${tools('heatj', false)}</div><div data-heatj>${heatTable(d.byJabatan, 'Kelompok jabatan', 'jab')}</div></section>` : ''}`;
  }

  // ----- Kelompok (sumber Hasil piloting) -----
  function paneGroups() {
    const g = d.groups.find((x) => x.variable === f.gv) || d.groups[0]; if (!g) return empty('Belum ada data kelompok.');
    const list = g.rows.filter((r) => !r.suppressed); const mx = 100;
    return html`<section class="card" data-cardid="groups"><div class="card-head"><div><h3 class="mb0">Perbandingan kelompok</h3><p class="xs muted mb0">Kelompok &lt; ${d.minN} orang disembunyikan.</p></div>${tools('groups', false)}</div>
        <div class="rk-tools"><label class="small">Kelompokkan menurut <select data-gv style="width:auto">${d.groups.map((x) => html`<option ${x.variable === g.variable ? 'selected' : ''}>${x.variable}</option>`)}</select></label></div>
        <div class="hc-pb mb">${list.map((r) => html`<div class="pb" style="grid-template-columns:minmax(140px,1.2fr) minmax(80px,2fr) 50px"><span>${r.name} <span class="xs muted">· ${fmtNum(r.n, 0)}</span></span><div class="pb-t"><i style="width:${(r.overall / mx) * 100}%;background:${colOf(r.overall)}"></i></div><b>${f1(r.overall)}</b></div>`)}</div>
        <div data-heatg>${heatTable(g.rows, g.variable, 'grp')}</div></section>`;
  }

  // ----- Program & Mood -----
  function paneProgram() {
    const pr = d.programTrend.programs; const mx = Math.max(1, ...pr.map((p) => p.total));
    return html`<div class="grid g2">
        <section class="card" data-cardid="programs"><div class="card-head"><div><h3 class="mb0">Program paling banyak diikuti</h3><p class="xs muted mb0">Peserta unik 6 bulan terakhir · warna = aspek</p></div>${tools('programs', false)}</div>
          ${pr.length ? html`<div class="hc-pb">${pr.map((p) => html`<div class="pb"><div class="pb-l"><span class="qdot" style="background:${DIM[p.dimension]?.color || '#8A97B5'}"></span>${p.name}</div><div class="pb-t"><i style="width:${(p.total / mx) * 100}%;background:${DIM[p.dimension]?.color || '#8A97B5'}"></i></div><b>${fmtNum(p.total, 0)}</b><span class="pb-s">${spark(p.series, DIM[p.dimension]?.color || '#8A97B5', 64, 22)}</span></div>`)}</div>` : empty('Belum ada program dengan peserta yang cukup.')}</section>
        <section class="card" data-cardid="funnel"><div class="card-head"><div><h3 class="mb0">Perjalanan peserta kegiatan</h3><p class="xs muted mb0">Kegiatan 90 hari terakhir</p></div>${tools('funnel')}</div>
          ${d.eventFunnel ? funnel(d.eventFunnel) : empty(`Pendaftaran kegiatan 90 hari terakhir belum mencapai ${d.minN}.`, '📅')}</section></div>
      <section class="card" data-cardid="mood"><div class="card-head"><div><h3 class="mb0">Tren mood mingguan</h3><p class="xs muted mb0">12 minggu terakhir · "Cerah" makin lebar = suasana hati membaik</p></div>${tools('mood')}</div>${moodArea(d.mood)}</section>
      ${d.hsc ? html`<section class="card"><div class="card-head"><h3 class="mb0">Layanan tindak lanjut HSC</h3><span class="xs muted">total nasional, tanpa identitas</span></div><div class="grid g3"><div class="stat"><div class="l">Rujukan</div><div class="v">${fmtNum(d.hsc.total, 0)}</div></div><div class="stat"><div class="l">Kepatuhan SLA kontak</div><div class="v">${d.hsc.slaPct == null ? '—' : `${f1(d.hsc.slaPct)}%`}</div></div><div class="small muted">Rincian individu hanya dapat dilihat konselor HSC atas persetujuan pegawai.</div></div></section>` : ''}
      ${d.programImpact ? html`<section class="card hc-impact" data-cardid="impact"><span class="hc-tag">🔒 Khusus Super Admin (CTR)</span><div class="card-head"><div><h3 class="mb0">Peserta vs bukan peserta program</h3><p class="xs muted mb0">Rata-rata skor aspek program pada ${d.tw.label}, pegawai yang pernah ikut vs belum. Agregat, minimal ${d.minN} orang per kelompok. Hanya untuk evaluasi program — bukan penilaian kinerja, dan bukan bukti sebab-akibat.</p></div>${tools('impact', false)}</div>
        ${d.programImpact.length ? html`<div class="grid g3">${d.programImpact.map((p) => { const col = DIM[p.dimension]?.color || '#0A7BD8'; const dv = p.participants.avg - p.others.avg;
          return html`<div class="hc-cmp"><div class="small bold">${p.name}</div><div class="xs muted">skor ${DIM[p.dimension]?.label || p.dimension} · selisih <b class="${dcls(dv)}">${dv >= 0 ? '+' : ''}${f1(dv)}</b></div>
            <div class="hc-cmp-r"><span>Peserta</span><div class="pb-t"><i style="width:${p.participants.avg}%;background:${col}"></i></div><b>${f1(p.participants.avg)}</b></div><div class="xs muted">n = ${fmtNum(p.participants.n, 0)}</div>
            <div class="hc-cmp-r"><span>Belum ikut</span><div class="pb-t"><i style="width:${p.others.avg}%;background:#C9D3E6"></i></div><b>${f1(p.others.avg)}</b></div><div class="xs muted">n = ${fmtNum(p.others.n, 0)}</div></div>`; })}</div>` : empty('Belum ada program dengan dua kelompok yang memenuhi batas anonimitas.')}</section>` : ''}`;
  }

  // ----- peta (dimuat asinkron) -----
  async function drawMaps() {
    if (!showMap()) return; geo = geo || await loadMap(); const t = tab;
    const put = (sel, s) => { const el = $(`[data-map="${sel}"]`, view); if (el && tab === t) el.innerHTML = String(s); };
    if (!geo) { put('compact', html`<p class="small muted">Peta tidak dapat dimuat.</p>`); put('full', html`<p class="small muted">Peta tidak dapat dimuat.</p>`); return; }
    put('compact', indoMap(geo, rows, colOf, true)); put('full', indoMap(geo, rows, colOf, false));
  }

  // ----- data unduhan -----
  function registerExports() {
    const c = d.current; Object.keys(exportsReg).forEach((k) => delete exportsReg[k]);
    const cmpL = `Skor ${d.compare?.tw.label || 'TW sebelumnya'}`;
    exportsReg.kpi = { title: 'Ringkasan KPI', rows: [['Indikator', 'Nilai'], ['Indeks wellbeing', c.overall], ...kpis().map(([l, v]) => [l, v])] };
    exportsReg.story = { title: 'Cerita dari data', rows: [['Cerita'], ...storyFacts(d, rows, f.target).map(([, t]) => [txt(t)])] };
    const ovRow = (name, kind, x, p) => [name, kind, x.avg, x.pct.BAIK, x.pct.PENGUATAN, x.pct.DUKUNGAN, p ?? '', p != null ? Math.round((x.avg - p) * 10) / 10 : ''];
    exportsReg.overall = { title: 'Hasil keseluruhan', rows: [['Aspek / rincian', 'Jenis', 'Skor', '% Baik', '% Perlu Penguatan', '% Perlu Dukungan', cmpL, 'Selisih'],
      ...[...DIMS, 'CONTEXT'].flatMap((k) => [...(k !== 'CONTEXT' && c.dims[k] ? [ovRow(DIM[k].happy, 'Aspek', c.dims[k], d.compare?.dims[k]?.avg)] : []),
        ...ASPECT_FACETS[k].filter((fk) => c.facets?.[fk]).map((fk) => ovRow(`${k === 'CONTEXT' ? 'Konteks kerja › ' : '   '}${facetName(fk)}`, k === 'CONTEXT' ? 'Konteks kerja' : 'Rincian', c.facets[fk], d.compare?.facets?.[fk]?.avg))])] };
    exportsReg.dist = { title: 'Sebaran kategori', svg: '[data-cardid="dist"] svg', rows: [['Aspek', '% Perlu Dukungan', '% Perlu Penguatan', '% Baik'], ...DIMS.filter((k) => c.dims[k]).map((k) => [DIM[k].happy, c.dims[k].pct.DUKUNGAN, c.dims[k].pct.PENGUATAN, c.dims[k].pct.BAIK])] };
    exportsReg.facets = { title: 'Rincian aspek', rows: [['Rincian', cmpL, `Skor ${d.tw.label}`], ...Object.keys(c.facets || {}).map((fk) => [facetName(fk), d.compare?.facets?.[fk]?.avg ?? '', c.facets[fk].avg])] };
    exportsReg.trend = { title: 'Tren aspek per TW', svg: '[data-trendbox] svg', rows: [['TW', 'Periode', 'Indeks', ...DIMS.map((k) => DIM[k].label)], ...d.twTrend.map((t) => [t.tw, t.periodLabel, t.overall ?? '', ...DIMS.map((k) => t.dims[k] ?? '')])] };
    exportsReg.movers = { title: 'Paling naik & turun', svg: '[data-cardid="movers"] svg', rows: [['Unit', cmpL, `Skor ${d.tw.label}`, 'Selisih'], ...rows.filter((r) => r.d != null).sort((a, b) => b.d - a.d).map((r) => [r.name, r.prev, r.overall, Math.round(r.d * 10) / 10])] };
    exportsReg.map = { title: 'Peta wilayah', svg: '[data-map="full"] svg', rows: [['Kantor wilayah', 'Indeks', 'Partisipasi %', 'Kategori'], ...rows.filter((r) => /^RO-/.test(r.id)).map((r) => [r.name, r.suppressed ? '' : r.overall, r.suppressed ? '' : Math.round(r.rate * 10) / 10, r.suppressed ? 'Disembunyikan' : CATL[r.cat] || ''])] };
    exportsReg.quad = { title: 'Kuadran unit', svg: '[data-cardid="quad"] svg', rows: [['Unit', 'Partisipasi %', 'Indeks', 'Kuadran'], ...rows.filter((r) => r.quad).map((r) => [r.name, Math.round(r.rate * 10) / 10, r.overall, Q()[r.quad][0]])] };
    exportsReg.units = { title: 'Ranking unit', rows: [['Unit', 'Populasi', 'Responden', 'Partisipasi %', 'Indeks', cmpL, 'Selisih', ...DIMS.map((k) => DIM[k].label), 'Kategori'], ...rows.map((r) => [r.name, r.population, r.suppressed ? '' : r.n, r.suppressed ? '' : Math.round(r.rate * 10) / 10, r.suppressed ? '' : r.overall, r.prev ?? '', r.d != null ? Math.round(r.d * 10) / 10 : '', ...DIMS.map((k) => (r.suppressed ? '' : r.dims?.[k]?.avg ?? '')), r.suppressed ? 'Disembunyikan' : CATL[r.cat] || ''])] };
    const fk = Object.keys(c.facets || {}); const hrows = (list) => list.map((r) => [r.name, r.suppressed ? '' : r.n, r.suppressed ? '' : r.overall, ...DIMS.map((k) => (r.suppressed ? '' : r.dims?.[k]?.avg ?? '')), ...fk.map((x) => (r.suppressed ? '' : r.facets?.[x]?.avg ?? ''))]);
    const hhead = (h) => [h, 'n', 'Indeks', ...DIMS.map((k) => DIM[k].label), ...fk.map(facetName)];
    exportsReg.heat = { title: 'Heatmap', rows: [hhead(GROUPS[q.groupBy]), [d.label, c.n, c.overall, ...DIMS.map((k) => c.dims[k]?.avg ?? ''), ...fk.map((x) => c.facets[x].avg)], ...hrows(rows)] };
    if (d.byJabatan) exportsReg.heatj = { title: 'Heatmap kelompok jabatan', rows: [hhead('Kelompok jabatan'), ...hrows(d.byJabatan)] };
    exportsReg.programs = { title: 'Program terpopuler', rows: [['Program', 'Aspek', 'Total peserta', ...d.programTrend.months], ...d.programTrend.programs.map((p) => [p.name, DIM[p.dimension]?.label || '', p.total, ...p.series.map((v) => v ?? '')])] };
    if (d.eventFunnel) exportsReg.funnel = { title: 'Corong kegiatan', svg: '[data-cardid="funnel"] svg', rows: [['Tahap', 'Jumlah'], ['Mendaftar', d.eventFunnel.registered], ['Hadir', d.eventFunnel.attended ?? ''], ['Memberi ulasan', d.eventFunnel.reviewed ?? '']] };
    exportsReg.mood = { title: 'Tren mood', svg: '[data-cardid="mood"] svg', rows: [['Minggu', ...MOOD_KEYS.map((k) => MOODS[k].label + ' %')], ...d.mood.map((m) => [m.week, ...MOOD_KEYS.map((k) => (m.suppressed ? '' : m.pct[k] || 0))])] };
    if (d.pilot) {
      ['trend', 'movers', 'programs', 'funnel', 'mood'].forEach((k) => delete exportsReg[k]);
      exportsReg.map = { title: 'Peta unit piloting', svg: '[data-map="full"] svg', rows: [['Unit', 'Responden', 'Indeks', 'Kategori', 'Lintang', 'Bujur'], ...rows.map((r) => { const g = geoOf(r); return [r.name, r.n, r.overall, CATL[r.cat] || '', g?.[0] ?? '', g?.[1] ?? '']; })] };
      const k = d.pilot.kpi; exportsReg.kpidist = { title: 'Jumlah dimensi perhatian', rows: [['Jumlah dimensi', '% Perlu Dukungan', '% belum Baik'], ['0', k.perhatian.k0, k.belumBaik.k0], ['1', k.perhatian.k1, k.belumBaik.k1], ['2', k.perhatian.k2, k.belumBaik.k2], ['3 atau lebih', '', k.belumBaik.k3]] };
      exportsReg.quad = { title: 'Kuadran unit', svg: '[data-cardid="quad"] svg', rows: [['Unit', 'Responden', 'Indeks', 'Tuntutan kerja (WDD)', 'Kuadran'], ...rows.filter((r) => r.quad).map((r) => [r.name, r.n, r.overall, r.x, QUAD_P[r.quad][0]])] };
      exportsReg.units = { title: 'Ranking unit', rows: [['Unit', 'Tipe', 'Responden', 'Indeks', ...DIMS.map((x) => DIM[x].label), 'Kategori'], ...rows.map((r) => [r.name, r.type || '', r.n, r.overall, ...DIMS.map((x) => r.dims?.[x]?.avg ?? ''), CATL[r.cat] || ''])] };
      exportsReg.heat.rows[0][0] = 'Unit kerja';
      const g = d.groups.find((x) => x.variable === f.gv); if (g) exportsReg.groups = { title: `Kelompok - ${g.variable}`.slice(0, 31), rows: [[g.variable, 'n', 'Indeks', ...DIMS.map((x) => DIM[x].label), ...fk.map(facetName)], ...g.rows.filter((r) => !r.suppressed).map((r) => [r.name, r.n, r.overall, ...DIMS.map((x) => r.dims?.[x]?.avg ?? ''), ...fk.map((x) => r.facets?.[x]?.avg ?? '')])] };
    }
    if (d.programImpact) exportsReg.impact = { title: 'Peserta vs bukan peserta', rows: [['Program', 'Aspek', 'Skor peserta', 'n peserta', 'Skor belum ikut', 'n belum ikut'], ...d.programImpact.map((p) => [p.name, DIM[p.dimension]?.label || p.dimension, p.participants.avg, p.participants.n, p.others.avg, p.others.n])] };
  }
  async function svgPng(svgEl, name) {
    const vb = svgEl.viewBox.baseVal; const w = Math.round(vb?.width || svgEl.clientWidth), h = Math.round(vb?.height || svgEl.clientHeight); const k = 2;
    const clone = svgEl.cloneNode(true); clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', w); clone.setAttribute('height', h);
    clone.setAttribute('style', 'font-family:Plus Jakarta Sans,Segoe UI,Arial,sans-serif');
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    await img.decode();
    const out = document.createElement('canvas'); out.width = w * k; out.height = (h + 40) * k; const g = out.getContext('2d'); g.scale(k, k);
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h + 40); g.fillStyle = '#14254A'; g.font = 'bold 15px sans-serif'; g.fillText(name, 10, 24); g.drawImage(img, 0, 40, w, h);
    out.toBlob((bl) => saveFile(bl, `${name}.png`));
  }

  // ----- interaksi -----
  const setTab = (k) => { tab = k; try { sessionStorage.setItem(PRESENT_KEY, k); } catch { /* */ } $$('[data-tab]', view).forEach((b) => { const on2 = b.dataset.tab === k; b.classList.toggle('on', on2); if (b.getAttribute('role') === 'tab') b.setAttribute('aria-selected', String(on2)); }); paintTab(); };
  on(view, 'click', '[data-tab]', (e, b) => { setTab(b.dataset.tab); if (b.closest('[data-pane]')) view.querySelector('.hc-tabs')?.scrollIntoView({ block: 'nearest' }); });
  on(view, 'change', '[data-src]', (e, s) => { const h = `#/${cfg.view}/dashboard`; location.hash = s.value === 'sys' ? h : `${h}?src=pilot&id=${Number(s.value)}`; });
  on(view, 'change', '[data-q]', async (e, s) => {
    const before = { ...q }; q[s.dataset.q] = s.value; if (s.dataset.q === 'unit' && s.value && q.groupBy === 'ro') q.groupBy = 'uko';
    try { await load(); } catch (ex) { toast(ex.message, 'error'); Object.assign(q, before); render(); }
  });
  on(view, 'click', '[data-q-reset]', async () => { q.unit = ''; q.groupBy = ctr ? 'ro' : 'uko'; try { await load(); } catch (ex) { toast(ex.message, 'error'); } });
  on(view, 'click', '.hc-pick', async (e, el) => {
    if (d.pilot) return; // dataset piloting tidak dapat di-drill-down
    const id = el.dataset.pick; if (!id || !picks.has(id)) { if (id) toast('Unit ini tidak dapat dibuka lebih rinci dari dashboard ini.', 'info'); return; }
    const before = { ...q }; q.unit = id; if (q.groupBy === 'ro') q.groupBy = 'uko';
    try { await load(); view.querySelector('.hc-tabs')?.scrollIntoView({ block: 'nearest' }); } catch (ex) { toast(ex.message, 'error'); Object.assign(q, before); render(); }
  });
  on(view, 'click', '[data-trend]', (e, b) => { f.trend = b.dataset.trend; $$('[data-trend]', view).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); $('[data-trendbox]', view).innerHTML = String(trendChart(d.twTrend, cut(), f.trend)); });
  on(view, 'click', '[data-rk]', (e, b) => { f.rk = b.dataset.rk; $('[data-rank]', view).innerHTML = String(rankTable()); });
  on(view, 'change', '[data-sort]', (e, s) => { f.sort = s.value; $('[data-rank]', view).innerHTML = String(rankTable()); });
  on(view, 'input', '[data-find]', (e, s) => { f.find = s.value; const pos = s.selectionStart; $('[data-rank]', view).innerHTML = String(rankTable()); const n2 = $('[data-find]', view); n2.focus(); n2.setSelectionRange(pos, pos); });
  on(view, 'change', '[data-target]', (e, s) => { f.target = Math.min(100, Math.max(10, Number(s.value) || 80)); rows = rowsOf(); paintTab(); });
  const repaintHeat = () => { const a = $('[data-heat]', view); if (a) a.innerHTML = String(heatTable(rows, d.pilot ? 'Unit kerja' : GROUPS[q.groupBy], 'main')); const g = $('[data-heatg]', view); const gg = d.groups?.find((x) => x.variable === f.gv); if (g && gg) g.innerHTML = String(heatTable(gg.rows, gg.variable, 'grp')); const b = $('[data-heatj]', view); if (b && d.byJabatan) b.innerHTML = String(heatTable(d.byJabatan, 'Kelompok jabatan', 'jab')); };
  on(view, 'change', '[data-gv]', (e, s) => { f.gv = s.value; paintTab(); });
  on(view, 'click', '[data-hm]', (e, b) => { const k = b.dataset.hm; if (f.hm.has(k)) f.hm.delete(k); else f.hm.add(k); repaintHeat(); });
  on(view, 'click', '[data-hmall]', (e, b) => { f.hm = b.dataset.hmall === 'open' ? new Set([...DIMS, 'CONTEXT']) : new Set(); repaintHeat(); });
  on(view, 'click', '[data-present]', async () => { const el = view.querySelector('.hc'); try { if (document.fullscreenElement) await document.exitFullscreen(); else { await el.requestFullscreen(); } } catch { el.classList.toggle('present'); } });
  document.addEventListener('fullscreenchange', () => view.querySelector('.hc')?.classList.toggle('present', !!document.fullscreenElement && document.fullscreenElement === view.querySelector('.hc')));
  on(view, 'click', '[data-dl]', async (e, b) => {
    e.stopPropagation(); const x = exportsReg[b.dataset.card]; if (!x) return;
    const name = `${x.title} - ${d.label} - ${d.tw.label}`.replace(/[\\/:*?"<>|]+/g, '-');
    if (b.dataset.dl === 'png') { const el = x.svg && $(x.svg, view); if (!el) { toast('Diagram belum siap.', 'info'); return; } try { await svgPng(el, name); } catch { toast('Gambar tidak dapat dibuat di peramban ini. Gunakan CSV.', 'error'); } return; }
    if (b.dataset.dl === 'csv') { saveFile(new Blob([csv(x.rows)], { type: 'text/csv;charset=utf-8' }), `${name}.csv`); logExport(b.dataset.card); return; }
    try { await navigator.clipboard.writeText(tsv(x.rows)); toast('Data disalin — tempel ke Excel/PowerPoint.', 'success'); } catch { toast('Peramban tidak mengizinkan salin otomatis. Gunakan CSV.', 'error'); }
  });
  on(view, 'click', '[data-xlsx]', async () => {
    const sheets = Object.entries(exportsReg).filter(([, x]) => x.rows.length > 1).map(([, x]) => ({ name: x.title.slice(0, 31), header: true, rows: x.rows, widths: x.rows[0].map((_, i) => (i === 0 ? 40 : 16)) }));
    sheets.unshift({ name: 'Info', rows: d.pilot ? [['Dashboard Wellbeing — Hasil piloting'], ['Dataset', d.pilot.title], ['Responden', d.current.n], ['Catatan', `Data agregat; kelompok < ${d.minN} orang disembunyikan. Tidak untuk penilaian kinerja.`]] : [['Dashboard Wellbeing'], ['Cakupan', d.label], ['Triwulan', d.tw.label], ['Periode assessment', d.periodLabel], ['Pembanding', d.compare ? `${d.compare.tw.label} (${d.compare.periodLabel})` : '-'], ['Catatan', `Data agregat; kelompok < ${d.minN} orang disembunyikan. Tidak untuk penilaian kinerja.`]], widths: [22, 70], titleRows: [0] });
    saveFile(new Blob([await writeXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Dashboard-Wellbeing-${d.label}-${d.tw.label}.xlsx`.replace(/\s+/g, '-'));
    logExport('xlsx');
  });
  await load().catch((e) => { view.innerHTML = String(html`<div class="card"><div class="alert danger">${icon('lock')}<div>${e.message}</div></div></div>`); });
}
