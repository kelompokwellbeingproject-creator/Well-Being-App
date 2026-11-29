// Happy Financial: kalkulator sesuai tahap masa kerja (BR-05) + edukasi life stage.
import { api, html, state, $, on, chart, fmtRp, fmtNum, formData, DIM } from '../core.js';
import { icon, mascot } from '../art.js';
import * as F from '../fincalc.js';

const STAGE = { EARLY: 'Early Career (±0–4 tahun)', MID: 'Mid Career (5 – belasan tahun)', PRE: 'Pre-retirement' };
const CALCS = {
  darurat: { title: 'Kalkulator Dana Darurat', stage: 'EARLY', desc: 'Hitung dana darurat ideal sesuai kondisimu.',
    fields: [['pengeluaran', 'Pengeluaran rutin per bulan (Rp)', 6000000], ['status', 'Status', 'lajang', [['lajang', 'Lajang'], ['menikah', 'Menikah'], ['anak', 'Menikah & punya anak']]], ['dimiliki', 'Dana darurat yang sudah dimiliki (Rp)', 5000000], ['bulan', 'Target terkumpul dalam (bulan)', 12]],
    run: (v) => { const r = F.darurat(v); return { main: ['Target dana darurat', fmtRp(r.target)], rows: [['Kelipatan pengeluaran', `${r.kelipatan[0]}–${r.kelipatan[1]}× (dipakai ${r.kelipatan[1]}×)`], ['Minimal', fmtRp(r.minimal)], ['Kekurangan', fmtRp(r.kurang)], ['Perlu disisihkan per bulan', fmtRp(r.perBulan)], ['Progres', `${fmtNum(r.progress)}%`]], tip: 'Simpan dana darurat di instrumen likuid dan aman, misalnya tabungan terpisah atau reksa dana pasar uang.' }; } },
  cicilan: { title: 'Kalkulator Kesehatan Cicilan', stage: 'EARLY', desc: 'Idealnya total cicilan ≤ 30% penghasilan.',
    fields: [['penghasilan', 'Penghasilan bersih per bulan (Rp)', 12000000], ['cicilan', 'Total cicilan per bulan (Rp)', 3000000]],
    run: (v) => { const r = F.cicilan(v); return { main: ['Rasio cicilan', `${fmtNum(r.rasio, 1)}% — ${r.status === 'SEHAT' ? '✅ Sehat' : r.status === 'WASPADA' ? '⚠️ Waspada' : '❗ Berisiko'}`], rows: [['Batas cicilan sehat (30%)', fmtRp(r.maksSehat)], ['Sisa penghasilan setelah cicilan', fmtRp(r.sisa)]], tip: r.status === 'SEHAT' ? 'Pertahankan! Hindari menambah utang konsumtif.' : 'Prioritaskan melunasi utang berbunga tinggi (kartu kredit, paylater). Konsultasi dengan CFP bisa membantu menyusun strategi.' }; } },
  tabungan: { title: 'Kalkulator Rencana Tabungan', stage: 'EARLY', desc: 'Hitung tabungan per bulan untuk mencapai tujuanmu.',
    fields: [['target', 'Target dana (Rp)', 50000000], ['bulan', 'Jangka waktu (bulan)', 36], ['dimiliki', 'Dana yang sudah ada (Rp)', 0], ['returnPct', 'Imbal hasil per tahun (%)', 4]],
    run: (v) => { const r = F.tabungan(v); return { main: ['Tabungan per bulan', fmtRp(r.perBulan)], rows: [['Target', fmtRp(v.target)], ['Nilai dana yang sudah ada di akhir periode', fmtRp(r.fvDimiliki)]], tip: 'Gunakan auto-debit di tanggal gajian agar menabung jadi kebiasaan.' }; } },
  pendidikan: { title: 'Kalkulator Dana Pendidikan Anak', stage: 'MID', desc: 'Biaya pendidikan naik ±10% per tahun. Mulai lebih awal.',
    fields: [['biaya', 'Biaya pendidikan saat ini (Rp)', 150000000], ['tahun', 'Tahun hingga masuk sekolah/kuliah', 10], ['inflasiPct', 'Inflasi pendidikan per tahun (%)', 10], ['returnPct', 'Imbal hasil investasi per tahun (%)', 7], ['dimiliki', 'Dana yang sudah disiapkan (Rp)', 10000000]],
    run: (v) => { const r = F.pendidikan(v); return { main: ['Investasi per bulan', fmtRp(r.perBulan)], rows: [['Perkiraan biaya saat dibutuhkan', fmtRp(r.biayaNanti)]], tip: 'Pilih instrumen sesuai jangka waktu: < 3 tahun pasar uang, 3–5 tahun obligasi, > 5 tahun campuran/saham.' }; } },
  asuransi: { title: 'Kalkulator Kebutuhan Proteksi Jiwa', stage: 'MID', desc: 'Berapa uang pertanggungan yang dibutuhkan keluarga jika terjadi risiko?',
    fields: [['pengeluaranBulanan', 'Pengeluaran keluarga per bulan (Rp)', 10000000], ['tahunTanggungan', 'Lama tanggungan (tahun)', 10], ['utang', 'Sisa utang (Rp)', 200000000], ['aset', 'Aset likuid yang dimiliki (Rp)', 50000000], ['asuransiAda', 'Uang pertanggungan yang sudah ada (Rp)', 0]],
    run: (v) => { const r = F.asuransi(v); return { main: ['Kekurangan proteksi', fmtRp(r.kurang)], rows: [['Total kebutuhan proteksi', fmtRp(r.kebutuhan)]], tip: 'Asuransi jiwa berjangka (term life) umumnya memberi uang pertanggungan besar dengan premi terjangkau. Cek juga fasilitas asuransi dari kantor.' }; } },
  investasi: { title: 'Kalkulator Investasi', stage: 'MID', desc: 'Simulasikan kekuatan bunga majemuk dari investasi rutin.',
    fields: [['awal', 'Modal awal (Rp)', 10000000], ['bulanan', 'Investasi rutin per bulan (Rp)', 1000000], ['returnPct', 'Imbal hasil per tahun (%)', 7], ['tahun', 'Jangka waktu (tahun)', 15]],
    run: (v) => { const r = F.investasi(v); return { main: ['Nilai akhir investasi', fmtRp(r.nilaiAkhir)], rows: [['Total setoran', fmtRp(r.totalSetoran)], ['Hasil investasi', fmtRp(r.imbalHasil)]], series: r.series.map((s) => [s.tahun, s.nilai, s.setoran]), tip: 'Hasil investasi tidak dijamin. Sesuaikan dengan profil risikomu dan pilih produk yang diawasi OJK.' }; } },
  pensiun: { title: 'Kalkulator Dana Pensiun', stage: 'PRE', desc: 'Hitung kebutuhan dana pensiun dan investasi bulanan yang diperlukan.',
    fields: [['usia', 'Usia saat ini', 50], ['usiaPensiun', 'Usia pensiun', 56], ['harapanHidup', 'Perkiraan usia harapan hidup', 75], ['pengeluaran', 'Pengeluaran per bulan saat ini (Rp)', 12000000], ['inflasiPct', 'Inflasi per tahun (%)', 4], ['returnPraPct', 'Imbal hasil sebelum pensiun (%)', 7], ['returnPascaPct', 'Imbal hasil setelah pensiun (%)', 5], ['dimiliki', 'Dana pensiun yang sudah ada (DPLK, JHT, investasi) (Rp)', 500000000]],
    run: (v) => { const r = F.pensiun(v); return { main: ['Kebutuhan dana pensiun', fmtRp(r.kebutuhan)], rows: [['Pengeluaran per bulan saat pensiun', fmtRp(r.pengeluaranSaatPensiun)], ['Masa pensiun', `${r.tahunPensiun} tahun`], ['Proyeksi dana yang sudah ada', fmtRp(r.fvDimiliki)], ['Kekurangan', fmtRp(r.kurang)], ['Investasi per bulan hingga pensiun', fmtRp(r.perBulan)]], tip: 'Manfaatkan DPLK dan program pensiun perusahaan. Menjelang pensiun, geser portofolio ke instrumen yang lebih stabil.' }; } },
  aruskas: { title: 'Kalkulator Arus Kas Pensiun', stage: 'PRE', desc: 'Berapa lama dana pensiunmu cukup?',
    fields: [['dana', 'Total dana saat pensiun (Rp)', 2000000000], ['penarikan', 'Penarikan per bulan (Rp)', 12000000], ['returnPct', 'Imbal hasil per tahun (%)', 5], ['inflasiPct', 'Kenaikan biaya hidup per tahun (%)', 4]],
    run: (v) => { const r = F.arusKas(v); return { main: ['Dana bertahan', r.habis ? `${fmtNum(r.tahun, 1)} tahun` : '> 50 tahun'], rows: [['Penarikan awal per bulan', fmtRp(v.penarikan)]], series: r.series.map((s) => [s.tahun, s.saldo]), tip: 'Pertimbangkan aset produktif yang menghasilkan arus kas rutin dan sisihkan dana kesehatan terpisah.' }; } },
};

export async function financeHome(view) {
  const stage = state.me.stage;
  const ordered = Object.entries(CALCS).sort((a, b) => (b[1].stage === stage) - (a[1].stage === stage));
  view.innerHTML = html`<div class="stack">
    <div class="card" style="background:${DIM.FINANCIAL.soft};border:0"><div class="row gap nowrap">${mascot('FINANCIAL', 88, 'bounce')}<div><h1 style="color:${DIM.FINANCIAL.color}">Happy Financial</h1>
      <p class="mb0">Tahap kariermu: <b>${STAGE[stage]}</b>. Kalkulator yang paling relevan untuk tahapmu tampil paling atas.</p></div></div></div>
    <div class="grid g-auto">${ordered.map(([k, c]) => html`<a class="rec" href="#/finance/${k}" style="${c.stage === stage ? 'border-color:var(--financial);background:#FFFBF2' : ''}"><div class="rec-ico" style="background:${DIM.FINANCIAL.soft};color:${DIM.FINANCIAL.color}">${icon('wallet', 22)}</div>
      <div class="grow"><b>${c.title}</b><p class="small muted mb0">${c.desc}</p>${c.stage === stage ? html`<span class="badge orange xs">Sesuai tahapmu</span>` : html`<span class="leaf">${STAGE[c.stage].split(' (')[0]}</span>`}</div></a>`)}</div>
    <div class="card"><h3>Edukasi sesuai life stage</h3><div class="row gap">${Object.entries(STAGE).map(([k, l]) => html`<a class="btn ${k === stage ? 'primary' : 'ghost'} sm" href="#/content?dim=FINANCIAL&stage=${k}">${l.split(' (')[0]}</a>`)}
      <a class="btn ghost sm" href="#/content?series=Financial%20Series">BRILiaN Talks Financial Series</a><a class="btn orange sm" href="#/booking/CFP">Konsultasi CFP</a></div>
      <p class="xs muted mt mb0">Pendidikan finansial tatap muka juga disisipkan ke program pendidikan pegawai sesuai tahapnya.</p></div></div>`;
}

export async function calculator(view, params) {
  const c = CALCS[params.calc];
  if (!c) { location.hash = '#/finance'; return; }
  document.getElementById('page-title').textContent = c.title;
  view.innerHTML = html`<div class="grid g2">
    <form class="card" data-form><h2>${c.title}</h2><p class="muted small">${c.desc}</p>
      ${c.fields.map(([k, l, d, opts]) => opts ? html`<label class="field"><span>${l}</span><select name="${k}">${opts.map(([v, t]) => html`<option value="${v}" ${v === d ? 'selected' : ''}>${t}</option>`)}</select></label>`
        : html`<label class="field"><span>${l}</span><input name="${k}" type="number" inputmode="decimal" min="0" step="any" value="${d}" required></label>`)}
      <button class="btn primary block">Hitung</button></form>
    <div class="stack"><div class="card" data-out></div><p class="xs muted">Hasil kalkulator bersifat simulasi edukatif, bukan rekomendasi investasi. Acuan perhitungan: praktik perencanaan keuangan umum (CFP).</p></div></div>`;
  let logged = false;
  const calc = (log = false) => {
    const f = formData($('[data-form]', view));
    const v = Object.fromEntries(Object.entries(f).map(([k, x]) => [k, isNaN(Number(x)) || x === '' ? x : Number(x)]));
    const r = c.run(v);
    $('[data-out]', view).innerHTML = html`<p class="small muted mb0">${r.main[0]}</p><div style="font-size:1.9rem;font-weight:800;color:var(--bri-700)">${r.main[1]}</div>
      <table class="tbl mt">${r.rows.map(([a, b]) => html`<tr><td class="muted">${a}</td><td class="num"><b>${b}</b></td></tr>`)}</table>
      ${r.series ? html`<div class="chart-box sm mt"><canvas id="fc"></canvas></div>` : ''}
      <div class="alert mt">💡<div class="small">${r.tip}</div></div><a class="btn sm orange mt" href="#/booking/CFP">Diskusikan dengan CFP</a>`;
    if (r.series) chart($('#fc', view), { type: 'line', data: { labels: r.series.map((s) => `Th ${s[0]}`), datasets: [{ label: 'Nilai', data: r.series.map((s) => s[1]), borderColor: '#E59A12', backgroundColor: 'rgba(229,154,18,.15)', fill: true, tension: 0.3 }, ...(r.series[0][2] != null ? [{ label: 'Total setoran', data: r.series.map((s) => s[2]), borderColor: '#307FE2', borderDash: [5, 4] }] : [])] },
      options: { plugins: { legend: { position: 'bottom' } }, scales: { y: { ticks: { callback: (x) => (x >= 1e9 ? (x / 1e9).toFixed(1) + ' M' : (x / 1e6).toFixed(0) + ' jt') } } } } });
    if (log && !logged) { logged = true; api.post('/api/finance/log', { calc: params.calc }).catch(() => {}); }
  };
  $('[data-form]', view).addEventListener('submit', (e) => { e.preventDefault(); calc(true); });
  calc();
}
