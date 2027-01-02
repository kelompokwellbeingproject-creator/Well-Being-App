'use strict';
// Fungsi murni aturan bisnis (tanpa akses DB) agar mudah diuji. Kode BR-xx merujuk Kertas Kerja.

const DIMENSIONS = ['PHYSIC', 'SOUL', 'SOCIAL', 'FINANCIAL'];
const DIM_LABEL = { PHYSIC: 'Physic', SOUL: 'Soul', SOCIAL: 'Social', FINANCIAL: 'Financial' };
const CATEGORIES = ['BAIK', 'PENGUATAN', 'DUKUNGAN'];
const CAT_LABEL = { BAIK: 'Baik', PENGUATAN: 'Perlu Penguatan', DUKUNGAN: 'Perlu Dukungan' };
const MONTH_CODE = ['', 'JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
const MONTH_NAME = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** Kategori dari skor 0-100. */
function categoryOf(score, cut) {
  if (score >= cut.baik) return 'BAIK';
  if (score >= cut.penguatan) return 'PENGUATAN';
  return 'DUKUNGAN';
}

/**
 * Subdimensi (facet) hasil piloting Wellbeing Assessment BRI (Des 2026, N=915).
 * Pilar = rata-rata skor subdimensinya (bobot setara). CONTEXT = konteks kerja (Job Demands–Resources):
 * dilaporkan terpisah, TIDAK masuk skor pilar maupun indeks.
 */
const FACETS = {
  EH: { pillar: 'SOUL', name: 'Emotional Health', label: 'Kesehatan emosi' },
  PB: { pillar: 'SOUL', name: 'Personal Burnout', label: 'Bebas burnout' },
  FS: { pillar: 'FINANCIAL', name: 'Financial Security', label: 'Keamanan finansial' },
  PH: { pillar: 'PHYSIC', name: 'Physical Health', label: 'Kesehatan fisik' },
  SC: { pillar: 'SOCIAL', name: 'Social Connection', label: 'Keterhubungan sosial' },
  PS: { pillar: 'SOCIAL', name: 'Psychological Safety', label: 'Rasa aman psikologis' },
  WDD: { pillar: 'CONTEXT', name: 'Work Demands', label: 'Tuntutan kerja terkelola' },
  WDR: { pillar: 'CONTEXT', name: 'Work Resources', label: 'Sumber daya kerja' },
};
const FACET_CODES = Object.keys(FACETS);
const ANSWER_TYPES = {
  LIKERT5: { points: 5, labels: ['Sangat Tidak Setuju', 'Tidak Setuju', 'Netral', 'Setuju', 'Sangat Setuju'] },
  AGREE4: { points: 4, labels: ['Sangat Tidak Setuju', 'Tidak Setuju', 'Setuju', 'Sangat Setuju'] },
  FREQ4: { points: 4, labels: ['Tidak Pernah', 'Pernah', 'Sering', 'Selalu'] },
};
const pointsOf = (type) => ANSWER_TYPES[type]?.points || 5;
const to100 = (mean, points) => Math.round(((mean - 1) / (points - 1)) * 1000) / 10;
/** Nilai item setelah arah dibalik (makin tinggi makin baik) untuk skala `points`. */
const itemValue = (it, v, points) => (it.reverse ? points + 1 - v : v);

/**
 * Rumus skoring:
 *  1. Skala per butir (answer_type): Likert 1-5 atau 4 poin (setuju / frekuensi). Butir reverse: v' = (poin + 1) - v.
 *  2. Skor subdimensi = rata-rata butir -> 0-100: (rata2 - 1) / (poin - 1) * 100.
 *  3. Skor pilar = rata-rata skor subdimensi pada pilar itu (instrumen lama tanpa subdimensi: subdimensi = pilar).
 *  4. Indeks = rata-rata 4 pilar (ringkasan profil). Subdimensi CONTEXT tidak dihitung ke pilar/indeks.
 * Red flag: item dengan red_flag_threshold terjawab >= ambang (nilai mentah sebelum dibalik).
 */
function scoreAnswers(items, answers, cut) {
  const fs = {}; let redFlag = false; const missing = [];
  for (const it of items) {
    const raw = answers[it.id];
    if (raw == null) { missing.push(it.id); continue; }
    const v = Number(raw); const pts = pointsOf(it.answer_type);
    if (!(Number.isInteger(v) && v >= 1 && v <= pts)) throw new Error(`Nilai jawaban item ${it.code} tidak valid`);
    if (it.red_flag_threshold != null && v >= it.red_flag_threshold) redFlag = true;
    const f = it.facet || it.dimension;
    const g = fs[f] || (fs[f] = { pillar: it.dimension, sum: 0, n: 0 });
    g.sum += (itemValue(it, v, pts) - 1) / (pts - 1); g.n++;
  }
  const facets = {};
  for (const [f, g] of Object.entries(fs)) { const score = Math.round((g.sum / g.n) * 1000) / 10; facets[f] = { pillar: g.pillar, score, category: categoryOf(score, cut) }; }
  const dims = {};
  for (const d of DIMENSIONS) {
    const xs = Object.values(facets).filter((x) => x.pillar === d).map((x) => x.score);
    if (!xs.length) continue;
    const score = Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10;
    dims[d] = { score, category: categoryOf(score, cut) };
  }
  const vals = Object.values(dims).map((x) => x.score);
  const overall = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
  return { dims, facets, overall, redFlag, missing };
}

function parseMonths(str) {
  return String(str || '5,10').split(',').map(Number).filter((m) => m >= 1 && m <= 12).sort((a, b) => a - b);
}

/** Periode assessment: dimulai pada bulan jendela dan berlaku sampai jendela berikutnya (BR-15). */
function periodOf(date, months = [5, 10]) {
  const d = new Date(date);
  const y = d.getFullYear(), m = d.getMonth() + 1;
  const cands = months.filter((x) => x <= m);
  if (cands.length) return `${y}-${MONTH_CODE[cands[cands.length - 1]]}`;
  return `${y - 1}-${MONTH_CODE[months[months.length - 1]]}`;
}
function isWindowOpen(date, months = [5, 10]) { return months.includes(new Date(date).getMonth() + 1); }
function periodLabel(code) {
  if (!code) return '-';
  const [y, mc] = code.split('-');
  return `${MONTH_NAME[MONTH_CODE.indexOf(mc)] || mc} ${y}`;
}
// ---------- Target audiens kalender ----------
/** Kelompok jenis unit untuk target kegiatan (CTR: hingga BRI Unit; RO: unit operasional di bawahnya). */
const AUDIENCE_TYPES = {
  KP: { label: 'Kantor Pusat (Group/Divisi)', types: ['KP', 'GROUP', 'DIVISI'] },
  RO: { label: 'Kantor Regional Office', types: ['RO'] },
  RAO: { label: 'Regional Audit Office', types: ['RAO'] },
  KC: { label: 'Kantor Cabang (KC)', types: ['KC'] },
  KCP: { label: 'KCP', types: ['KCP'] },
  KK: { label: 'Kantor Kas', types: ['KK'] },
  UNIT: { label: 'BRI Unit', types: ['UNIT'] },
};
const audienceGroupOf = (unitType) => Object.keys(AUDIENCE_TYPES).find((k) => AUDIENCE_TYPES[k].types.includes(unitType)) || null;
/** Parse target tersimpan (JSON) → { types: [], units: [] }. */
function parseTarget(raw) {
  let t = raw; if (typeof raw === 'string') { try { t = JSON.parse(raw); } catch { t = null; } }
  return { types: Array.isArray(t?.types) ? t.types.filter((x) => AUDIENCE_TYPES[x]) : [], units: Array.isArray(t?.units) ? t.units.map(String) : [],
    stages: Array.isArray(t?.stages) ? t.stages.filter((x) => STAGE_LABEL[x]) : [] };
}
/**
 * Apakah pegawai pada `unit` termasuk audiens kegiatan.
 * @param {object} ev { ro_id, target }  @param {object} unit { id, path, type, ro_id }  @param {(id)=>{path}} unitById
 */
function audienceMatch(ev, unit, unitById) {
  if (!unit) return false;
  if (ev.ro_id && unit.ro_id !== ev.ro_id) return false; // cakupan penyelenggara (RO)
  const t = parseTarget(ev.target);
  if (!t.types.length && !t.units.length) return true;
  if (t.types.includes(audienceGroupOf(unit.type))) return true;
  return t.units.some((id) => { const u = unitById(id); return u && unit.path.startsWith(u.path); });
}

// ---------- Triwulan (TW) ----------
const ROMAN = ['I', 'II', 'III', 'IV'];
const ymdLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Kode TW dari tanggal: '2026-Q4'. */
function twOf(date) { const d = new Date(date); return `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`; }
function isTwCode(code) { return /^\d{4}-Q[1-4]$/.test(String(code || '')); }
/** Rentang & label TW: { code, label, start, end } (tanggal YYYY-MM-DD, inklusif). */
function twInfo(code) {
  if (!isTwCode(code)) return null;
  const y = Number(code.slice(0, 4)); const q = Number(code.slice(-1));
  return { code, year: y, q, label: `TW ${ROMAN[q - 1]} ${y}`, start: ymdLocal(new Date(y, (q - 1) * 3, 1)), end: ymdLocal(new Date(y, q * 3, 0)) };
}
/** TW sebelumnya. */
function prevTw(code) { const t = twInfo(code); return t.q === 1 ? `${t.year - 1}-Q4` : `${t.year}-Q${t.q - 1}`; }
function periodSortKey(code) { const [y, mc] = code.split('-'); return Number(y) * 100 + MONTH_CODE.indexOf(mc); }
function nextWindow(date, months = [5, 10]) {
  const d = new Date(date); const y = d.getFullYear(), m = d.getMonth() + 1;
  const n = months.find((x) => x > m);
  return n ? { year: y, month: n, label: `${MONTH_NAME[n]} ${y}` } : { year: y + 1, month: months[0], label: `${MONTH_NAME[months[0]]} ${y + 1}` };
}

/** Tahap masa kerja untuk rekomendasi Financial (BR-05). */
function careerStage(user, now, p) {
  const years = (a, b) => (b - new Date(a)) / (365.25 * 864e5);
  const age = user.birth_date ? years(user.birth_date, now) : 30;
  const tenure = user.join_date ? years(user.join_date, now) : 0;
  if (age >= p.retirement_age - p.pre_retirement_years) return 'PRE';
  if (tenure <= p.early_career_max_years + 0.999) return 'EARLY';
  return 'MID';
}
const STAGE_LABEL = { EARLY: 'Early Career', MID: 'Mid Career', PRE: 'Pre-retirement' };

/** Perbandingan hasil per dimensi (BR-02, BR-16). */
function compareScores(prev, curr, delta = 5) {
  const out = {};
  for (const d of DIMENSIONS) {
    if (!prev?.[d] || !curr?.[d]) continue;
    const diff = Math.round((curr[d].score - prev[d].score) * 10) / 10;
    out[d] = { diff, trend: diff >= delta ? 'naik' : diff <= -delta ? 'turun' : 'tetap', from: prev[d].category, to: curr[d].category };
  }
  return out;
}

/** Tambah hari kerja (Senin-Jumat). Libur nasional dapat ditambahkan dari kalender HRIS. */
function addWorkdays(date, n) {
  const d = new Date(date);
  let left = n;
  while (left > 0) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w !== 0 && w !== 6) left--; }
  return d;
}

/**
 * Tingkat tindak lanjut risiko tinggi (BR-07).
 * @returns 0 (tidak berlaku), 1 (Soul Perlu Dukungan), 2 (item pemicu terjawab)
 */
function riskTier(result) {
  if (result.redFlag) return 2;
  if (result.dims.SOUL?.category === 'DUKUNGAN') return 1;
  return 0;
}

/**
 * Mesin rekomendasi (BR-03, BR-04, BR-05, BR-06).
 * - Hanya menentukan URUTAN; seluruh program tetap terbuka di menu Jelajahi.
 * - Mulai dari dimensi skor terendah, diambil bergiliran antar dimensi (round-robin).
 * - Program yang sudah diikuti tidak diulang, kecuali program berulang (recurring).
 * - Semua Baik -> tampilkan challenge & event yang sedang berjalan.
 */
function recommend({ dims, stage, programs, map, participated = new Set(), max = 5, ongoing = [] }) {
  const byCode = new Map(programs.map((p) => [p.code, p]));
  const resolve = (code) => {
    if (code === 'CALC') return programs.filter((p) => p.kind === 'KALKULATOR' && p.career_stage === stage);
    if (code === 'EDU-FIN') return programs.filter((p) => p.code === `EDU-FIN-${stage}`);
    const p = byCode.get(code);
    return p ? [p] : [];
  };
  if (!dims || !Object.keys(dims).length) {
    return ongoing.slice(0, max).map((p) => ({ ...p, reason: 'Sedang berjalan di BRI' }));
  }
  const order = Object.entries(dims).sort((a, b) => a[1].score - b[1].score);
  if (order.every(([, v]) => v.category === 'BAIK')) {
    return ongoing.filter((p) => !participated.has(p.id) || p.recurring).slice(0, max)
      .map((p) => ({ ...p, reason: 'Semua aspekmu Baik — pertahankan dengan kegiatan yang sedang berjalan' }));
  }
  const queues = order.map(([dim, v]) => {
    const rows = map.filter((m) => m.dimension === dim && m.category === v.category).sort((a, b) => a.priority - b.priority);
    const list = [];
    for (const r of rows) for (const p of resolve(r.program_code)) {
      if (!p.is_active) continue;
      if (participated.has(p.id) && !p.recurring) continue;
      if (!list.find((x) => x.id === p.id)) list.push({ ...p, reason: `Hasil ${DIM_LABEL[dim]} kamu: ${CAT_LABEL[v.category]}`, forDimension: dim, category: v.category });
    }
    return list;
  });
  const out = [];
  const seen = new Set();
  let added = true;
  while (out.length < max && added) {
    added = false;
    for (const q of queues) {
      while (q.length && seen.has(q[0].id)) q.shift();
      if (q.length && out.length < max) { const p = q.shift(); seen.add(p.id); out.push(p); added = true; }
    }
  }
  return out;
}

/**
 * Supresi komplementer: baris tampil mana yang ikut disembunyikan agar kelompok kecil tidak dapat dihitung balik
 * dari "total induk − baris yang tampil". Baris terkecil disembunyikan satu per satu selama (a) hanya satu baris yang
 * tersembunyi, atau (b) sisa (total − tampil) masih berisi 1 s.d. minN−1 orang, termasuk orang yang tidak masuk baris mana pun.
 * @param {{n:number}[]} visible @param {{n:number}[]} hidden @param {number} total responden induk
 * @returns {object[]} bagian dari `visible` yang harus disembunyikan
 */
function complementaryHide(visible, hidden, minN, total) {
  const vis = [...visible].sort((a, b) => b.n - a.n); const out = [];
  let count = hidden.filter((r) => r.n > 0).length;
  let rest = total - vis.reduce((s, r) => s + r.n, 0);
  while (vis.length && (count === 1 || (rest > 0 && rest < minN))) { const r = vis.pop(); out.push(r); count++; rest += r.n; }
  return out;
}

/** Aturan anonimitas: baris agregat dengan n < minN disembunyikan, ditambah supresi komplementer (lihat di atas). */
function suppress(rows, minN, { complementary = true, total = rows.reduce((s, r) => s + r.n, 0) } = {}) {
  const out = rows.map((r) => (r.n < minN ? { ...r, suppressed: true } : { ...r, suppressed: false }));
  if (complementary) {
    for (const r of complementaryHide(out.filter((x) => !x.suppressed), out.filter((x) => x.suppressed), minN, total)) { r.suppressed = true; r.complementary = true; }
  }
  return out.map((r) => (r.suppressed ? { id: r.id, name: r.name, n: null, suppressed: true, complementary: !!r.complementary } : r));
}

module.exports = {
  DIMENSIONS, DIM_LABEL, CATEGORIES, CAT_LABEL, STAGE_LABEL, MONTH_NAME,
  ymdLocal, FACETS, FACET_CODES, ANSWER_TYPES, pointsOf, to100, itemValue, categoryOf, scoreAnswers, parseMonths, periodOf, AUDIENCE_TYPES, audienceGroupOf, parseTarget, audienceMatch, twOf, twInfo, prevTw, isTwCode, isWindowOpen, periodLabel, periodSortKey, nextWindow,
  careerStage, compareScores, addWorkdays, riskTier, recommend, suppress, complementaryHide,
};
