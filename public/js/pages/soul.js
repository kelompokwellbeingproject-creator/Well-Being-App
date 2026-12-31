// Happy Soul — Program Inisiatif 2.0: Soul Profile (skrining), Soul Library & Financial Learning (learning center + kuis),
// Soul Journey (self-care harian & challenge), Teman Cerita BRILiaN. Semua data pribadi hanya untuk pemiliknya.
import { api, html, safeHref, state, $, $$, on, toast, modal, confirmBox, DIM, fmtDate, fmtDateTime, relTime, empty, MOODS } from '../core.js';
import { icon, mascot } from '../art.js';
import { rerender } from '../app.js';

const S = DIM.SOUL;
const hero = (dim, title, sub, extra = '') => html`<div class="card hub-hero" style="background:${DIM[dim].soft};border:0"><div class="row gap nowrap">${mascot(dim, 76, 'bounce')}<div class="grow" style="min-width:0">
  <h1 class="mb0" style="color:${DIM[dim].color}">${title}</h1><p class="mb0 small">${sub}</p></div></div>${extra}</div>`;
const TONE = { SELF_CARE: 'ok', PERHATIAN: 'mid', PROFESIONAL: 'low', SEGERA: 'low' };
const LVL_BADGE = { Minimal: 'ok', Rendah: 'ok', Ringan: 'mid', Sedang: 'mid', 'Cukup berat': 'low', Tinggi: 'low', Berat: 'low' };
const crisisBox = (contact) => html`<div class="alert crisis" role="alert">${icon('phone', 20)}<div><b>Butuh bantuan segera?</b><div class="small">${contact}</div>
  <div class="small mt-xs">Jika kamu merasa tidak aman atau terpikir menyakiti diri, hubungi layanan di atas sekarang atau minta orang terdekat menemanimu. Kamu tidak sendiri.</div>
  <div class="row gap wrap mt-xs"><a class="btn sm danger" href="#/teman-cerita">Teman Cerita BRILiaN</a></div></div></div>`;

// ---------------- Soul Profile ----------------
export async function soulProfile(view) {
  const d = await api.get('/api/soul/profile');
  const last = d.history[0];
  const total = d.sections.reduce((s, x) => s + x.items.length, 0);
  view.innerHTML = html`<div class="stack">
    ${hero('SOUL', 'Soul Profile', 'Personal mental health screening: kenali sumber stres eksternal & internal serta indikasi kecemasan dan depresi, lalu dapatkan laporan & rekomendasi self-care pribadi.')}
    <div class="grid g-main">
      <section class="card"><h3>Mulai skrining (${total} pernyataan · ±6 menit)</h3>
        <ol class="flow-row sm"><li><b>1</b>Isi skrining</li><li><b>2</b>Laporan pribadi</li><li><b>3</b>Self-care & dukungan</li><li><b>4</b>Skrining ulang berkala</li></ol>
        <div class="alert">${icon('shield', 18)}<div class="small">${d.disclaimer}</div></div>
        ${last && d.next_due && new Date(d.next_due) > new Date() ? html`<p class="small muted">Skrining berikutnya disarankan mulai ${fmtDate(d.next_due, { dateStyle: 'long' })} (setiap ${d.interval_days} hari). Kamu tetap boleh mengisi lebih awal bila merasa perlu.</p>` : ''}
        <button class="btn primary" data-start>${last ? 'Isi skrining ulang' : 'Mulai Soul Profile'}</button></section>
      <section class="card"><h3>Riwayat skrining</h3>${d.history.length ? html`<div class="list">${d.history.map((h) => html`<a class="rec" href="#/soul-profile/${h.id}"><div class="rec-ico" style="background:${S.soft};color:${S.color}">${icon('heart', 18)}</div>
          <div class="grow"><b class="small">${h.level_label}</b><div class="xs muted">${fmtDateTime(h.created_at)}</div></div><span class="badge ${TONE[h.level]} xs">Laporan</span></a>`)}</div>` : empty('Belum ada riwayat. Hasilmu akan tersimpan di sini — hanya untukmu.', '🌱')}
        <p class="xs muted mt mb0">${icon('lock', 12)} Data organisasi hanya disajikan agregat dan anonim (minimal 5 orang).</p></section></div></div>`;
  on(view, 'click', '[data-start]', () => screeningForm(d));
}
function screeningForm(d) {
  const ans = {}; let step = 0;
  const sec = () => d.sections[step];
  const paint = (m) => {
    const s = sec(); const done = s.items.every((it) => ans[it.code] != null);
    $('[data-body]', m).innerHTML = String(html`<div class="row gap"><span class="badge">${step + 1}/${d.sections.length}</span><b>${s.label}</b></div><p class="small muted">${s.desc} Dalam 2 minggu terakhir, seberapa sering kamu mengalami hal berikut?</p>
      <div class="pbar mb"><span style="width:${Math.round((step / d.sections.length) * 100)}%"></span></div>
      ${s.items.map((it, i) => html`<fieldset class="sq"><legend class="small"><b>${i + 1}.</b> ${it.text}</legend><div class="sq-opts">${d.scale.map((l, v) => html`<label class="sq-opt ${ans[it.code] === v ? 'on' : ''}"><input type="radio" name="${it.code}" value="${v}" ${ans[it.code] === v ? 'checked' : ''}><span>${l}</span></label>`)}</div></fieldset>`)}
      <div class="row gap mt">${step ? html`<button class="btn ghost" data-prev>Kembali</button>` : ''}<button class="btn primary grow" data-next ${done ? '' : 'disabled'}>${step === d.sections.length - 1 ? 'Lihat hasil' : 'Lanjut'}</button></div>`);
    $('[data-body]', m).scrollTop = 0;
  };
  modal(html`<div class="soul-form"><h2 class="mb0">Soul Profile</h2><p class="xs muted">Bukan diagnosis · rahasia · jawaban terkunci setelah dikirim</p><div data-body></div></div>`, { size: 'lg', label: 'Skrining Soul Profile', onMount: (m, close) => {
    paint(m);
    on(m, 'change', 'input[type=radio]', (e, r) => { ans[r.name] = Number(r.value); $$(`input[name="${r.name}"]`, m).forEach((x) => x.closest('.sq-opt').classList.toggle('on', x.checked)); $('[data-next]', m).disabled = !sec().items.every((it) => ans[it.code] != null); });
    on(m, 'click', '[data-prev]', () => { step--; paint(m); });
    on(m, 'click', '[data-next]', async (e, b) => {
      if (step < d.sections.length - 1) { step++; paint(m); return; }
      b.disabled = true;
      try { const r = await api.post('/api/soul/screening', { answers: ans }); close(); location.hash = `#/soul-profile/${r.id}`; } catch (ex) { b.disabled = false; toast(ex.message, 'error'); }
    });
  } });
}
export async function soulResult(view, params) {
  const r = await api.get(`/api/soul/screenings/${params.id}`);
  const SC = { BREATH: '🌬️ Napas 4-7-8', MINDFUL: '🧘 Mindfulness 5 menit', GRATITUDE: '📔 Jurnal syukur', REFLECT: '💭 Refleksi emosi', RELAX: '🌙 Relaksasi otot progresif' };
  const MOD = { 'SL-STRES': 'Mengenali stres & burnout', 'SL-EMOSI': 'Regulasi emosi', 'SL-RESILIEN': 'Resiliensi & self-compassion', 'SL-WLI': 'Work-life integration', 'SL-CEMAS': 'Mengelola kecemasan', 'SL-RELASI': 'Hubungan sehat di kantor', 'SL-STIGMA': 'Kesadaran & stigma' };
  view.innerHTML = html`<div class="stack">
    ${r.crisis || r.level === 'SEGERA' ? crisisBox(r.emergency) : ''}
    <section class="card soul-res tone-${TONE[r.level]}"><p class="xs muted mb0">Individual Screening Report · ${fmtDateTime(r.created_at)}</p><h1>${r.level_text.title}</h1><p>${r.level_text.text}</p>
      <div class="soul-bars">${r.sections.map((s) => { const v = r.scores[s.key]; const p = r.prev?.scores?.[s.key]; return html`<div class="soul-bar"><div class="row gap nowrap"><b class="small grow">${s.label}</b><span class="badge ${LVL_BADGE[v.level] || 'gray'} xs">${v.level}</span></div>
        <div class="pbar"><span style="width:${Math.round((v.score / s.max) * 100)}%"></span></div><small class="muted">${v.score}/${s.max}${p ? ` · sebelumnya ${p.score}` : ''}</small></div>`; })}</div>
      <p class="xs muted mb0 mt">${r.disclaimer}</p></section>
    <div class="grid g2">
      <section class="card"><h3>Self-care untukmu</h3><div class="list">${r.recommendations.activities.map((k) => html`<a class="rec" href="#/soul-journey?do=${k}"><div class="grow"><b class="small">${SC[k]}</b></div>${icon('right', 16)}</a>`)}</div>
        <a class="btn ghost sm mt" href="#/soul-journey">Buka Soul Journey</a></section>
      <section class="card"><h3>Bacaan yang relevan</h3><div class="list">${r.recommendations.modules.map((k) => html`<a class="rec" href="#/learning/SOUL/${k}"><div class="grow"><b class="small">${MOD[k]}</b></div>${icon('right', 16)}</a>`)}</div></section></div>
    <section class="card"><h3>Dukungan profesional</h3><p class="small">${r.level === 'PROFESIONAL' || r.level === 'SEGERA' ? 'Berbicara dengan psikolog dapat membantumu memahami dan mengelola kondisimu.' : 'Kapan pun kamu butuh teman bicara, psikolog Teman Cerita BRILiaN siap mendengarkan.'} Layanan ini rahasia dan tidak memengaruhi penilaian kinerja.</p>
      <div class="row gap wrap"><a class="btn primary" href="#/booking/HSC">${icon('calendar', 16)} Booking konseling</a><a class="btn ghost" href="#/teman-cerita">Tentang Teman Cerita</a></div></section>
    <a class="btn ghost" href="#/soul-profile">${icon('back', 16)} Kembali ke Soul Profile</a></div>`;
}

// ---------------- Soul Journey ----------------
export async function soulJourney(view, params, query = {}) {
  const d = await api.get('/api/soul/journey');
  const actCard = (a) => html`<button type="button" class="sc-card ${a.recommended ? 'rec-on' : ''}" data-act="${a.key}"><span class="sc-e" aria-hidden="true">${a.icon}</span><b>${a.name}</b><small>${a.minutes} menit</small>${a.recommended ? html`<span class="badge xs">Disarankan</span>` : ''}</button>`;
  const moodDots = d.moods.map((m) => html`<span class="mood-dot" style="background:${MOODS[m.mood]?.color || '#ccc'}" title="${fmtDate(m.date)}: ${MOODS[m.mood]?.label || m.mood} (${MOODS[m.mood]?.feel || ''})"></span>`);
  view.innerHTML = html`<div class="stack">
    ${hero('SOUL', 'Soul Journey', html`Perjalanan self-care pribadimu, disesuaikan dengan ${d.last ? html`hasil Soul Profile (<b>${d.last.level_label}</b>)` : 'mood check-in harian'}. Refleksi bersifat pribadi — tidak terlihat oleh atasan.`)}
    <div class="grid g3 stat-row"><div class="card stat"><small>Streak</small><b>${d.streak} hari</b></div><div class="card stat"><small>Total hari self-care</small><b>${d.total}</b></div><div class="card stat"><small>Hari ini</small><b>${d.today_done ? '✅ Selesai' : 'Belum'}</b></div></div>
    ${d.low_mood ? html`<div class="alert warn">${icon('heart', 18)}<div class="small">Mood-mu beberapa hari ini terlihat berat. Coba latihan napas atau relaksasi, dan ingat <a href="#/teman-cerita"><b>Teman Cerita</b></a> siap mendengarkan.</div></div>` : ''}
    <section class="card"><div class="card-head"><h3 class="mb0">Aktivitas terpandu</h3>${d.moods.length ? html`<div class="mood-strip" aria-label="Mood 14 hari">${moodDots}</div>` : ''}</div>
      <div class="sc-grid">${d.activities.map(actCard)}</div></section>
    <section class="card"><h3>Challenge</h3><div class="grid g2">${d.challenges.map((c) => html`<div class="ch-card"><div class="row gap nowrap"><b class="grow">${c.name}</b>${c.completed ? html`<span class="badge ok xs">Selesai 🎉</span>` : ''}</div><p class="small muted">${c.desc}</p>
      ${c.started ? html`<div class="day-dots">${Array.from({ length: c.days }, (_, i) => html`<span class="${i < c.done_days ? 'on' : ''}">${i + 1}</span>`)}</div><small class="muted">${c.done_days}/${c.days} hari · mulai ${fmtDate(c.started_at)}</small>`
        : html`<button class="btn sm primary" data-chal="${c.key}">Mulai challenge</button>`}</div>`)}</div></section>
    <section class="card"><h3>Jurnal & riwayat</h3>${d.logs.length ? html`<div class="list">${d.logs.slice(0, 10).map((l) => { const a = d.activities.find((x) => x.key === l.activity); return html`<div class="log-item"><span aria-hidden="true">${a?.icon}</span><div class="grow"><b class="small">${a?.name}</b><div class="xs muted">${fmtDate(l.date, { weekday: 'short', day: 'numeric', month: 'short' })}${l.mood_after ? ` · perasaan sesudahnya ${l.mood_after}/5` : ''}</div>${l.note ? html`<p class="small mb0 note">${l.note}</p>` : ''}</div></div>`; })}</div>` : empty('Belum ada aktivitas. Mulai dari 3 menit napas hari ini.', '🌿')}
      <p class="xs muted mt mb0">${icon('lock', 12)} Catatan refleksi dienkripsi dan hanya bisa dibaca olehmu.</p></section></div>`;
  const open = (key) => {
    const a = d.activities.find((x) => x.key === key); if (!a) return;
    modal(html`<div class="center"><div style="font-size:2.4rem" aria-hidden="true">${a.icon}</div><h2 class="mb0">${a.name}</h2><p class="small muted">${a.desc}</p></div>
      ${a.steps ? html`<ol class="guide-steps">${a.steps.map((s) => html`<li>${s}</li>`)}</ol>` : ''}
      ${a.key === 'BREATH' ? html`<div class="breath"><span data-orb aria-hidden="true"></span><div class="breath-txt" aria-hidden="true"><b data-phase>Siap?</b><small data-cycle>Ikuti lingkarannya</small></div></div>` : ''}
      ${a.note ? html`<label class="field"><span>${a.prompt}</span><textarea data-note rows="4" maxlength="1000" placeholder="Tulis bebas — hanya kamu yang bisa membaca"></textarea></label>` : ''}
      <label class="field"><span>Bagaimana perasaanmu sesudahnya? (opsional)</span><select data-mood><option value="">—</option>${[5, 4, 3, 2, 1].map((v) => html`<option value="${v}">${v} · ${['', 'Berat', 'Kurang baik', 'Biasa', 'Lebih baik', 'Jauh lebih tenang'][v]}</option>`)}</select></label>
      <div class="row gap mt"><button class="btn primary grow" data-done>Selesai</button><button class="btn ghost" data-x>Nanti</button></div>`, { label: a.name, onMount: (m, close) => {
      if (a.key === 'BREATH') breathGuide(m);
      on(m, 'click', '[data-x]', () => close());
      on(m, 'click', '[data-done]', async (e, b) => { b.disabled = true; try { await api.post('/api/soul/selfcare', { activity: a.key, note: $('[data-note]', m)?.value || '', mood_after: $('[data-mood]', m).value }); close(); toast('Tercatat. Terima kasih sudah merawat dirimu 🌿', 'success'); rerender(); } catch (ex) { b.disabled = false; toast(ex.message, 'error'); } });
    } });
  };
  on(view, 'click', '[data-act]', (e, b) => open(b.dataset.act));
  on(view, 'click', '[data-chal]', async (e, b) => { await api.post(`/api/soul/challenges/${b.dataset.chal}/start`); toast('Challenge dimulai! Lakukan aktivitasnya setiap hari.', 'success'); rerender(); });
  // Buka sekali saja: parameter dibuang agar dialog tidak muncul lagi setelah aktivitas selesai & halaman dimuat ulang.
  if (query.do) { history.replaceState(null, '', '#/soul-journey'); setTimeout(() => { if (view.isConnected) open(query.do); }, 300); }
}

// Pemandu napas 4-7-8: lingkaran mengembang 4 hitungan, ditahan 7, mengempis 8 — sebanyak 4 siklus. Berhenti saat dialog ditutup.
function breathGuide(m) {
  const orb = $('[data-orb]', m), phase = $('[data-phase]', m), cyc = $('[data-cycle]', m);
  const PH = [['Tarik napas', 4, 2], ['Tahan', 7, 2], ['Hembuskan', 8, 1]]; const CYCLES = 4, LEN = 19;
  let t = -3;
  const tick = () => {
    if (!m.isConnected) return clearInterval(timer);
    if (t < 0) { phase.textContent = 'Bersiap'; cyc.textContent = `Mulai dalam ${-t}`; t++; return; }
    if (t >= CYCLES * LEN) { clearInterval(timer); phase.textContent = 'Selesai 🌿'; cyc.textContent = 'Rasakan tubuhmu lebih rileks'; return; }
    let s = t % LEN; const i = s < 4 ? 0 : s < 11 ? 1 : 2; s -= [0, 4, 11][i];
    if (s === 0 && i !== 1) { orb.style.transitionDuration = `${PH[i][1]}s`; orb.style.transform = `scale(${PH[i][2]})`; }
    phase.textContent = PH[i][0]; cyc.textContent = `${PH[i][1] - s} · siklus ${Math.floor(t / LEN) + 1}/${CYCLES}`; t++;
  };
  const timer = setInterval(tick, 1000); tick();
}

// ---------------- Teman Cerita BRILiaN ----------------
export async function temanCerita(view) {
  const d = await api.get('/api/teman-cerita');
  view.innerHTML = html`<div class="stack">
    ${hero('SOUL', 'Teman Cerita BRILiaN', 'Layanan konseling psikologis yang rahasia untuk seluruh insan BRILiaN — online, in-house, atau chat.')}
    ${crisisBox(d.emergency)}
    <div class="grid g-main">
      <section class="card"><div class="card-head"><h3 class="mb0">Booking konseling rutin</h3><span class="xs muted">${d.slots} jadwal tersedia</span></div>
        <div class="grid g3">${d.channels.map(([k, l]) => html`<a class="calc-tile" href="#/booking/HSC"><span class="calc-e" aria-hidden="true">${k === 'ONLINE' ? '💻' : k === 'OFFLINE' ? '🏢' : '💬'}</span><b class="small">${l}</b></a>`)}</div>
        <a class="btn primary mt" href="#/booking/HSC">${icon('calendar', 16)} Pilih jadwal & psikolog</a>
        <h3 class="mt">Riwayat konsultasi</h3>${d.bookings.length ? html`<div class="list">${d.bookings.map((b) => html`<div class="log-item"><span>${icon('calendar', 16)}</span><div class="grow"><b class="small">${fmtDateTime(b.start_at)}</b><div class="xs muted">${b.provider || 'Psikolog HSC'} · ${b.mode}</div></div><span class="badge ${b.status === 'DIJADWALKAN' ? '' : b.status === 'SELESAI' ? 'ok' : 'gray'} xs">${b.status}</span></div>`)}</div>` : html`<p class="small muted">Belum ada riwayat konsultasi.</p>`}
        <a class="btn ghost sm mt" href="#/my-bookings">Kelola booking</a></section>
      <aside class="card"><h3>Standar layanan (SLA)</h3><table class="tbl"><tbody>${d.sla.map(([a, b]) => html`<tr><td class="small">${a}</td><td class="small"><b>${b}</b></td></tr>`)}</tbody></table>
        <h3 class="mt">Rujukan & tindak lanjut</h3><p class="small">Bila diperlukan, psikolog dapat merujuk ke layanan lanjutan atas persetujuanmu dan menjadwalkan sesi tindak lanjut.</p>
        <p class="xs muted mb0">${icon('lock', 12)} Isi sesi tidak pernah dibagikan ke atasan/HC. Pemantauan layanan hanya berupa agregat anonim.</p></aside></div>
    <section class="card"><h3>Direktori psikolog</h3><div class="grid g-auto">${d.psychologists.map((p) => html`<div class="psy"><div class="avatar" aria-hidden="true">${p.name.split(' ')[0][0]}</div><div class="grow"><b class="small">${p.name}</b><div class="xs muted">${p.type} · ${p.region}</div>
      <div class="chips mt-xs">${p.focus.map((f) => html`<span class="leaf">${f}</span>`)}</div></div></div>`)}</div><p class="xs muted mt mb0">Direktori contoh (dummy) — akan diganti data resmi HSC.</p></section></div>`;
}

// ---------------- Learning Center (Soul Library / Financial Learning) ----------------
const LC = { SOUL: ['Soul Library', 'Mental health learning center: artikel, video microlearning, modul & kuis untuk meningkatkan literasi kesehatan mental.'], FINANCIAL: ['Financial Learning', 'Explore 4 Financial Journeys — Foundation, Growth, Stability, Preparation — lengkap dengan video, modul, dan kuis 10 soal.'] };
const itemRow = (c) => html`<a class="lc-item" href="#/content/${c.id}"><span class="lc-ico">${icon(c.type === 'VIDEO' ? 'play' : 'book', 16)}</span><span class="grow"><b class="small">${c.title}</b><small>${c.type === 'VIDEO' ? 'Video' : 'Artikel'} · ${c.duration_min} menit${c.pct ? ` · ${c.pct}%` : ''}</small></span>${c.viewed || c.pct >= 80 ? html`<span class="badge ok xs">✓</span>` : ''}${c.bookmarked ? html`<span aria-label="Disimpan">🔖</span>` : ''}</a>`;
export async function learning(view, params) {
  const dim = params.dim === 'FINANCIAL' ? 'FINANCIAL' : 'SOUL';
  const d = await api.get(`/api/learning/${dim}`);
  document.getElementById('page-title').textContent = LC[dim][0];
  const pct = d.stats.total ? Math.round((d.stats.read / d.stats.total) * 100) : 0;
  view.innerHTML = html`<div class="stack">
    ${hero(dim, LC[dim][0], LC[dim][1])}
    <div class="grid g3 stat-row"><div class="card stat"><small>Materi selesai</small><b>${d.stats.read}/${d.stats.total}</b><div class="pbar"><span style="width:${pct}%"></span></div></div><div class="card stat"><small>Kuis dikerjakan</small><b>${d.stats.quizzes_done}/${d.stats.quizzes}</b></div><div class="card stat"><small>Waktu belajar</small><b>${d.stats.minutes} menit</b></div></div>
    <section class="card"><div class="card-head"><div><h3 class="mb0">${dim === 'SOUL' ? 'Topik' : 'Financial Journeys'}</h3><p class="xs muted mb0">${dim === 'SOUL' ? 'Ditandai sesuai hasil Soul Profile-mu' : 'Ditandai sesuai tahap kariermu'} — semua tetap terbuka.</p></div></div>
      <div class="grid g-auto">${d.modules.map((m) => html`<a class="mod-card ${m.recommended ? 'rec-on' : ''}" href="#/learning/${dim}/${m.code}"><div class="row gap nowrap"><b class="grow">${m.title}</b>${m.recommended ? html`<span class="badge orange xs">Untukmu</span>` : ''}</div>
        <p class="small muted mb0">${m.summary}</p><div class="pbar mt-xs"><span style="width:${m.total ? Math.round((m.done / m.total) * 100) : 0}%"></span></div>
        <small class="muted">${m.done}/${m.total} materi${m.quiz ? ` · kuis ${m.quiz.questions} soal${m.quiz.best != null ? ` · terbaik ${m.quiz.best}%` : ''}` : ''}</small></a>`)}</div></section>
    <div class="grid g2"><section class="card"><h3>🔖 Disimpan</h3>${d.bookmarks.length ? html`<div class="list">${d.bookmarks.map(itemRow)}</div>` : html`<p class="small muted">Simpan materi dengan ikon 🔖 untuk dibaca nanti.</p>`}</section>
      <section class="card"><h3>Riwayat belajar</h3>${d.history.length ? html`<div class="list">${d.history.map((c) => html`<a class="lc-item" href="#/content/${c.id}"><span class="grow"><b class="small">${c.title}</b><small>${c.pct}% · ${relTime(c.updated_at)}</small></span></a>`)}</div>` : html`<p class="small muted">Belum ada riwayat.</p>`}</section></div>
    ${d.articles?.length ? html`<section class="card"><h3>Artikel</h3><div class="grid g-auto">${d.articles.map(itemRow)}</div></section>` : ''}</div>`;
}
export async function learningModule(view, params) {
  const dim = params.dim === 'FINANCIAL' ? 'FINANCIAL' : 'SOUL';
  const d = await api.get(`/api/learning/${dim}`);
  const m = d.modules.find((x) => x.code === params.code);
  if (!m) { location.hash = `#/learning/${dim}`; return; }
  document.getElementById('page-title').textContent = m.title;
  view.innerHTML = html`<div class="stack" style="max-width:860px">
    <section class="card"><span class="leaf">${dim === 'SOUL' ? 'Soul Library' : 'Financial Learning'}</span><h1 class="mt-xs">${m.title}</h1><p class="muted">${m.summary}</p>
      <div class="pbar"><span style="width:${m.total ? Math.round((m.done / m.total) * 100) : 0}%"></span></div><small class="muted">${m.done}/${m.total} materi selesai</small>
      <h3 class="mt">Materi</h3><div class="list">${m.items.map(itemRow)}</div>
      ${m.quiz ? html`<div class="quiz-cta mt"><div class="grow"><b>${m.quiz.title}</b><div class="xs muted">${m.quiz.questions} soal${m.quiz.attempts ? ` · ${m.quiz.attempts}× dikerjakan · terbaik ${m.quiz.best}%` : ''}</div></div><button class="btn primary sm" data-quiz="${m.quiz.code}">${m.quiz.attempts ? 'Ulangi kuis' : 'Mulai kuis'}</button></div>` : ''}</section>
    <a class="btn ghost" href="#/learning/${dim}">${icon('back', 16)} Semua ${dim === 'SOUL' ? 'topik' : 'journey'}</a></div>`;
  on(view, 'click', '[data-quiz]', (e, b) => openQuiz(b.dataset.quiz, () => rerender()));
}

// ---------------- Kuis (dipakai Learning & Talks Center) ----------------
export async function openQuiz(code, after) {
  const q = await api.get(`/api/quiz/${code}`);
  const ans = new Array(q.items.length).fill(null);
  modal(html`<div class="quiz"><h2 class="mb0">${q.title}</h2><p class="xs muted">${q.items.length} soal${q.attempts ? ' · poin Si SoBat hanya dari percobaan pertama' : ''}</p><div data-qbody>
    ${q.items.map((it) => html`<fieldset class="sq"><legend class="small"><b>${it.i + 1}.</b> ${it.text}</legend><div class="sq-opts col">${it.options.map((o, j) => html`<label class="sq-opt"><input type="radio" name="q${it.i}" value="${j}"><span>${o}</span></label>`)}</div></fieldset>`)}
    <button class="btn primary block mt" data-submit disabled>Kirim jawaban</button></div></div>`, { size: 'lg', label: q.title, onMount: (m, close) => {
    on(m, 'change', 'input[type=radio]', (e, r) => { ans[Number(r.name.slice(1))] = Number(r.value); $$(`input[name="${r.name}"]`, m).forEach((x) => x.closest('.sq-opt').classList.toggle('on', x.checked)); $('[data-submit]', m).disabled = ans.some((a) => a == null); });
    on(m, 'click', '[data-submit]', async (e, b) => {
      b.disabled = true;
      try {
        const r = await api.post(`/api/quiz/${code}`, { answers: ans });
        $('[data-qbody]', m).innerHTML = String(html`<div class="center"><div class="score-ring" style="--v:${r.score};--c:var(--bri-700);margin:0 auto"><span>${r.score}</span></div><h3>${r.correct} dari ${r.total} benar</h3>
          ${r.points ? html`<p class="badge ok">+${r.points} poin Si SoBat</p>` : !r.first ? html`<p class="xs muted">Percobaan ulang — tidak menambah poin.</p>` : ''}</div>
          <ol class="quiz-review">${q.items.map((it, i) => html`<li class="${r.review[i].correct ? 'ok' : 'no'}"><b class="small">${it.text}</b><div class="xs">${r.review[i].correct ? '✅ ' : '❌ Jawaban benar: '}${it.options[r.review[i].answer]}</div></li>`)}</ol>
          <button class="btn primary block" data-qdone>Selesai</button>`);
        on(m, 'click', '[data-qdone]', () => { close(); after?.(); });
      } catch (ex) { b.disabled = false; toast(ex.message, 'error'); }
    });
  } });
}
