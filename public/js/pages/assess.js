// Assessment (Likert 1-5, autosave draf), halaman hasil (BR-01/02/16), riwayat, dan layar dukungan (BR-07/08).
import { api, html, safeHref, state, $, $$, on, toast, confirmBox, chart, DIM, DIMS, CAT, catBadge, fmtDate, fmtDateTime, empty, BRAND, wordmark } from '../core.js';
import { icon, mascot } from '../art.js';
import { refreshMe, rerender } from '../app.js';

const LIKERT = [[1, 'Sangat Tidak Setuju'], [2, 'Tidak Setuju'], [3, 'Netral'], [4, 'Setuju'], [5, 'Sangat Setuju']];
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
  const pages = DIMS.map((d) => ({ dim: d, items: a.items.filter((i) => i.dimension === d) })).filter((p) => p.items.length);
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
        <div class="chips mt">${pages.map((x, k) => html`<button class="chip" aria-pressed="${k === page}" data-go="${k}">${DIM[x.dim].happy} ${x.items.every((i) => answers[i.id]) ? '✓' : ''}</button>`)}</div></div>
      <div class="row gap nowrap mb">${mascot(p.dim, 56)}<div><h2 class="mb0" style="color:${DIM[p.dim].color}">${DIM[p.dim].happy}</h2><p class="muted small mb0">Pilih jawaban yang paling sesuai dengan kondisimu dalam sebulan terakhir. Tidak ada jawaban benar atau salah.</p></div></div>
      ${p.items.map((it) => html`<div class="q-card ${answers[it.id] ? 'answered' : ''}" data-item="${it.id}">
        <div class="q-num">PERTANYAAN ${a.items.indexOf(it) + 1} DARI ${total}</div><p class="lead mb0" id="q${it.id}">${it.text}</p>
        <div class="likert" role="radiogroup" aria-labelledby="q${it.id}">${LIKERT.map(([v, l]) => html`<button type="button" role="radio" aria-checked="${answers[it.id] === v}" aria-pressed="${answers[it.id] === v}" data-v="${v}"><b>${v}</b><small>${l}</small></button>`)}</div></div>`)}
      <div class="sticky-bar row between"><button class="btn ghost" data-prev ${page ? '' : 'disabled'}>Sebelumnya</button>
        ${page < pages.length - 1 ? html`<button class="btn primary" data-next>Lanjut ke ${DIM[pages[page + 1].dim].happy}</button>` : html`<button class="btn orange" data-submit>Kirim jawaban</button>`}</div></div>`;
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

const scheduleInfo = () => html`<details class="mt"><summary class="small bold" style="cursor:pointer">Kenapa dijadwalkan Mei & Oktober?</summary>
  <p class="small muted mt">Perubahan kebiasaan butuh waktu sekitar 2–6 bulan untuk benar-benar terbentuk (Lally dkk., 2010; Prochaska & Velicer, 1997). Karena itu, kami mengajakmu mengecek kondisi wellbeing setiap ±6 bulan, supaya perkembanganmu terlihat nyata (CDC, t.t.). Mei dan Oktober juga sengaja dipilih di luar masa tutup buku, Ramadan dan Lebaran, serta pencairan bonus. Di periode-periode itu kondisi biasanya sedang "tidak biasa", jadi hasilnya kurang menggambarkan keseharianmu.</p></details>`;

const ring = (score, color) => html`<div class="score-ring" style="--v:${score};--c:${color}"><span>${Math.round(score)}</span></div>`;
const trendTxt = (c) => (c ? html`<span class="trend ${c.trend}">${c.trend === 'naik' ? '▲ naik' : c.trend === 'turun' ? '▼ turun' : '● tetap'} ${c.diff > 0 ? '+' : ''}${c.diff}</span>` : '');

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
          <p class="small mb0 mt" style="margin-top:6px">${SUPPORTIVE[d][r.dims[d].category]}</p>${r.compare ? html`<div class="xs mt" style="margin-top:6px">vs ${r.prevPeriodLabel}: ${trendTxt(r.compare[d])}</div>` : ''}<span class="cond-more" style="color:${DIM[d].color}">Lihat rincian indikator ›</span></div></a>`)}</div>
      <div class="card"><h3>Peta keseimbangan</h3><div class="chart-box"><canvas id="radar" aria-label="Grafik radar skor per dimensi"></canvas></div>
        <p class="xs muted mb0">Skor 0–100 · Baik ≥ ${r.cutoffs.baik} · Perlu Penguatan ${r.cutoffs.penguatan}–${r.cutoffs.baik - 0.1} · Perlu Dukungan &lt; ${r.cutoffs.penguatan}</p></div>
    </div>
    <div class="card"><div class="row gap nowrap">${icon('lock', 28)}<p class="small mb0"><b>Hasil ini hanya bisa dilihat olehmu.</b> Atasan, pimpinan unit, dan CTR hanya melihat data agregat (minimal 5 orang) tanpa identitas. Data wellbeing tidak digunakan untuk penilaian kinerja.</p></div></div>
    <div class="row gap"><a class="btn primary" href="#/home">Lihat program untukmu</a><a class="btn" href="#/my-report">${icon('download', 16)} Unduh laporan pribadi</a><a class="btn ghost" href="#/history">Riwayat hasil</a><a class="btn ghost" href="#/explore">Jelajahi semua program</a></div>
  </div>`;
  chart($('#radar', view), { type: 'radar', data: { labels: ordered.map((d) => DIM[d].label), datasets: [{ label: 'Skor', data: ordered.map((d) => r.dims[d].score), backgroundColor: 'rgba(48,127,226,.2)', borderColor: '#0857C3', pointBackgroundColor: ordered.map((d) => DIM[d].color), pointRadius: 5 }] },
    options: { plugins: { legend: { display: false } }, scales: { r: { min: 0, max: 100, ticks: { stepSize: 25, backdropColor: 'transparent' }, pointLabels: { font: { weight: 700, size: 13 } } } } } });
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
    <div class="chips">${DIMS.map((x) => html`<a class="chip" href="#/result/${d.id}/${x}" aria-pressed="${x === k}">${DIM[x].happy}</a>`)}</div>
    <div class="card" style="background:${DIM[k].soft};border:0"><div class="row gap">
      ${mascot(k, 80, 'bounce')}<div style="flex:1;min-width:220px"><p class="small muted mb0">${d.instrument} · ${d.periodLabel}</p><h2 class="mb0" style="color:${DIM[k].color}">${DIM[k].happy}</h2>
        <div class="row" style="margin-top:6px">${catBadge(d.category)}${d.prev ? html`<span class="trend ${diff >= 5 ? 'naik' : diff <= -5 ? 'turun' : 'tetap'}">${diff > 0 ? '▲ +' : diff < 0 ? '▼ ' : '● '}${diff} vs ${d.prev.periodLabel}</span>` : ''}</div>
        <p class="small mb0" style="margin-top:8px">${SUPPORTIVE[k][d.category]}</p></div>
      <div class="score-ring" style="--v:${d.score};--c:${DIM[k].color};width:96px;height:96px"><span style="width:78px;height:78px;font-size:1.5rem">${Math.round(d.score)}</span></div></div></div>
    <div class="grid g3">${['KUAT', 'CUKUP', 'PERHATIAN'].map((st) => html`<div class="card stat"><div class="v">${count(st)}</div><div class="l"><span class="badge ${IND_STATUS[st][1]}">${IND_STATUS[st][0]}</span></div></div>`)}</div>
    <section class="card"><h3>Indikator ${DIM[k].label}</h3><p class="small muted">Diurutkan dari yang paling perlu perhatian. Skor indikator 0–100 dari jawabanmu.</p>
      <div class="list">${d.indicators.map((i) => html`<div class="ind ind-${i.status.toLowerCase()}">
        <div class="row between nowrap"><b>${i.indicator}</b><span class="badge ${IND_STATUS[i.status][1]}">${IND_STATUS[i.status][0]}</span></div>
        <div class="progress" style="margin:8px 0"><i style="width:${Math.max(4, i.score)}%;background:${i.status === 'KUAT' ? 'var(--ok)' : i.status === 'CUKUP' ? '#F2B34A' : 'var(--low)'}"></i></div>
        <p class="xs muted mb0">“${i.text}” — jawabanmu: <b>${ANSWER[i.answer]}</b></p>
        ${i.status !== 'KUAT' && i.tip ? html`<p class="small mb0" style="margin-top:6px">💡 ${i.tip}</p>` : ''}</div>`)}</div></section>
    <section class="card"><div class="card-head"><h3 class="mb0">Program yang bisa membantu</h3><a class="small bold" href="#/pillar/${k}?tab=program">Semua program ${DIM[k].label}</a></div>
      <div class="list">${d.recommendations.map((p) => html`<a class="rec" href="${safeHref(p.action, '#/program/' + p.code)}"><div class="rec-ico" style="background:${DIM[k].soft};color:${DIM[k].color}">${icon('sparkle', 22)}</div><div class="grow"><h4>${p.name}</h4><p class="small muted mb0">${p.description}</p></div>${icon('right', 18)}</a>`)}</div></section>
    <p class="xs muted">${icon('lock', 14)} Rincian ini hanya dapat dilihat olehmu.</p></div>`;
}


// ================= Laporan Wellbeing Pribadi (siap unduh PDF) =================
const CATL = { BAIK: 'Baik', PENGUATAN: 'Perlu Penguatan', DUKUNGAN: 'Perlu Dukungan' };
const CATC = { BAIK: ['#1E8E5A', '#E3F5EC'], PENGUATAN: ['#B7770A', '#FDF2DC'], DUKUNGAN: ['#C93C3C', '#FCE8E8'] };
export async function myReport(view) {
  let d;
  try { d = await api.get('/api/my-report'); } catch (e) { view.innerHTML = html`<div class="card">${empty(e.message, '📄')}<div class="center"><a class="btn primary" href="#/assessment">Isi assessment</a></div></div>`; return; }
  const trend = (a) => { if (!a.prev) return ''; const diff = Math.round(a.score - a.prev.score); return diff >= 3 ? html`<span class="mr-trend up">▲ ${diff} poin</span>` : diff <= -3 ? html`<span class="mr-trend down">▼ ${Math.abs(diff)} poin</span>` : html`<span class="mr-trend">● stabil</span>`; };
  const assessed = d.aspects.filter((a) => a.assessed);
  const strongest = [...assessed].sort((a, b) => b.score - a.score)[0];
  const focusFirst = assessed.find((a) => a.dimension === d.priority[0]);
  view.innerHTML = html`<div class="no-print row gap mb"><button class="btn primary" data-print>${icon('download', 16)} Unduh PDF</button><a class="btn ghost" href="#/history">Kembali</a>
      <span class="small muted">Pilih "Simpan sebagai PDF" pada dialog cetak. Laporan ini hanya untukmu.</span></div>
    <article class="report myrep">
      <header class="rpt-head"><div class="row gap nowrap"><img src="${BRAND.icon}" alt="" width="46" height="46"><div>${wordmark()}<div class="xs muted">${BRAND.tagline}</div></div></div>
        <div style="text-align:right"><div class="xs muted">RAHASIA · HANYA UNTUK ${d.user.name.toUpperCase()}</div><div class="xs muted">Dibuat ${fmtDateTime(d.generatedAt)}</div></div></header>
      <h1>Laporan Wellbeing Pribadi</h1>
      <p class="muted">${d.user.name} · ${d.user.position || ''}${d.user.unit ? ` · ${d.user.unit}` : ''} · ${d.user.stage}<br>Hasil ${d.instrument} periode ${d.periodLabel}${d.prevPeriodLabel ? ` (dibandingkan ${d.prevPeriodLabel})` : ''}</p>

      <h2>1. Gambaran umum kondisimu</h2>
      <div class="mr-grid">${d.aspects.map((a) => a.assessed ? html`<div class="mr-card" style="--c:${DIM[a.dimension].color};--s:${DIM[a.dimension].soft}">
          <div class="row between"><b>${a.label}</b>${trend(a)}</div><div class="mr-score">${Math.round(a.score)}<small>/100</small></div>
          <div class="mr-bar"><span style="width:${Math.max(3, a.score)}%"></span></div><span class="mr-cat" style="color:${CATC[a.category][0]};background:${CATC[a.category][1]}">${CATL[a.category]}</span></div>`
        : html`<div class="mr-card"><b>${a.label}</b><p class="small muted">Belum dinilai pada periode ini.</p></div>`)}</div>
      <p>${strongest ? html`Kekuatan utamamu saat ini ada di <b>${strongest.label}</b>. ` : ''}${focusFirst ? html`Aspek yang paling layak kamu beri perhatian lebih dulu adalah <b>${focusFirst.label}</b> (${CATL[focusFirst.category].toLowerCase()}). ` : ''}Hasil ini adalah potret saat ini — bukan label permanen dan bukan diagnosis. Dengan langkah kecil yang konsisten, setiap aspek bisa bergerak ke arah yang lebih baik.</p>

      <h2>2. Rincian per aspek & saran untukmu</h2>
      ${d.priority.map((k) => d.aspects.find((a) => a.dimension === k)).map((a, i) => html`<section class="mr-aspect" style="--c:${DIM[a.dimension].color};--s:${DIM[a.dimension].soft}">
        <div class="mr-ah"><span class="mr-rank">${i + 1}</span><div class="grow"><h3 class="mb0">${a.label}</h3><div class="xs muted">${a.tag}</div></div><span class="mr-cat" style="color:${CATC[a.category][0]};background:${CATC[a.category][1]}">${CATL[a.category]} · ${Math.round(a.score)}</span></div>
        <p><b>Apa artinya:</b> ${a.makna}</p>
        <div class="mr-two">
          <div><h4>Kekuatanmu</h4>${a.strengths.length ? html`<ul>${a.strengths.map((x) => html`<li>${x}</li>`)}</ul>` : html`<p class="small muted">Belum ada indikator yang menonjol — tidak apa-apa, mulai dari satu kebiasaan kecil.</p>`}</div>
          <div><h4>Yang perlu perhatian</h4>${a.focus.length ? html`<ul>${a.focus.map((f) => html`<li><b>${f.indicator}</b>${f.tip ? html` — ${f.tip}` : ''}</li>`)}</ul>` : html`<p class="small muted">Tidak ada indikator yang perlu perhatian khusus. Pertahankan!</p>`}</div></div>
        <div class="mr-two">
          <div><h4>🧠 Saran psikologis</h4><ul>${a.psikologis.map((x) => html`<li>${x}</li>`)}</ul></div>
          <div><h4>🌱 Kebiasaan yang bisa dicoba</h4><ul>${a.kebiasaan.map((x) => html`<li>${x}</li>`)}</ul></div></div>
        ${a.programs.length ? html`<h4>🎯 Program BRI yang cocok untukmu</h4><div class="mr-progs">${a.programs.map((p) => html`<a class="mr-prog" href="${safeHref(p.action, '#/program/' + p.code)}"><b>${p.name}</b><span class="xs">${p.description || ''}</span></a>`)}</div>` : ''}
        ${a.events.length ? html`<h4>📅 Kegiatan terdekat</h4><ul class="small">${a.events.map((e) => html`<li><b>${e.title}</b> — ${fmtDateTime(e.start_at)}${e.location ? ` · ${e.location}` : ''}</li>`)}</ul>` : ''}
      </section>`)}

      <h2>3. Rencana 30 hari ke depan</h2>
      <div class="mr-plan">${d.plan.map((p) => html`<div class="mr-step"><span class="xs bold">${p.week}</span><b>${p.title}</b><span class="small">${p.todo}</span><span class="mr-check">☐ Selesai</span></div>`)}</div>

      <h2>4. Kapan & ke mana mencari bantuan</h2>
      ${d.needSupport ? html`<p class="mr-callout">Beberapa aspek berada pada kategori <b>Perlu Dukungan</b>. Mencari bantuan adalah langkah yang tepat — layanan di bawah ini <b>gratis, rahasia</b>, dan <b>tidak memengaruhi penilaian kinerja</b>.</p>` : html`<p>Kondisimu secara umum terjaga. Layanan berikut tetap bisa kamu gunakan kapan saja bila membutuhkan teman bicara atau pendampingan.</p>`}
      <ul>${d.support.services.map((x) => html`<li><a href="${x.href}">${x.label}</a></li>`)}</ul>
      <p class="mr-emergency"><b>Kontak darurat 24 jam:</b> ${d.support.emergency}</p>

      <footer class="rpt-foot">Laporan ini disusun otomatis dari jawaban assessment-mu dan bersifat rahasia. Hasil bukan diagnosis medis/psikologis dan tidak digunakan untuk penilaian kinerja. Atasan, pimpinan unit, dan CTR hanya melihat data agregat (minimal 5 orang) tanpa identitas. Dokumen dihasilkan oleh ${BRAND.name}.</footer>
    </article>`;
  on(view, 'click', '[data-print]', () => window.print());
}
