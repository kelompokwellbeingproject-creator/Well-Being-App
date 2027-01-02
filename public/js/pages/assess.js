// Assessment (Likert 1-5, autosave draf), halaman hasil (BR-01/02/16), riwayat, dan layar dukungan (BR-07/08).
import { api, html, safeHref, state, $, $$, on, toast, confirmBox, chart, DIM, DIMS, CAT, catBadge, fmtDate, fmtDateTime, fmtNum, empty, BRAND, wordmark, raw } from '../core.js';
import { icon, mascot, weather } from '../art.js';
import { refreshMe, rerender } from '../app.js';

const LIKERT = ['Sangat Tidak Setuju', 'Tidak Setuju', 'Netral', 'Setuju', 'Sangat Setuju'];
// Konteks kerja (Work Demands & Resources) — bukan pilar, tidak masuk skor indeks.
const CTX = { label: 'Konteks Kerja', happy: 'Konteks Kerja', color: '#4A5B7C', soft: '#EEF2F8' };
const DX = (k) => DIM[k] || CTX;
export const SUPPORTIVE = {
  PHYSIC: { BAIK: 'Tubuhmu sedang dalam kondisi prima. Pertahankan kebiasaan baikmu — gerak rutin, tidur cukup, dan makan seimbang.',
    PENGUATAN: 'Kondisi fisikmu cukup baik dan masih ada ruang untuk lebih bugar. Mulai dari langkah kecil, misalnya 15 menit bergerak setiap hari.',
    DUKUNGAN: 'Tubuhmu sepertinya butuh perhatian lebih. Yuk cek kesehatan lewat Mini MCU dan konsultasikan hasilnya — kamu tidak harus melakukannya sendirian.' },
  SOUL: { BAIK: 'Kamu tampak mampu menjaga keseimbangan emosi. Terus rawat dirimu dan bagikan energi positif ke sekitarmu.',
    PENGUATAN: 'Ada saat-saat yang terasa berat, dan itu wajar. Sedikit waktu untuk diri sendiri dan teknik relaksasi sederhana bisa sangat membantu.',
    DUKUNGAN: 'Sepertinya kamu sedang memikul beban yang cukup berat. Kamu tidak sendiri — bercerita dengan profesional bisa membuat langkah terasa lebih ringan.' },
  SOCIAL: { BAIK: 'Hubungan sosialmu kuat. Kamu bisa menjadi penggerak kebersamaan bagi rekan-rekan di sekitarmu.',
    PENGUATAN: 'Koneksi sosialmu cukup dan bisa makin hangat. Coba bergabung dengan komunitas yang sesuai minatmu.',
    DUKUNGAN: 'Mungkin akhir-akhir ini kamu merasa kurang terhubung. Mulai dari hal ringan, misalnya menonton BRILiaN Talks atau ngobrol santai dengan RHCBP.' },
  FINANCIAL: { BAIK: 'Pengelolaan keuanganmu sudah baik. Lanjutkan dengan perencanaan jangka panjang sesuai tahap kariermu.',
    PENGUATAN: 'Keuanganmu cukup terkendali. Penyesuaian kecil, seperti dana darurat dan anggaran bulanan, bisa membuatmu lebih tenang.',
    DUKUNGAN: 'Kondisi keuangan sepertinya sedang menantang. Kamu bisa mulai dari kalkulator sederhana dan konsultasi rahasia dengan perencana keuangan.' },
};

export async function assessment(view, params, query) {
  const st = await api.get('/api/assessment/status');
  const e = st.eligibility;
  if (!e.allowed) {
    view.innerHTML = html`<div class="card" style="max-width:760px">
      ${e.reason === 'CONSENT' ? html`<div class="alert warn">${icon('shield')}<div><b>Persetujuan diperlukan.</b> ${e.message} <a href="#/consent">Buka informed consent</a></div></div>`
        : html`<div class="row gap nowrap">${mascot('SOUL', 70)}<div><h2>Kamu sudah mengisi assessment baru-baru ini 👍</h2>
        <p class="muted mb0">${e.message} Kamu bisa mengisi ulang mulai <b>${fmtDate(e.nextAllowed, { dateStyle: 'long' })}</b>, atau pada periode berikutnya (<b>${state.me.period.next.label}</b>).</p></div></div>
        <div class="row gap mt"><a class="btn primary" href="#/result/latest">Lihat hasil terakhir</a><a class="btn ghost" href="#/history">Riwayat</a></div>`}
      ${scheduleInfo()}</div>`;
    return;
  }
  const choose = e.mode !== 'ENTRANCE' && !query.code;
  if (choose) {
    view.innerHTML = html`<div class="card" style="max-width:860px">
      <h2>${e.mode === 'PERIODIC' ? `Assessment Periode ${state.me.period.label}` : 'Pengisian ulang sukarela'}</h2><p class="muted">${e.message}</p>
      ${st.drafts.length ? html`<div class="alert">${icon('clock')}<div>Kamu punya draf yang belum dikirim (${st.drafts[0].answered}/${st.drafts[0].total} terjawab). Draf disimpan otomatis selama ${st.draftDays} hari.</div></div>` : ''}
      <div class="grid g2 mt">${st.instruments.map((i) => html`<div class="card flat"><span class="badge ${i.status === 'FINAL' ? 'ok' : 'orange'}">${i.status === 'FINAL' ? 'Final' : 'Versi pilot · v' + i.version}</span>
        <h3 class="mt">${i.name}</h3><p class="small muted">${i.description}</p><p class="small"><b>${i.items}</b> pertanyaan · ±${Math.ceil(i.items * 0.25)} menit</p>
        <a class="btn ${i.code === e.instrument ? 'primary' : 'ghost'}" href="#/assessment?code=${i.code}">${st.drafts.find((d) => d.code === i.code) ? 'Lanjutkan draf' : 'Mulai'}</a></div>`)}</div>
      ${scheduleInfo()}</div>`;
    return;
  }
  const a = await api.post('/api/assessment/start', { code: query.code });
  const answers = { ...a.answers };
  const pages = [...DIMS, 'CONTEXT'].map((d) => ({ dim: d, items: a.items.filter((i) => i.dimension === d) })).filter((p) => p.items.length);
  let page = Math.max(0, pages.findIndex((p) => p.items.some((i) => !answers[i.id])));
  let saveTimer = null, pending = {};
  const total = a.items.length;
  const draw = () => {
    const p = pages[page];
    const done = Object.keys(answers).length;
    view.innerHTML = html`<div style="max-width:860px">
      ${a.mode === 'ENTRANCE' ? html`<div class="hero mb"><div class="row gap nowrap"><div class="hero-mascots">${mascot('PHYSIC', 54)}${mascot('SOUL', 54)}</div><div style="position:relative;z-index:1">
        <h2 class="mb0">Kenalan dulu, yuk! 👋</h2><p class="mb0" style="opacity:.92">Jawab ${total} pertanyaan singkat ini agar BRIVANA bisa menyesuaikan program, info, dan kegiatan yang paling relevan untukmu.</p>
        <button class="link-btn" data-skip style="color:#fff;text-decoration:underline;margin-top:6px">Lewati dulu, lihat-lihat aplikasinya</button></div></div></div>` : ''}
      <div class="card mb pad-sm"><div class="row between"><b>${a.instrument.name}</b><span class="small muted" data-saved>${done}/${total} terjawab · draf tersimpan otomatis</span></div>
        <div class="progress mt" aria-label="Progres"><i style="width:${(done / total) * 100}%"></i></div>
        <div class="chips scroll mt">${pages.map((x, k) => html`<button class="chip" aria-pressed="${k === page}" data-go="${k}">${DX(x.dim).happy} ${x.items.every((i) => answers[i.id]) ? '✓' : ''}</button>`)}</div></div>
      <div class="row gap nowrap mb">${DIM[p.dim] ? mascot(p.dim, 56) : html`<div class="rec-ico" style="background:${CTX.soft};color:${CTX.color};width:56px;height:56px">${icon('briefcase', 28)}</div>`}<div><h2 class="mb0" style="color:${DX(p.dim).color}">${DX(p.dim).happy}</h2><p class="muted small mb0">${DIM[p.dim] ? 'Pilih jawaban yang paling sesuai dengan kondisimu akhir-akhir ini. Tidak ada jawaban benar atau salah.' : 'Gambaran beban dan dukungan dalam pekerjaanmu. Tidak memengaruhi skor pilar.'}</p></div></div>
      ${p.items.map((it) => html`<div class="q-card ${answers[it.id] ? 'answered' : ''}" data-item="${it.id}">
        <div class="q-num">PERTANYAAN ${a.items.indexOf(it) + 1} DARI ${total}</div><p class="lead mb0" id="q${it.id}">${it.text}</p>
        ${it.answer_type === 'FREQ4' ? html`<p class="xs muted mb0" style="margin-top:6px">Seberapa sering kamu mengalaminya?</p>` : ''}
        <div class="likert" style="grid-template-columns:repeat(${(it.options || LIKERT).length},1fr)" role="radiogroup" aria-labelledby="q${it.id}">${(it.options || LIKERT).map((l, k) => [k + 1, l]).map(([v, l]) => html`<button type="button" role="radio" aria-checked="${answers[it.id] === v}" aria-pressed="${answers[it.id] === v}" data-v="${v}"><b>${v}</b><small>${l}</small></button>`)}</div></div>`)}
      <div class="sticky-bar row between"><button class="btn ghost" data-prev ${page ? '' : 'disabled'}>Sebelumnya</button>
        ${page < pages.length - 1 ? html`<button class="btn primary" data-next>Lanjut ke ${DX(pages[page + 1].dim).happy}</button>` : html`<button class="btn orange" data-submit>Kirim jawaban</button>`}</div></div>`;
  };
  const flush = async () => {
    const body = pending; pending = {};
    if (!Object.keys(body).length) return;
    try { await api.put(`/api/assessment/${a.id}/answers`, { answers: body }); const s = $('[data-saved]', view); if (s) s.textContent = `${Object.keys(answers).length}/${total} terjawab · tersimpan ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`; }
    catch (ex) { Object.assign(pending, body); toast('Gagal menyimpan draf: ' + ex.message, 'error'); }
  };
  on(view, 'click', '.likert button', (ev, b) => {
    const card = b.closest('[data-item]'); const id = Number(card.dataset.item); const v = Number(b.dataset.v);
    answers[id] = v; pending[id] = v;
    $$('button', card).forEach((x) => { const on_ = Number(x.dataset.v) === v; x.setAttribute('aria-pressed', on_); x.setAttribute('aria-checked', on_); });
    card.classList.add('answered');
    const done = Object.keys(answers).length;
    $('.progress > i', view).style.width = `${(done / total) * 100}%`;
    clearTimeout(saveTimer); saveTimer = setTimeout(flush, 500);
    const next = card.nextElementSibling; if (next?.classList.contains('q-card') && !answers[next.dataset.item]) setTimeout(() => next.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
  });
  const go = async (k) => { await flush(); page = k; draw(); window.scrollTo(0, 0); };
  on(view, 'click', '[data-go]', (e, b) => go(Number(b.dataset.go)));
  // Pegawai boleh menunda assessment awal; pilar akan ditandai "Belum diisi" di Beranda. Jawaban yang sudah ada tersimpan sebagai draf.
  on(view, 'click', '[data-skip]', async () => { await flush(); try { sessionStorage.setItem('wb-skip-entrance', String(state.me.user.id)); } catch { /* */ } location.hash = '#/home'; });
  on(view, 'click', '[data-prev]', () => go(page - 1));
  on(view, 'click', '[data-next]', () => {
    const miss = pages[page].items.filter((i) => !answers[i.id]);
    if (miss.length) { toast(`Masih ada ${miss.length} pertanyaan di bagian ini yang belum dijawab.`, 'error'); $(`[data-item="${miss[0].id}"]`, view).scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    go(page + 1);
  });
  on(view, 'click', '[data-submit]', async () => {
    const miss = a.items.filter((i) => !answers[i.id]);
    if (miss.length) { toast(`Masih ada ${miss.length} pertanyaan yang belum dijawab.`, 'error'); page = pages.findIndex((p) => p.items.some((i) => !answers[i.id])); draw(); return; }
    if (!(await confirmBox('Kirim jawaban sekarang? Setelah dikirim, jawaban terkunci dan tidak dapat diubah agar riwayat wellbeing-mu tercatat apa adanya.', { ok: 'Kirim' }))) return;
    await flush();
    try {
      const r = await api.post(`/api/assessment/${a.id}/submit`);
      await refreshMe();
      location.hash = r.tier ? `#/support/${r.referralId}?result=${r.id}` : `#/result/${r.id}`;
    } catch (ex) { toast(ex.message, 'error'); }
  });
  draw();
}

const scheduleInfo = () => html`<details class="mt"><summary class="small bold" style="cursor:pointer">Kenapa diisi setiap akhir triwulan?</summary>
  <p class="small muted mt">Cek rutin setiap Maret, Juni, September, dan Desember membantumu melihat perkembangan dan menyesuaikan program lebih cepat. Hasilmu rahasia dan tidak dipakai untuk penilaian kinerja.</p></details>`;

const ring = (score, color) => html`<div class="score-ring" style="--v:${score};--c:${color}"><span>${Math.round(score)}</span></div>`;
const trendTxt = (c) => (c ? html`<span class="trend ${c.trend}">${c.trend === 'naik' ? '▲ naik' : c.trend === 'turun' ? '▼ turun' : '● tetap'} ${c.diff > 0 ? '+' : ''}${fmtNum(c.diff, 1)}</span>` : '');

export async function result(view, params) {
  const r = await api.get(`/api/results/${params.id}`);
  const ordered = DIMS.filter((d) => r.dims[d]);
  const up = r.compare ? Object.entries(r.compare).filter(([, c]) => c.trend === 'naik').map(([d]) => d) : [];
  const pendingSupport = r.referral && r.referral.tier === 1 && r.referral.status === 'MENUNGGU_PERSETUJUAN';
  view.innerHTML = html`<div class="stack">
    <div class="hero"><div class="row gap" style="position:relative;z-index:1">
      <div class="score-ring" style="--v:${r.overall};--c:#fff;background:conic-gradient(#fff calc(${r.overall}*1%), rgba(255,255,255,.25) 0)"><span style="color:var(--bri-700)">${Math.round(r.overall)}</span></div>
      <div style="flex:1;min-width:220px"><p class="small mb0" style="opacity:.85">${r.instrument} · Periode ${r.periodLabel} · ${fmtDateTime(r.at)}</p>
        <h1 class="mb0">Hasil wellbeing-mu</h1><p class="mb0" style="opacity:.92">Setiap hasil adalah titik awal, bukan penilaian. Yuk lihat aspek yang bisa kamu rawat lebih lanjut.</p></div>
      <a class="btn orange" href="#/home">${icon('sparkle', 18)} Lihat program untukmu</a></div></div>
    ${up.length ? html`<div class="alert ok">🎉<div><b>${up.map((d) => DIM[d].label).join(', ')} kamu meningkat</b> dibanding periode ${r.prevPeriodLabel}. Kerja bagus — pertahankan ya!</div></div>` : ''}
    ${pendingSupport ? html`<div class="alert warn">${icon('heart')}<div>Kami ingin memastikan kamu mendapat dukungan yang tepat. <a href="#/support/${r.referral.id}"><b>Lihat pilihan dukungan</b></a></div></div>` : ''}
    <div class="grid g-main">
      <div class="grid g2">${ordered.map((d) => html`<a class="dim-card dim-link" href="#/result/${r.id}/${d}" style="background:${DIM[d].soft}" aria-label="Lihat rincian ${DIM[d].happy}">
        ${ring(r.dims[d].score, DIM[d].color)}
        <div style="min-width:0"><div class="row"><h3 class="mb0" style="color:${DIM[d].color}">${DIM[d].happy}</h3>${catBadge(r.dims[d].category)}</div>
          <p class="small mb0 mt" style="margin-top:6px">${SUPPORTIVE[d][r.dims[d].category]}</p>${r.compare ? html`<div class="xs mt" style="margin-top:6px">vs ${r.prevPeriodLabel}: ${trendTxt(r.compare[d])}</div>` : ''}${dimFacets((r.facets || []).filter((f) => f.pillar === d))}<span class="cond-more" style="color:${DIM[d].color}">Lihat rincian indikator ›</span></div></a>`)}</div>
      <div class="card"><h3>Peta keseimbangan</h3><div class="chart-box"><canvas id="radar" aria-label="Grafik radar skor per dimensi"></canvas></div>
        <p class="xs muted mb0">Skor 0–100 · Baik ≥ ${fmtNum(r.cutoffs.baik, 1)} · Perlu Penguatan ${fmtNum(r.cutoffs.penguatan, 1)}–${fmtNum(r.cutoffs.baik - 0.1, 1)} · Perlu Dukungan &lt; ${fmtNum(r.cutoffs.penguatan, 1)}</p></div>
    </div>
    ${ctxCard((r.facets || []).filter((f) => f.pillar === 'CONTEXT'))}
    <div class="card"><div class="row gap nowrap">${icon('lock', 28)}<p class="small mb0"><b>Hasil ini hanya bisa dilihat olehmu.</b> Atasan, pimpinan unit, dan CTR hanya melihat data agregat (minimal 5 orang) tanpa identitas. Data wellbeing tidak digunakan untuk penilaian kinerja.</p></div></div>
    <div class="row gap"><a class="btn primary" href="#/home">Lihat program untukmu</a><a class="btn" href="#/my-report">${icon('file', 16)} Buka laporan pribadi</a><a class="btn ghost" href="#/history">Riwayat hasil</a><a class="btn ghost" href="#/explore">Jelajahi semua program</a></div>
  </div>`;
  chart($('#radar', view), { type: 'radar', data: { labels: ordered.map((d) => DIM[d].label), datasets: [{ label: 'Skor', data: ordered.map((d) => r.dims[d].score), backgroundColor: 'rgba(48,127,226,.2)', borderColor: '#0857C3', pointBackgroundColor: ordered.map((d) => DIM[d].color), pointRadius: 5 }] },
    options: { plugins: { legend: { display: false } }, scales: { r: { min: 0, max: 100, ticks: { stepSize: 25, backdropColor: 'transparent' }, pointLabels: { font: { weight: 700, size: 13 } } } } } });
}

// Subdimensi (instrumen hasil piloting): rincian di dalam pilar + konteks kerja (tidak masuk skor pilar).
const FCOL = { BAIK: '#1E8E5A', PENGUATAN: '#E9A93A', DUKUNGAN: '#C93C3C' };
const CTX_NOTE = { WDD: 'Makin tinggi, beban kerja makin terkelola.' };
function facetRow(f) {
  return html`<div class="fct"><div class="row between nowrap"><span class="small"><b>${f.label}</b></span><b>${Math.round(f.score)}</b></div>
    <div class="progress" style="margin:4px 0 2px"><i style="width:${Math.max(3, f.score)}%;background:${FCOL[f.category]}"></i></div>${CTX_NOTE[f.code] ? html`<div class="xs muted">${CTX_NOTE[f.code]}</div>` : ''}</div>`;
}
// Rincian aspek ditampilkan di dalam kartu aspeknya (bukan kartu terpisah).
function dimFacets(fs) {
  if (fs.length < 2) return '';
  return html`<div class="dim-facets"><div class="xs muted bold">Rincian</div>${fs.map((f) => html`<div class="dim-facet"><span>${f.label}</span><b>${Math.round(f.score)}</b><div class="progress"><i style="width:${Math.max(3, f.score)}%;background:${FCOL[f.category]}"></i></div></div>`)}</div>`;
}
function ctxCard(ctx) {
  if (!ctx.length) return '';
  return html`<section class="card"><div class="row gap nowrap">${icon('briefcase', 22)}<div class="grow"><h3 class="mb0">Konteks kerjamu</h3><p class="xs muted mb0">Tidak memengaruhi skor aspek.</p></div></div>
    <div class="grid g2 mt">${ctx.map(facetRow)}</div></section>`;
}

export async function history(view) {
  const list = await api.get('/api/results');
  const me = state.me;
  if (!list.length) { view.innerHTML = html`<div class="card">${empty('Belum ada hasil assessment.')}<div class="center"><a class="btn primary" href="#/assessment">Isi assessment</a></div></div>`; return; }
  const asc = [...list].reverse();
  const mood = await api.get('/api/mood?days=60');
  view.innerHTML = html`<div class="stack">
    <div class="card myrep-cta"><div class="row gap nowrap">${icon('file', 28)}<div class="grow"><b>Laporan Wellbeing Pribadi</b><p class="small muted mb0">Ringkasan 4 aspek, makna hasilmu, saran, program & kegiatan BRI yang cocok, serta rencana 30 hari — siap diunduh (PDF).</p></div><a class="btn primary" href="#/my-report">${icon('download', 16)} Lihat & unduh</a></div></div>
    <div class="card"><div class="card-head"><h3>Perkembangan per dimensi</h3>
      <a class="btn sm ${me.eligibility.allowed ? 'primary' : 'ghost'}" href="#/assessment">${me.eligibility.allowed ? 'Isi assessment' : 'Jadwal berikutnya: ' + me.period.next.label}</a></div>
      <div class="chart-box"><canvas id="trend"></canvas></div></div>
    <div class="grid g2">
      <div class="card"><h3>Riwayat hasil</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Periode</th>${DIMS.map((d) => html`<th class="num">${DIM[d].label}</th>`)}<th></th></tr></thead><tbody>
        ${list.map((r) => html`<tr><td><b>${r.periodLabel}</b><div class="xs muted">${fmtDate(r.at)}${r.voluntary ? ' · sukarela' : ''}</div></td>
          ${DIMS.map((d) => html`<td class="num">${r.dims[d] ? html`${Math.round(r.dims[d].score)}<div>${catBadge(r.dims[d].category)}</div>` : '-'}</td>`)}<td><a href="#/result/${r.id}">Detail</a></td></tr>`)}</tbody></table></div></div>
      <div class="card"><h3>Mood 60 hari terakhir</h3><div class="chart-box sm"><canvas id="mood"></canvas></div><p class="xs muted mb0">Mood check-in dipakai untuk memantau tren dan tidak mengubah kategori hasil assessment (BR-19).</p></div>
    </div></div>`;
  chart($('#trend', view), { type: 'line', data: { labels: asc.map((r) => r.periodLabel), datasets: DIMS.map((d) => ({ label: DIM[d].label, data: asc.map((r) => r.dims[d]?.score ?? null), borderColor: DIM[d].color, backgroundColor: DIM[d].color, tension: 0.3, spanGaps: true })) },
    options: { scales: { y: { min: 0, max: 100 } }, plugins: { legend: { position: 'bottom' } } } });
  const map = { CERAH: 5, BERAWAN: 4, BERANGIN: 3, HUJAN: 2, BADAI: 1 };
  chart($('#mood', view), { type: 'line', data: { labels: mood.map((m) => m.date.slice(5)), datasets: [{ data: mood.map((m) => map[m.mood]), borderColor: '#71C5E8', backgroundColor: 'rgba(113,197,232,.25)', fill: true, tension: 0.35 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { min: 1, max: 5, ticks: { stepSize: 1, callback: (v) => ['', 'Badai', 'Hujan', 'Berangin', 'Berawan', 'Cerah'][v] } } } } });
}

export async function support(view, params, query) {
  const r = await api.get(`/api/support/${params.id}`);
  const resultLink = query.result ? `#/result/${query.result}` : '#/result/latest';
  if (r.tier === 2) {
    view.innerHTML = html`<div class="stack" style="max-width:820px">
      <div class="card" style="border:2px solid var(--soul)"><div class="row gap nowrap">${mascot('SOUL', 72)}<div><h2>Terima kasih sudah jujur dengan perasaanmu 💙</h2>
        <p class="mb0">Beberapa jawabanmu menunjukkan bahwa kamu mungkin sedang melalui masa yang sangat berat. Kamu tidak sendirian, dan bantuan tersedia kapan pun kamu butuh.</p></div></div></div>
      <div class="card" style="background:var(--low-bg)"><h3>📞 Kontak darurat 24 jam</h3><p class="lead bold mb0">${r.emergency}</p></div>
      ${r.status === 'MENUNGGU_KONTAK' || r.status === 'DIHUBUNGI' ? html`<div class="alert">${icon('phone')}<div>Sesuai persetujuanmu di informed consent, konselor HSC telah diberi tahu dan akan menghubungimu dalam <b>1×${r.slaHours} jam</b>. HSC hanya menerima nama, kontak, dan status risiko — <b>tanpa rincian jawabanmu</b>. Atasan dan CTR tidak diberi tahu.</div></div>`
        : r.consent_contact ? html`<div class="alert ok">${icon('check')}<div>${r.status === 'PENDAMPINGAN' ? 'Konselor HSC sedang mendampingimu.' : r.status === 'TIDAK_TERJANGKAU' ? 'Konselor HSC sudah mencoba menghubungimu tetapi belum tersambung. Kamu bisa menghubungi kontak di atas atau memilih jadwal sendiri.' : 'Pendampingan dari konselor HSC sudah selesai.'} Kapan pun kamu butuh, Teman Cerita tetap terbuka untukmu.</div></div>`
        : html`<div class="alert">${icon('lock')}<div>Kamu belum menyetujui pemberitahuan ke HSC, sehingga tidak ada pihak yang diberi tahu. Kamu tetap bisa menghubungi kontak di atas atau booking konseling kapan saja.</div></div>`}
      <div class="row gap"><a class="btn primary" href="#/booking/HSC">Booking konseling Teman Cerita</a><a class="btn ghost" href="${resultLink}">Lihat hasil assessment</a></div></div>`;
    return;
  }
  const decided = r.status !== 'MENUNGGU_PERSETUJUAN';
  view.innerHTML = html`<div class="stack" style="max-width:820px">
    <div class="card"><div class="row gap nowrap">${mascot('SOUL', 72)}<div><h2>Kami di sini untukmu 💙</h2>
      <p class="mb0">Hasil aspek Soul-mu menunjukkan kamu mungkin butuh dukungan lebih saat ini. Itu hal yang wajar dan bisa dialami siapa saja. Berikut beberapa pilihan yang bisa kamu ambil — semuanya rahasia.</p></div></div></div>
    <div class="grid g2">
      <a class="card rec" href="#/booking/HSC" style="display:block"><h3>🗣️ Booking konseling HSC</h3><p class="small muted mb0">Teman Cerita — psikolog profesional, online/tatap muka/chat.</p></a>
      <div class="card"><h3>🤝 RHCBP terdekat</h3>${r.rhcbp.length ? r.rhcbp.map((p) => html`<p class="small mb0"><b>${p.name}</b> · ${p.ro_name}<br><span class="muted">${p.email}</span></p>`) : html`<p class="small muted">-</p>`}
        <a class="btn sm mt" href="#/booking/RHCBP">Jadwalkan ngobrol</a></div></div>
    <div class="card" data-ask>${decided ? (r.status === 'DITOLAK'
      ? html`<p class="mb0">Kamu memilih untuk tidak dihubungi. Tidak ada pihak yang diberi tahu. Jika berubah pikiran, kamu bisa mengizinkan kapan saja.</p><button class="btn primary mt" data-yes>Izinkan konselor HSC menghubungi saya</button>`
      : ['SELESAI', 'PENDAMPINGAN', 'TIDAK_TERJANGKAU'].includes(r.status) ? html`<div class="alert ok">${icon('check')}<div>${r.status === 'PENDAMPINGAN' ? 'Konselor HSC sedang mendampingimu.' : r.status === 'SELESAI' ? 'Pendampingan dari konselor HSC sudah selesai.' : 'Konselor HSC sudah mencoba menghubungimu tetapi belum tersambung. Kamu bisa memilih jadwal sendiri lewat Booking konseling.'}</div></div>`
      : html`<div class="alert ok">${icon('check')}<div>Terima kasih. Konselor HSC akan menghubungimu dalam <b>${r.slaDays} hari kerja</b>. HSC hanya menerima nama, kontak, dan status risiko, tanpa rincian jawabanmu.</div></div>`)
      : html`<h3>Bolehkah konselor HSC menghubungi Anda?</h3><p class="small muted">Jika setuju, HSC menerima nama, kontak, dan status risiko (tanpa rincian jawaban) dan akan menghubungimu dalam ${r.slaDays} hari kerja. Jika tidak, tidak ada pihak yang diberi tahu.</p>
        <div class="row gap"><button class="btn primary" data-yes>Ya, boleh hubungi saya</button><button class="btn ghost" data-no>Tidak sekarang</button></div>`}</div>
    <a class="btn ghost" href="${resultLink}">Lanjut ke hasil assessment</a></div>`;
  const respond = async (agree) => { try { await api.post(`/api/support/${r.id}/respond`, { agree }); toast(agree ? 'Terima kasih, HSC akan menghubungimu.' : 'Baik, pilihanmu kami hormati.', 'success'); rerender(); } catch (e) { toast(e.message, 'error'); } };
  on(view, 'click', '[data-yes]', () => respond(true));
  on(view, 'click', '[data-no]', () => respond(false));
}

// Rincian per pilar: indikator mana yang sudah kuat dan mana yang perlu perhatian.
const ANSWER = ['', 'Sangat Tidak Setuju', 'Tidak Setuju', 'Netral', 'Setuju', 'Sangat Setuju'];
const IND_STATUS = { KUAT: ['Kekuatanmu', 'ok'], CUKUP: ['Cukup', 'mid'], PERHATIAN: ['Perlu perhatian', 'low'] };
export async function dimDetail(view, params) {
  const k = String(params.dim).toUpperCase();
  const d = await api.get(`/api/results/${params.id}/dimension/${k}`);
  document.getElementById('page-title').textContent = `Rincian ${DIM[k].happy}`;
  const back = document.querySelector('[data-back]'); if (back) back.href = `#/result/${d.id}`;
  const count = (st) => d.indicators.filter((i) => i.status === st).length;
  const diff = d.prev ? Math.round((d.score - d.prev.score) * 10) / 10 : null;
  view.innerHTML = html`<div class="stack" style="max-width:960px">
    <div class="chips scroll">${DIMS.map((x) => html`<a class="chip" href="#/result/${d.id}/${x}" aria-pressed="${x === k}">${DIM[x].happy}</a>`)}</div>
    <div class="card" style="background:${DIM[k].soft};border:0"><div class="row gap">
      ${mascot(k, 80, 'bounce')}<div style="flex:1;min-width:220px"><p class="small muted mb0">${d.instrument} · ${d.periodLabel}</p><h2 class="mb0" style="color:${DIM[k].color}">${DIM[k].happy}</h2>
        <div class="row" style="margin-top:6px">${catBadge(d.category)}${d.prev ? html`<span class="trend ${diff >= 5 ? 'naik' : diff <= -5 ? 'turun' : 'tetap'}">${diff > 0 ? '▲ +' : diff < 0 ? '▼ ' : '● '}${fmtNum(diff, 1)} vs ${d.prev.periodLabel}</span>` : ''}</div>
        <p class="small mb0" style="margin-top:8px">${SUPPORTIVE[k][d.category]}</p></div>
      <div class="score-ring" style="--v:${d.score};--c:${DIM[k].color};width:96px;height:96px"><span style="width:78px;height:78px;font-size:1.5rem">${Math.round(d.score)}</span></div></div></div>
    ${(d.facets || []).length > 1 ? html`<div class="card"><h3>Rincian ${DIM[k].label}</h3><div class="grid g2">${d.facets.map(facetRow)}</div></div>` : ''}
    <div class="grid g3">${['KUAT', 'CUKUP', 'PERHATIAN'].map((st) => html`<div class="card stat"><div class="v">${count(st)}</div><div class="l"><span class="badge ${IND_STATUS[st][1]}">${IND_STATUS[st][0]}</span></div></div>`)}</div>
    <section class="card"><h3>Indikator ${DIM[k].label}</h3><p class="small muted">Diurutkan dari yang paling perlu perhatian. Skor indikator 0–100 dari jawabanmu.</p>
      <div class="list">${d.indicators.map((i) => html`<div class="ind ind-${i.status.toLowerCase()}">
        <div class="row between nowrap"><b>${i.indicator}</b><span class="badge ${IND_STATUS[i.status][1]}">${IND_STATUS[i.status][0]}</span></div>
        <div class="progress" style="margin:8px 0"><i style="width:${Math.max(4, i.score)}%;background:${i.status === 'KUAT' ? 'var(--ok)' : i.status === 'CUKUP' ? '#F2B34A' : 'var(--low)'}"></i></div>
        <p class="xs muted mb0">“${i.text}” — jawabanmu: <b>${i.answerLabel || ANSWER[i.answer]}</b></p>
        ${i.status !== 'KUAT' && i.tip ? html`<p class="small mb0" style="margin-top:6px">💡 ${i.tip}</p>` : ''}</div>`)}</div></section>
    <section class="card"><div class="card-head"><h3 class="mb0">Program yang bisa membantu</h3><a class="small bold" href="#/pillar/${k}?tab=program">Semua program ${DIM[k].label}</a></div>
      <div class="list">${d.recommendations.map((p) => html`<a class="rec" href="${safeHref(p.action, '#/program/' + p.code)}"><div class="rec-ico" style="background:${DIM[k].soft};color:${DIM[k].color}">${icon('sparkle', 22)}</div><div class="grow"><h4>${p.name}</h4><p class="small muted mb0">${p.description}</p></div>${icon('right', 18)}</a>`)}</div></section>
    <p class="xs muted">${icon('lock', 14)} Rincian ini hanya dapat dilihat olehmu.</p></div>`;
}


// ================= Laporan Wellbeing Pribadi — booklet A4 bergaya BRIVANA =================
// Halaman: sampul · kondisimu · peta 4 aspek · 1 halaman per aspek · apa yang bisa kulakukan · rencana 30 hari · bantuan · penutup.
const CATL = { BAIK: 'Baik', PENGUATAN: 'Perlu Penguatan', DUKUNGAN: 'Perlu Dukungan' };
const CATC = { BAIK: ['#1E8E5A', '#E3F5EC'], PENGUATAN: ['#B7770A', '#FDF2DC'], DUKUNGAN: ['#C93C3C', '#FCE8E8'] };
const HEAD = {
  PHYSIC: { BAIK: 'Tubuhmu sedang dalam kondisi prima', PENGUATAN: 'Energi fisikmu bisa dibuat lebih stabil', DUKUNGAN: 'Tubuhmu memberi sinyal butuh perhatian' },
  SOUL: { BAIK: 'Pikiran & hatimu cukup tenang', PENGUATAN: 'Ada tekanan yang mulai terasa', DUKUNGAN: 'Beban emosionalmu sedang terasa berat' },
  SOCIAL: { BAIK: 'Kamu terhubung & didukung lingkunganmu', PENGUATAN: 'Rasa keterhubunganmu bisa diperkuat', DUKUNGAN: 'Kamu mungkin sedang merasa kurang terhubung' },
  FINANCIAL: { BAIK: 'Keuanganmu tertata dengan sehat', PENGUATAN: 'Beberapa pos keuangan perlu diperkuat', DUKUNGAN: 'Beban keuanganmu sedang cukup berat' },
};
const SELF = {
  PHYSIC: ['Jaga tubuh', 'Tidur 7–8 jam di jam yang sama', 'Bergerak 150 menit / minggu', 'Minum ±8 gelas air', 'Peregangan tiap 1–2 jam duduk'],
  SOUL: ['Jaga pikiran', 'Napas 4-7-8 saat tegang', 'Tulis 3 hal yang disyukuri', 'Batasi pesan kerja di malam hari', 'Bercerita pada orang yang dipercaya'],
  SOCIAL: ['Jaga hubungan', 'Satu obrolan bermakna per minggu', 'Gabung satu komunitas minat', 'Apresiasi rekan secara spesifik', 'Ikut kegiatan sosial/relawan'],
  FINANCIAL: ['Jaga dompet', 'Catat pengeluaran 30 hari', 'Cicilan maksimal 30% penghasilan', 'Dana darurat 3–6× pengeluaran', 'Menabung otomatis di awal bulan'],
};
function overallTag(d) {
  const a = d.aspects.filter((x) => x.assessed);
  if (a.some((x) => x.dimension === 'SOUL' && x.category === 'DUKUNGAN')) return ['Butuh perhatian khusus & dukungan profesional', 'Hasilmu menunjukkan beban emosional yang cukup berat. Kamu tidak harus menghadapinya sendirian — dukungan yang rahasia tersedia untukmu.', '#C93C3C'];
  if (a.some((x) => x.category === 'DUKUNGAN')) return ['Butuh perhatian lebih pada beberapa aspek', 'Ada aspek yang sedang memberi sinyal butuh dukungan. Mulailah dari satu langkah kecil pada aspek prioritasmu.', '#E0701E'];
  if (a.some((x) => x.category === 'PENGUATAN')) return ['Cukup baik, masih ada ruang untuk bertumbuh', 'Fondasimu sudah ada. Beberapa kebiasaan kecil yang konsisten akan membuat kondisimu makin kuat.', '#0A7BD8'];
  return ['Kondisimu sedang prima — pertahankan!', 'Kebiasaan baikmu sudah berjalan. Jaga konsistensinya dan bagikan semangatmu kepada rekan.', '#1E8E5A'];
}
// Kurva tekanan–performa (ilustrasi orisinal): tekanan sedang membantu, berlebihan menurunkan performa.
const stressCurve = () => raw(`<svg viewBox="0 0 320 150" class="bk-curve" aria-hidden="true"><defs><linearGradient id="bkg" x1="0" x2="1"><stop offset="0" stop-color="#7CC8F2"/><stop offset=".5" stop-color="#0A7BD8"/><stop offset="1" stop-color="#F37021"/></linearGradient></defs>
  <path d="M20 128 C 90 128, 110 18, 160 18 S 230 128, 300 128" fill="none" stroke="url(#bkg)" stroke-width="10" stroke-linecap="round"/>
  <line x1="20" y1="136" x2="300" y2="136" stroke="#9AA6BD" stroke-width="1.5"/><text x="20" y="148" font-size="10" fill="#5B6785">tekanan rendah</text><text x="300" y="148" font-size="10" fill="#5B6785" text-anchor="end">tekanan berlebih</text>
  <text x="160" y="10" font-size="10" fill="#00529C" text-anchor="middle" font-weight="700">zona optimal</text><text x="42" y="112" font-size="9.5" fill="#5B6785">bosan, kurang tertantang</text><text x="292" y="104" font-size="9.5" fill="#C93C3C" text-anchor="end">lelah → burnout</text></svg>`);

export async function myReport(view) {
  let d;
  try { d = await api.get('/api/my-report'); } catch (e) { view.innerHTML = html`<div class="card">${empty(e.message, '📄')}<div class="center"><a class="btn primary" href="#/assessment">Isi assessment</a></div></div>`; return; }
  const mood = await api.get('/api/mood?days=30').catch(() => []);
  const first = d.user.name.split(' ')[0];
  const assessed = d.aspects.filter((a) => a.assessed);
  const ordered = d.priority.map((k) => d.aspects.find((a) => a.dimension === k));
  const [tag, tagText, tagColor] = overallTag(d);
  const strongest = [...assessed].sort((a, b) => b.score - a.score)[0];
  const rinc = assessed.flatMap((a) => a.facets || []);
  const facetNote = (f) => html`<div class="bk-fnote"><div class="row between nowrap"><span class="small"><b>${f.label}</b></span><span class="bk-cat" style="color:${CATC[f.category][0]};background:${CATC[f.category][1]}">${CATL[f.category]} · ${Math.round(f.score)}</span></div><div class="bk-fbar"><i style="width:${Math.max(3, f.score)}%;background:${CATC[f.category][0]}"></i></div>${f.note ? html`<p class="small mb0">${f.note}${f.step ? html` <b>Langkah:</b> ${f.step}` : ''}</p>` : ''}</div>`;
  const moodCount = mood.reduce((m, x) => ((m[x.mood] = (m[x.mood] || 0) + 1), m), {});
  const today = new Date(d.generatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  let pageNo = 0;
  const page = (label, body, cls = '') => { pageNo++; return html`<section class="bk-page ${cls}"><header class="bk-top"><div class="row gap nowrap"><img src="${BRAND.icon}" alt="" width="30" height="30"><span class="bk-brand">BRIVANA</span></div><div class="bk-label"><b>LAPORAN WELLBEING PRIBADI</b><span>${label}</span></div></header>
    <div class="bk-body">${body}</div><footer class="bk-foot"><span>Catatan: laporan ini memberi gambaran umum kondisimu saat ini, <b>bukan diagnosis medis/psikologis</b>, dan ditujukan sebagai bahan refleksi pribadi. Rahasia — tidak dipakai untuk penilaian kinerja.</span><span class="bk-no">${pageNo}</span></footer></section>`; };
  const trend = (a) => { if (!a.prev) return 'pertama kali dinilai'; const x = Math.round(a.score - a.prev.score); return x >= 3 ? `▲ naik ${x} poin` : x <= -3 ? `▼ turun ${Math.abs(x)} poin` : '● relatif stabil'; };
  const ring = (a, size = 92) => html`<div class="bk-ring" style="--v:${a.score};--c:${DIM[a.dimension].color};width:${size}px;height:${size}px"><span>${Math.round(a.score)}</span></div>`;

  const pages = [];
  // 1. Sampul
  pageNo++;
  pages.push(html`<section class="bk-page bk-cover"><header class="bk-top"><div class="row gap nowrap"><img src="assets/brivana-mark-white.svg" alt="" height="40"><span class="bk-brand light">BRIVANA</span></div><div class="bk-label light"><b>LAPORAN WELLBEING PRIBADI</b><span>Apa kabar diriku?</span></div></header>
    <div class="bk-cover-art" aria-hidden="true"><span class="bk-blob b1"></span><span class="bk-blob b2"></span>
      <div class="bk-frame"><div class="bk-frame-grid">${DIMS.map((k) => html`<div style="--s:${DIM[k].soft};--c:${DIM[k].color}">${mascot(k, 104)}<b>${DIM[k].happy}</b></div>`)}</div></div></div>
    <div class="bk-cover-text"><h1>Halo,<br>${first}!</h1>
      <p>Terima kasih sudah meluangkan waktu untuk mengisi <b>${d.instrument || 'Wellbeing Assessment'}</b> periode ${d.periodLabel}. Langkah kecil ini adalah bentuk kepedulianmu pada diri sendiri — dan laporan ini disusun untuk menemanimu memahami kondisimu dengan lebih jernih.</p>
      <div class="bk-meta"><span>${d.user.name}</span><span>${d.user.unit || ''}</span><span>${d.user.stage} · ${today}</span></div></div>
    <footer class="bk-foot light"><span>Rahasia · hanya untukmu</span><span class="bk-no">1</span></footer></section>`);

  // 2. Kondisimu saat ini
  pages.push(page('Kondisimu saat ini', html`<div class="bk-two">
      <div><p class="bk-lead">Berdasarkan jawabanmu, inilah gambaran kondisimu saat ini:</p>
        <p>${strongest ? html`Kekuatan utamamu ada di <b>${strongest.label}</b> (skor ${Math.round(strongest.score)}). ` : ''}${ordered[0] ? html`Aspek yang paling layak kamu beri perhatian lebih dulu adalah <b>${ordered[0].label}</b> (${CATL[ordered[0].category].toLowerCase()}).` : ''}</p>
        <p>${tagText}</p>
        ${rinc.length ? html`<p class="small"><b>${rinc.filter((f) => f.category === 'BAIK').length} dari ${rinc.length}</b> rincian aspek sudah Baik${rinc.some((f) => f.category === 'DUKUNGAN') ? html`; <b>${rinc.filter((f) => f.category === 'DUKUNGAN').length}</b> rincian perlu dukungan` : ''}.</p>` : ''}
        ${mood.length ? html`<div class="bk-box"><b class="small">Cuaca hatimu 30 hari terakhir</b><div class="bk-weather">${['CERAH', 'BERAWAN', 'BERANGIN', 'HUJAN', 'BADAI'].filter((k) => moodCount[k]).map((k) => html`<span>${weather(k, 34, false)}<b>${moodCount[k]}×</b></span>`)}</div><span class="xs muted">${mood.length} kali check-in suasana hati</span></div>` : ''}</div>
      <div class="bk-tag" style="--t:${tagColor}"><span class="bk-tag-hole"></span><b>${tag}</b></div></div>
    <div class="bk-dials">${d.aspects.map((a) => (a.assessed ? html`<div class="bk-dial">${ring(a, 112)}<b style="color:${DIM[a.dimension].color}">${a.label}</b><span class="bk-cat" style="color:${CATC[a.category][0]};background:${CATC[a.category][1]}">${CATL[a.category]}</span><span class="xs muted">${trend(a)}</span></div>` : html`<div class="bk-dial">${mascot(a.dimension, 70)}<b>${a.label}</b><span class="xs muted">belum dinilai</span></div>`))}</div>
    <div class="bk-two tight mt"><div class="bk-box"><h4 style="margin-top:0">✦ Yang bisa kamu banggakan</h4>${assessed.flatMap((a) => a.strengths.map((x) => [x, a])).slice(0, 4).map(([x, a]) => html`<div class="bk-li"><span style="background:${DIM[a.dimension].color}"></span>${x} <span class="xs muted">· ${a.label}</span></div>`)}${assessed.every((a) => !a.strengths.length) ? html`<p class="small muted mb0">Kekuatanmu akan tumbuh dari kebiasaan kecil yang konsisten.</p>` : ''}</div>
      <div class="bk-box"><h4 style="margin-top:0">◎ Yang perlu kamu rawat</h4>${ordered.filter((a) => a.assessed).flatMap((a) => a.focus.map((f) => [f.indicator, a])).slice(0, 4).map(([x, a]) => html`<div class="bk-li"><span style="background:${DIM[a.dimension].color}"></span>${x} <span class="xs muted">· ${a.label}</span></div>`)}${assessed.every((a) => !a.focus.length) ? html`<p class="small muted mb0">Tidak ada indikator yang perlu perhatian khusus. Pertahankan!</p>` : ''}</div></div>`));

  // 3. Peta 4 aspek + cara membaca skor
  pages.push(page('Peta 4 aspek wellbeing', html`<h2 class="bk-pill">Skor per aspek</h2>
    <table class="bk-table"><thead><tr><th>Aspek</th><th>Skor</th><th>Kategori</th><th>${d.prevPeriodLabel ? `Dibanding ${d.prevPeriodLabel}` : 'Tren'}</th></tr></thead><tbody>
    ${d.aspects.map((a) => html`<tr><td><span class="row gap nowrap">${mascot(a.dimension, 34)}<b>${a.label}</b></span></td><td class="bk-num">${a.assessed ? Math.round(a.score) : '–'}</td><td>${a.assessed ? html`<span class="bk-cat" style="color:${CATC[a.category][0]};background:${CATC[a.category][1]}">${CATL[a.category]}</span>` : '–'}</td><td class="small">${a.assessed ? trend(a) : '–'}</td></tr>`)}</tbody></table>
    ${d.prevPeriodLabel ? html`<h2 class="bk-pill mt">Perkembanganmu</h2><div class="bk-bars">${assessed.map((a) => html`<div class="bk-bar-g"><div class="bk-bar-pair"><span class="prev" style="height:${a.prev ? a.prev.score : 0}%"><i>${a.prev ? Math.round(a.prev.score) : '–'}</i></span><span class="now" style="height:${a.score}%;background:${DIM[a.dimension].color}"><i>${Math.round(a.score)}</i></span></div><b class="small">${a.label.replace('Happy ', '')}</b></div>`)}</div>
      <div class="row gap center xs muted"><span class="bk-key prev"></span>${d.prevPeriodLabel}<span class="bk-key now"></span>${d.periodLabel}</div>` : ''}
    <h2 class="bk-pill mt">Cara membaca skormu</h2>
    <div class="bk-scale"><span style="flex:${d.cutoffs.penguatan};background:#C93C3C">0–${fmtNum(d.cutoffs.penguatan - 0.1, 1)}</span><span style="flex:${d.cutoffs.baik - d.cutoffs.penguatan};background:#E0A21A">${fmtNum(d.cutoffs.penguatan, 1)}–${fmtNum(d.cutoffs.baik - 0.1, 1)}</span><span style="flex:${101 - d.cutoffs.baik};background:#1E8E5A">${fmtNum(d.cutoffs.baik, 1)}–100</span></div>
    ${[['BAIK', `Skor ≥ ${fmtNum(d.cutoffs.baik, 1)}`, 'Kebiasaan & kondisimu sudah mendukung. Fokus menjaga konsistensi.'], ['PENGUATAN', `Skor ${fmtNum(d.cutoffs.penguatan, 1)}–${fmtNum(d.cutoffs.baik - 0.1, 1)}`, 'Dasarnya sudah ada; beberapa kebiasaan perlu diperkuat agar stabil.'], ['DUKUNGAN', `Skor < ${fmtNum(d.cutoffs.penguatan, 1)}`, 'Aspek ini memberi sinyal butuh perhatian & dukungan lebih — mulai dari langkah kecil, dan jangan ragu mencari bantuan.']]
      .map(([c, r, t]) => html`<div class="bk-rule"><span class="bk-cat" style="color:${CATC[c][0]};background:${CATC[c][1]}">${CATL[c]}</span><b class="small">${r}</b><span class="small">${t}</span></div>`)}
    <p class="small muted mt">Skor 0–100 dihitung dari rata-rata jawabanmu pada setiap aspek (rata-rata rinciannya). Hasil adalah potret saat ini — bukan label permanen — dan bisa berubah seiring kebiasaan yang kamu bangun.</p>`));

  // 3b. Konteks kerja (instrumen triwulan WBA-34): tidak masuk skor aspek
  if ((d.context || []).length) pages.push(page('Konteks kerjamu', html`<h2 class="bk-pill">Konteks kerjamu</h2>
    <p class="small">Gambaran tuntutan dan sumber daya dalam pekerjaanmu. Bagian ini <b>tidak dihitung ke skor aspek</b>, tetapi membantu memahami sumber tekanan & dukungan di pekerjaanmu.</p>
    <div class="bk-fnotes">${d.context.map((f) => html`<div class="bk-box">${facetNote(f)}</div>`)}</div>
    <div class="bk-box mt"><b class="small">Kenapa ini penting?</b><p class="small mb0">Tuntutan kerja yang tinggi tanpa sumber daya yang cukup (kejelasan peran, makna kerja) dapat memicu kelelahan. Bila tuntutan kerjamu terasa berat, membicarakannya dengan atasan atau RHCBP adalah langkah yang tepat — ini sinyal kondisi kerja, bukan kelemahan pribadi.</p></div>`));

  // 4–7. Satu halaman per aspek (urut prioritas)
  ordered.filter((a) => a.assessed).forEach((a, i) => pages.push(page(`${a.label} · prioritas ${i + 1}`, html`<div class="bk-aspect" style="--c:${DIM[a.dimension].color};--s:${DIM[a.dimension].soft}">
    <div class="row gap nowrap"><span class="bk-chip">${a.label.toUpperCase()}</span><span class="bk-cat" style="color:${CATC[a.category][0]};background:${CATC[a.category][1]}">${CATL[a.category]} · ${Math.round(a.score)}</span></div>
    <div class="bk-card"><div class="bk-card-h"><div><b>${HEAD[a.dimension][a.category]}</b><span>${a.tag}</span></div>${mascot(a.dimension, 64)}</div>
      <div class="bk-card-b"><p>${a.makna}</p>
        ${(a.facets || []).length ? html`<h4>Rincian ${a.label}</h4><div class="bk-fnotes">${a.facets.map(facetNote)}</div>` : ''}
        <div class="bk-two tight"><div><h4>✦ Kekuatanmu</h4>${a.strengths.length ? html`<ul>${a.strengths.map((x) => html`<li>${x}</li>`)}</ul>` : html`<p class="small muted">Belum ada indikator yang menonjol — tidak apa-apa, mulai dari satu kebiasaan kecil.</p>`}</div>
          <div><h4>◎ Yang perlu perhatian</h4>${a.focus.length ? html`<ul>${a.focus.map((f) => html`<li><b>${f.indicator}</b>${f.tip ? html`<br><span class="small">${f.tip}</span>` : ''}</li>`)}</ul>` : html`<p class="small muted">Tidak ada indikator yang perlu perhatian khusus. Pertahankan!</p>`}</div></div>
        <h4>Langkah awal yang bisa kamu coba</h4><ul>${[...a.psikologis.slice(0, 2), ...a.kebiasaan.slice(0, 2)].map((x) => html`<li>${x}</li>`)}</ul></div></div>
    ${a.programs.length ? html`<h4 class="mt">Program BRI yang cocok untukmu</h4><div class="bk-progs">${a.programs.map((p) => html`<div class="bk-prog"><b>${p.name}</b><span>${p.description || ''}</span></div>`)}</div>` : ''}
    ${a.events.length ? html`<h4 class="mt">Kegiatan terdekat</h4><ul class="small">${a.events.map((e) => html`<li><b>${e.title}</b> — ${fmtDateTime(e.start_at)}${e.location ? ` · ${e.location}` : ''}</li>`)}</ul>` : ''}</div>`)));

  // 8. Apa yang bisa kulakukan? (self-care + infografis)
  pages.push(page('Apa yang bisa kulakukan?', html`<h2 class="bk-big">WELLBEING SELF-CARE!</h2><p class="center small">Empat kebiasaan sederhana untuk menjaga diri — pilih yang paling mudah kamu mulai.</p>
    <div class="bk-self">${DIMS.map((k) => html`<div class="bk-self-c" style="--c:${DIM[k].color};--s:${DIM[k].soft}"><div class="row gap nowrap">${mascot(k, 44)}<b>${SELF[k][0]}</b></div><ul>${SELF[k].slice(1).map((x) => html`<li>${x}</li>`)}</ul></div>`)}</div>
    <div class="bk-card mt"><div class="bk-card-h"><div><b>Kenali tekananmu</b><span>Tekanan tidak selalu buruk — yang penting tetap di zona optimal</span></div></div>
      <div class="bk-card-b bk-two"><div>${stressCurve()}</div><div class="small"><p class="mb0"><b>Tanda mulai berlebihan:</b> sulit tidur, mudah tersinggung, sulit fokus, sering pusing atau tegang.</p>
        <p class="mt mb0"><b>Napas 4-7-8:</b> tarik napas 4 detik → tahan 7 detik → embuskan perlahan 8 detik. Ulangi 4 kali.</p></div></div></div>`));

  // 9. Rencana 30 hari
  pages.push(page('Rencana 30 hari ke depan', html`<h2 class="bk-pill">Langkah kecilku bulan ini</h2><p class="small">Disusun dari aspek prioritasmu. Tandai setiap langkah yang sudah kamu jalani.</p>
    <div class="bk-plan">${d.plan.map((p, i) => html`<div class="bk-step"><span class="bk-step-no">${i + 1}</span><div><span class="xs bold" style="color:#F37021">${p.week.toUpperCase()}</span><b>${p.title}</b><p class="small mb0">${p.todo}</p></div><span class="bk-check">☐</span></div>`)}</div>
    <div class="bk-box mt"><b class="small">Tips agar rencana berjalan</b><ul class="small mb0"><li>Mulai dari langkah terkecil yang paling mungkin kamu lakukan hari ini.</li><li>Tempelkan pengingat di kalender atau ajak satu rekan sebagai partner.</li><li>Lakukan pulse check suasana hati di BRIVANA untuk melihat perubahanmu.</li><li>Isi ulang assessment pada periode berikutnya untuk melihat kemajuan.</li></ul></div>`));

  // 10. Ke mana aku bisa mencari bantuan?
  pages.push(page('Ke mana aku bisa mencari bantuan?', html`<p class="small">Bila keluhan terus berlanjut atau terasa makin berat, dukungan profesional tersedia untukmu — <b>gratis, rahasia</b>, dan <b>tidak memengaruhi penilaian kinerja</b>.</p>
    ${d.needSupport ? html`<div class="bk-alert">Beberapa aspek berada pada kategori <b>Perlu Dukungan</b>. Menghubungi layanan di bawah ini adalah langkah yang tepat.</div>` : ''}
    <div class="bk-help">${[['Teman Cerita — Psikolog HSC', 'Ruang aman bercerita tentang stres, emosi, atau masalah pribadi. Online maupun tatap muka.', 'SOUL', 'Aplikasi BRIVANA › Happy Soul › Konseling HSC'],
      ['Certified Financial Planner', 'Konsultasi rahasia menata utang, dana darurat, dan rencana keuangan.', 'FINANCIAL', 'Aplikasi BRIVANA › Happy Financial › Konsultasi CFP'],
      ['Dokter BRIMEDIKA', 'Konsultasi keluhan kesehatan & tindak lanjut hasil MCU.', 'PHYSIC', 'Aplikasi BRIVANA › Happy Physic › Konsultasi Kesehatan'],
      ['Ngobrol dengan RHCBP', 'Diskusi situasi kerja, beban kerja, dan relasi di tempat kerja.', 'SOCIAL', 'Aplikasi BRIVANA › Happy Soul › Ngobrol dengan RHCBP']]
      .map(([t, x, k, path]) => html`<div class="bk-help-c" style="--c:${DIM[k].color};--s:${DIM[k].soft}">${mascot(k, 52)}<div><b>${t}</b><p class="small mb0">${x}</p><span class="xs">${path}</span></div></div>`)}</div>
    <div class="bk-sos"><b>Kontak darurat 24 jam</b><p class="mb0">${d.support.emergency}</p><span class="xs">Hubungi segera bila muncul pikiran untuk menyakiti diri sendiri atau kamu merasa tidak aman.</span></div>`));

  // 11. Penutup
  pageNo++;
  pages.push(html`<section class="bk-page bk-close"><header class="bk-top"><div class="row gap nowrap"><img src="assets/brivana-mark-white.svg" alt="" height="36"><span class="bk-brand light">BRIVANA</span></div><span></span></header>
    <div class="bk-close-in"><p class="bk-close-top">Sekali lagi, <b>terima kasih atas keberanian dan kepedulianmu</b> terhadap diri sendiri. Semoga langkah kecil ini membawamu lebih dekat pada versi dirimu yang lebih sehat dan bahagia.</p>
      <div class="bk-quote">“Setiap langkah kecil yang kamu ambil hari ini adalah investasi untuk dirimu esok hari.”</div>
      <div class="bk-close-m">${DIMS.map((k) => html`<span style="background:${DIM[k].soft}">${mascot(k, 84)}</span>`)}</div>
      <p class="bk-close-bottom">Kamu tidak berjalan sendirian — Insan BRILiAN saling menjaga. <b>Your Journey to Better Living.</b></p></div>
    <footer class="bk-foot light"><span>${BRAND.name} · ${today}</span><span class="bk-no">${pageNo}</span></footer></section>`);

  view.innerHTML = html`<style>@media print { @page { size: A4; margin: 0; } }</style>
    <div class="no-print row gap mb wrap"><button class="btn primary" data-print>${icon('download', 16)} Unduh PDF</button><a class="btn ghost" href="#/history">Kembali</a>
      <span class="small muted">Pilih "Simpan sebagai PDF" pada dialog cetak (ukuran A4, aktifkan "Grafik latar"). Laporan ini hanya untukmu.</span></div>
    <div class="bk-book">${pages}</div>`;
  on(view, 'click', '[data-print]', () => window.print());
}
