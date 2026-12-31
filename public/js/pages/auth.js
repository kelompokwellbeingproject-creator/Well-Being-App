// Login (PN + password SSO), welcoming pegawai baru, dan informed consent (BR-09).
import { api, html, state, $, on, toast, formData, DIM, DIMS, MOODS, BRAND, wordmark } from '../core.js';
import { icon, mascot, weather } from '../art.js';
import { moodPicker, bindPicker, saveMood } from './mood.js';
import { refreshMe } from '../app.js';

const WELCOME_LINES = [
  'Halo, Insan BRILiaN! 👋 Selamat datang di rumah wellbeing-mu.',
  'Kamu sudah bekerja keras hari ini. Yuk luangkan sebentar untuk dirimu sendiri 💙',
  'Tubuh sehat, pikiran tenang, hati hangat, keuangan aman — kita jaga bareng-bareng.',
  'Setiap langkah kecil hari ini adalah hadiah untuk dirimu di masa depan 🌱',
  'Tidak apa-apa untuk tidak selalu baik-baik saja. Kami di sini untukmu.',
];
const timeGreet = () => { const h = new Date().getHours(); return h < 11 ? ['Selamat pagi', '☀️'] : h < 15 ? ['Selamat siang', '🌤️'] : h < 18 ? ['Selamat sore', '🌇'] : ['Selamat malam', '🌙']; };
const reduceMotion = () => document.documentElement.dataset.motion === 'reduce' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export async function login(root) {
  document.title = 'Masuk · BRIVANA';
  let demos = [];
  try { demos = await api.get('/api/auth/demo-accounts'); } catch { /* */ }
  const [g, gi] = timeGreet();
  // Satu layar biru penuh: semua konten bertumpuk di tengah (tidak dibagi kiri–kanan).
  root.innerHTML = html`<div class="auth">
    <div class="bubbles" aria-hidden="true">${[...Array(16)].map((_, n) => html`<i style="--x:${(n * 37) % 100}%;--d:${9 + (n % 5) * 2}s;--s:${10 + (n % 4) * 12}px;--delay:-${n * 1.3}s"></i>`)}</div>
    <div class="auth-glow" aria-hidden="true"></div>
    <main class="auth-stack">
      <header class="auth-hero">
        <div class="auth-logo"><img src="${BRAND.markWhite}" alt="" width="54" height="56"><div>${wordmark(true)}<small>${BRAND.tagline}</small></div></div>
        <p class="auth-greet">${g}, Insan BRILiaN ${gi}</p>
        <h1 class="auth-title">Selamat datang di <span>BRIVANA</span></h1>
        <p class="auth-sub">Ruang tumbuh yang teduh untuk merawat diri — fisik, mental, sosial, dan finansial.</p>
      </header>
      <div class="speech" aria-live="polite"><span data-speech></span><i class="caret" aria-hidden="true"></i></div>
      <form novalidate class="auth-card">
        <div class="hero-mascots auth-mascots" aria-hidden="true">${DIMS.map((d, n) => html`<div class="m-wrap" style="--delay:${n * 0.18}s" title="${DIM[d].happy}">${mascot(d, 52)}</div>`)}</div>
        <h2>Masuk ke akunmu</h2>
        <p class="muted small mb0">Pakai Personal Number (PN) & password SSO BRI. Admin CTR/RO: ID akun fungsional.</p>
        <label class="field"><span>Personal Number / ID akun fungsional (8 digit)</span><input name="pn" inputmode="numeric" autocomplete="username" maxlength="8" pattern="\\d{8}" required placeholder="contoh: 12345678" autofocus></label>
        <label class="field"><span>Password SSO</span><input name="password" type="password" autocomplete="current-password" required></label>
        <div class="alert danger" role="alert" data-err hidden></div>
        <button class="btn primary block" type="submit">Masuk</button>
        ${demos.length ? html`<details class="auth-demo"><summary class="small bold" style="cursor:pointer">Akun demo prototipe (password: Wellbeing@2026)</summary>
          <div class="demo-list">${demos.map((d) => html`<button type="button" data-pn="${d.pn}"><b>${d.pn}</b> — ${d.label}</button>`)}</div></details>` : ''}
      </form>
      <p class="auth-note">🔒 Hasil wellbeing-mu hanya bisa dilihat olehmu sendiri · Prototipe — data pegawai dummy (simulasi HRIS).</p>
    </main></div>`;
  // Kalimat sambutan bergantian dengan efek ketik
  const el = $('[data-speech]', root);
  let line = 0, stop = false;
  const type = async () => {
    while (!stop && document.body.contains(el)) {
      const t = WELCOME_LINES[line++ % WELCOME_LINES.length];
      if (reduceMotion()) { el.textContent = t; await new Promise((r) => setTimeout(r, 5000)); continue; }
      for (let c = 1; c <= t.length && !stop; c++) { el.textContent = t.slice(0, c); await new Promise((r) => setTimeout(r, 28)); }
      await new Promise((r) => setTimeout(r, 2600));
    }
  };
  type();
  window.addEventListener('hashchange', () => { stop = true; }, { once: true });

  const form = $('form', root);
  on(form, 'click', '[data-pn]', (e, b) => { form.pn.value = b.dataset.pn; form.password.value = 'Wellbeing@2026'; form.requestSubmit(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('[data-err]', form); err.hidden = true;
    const f = formData(form);
    if (!/^\d{8}$/.test(f.pn)) { err.textContent = 'Personal Number harus 8 digit angka.'; err.hidden = false; return; }
    const btn = $('button[type=submit]', form); if (btn.disabled) return;
    btn.disabled = true; btn.textContent = 'Memeriksa…';
    try {
      await api.post('/api/auth/login', f);
      const me = await refreshMe();
      stop = true;
      await welcomeSplash(me);
      location.hash = '#/home';
    } catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; btn.textContent = 'Masuk'; }
  });
}

// Layar sambutan singkat setelah berhasil masuk.
function welcomeSplash(me) {
  const first = me.user.name.split(' ')[0];
  const fresh = me.needsOnboarding || !me.hasResult;
  const [g] = timeGreet();
  const sub = fresh ? 'Senang kamu bergabung! Yuk mulai perjalanan wellbeing-mu bersama kami.'
    : me.birthdayToday ? 'Selamat ulang tahun! Tetap sehat selalu ya 🎂'
    : 'Senang melihatmu kembali. Yuk cek kondisi wellbeing-mu hari ini.';
  const el = document.createElement('div');
  el.className = 'splash'; el.setAttribute('role', 'status');
  el.innerHTML = String(html`<div class="splash-inner"><img class="splash-mark" src="${BRAND.markWhite}" alt="" width="92" height="95"><div class="splash-wm">${wordmark(true)}</div>
    <div class="hero-mascots splash-mascots">${DIMS.map((d, n) => html`<div class="m-wrap" style="--delay:${n * 0.12}s">${mascot(d, 52)}</div>`)}</div>
    <h1>${g}, ${first}! 👋</h1><p>${sub}</p><div class="splash-bar"><i></i></div></div>`);
  document.body.append(el);
  return new Promise((r) => setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); r(); }, 350); }, reduceMotion() ? 600 : 1700));
}

// Fitur welcoming untuk pegawai baru (BFLP, Executive Hire, Magang, Trainee) + mood tracker.
export async function welcome(root) {
  const me = state.me;
  const first = me.user.name.split(' ')[0];
  const slides = [
    html`<div class="onb-slide"><div class="hero-mascots" style="justify-content:center">${DIMS.map((d) => mascot(d, 80, 'bounce'))}</div>
      <h1 class="mt">Selamat datang di keluarga besar BRI, ${first}! 🎉</h1>
      <p class="lead muted">Kami senang kamu bergabung sebagai <b>${me.user.employment_type}</b> di <b>${me.user.unit_name}</b>. BRIVANA akan menemanimu menjaga keseimbangan fisik, mental, sosial, dan finansial sejak hari pertama.</p></div>`,
    html`<div class="onb-slide"><h2>Mengenal BRI dalam 1 menit</h2>
      <div class="grid g2 mt" style="text-align:left">
        <div class="card flat"><h3>🏦 Bank Rakyat Indonesia</h3><p class="small muted mb0">Sejak 1895 melayani rakyat Indonesia, kini menjadi salah satu bank dengan jaringan terluas hingga pelosok negeri.</p></div>
        <div class="card flat"><h3>💙 Nilai AKHLAK</h3><p class="small muted mb0">Amanah, Kompeten, Harmonis, Loyal, Adaptif, Kolaboratif — budaya kerja insan BUMN.</p></div>
        <div class="card flat"><h3>🤝 Insan BRILiaN</h3><p class="small muted mb0">Sebutan untuk seluruh pekerja BRI. Kamu sekarang bagian dari Insan BRILiaN!</p></div>
        <div class="card flat"><h3>📱 BRILiaN Apps</h3><p class="small muted mb0">Presensi, layanan HC, dan Wellbeing Corner tersedia dalam satu genggaman.</p></div>
      </div></div>`,
    html`<div class="onb-slide"><h2>4 Pilar Wellbeing Insan BRILiaN</h2>
      <div class="pillars mt">${DIMS.map((d) => html`<div class="pillar" style="background:${DIM[d].soft};color:${DIM[d].color}">${mascot(d, 64)}${DIM[d].happy}<small>${DIM[d].tag}</small></div>`)}</div>
      <p class="muted mt">Ikuti challenge olahraga, gabung komunitas sesuai minat, konseling rahasia dengan Teman Cerita, hingga kalkulator finansial sesuai tahap kariermu.</p></div>`,
    html`<div class="onb-slide"><h2>Gimana keadaanmu hari ini?</h2><p class="muted">Pilih cuaca yang paling menggambarkan perasaanmu.</p>${moodPicker(me.moodToday)}
      <p class="small mt" data-mood-msg></p></div>`,
  ];
  let i = 0;
  root.innerHTML = html`<div style="min-height:100vh;padding:24px 16px;background:var(--bg)"><div class="onb card">
    <div class="row between"><span class="row nowrap" style="gap:8px"><img src="${BRAND.icon}" alt="" width="34" height="34">${wordmark()}</span><span class="badge orange">Welcoming Insan BRILiaN Baru</span></div>
    <div data-slide></div>
    <div class="dots mb" data-dots></div>
    <div class="row between"><button class="btn ghost" data-prev>Sebelumnya</button><button class="btn primary" data-next>Lanjut</button></div>
  </div></div>`;
  const draw = () => {
    $('[data-slide]', root).innerHTML = slides[i];
    $('[data-dots]', root).innerHTML = slides.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    $('[data-prev]', root).style.visibility = i ? 'visible' : 'hidden';
    $('[data-next]', root).textContent = i === slides.length - 1 ? 'Mulai perjalanan wellbeing-ku' : 'Lanjut';
    if (i === slides.length - 1) bindPicker(root, async (k) => {
      try { await saveMood(k); $('[data-mood-msg]', root).textContent = `Terima kasih! Mood hari ini: ${MOODS[k].label} (${MOODS[k].feel}).`; } catch (e) { toast(e.message, 'error'); }
    });
  };
  on(root, 'click', '[data-prev]', () => { i = Math.max(0, i - 1); draw(); });
  on(root, 'click', '[data-next]', async () => {
    if (i < slides.length - 1) { i++; draw(); return; }
    await api.post('/api/onboarding/complete');
    await refreshMe();
    location.hash = '#/consent';
  });
  draw();
}

export async function consent(view) {
  const t = await api.get('/api/consent/text');
  const me = state.me;
  const already = me.consent && !me.consent.withdrawn_at;
  view.innerHTML = html`<div class="card" style="max-width:820px">
    <div class="row gap nowrap mb">${icon('shield', 36, '')}<div><h2 class="mb0">Persetujuan Penggunaan Data (Informed Consent)</h2><p class="muted small mb0">Versi ${t.version} · Wajib dibaca sebelum assessment pertama</p></div></div>
    ${already ? html`<div class="alert ok mb">${icon('check')}<div>Kamu sudah memberikan persetujuan pada ${new Date(me.consent.given_at).toLocaleDateString('id-ID')}. Kamu dapat menarik persetujuan di menu Profil › Privasi Data.</div></div>` : ''}
    <form>
      ${t.sections.map((s, n) => html`<div class="consent-sec"><h3>${n + 1}. ${s.title}</h3><p class="small">${s.text}</p>
        <label class="check"><input type="checkbox" name="${s.key}" ${already ? 'checked disabled' : ''}> <span>Saya telah membaca dan memahami poin ini.</span></label></div>`)}
      <div class="consent-sec" style="border-color:var(--bri-300);background:var(--bri-50)"><h3>Persetujuan khusus Tingkat 2 (opsional)</h3>
        <label class="check"><input type="checkbox" name="allowTier2" ${already && me.consent.allow_tier2 ? 'checked' : ''} ${already ? 'disabled' : ''}>
        <span>Saya <b>menyetujui</b> konselor HSC diberi tahu (nama, kontak, dan status risiko — tanpa rincian jawaban) apabila jawaban saya menunjukkan risiko tinggi, agar saya dapat dihubungi dalam 1×24 jam.</span></label>
        <p class="hint">Jika tidak dicentang, kamu tetap akan melihat kontak darurat 24 jam, namun tidak ada pihak yang diberi tahu.</p></div>
      <p class="small muted mt">Data kesehatan termasuk data pribadi yang bersifat spesifik menurut UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi, sehingga persetujuannya harus eksplisit.</p>
      ${already ? html`<a class="btn primary" href="#/assessment">Lanjut ke assessment</a>` : html`<div class="row gap"><button class="btn ghost" type="button" data-all>Centang semua poin wajib</button><button class="btn primary" type="submit">Saya setuju & lanjutkan</button></div>`}
    </form></div>`;
  const form = $('form', view);
  on(form, 'click', '[data-all]', () => t.sections.forEach((s) => (form[s.key].checked = true)));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = formData(form);
    try {
      await api.post('/api/consent', { agree: Object.fromEntries(t.sections.map((s) => [s.key, !!f[s.key]])), allowTier2: !!f.allowTier2 });
      await refreshMe();
      toast('Terima kasih, persetujuan tersimpan.', 'success');
      location.hash = '#/assessment';
    } catch (ex) { toast(ex.message, 'error'); }
  });
}
