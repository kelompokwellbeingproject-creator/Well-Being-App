'use strict';
// Siklus monitoring wellbeing sesuai matriks kewenangan:
// CTR (orchestrator) → RO/RAO (koordinator regional) → UKO (KC/KCP/Kantor Kas/BRI Unit).
// Seluruh data di modul ini AGREGAT (n ≥ anonymity_min_n) — tidak ada data individu.
const db = require('../db');
const params = require('./params');
const R = require('./rules');
const A = require('./analytics');
const { IDEAS, PROGRAMS } = require('../catalog');

const STAGES = [
  { no: 1, key: 'DATA', title: 'Persiapan & Pengumpulan Data',
    CTR: 'Menetapkan jadwal, monitoring, dan rencana monitoring TW', RO: 'Koordinasi pelaksanaan survei & pengumpulan data RO/RAO', UKO: 'Dukungan pelaksanaan survei' },
  { no: 2, key: 'ANALISIS', title: 'Analisis & Identifikasi',
    CTR: 'Konsolidasi & analisis hasil survei seluruh unit kerja', RO: 'Analisis awal kondisi wellbeing regional & identifikasi isu', UKO: 'Memberikan klarifikasi data dan kondisi lokal' },
  { no: 3, key: 'VALIDASI', title: 'Validasi & Penetapan Prioritas',
    CTR: 'Review hasil analisis, validasi, dan menetapkan RO/RAO dalam perhatian khusus', RO: 'Konfirmasi dan validasi kondisi regional dengan CTR', UKO: 'Memberikan input konteks dan evidence' },
  { no: 4, key: 'INTERVENSI', title: 'Tindak Lanjut (Intervensi)',
    CTR: 'Memberikan arahan intervensi, target, dan standar tindak lanjut', RO: 'Menyusun dan menjalankan action plan regional (termasuk KC/KCP/BRI Unit)', UKO: 'Implementasi intervensi di unit kerja' },
  { no: 5, key: 'MONEV', title: 'Monitoring & Evaluasi',
    CTR: 'Evaluasi efektivitas intervensi, rekomendasi perbaikan, dan next cycle', RO: 'Monitoring progres & melaporkan hasil tindak lanjut ke CTR dari pelaporan UKO', UKO: 'Pelaporan pelaksanaan dan benefit yang dicapai' },
];
const UKO_TYPES = { RO: 'RO', RAO: 'RAO', KC: 'KC', KCP: 'KCP', KK: 'Kantor Kas', UNIT: 'BRI Unit' };

const latestPeriod = () => {
  const ps = db.all("SELECT DISTINCT period_code p FROM assessments WHERE status='SUBMITTED'").map((r) => r.p).sort((a, b) => R.periodSortKey(a) - R.periodSortKey(b));
  return ps[ps.length - 1];
};
const prevPeriodOf = (period) => {
  const ps = db.all("SELECT DISTINCT period_code p FROM assessments WHERE status='SUBMITTED'").map((r) => r.p).sort((a, b) => R.periodSortKey(a) - R.periodSortKey(b));
  const i = ps.indexOf(period); return i > 0 ? ps[i - 1] : null;
};

/**
 * Tabel seluruh unit di bawah `root` (RO → KC → KCP/KK/BRI Unit): partisipasi & kondisi agregat per UKO.
 * Kondisi unit hanya ditampilkan bila responden ≥ n minimal; partisipasi unit dengan populasi < n minimal disembunyikan.
 */
function unitTable(root, period) {
  const minN = params.num('anonymity_min_n');
  const units = db.all('SELECT * FROM units WHERE path LIKE ? ORDER BY path', root.path + '%');
  const pop = A.population({ unitPath: root.path });
  const all = A.latestPerPeriod(pop.map((u) => u.id));
  const cur = all.filter((r) => r.period === period);
  const prevP = prevPeriodOf(period);
  const prev = prevP ? all.filter((r) => r.period === prevP) : [];
  const byUser = new Map(pop.map((u) => [u.id, u]));
  const counts = new Map(); // responden per unit (internal, tidak dikirim)
  const rows = units.map((un) => {
    const inUnit = (r) => byUser.get(r.user_id)?.path.startsWith(un.path);
    const population = pop.filter((u) => u.path.startsWith(un.path)).length;
    const s = A.summarize(cur.filter(inUnit));
    const sp = A.summarize(prev.filter(inUnit));
    const depth = un.path.split('/').filter(Boolean).length - root.path.split('/').filter(Boolean).length;
    const row = { id: un.id, name: un.name, type: un.type, typeLabel: UKO_TYPES[un.type] || un.type, depth, parent_id: un.parent_id, population };
    counts.set(un.id, s.n);
    if (population < minN) return { ...row, hidden: true };
    row.respondents = s.n; row.rate = population ? Math.round((s.n / population) * 1000) / 10 : 0;
    if (s.n < minN) return { ...row, suppressed: true };
    return { ...row, overall: s.overall, prevOverall: sp.n >= minN ? sp.overall : null,
      dims: Object.fromEntries(Object.entries(s.dims).map(([d, v]) => [d, { avg: v.avg, dukungan: v.pct.DUKUNGAN, prevAvg: sp.n >= minN ? sp.dims[d]?.avg ?? null : null }])) };
  });
  // Supresi komplementer hierarkis — aturan SAMA dengan rincian dashboard (rules.complementaryHide) agar tidak ada selisih
  // antar-tampilan. Pegawai yang bekerja langsung di induk dihitung sebagai satu kelompok tersendiri: bila jumlahnya kecil,
  // nilainya dapat dihitung dari induk − seluruh anak.
  for (const parent of rows) {
    const kids = rows.filter((r) => r.parent_id === parent.id);
    if (!kids.length || parent.hidden || parent.suppressed) continue;
    const item = (k) => ({ row: k, n: counts.get(k.id) || 0 }); const isVis = (k) => !k.hidden && !k.suppressed;
    const total = counts.get(parent.id) || 0; const direct = { n: total - kids.reduce((a, k) => a + item(k).n, 0) };
    const hiddenKids = kids.filter((k) => !isVis(k)).map(item); if (direct.n < minN) hiddenKids.push(direct);
    // Kelompok "langsung" yang cukup besar tampil di dashboard, jadi tidak ikut menyamarkan sisa.
    for (const { row } of R.complementaryHide(kids.filter(isVis).map(item), hiddenKids, minN, total - (direct.n >= minN ? direct.n : 0))) {
      Object.assign(row, { suppressed: true, complementary: true }); delete row.dims; delete row.overall; delete row.prevOverall;
    }
  }
  return { minN, period, prevPeriod: prevP, rows };
}

/** Identifikasi isu otomatis (agregat) untuk RO & UKO di bawahnya. */
function identifyIssues(table) {
  const critical = params.num('critical_pct'), delta = params.num('trend_delta');
  const issues = [];
  for (const r of table.rows) {
    if (r.hidden) continue;
    if (r.rate != null && r.rate < 60) issues.push({ unit_id: r.id, unit: r.name, type: r.typeLabel, kind: 'PARTISIPASI', dimension: 'PARTISIPASI', severity: r.rate < 40 ? 'TINGGI' : 'SEDANG', text: `Partisipasi assessment ${r.rate}% (di bawah 60%) — data belum representatif.` });
    if (r.suppressed || !r.dims) continue;
    for (const [d, v] of Object.entries(r.dims)) {
      if (v.dukungan >= critical) issues.push({ unit_id: r.id, unit: r.name, type: r.typeLabel, kind: 'KRITIS', dimension: d, severity: v.dukungan >= critical + 15 ? 'TINGGI' : 'SEDANG', text: `${v.dukungan}% pegawai pada kategori Perlu Dukungan di aspek ${R.DIM_LABEL[d]} (ambang ${critical}%).` });
      else if (v.prevAvg != null && v.avg - v.prevAvg <= -delta) issues.push({ unit_id: r.id, unit: r.name, type: r.typeLabel, kind: 'TURUN', dimension: d, severity: 'SEDANG', text: `Rata-rata ${R.DIM_LABEL[d]} turun ${Math.round((v.prevAvg - v.avg) * 10) / 10} poin dibanding periode lalu.` });
    }
  }
  const sev = { TINGGI: 0, SEDANG: 1 };
  return issues.sort((a, b) => sev[a.severity] - sev[b.severity] || a.unit.localeCompare(b.unit));
}

/** Rekomendasi ide program intervensi per aspek bermasalah (diurutkan dari isu terbanyak). */
function recommendIdeas(issues) {
  const count = {};
  issues.forEach((i) => (count[i.dimension] = (count[i.dimension] || 0) + (i.severity === 'TINGGI' ? 2 : 1)));
  const progName = Object.fromEntries(PROGRAMS.map((p) => [p[0], p[1]]));
  return Object.entries(count).sort((a, b) => b[1] - a[1]).map(([dim, score]) => ({
    dimension: dim, label: dim === 'PARTISIPASI' ? 'Partisipasi' : R.DIM_LABEL[dim], score,
    units: [...new Set(issues.filter((i) => i.dimension === dim).map((i) => i.unit))],
    ideas: (IDEAS[dim] || []).map(([level, title, desc, program]) => ({ level, title, desc, program_code: program, program_name: program ? progName[program] : null })),
  }));
}

/** Kesimpulan naratif otomatis untuk laporan. */
function conclusion({ label, summary, prevOverall, table, issues, plans, periodLabel }) {
  if (!summary || summary.suppressed) return `Pada periode ${periodLabel}, jumlah responden di ${label} belum mencapai batas minimal sehingga kondisi wellbeing belum dapat disimpulkan. Prioritas utama adalah meningkatkan partisipasi assessment.`;
  const dims = Object.entries(summary.dims).sort((a, b) => a[1].avg - b[1].avg);
  const [lowD, lowV] = dims[0]; const [hiD] = dims[dims.length - 1];
  const trend = prevOverall != null ? (summary.overall - prevOverall >= 1 ? `naik ${Math.round((summary.overall - prevOverall) * 10) / 10} poin` : summary.overall - prevOverall <= -1 ? `turun ${Math.round((prevOverall - summary.overall) * 10) / 10} poin` : 'relatif stabil') + ' dibanding periode sebelumnya' : 'belum ada pembanding periode sebelumnya';
  const crit = issues.filter((i) => i.kind === 'KRITIS');
  const critUnits = [...new Set(crit.map((i) => i.unit))];
  const hidden = table.rows.filter((r) => r.hidden || r.suppressed).length;
  const done = plans.filter((p) => p.status === 'SELESAI').length;
  const parts = [
    `Pada periode ${periodLabel}, indeks wellbeing ${label} sebesar ${summary.overall} (${trend}) dengan tingkat partisipasi ${summary.responseRate}% (${summary.n} dari ${summary.population} pegawai).`,
    `Aspek terkuat adalah ${R.DIM_LABEL[hiD]}, sedangkan aspek yang paling perlu perhatian adalah ${R.DIM_LABEL[lowD]} (rata-rata ${lowV.avg}; ${lowV.pct.DUKUNGAN}% pegawai Perlu Dukungan).`,
    crit.length ? `Teridentifikasi ${crit.length} isu kritis pada ${critUnits.length} unit (${critUnits.slice(0, 4).join(', ')}${critUnits.length > 4 ? ', dll.' : ''}).` : 'Tidak ada unit yang melewati ambang kondisi kritis.',
    issues.some((i) => i.kind === 'PARTISIPASI') ? `Partisipasi di ${new Set(issues.filter((i) => i.kind === 'PARTISIPASI').map((i) => i.unit)).size} unit masih di bawah 60% sehingga perlu sosialisasi ulang.` : '',
    plans.length ? `Dari ${plans.length} action plan, ${done} telah selesai dan ${plans.filter((p) => p.status === 'BERJALAN').length} sedang berjalan.` : 'Action plan tindak lanjut belum disusun.',
    hidden ? `${hidden} unit tidak ditampilkan rinciannya karena jumlah pegawai/responden di bawah batas anonimitas.` : '',
  ];
  return parts.filter(Boolean).join(' ');
}

module.exports = { STAGES, UKO_TYPES, latestPeriod, prevPeriodOf, unitTable, identifyIssues, recommendIdeas, conclusion };
