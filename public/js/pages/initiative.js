// Happy Physic — Program Inisiatif 2.0: FIT per Employee Life Stage, GMCU, Donor Darah, Wellness Day (+ kupon barcode), pop-up hari-H.
import { api, html, raw, safeHref, state, $, $$, on, toast, modal, confirmBox, DIM, fmtDate, fmtTime, empty } from '../core.js';
import { icon, mascot } from '../art.js';
import { rerender } from '../app.js';

const C = DIM.PHYSIC;
const hero = (title, sub, extra = '') => html`<div class="card hub-hero" style="background:${C.soft};border:0"><div class="row gap nowrap">${mascot('PHYSIC', 76, 'bounce')}<div class="grow" style="min-width:0">
  <h1 class="mb0" style="color:${C.color}">${title}</h1><p class="mb0 small">${sub}</p></div></div>${extra}</div>`;
const KIND = { CHALLENGE: ['trophy', 'Challenge'], EVENT: ['calendar', 'Kegiatan'], EDUKASI: ['book', 'Edukasi'], KOMUNITAS: ['users', 'Komunitas'], MCU: ['activity', 'Pemeriksaan'] };
const fullDate = (d) => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// ---------------- FIT: program per tahap ----------------
export async function fitHub(view) {
  const d = await api.get('/api/physic/fit');
  const prog = (p) => html`<a class="fit-prog" href="${safeHref(p.action, '#/program/' + p.code)}"><span class="fit-ico">${icon(KIND[p.kind]?.[0] || 'sparkle', 16)}</span><span class="grow"><b>${p.name}</b><small>${p.description}</small></span>${p.joined ? html`<span class="badge ok xs">Diikuti</span>` : ''}</a>`;
  view.innerHTML = html`<div class="stack">
    ${hero('Happy Physic · FIT Journey', html`Program kebugaran mengikuti <b>Employee Life Stage</b>. Kamu di tahap <b>${d.stage.label}</b> (${d.stage.who.split(' · ')[0]}, masa kerja ±${d.stage.years} tahun).`)}
    <section class="card"><div class="card-head"><div><h3 class="mb0">Perjalanan FIT sepanjang karier</h3><p class="xs muted mb0">Tahapmu ditandai. Semua program tetap terbuka untuk siapa pun.</p></div></div>
      <ol class="fit-flow" aria-label="Tahapan FIT">${d.stages.map((s) => html`<li class="fit-stage ${s.mine ? 'mine' : ''}" style="--c:${s.color}">
        <div class="fit-head"><span class="fit-phase">${s.phase}</span><b>${s.label}</b><small>${s.who}</small><em>${s.tag}</em>${s.mine ? html`<span class="badge xs" style="background:${s.color};color:#fff">Tahapmu</span>` : ''}</div>
        <div class="fit-list">${s.programs.map(prog)}</div></li>`)}</ol></section>
    <section class="card"><h3>Program fondasi Happy Physic</h3><div class="grid g-auto">${d.foundation.map((p) => html`<a class="rec" href="${safeHref(p.action, '#/program/' + p.code)}"><div class="rec-ico" style="background:${C.soft};color:${C.color}">${icon(KIND[p.kind]?.[0] || 'sparkle', 20)}</div><div class="grow"><b class="small">${p.name}</b><p class="xs muted mb0 clamp2">${p.description}</p></div>${icon('right', 16)}</a>`)}</div>
      <div class="alert mt">${icon('sparkle', 18)}<div class="small"><b>Personalisasi:</b> urutan & intensitas program (mis. 30 Days Fit Start) disesuaikan dengan tahap karier dan hasil assessment-mu — tanpa menutup akses program lain.</div></div></section></div>`;
}

// ---------------- GMCU ----------------
export async function gmcu(view) {
  const d = await api.get('/api/gmcu');
  const last = d.history[0];
  view.innerHTML = html`<div class="stack">
    ${hero('GMCU — General Medical Check Up', html`Tahapmu: <b>${d.stage.label}</b>. ${d.advice}`)}
    <div class="grid g-main">
      <section class="card">${d.has_history ? html`<div class="card-head"><div><h3 class="mb0">Hal yang perlu kamu jaga</h3><p class="xs muted mb0">Dari MCU terakhir ${fmtDate(last.exam_date, { dateStyle: 'long' })} · ${last.provider}</p></div></div>
          ${d.focus.length ? html`<div class="list">${d.focus.map((f) => html`<div class="mcu-item"><div class="row gap nowrap"><span class="badge mid xs">Perlu dijaga</span><b class="small grow">${f.name}</b><span class="small"><b>${f.value}</b> ${f.unit}</span></div>
            <div class="xs muted">Normal: ${f.normal}</div><p class="small mb0">💡 ${f.advice || 'Konsultasikan dengan dokter BRIMEDIKA.'}</p></div>`)}</div>`
            : html`<div class="alert ok">${icon('heart', 18)}<div class="small">Hasil MCU terakhirmu dalam batas normal. Pertahankan pola hidup sehat!</div></div>`}
          <details class="mt"><summary class="small bold" style="cursor:pointer">Riwayat MCU (${d.history.length})</summary>${d.history.map((h) => html`<div class="mt"><b class="small">${fmtDate(h.exam_date, { dateStyle: 'long' })}</b>
            <table class="tbl mt-xs"><tbody>${h.items.map((x) => html`<tr><td>${x.name}</td><td class="num">${x.value} ${x.unit}</td><td>${x.status === 'NORMAL' ? html`<span class="badge ok xs">Normal</span>` : html`<span class="badge mid xs">Perlu dijaga</span>`}</td></tr>`)}</tbody></table></div>`)}</details>
          <p class="xs muted mt mb0">${icon('lock', 12)} Hanya kamu yang melihat data ini. Temuan yang memerlukan penanganan medis disampaikan langsung oleh dokter, tidak ditampilkan di aplikasi.</p>`
        : html`<h3>Kamu belum punya riwayat MCU</h3><p class="small">Yuk cek kesehatan! Pemeriksaan dasar membantumu mengenali kondisi tubuh sejak dini — ikuti mini MCU gratis di bawah.</p>
          <div class="alert">${icon('activity', 18)}<div class="small">Mini MCU gratis memeriksa: ${d.mini_checks.join(', ')}.</div></div>`}
        <div class="row gap wrap mt"><a class="btn primary" href="${safeHref(d.consult.href)}">${icon('phone', 16)} ${d.consult.label}</a><a class="btn ghost" href="#/program/MCU-REM">Atur pengingat MCU tahunan</a></div></section>
      <section class="card"><h3>Mini MCU gratis terdekat</h3>${d.mini.length ? html`<div class="list">${d.mini.map((e) => html`<a class="ev-item" href="#/calendar?event=${e.id}" style="color:inherit;text-decoration:none">
          <div class="ev-date"><small>${new Date(e.start_at).toLocaleDateString('id-ID', { month: 'short' })}</small><b>${new Date(e.start_at).getDate()}</b></div><div class="grow" style="min-width:0"><b class="small">${e.title}</b><div class="xs muted">${fmtTime(e.start_at)} · ${e.location}</div></div>${e.my_status === 'TERDAFTAR' ? html`<span class="badge ok xs">Terdaftar</span>` : ''}</a>`)}</div>`
        : empty('Belum ada jadwal mini MCU di wilayahmu.', '🩺')}
        <div class="chips mt">${d.mini_checks.map((x) => html`<span class="leaf">${x}</span>`)}</div></section></div></div>`;
}

// ---------------- Donor Darah ----------------
export async function donor(view) {
  const d = await api.get('/api/donor');
  const evCard = (e) => html`<article class="card donor-card" data-ev="${e.id}">
    <div class="card-head"><div><h3 class="mb0">${e.title}</h3><p class="small muted mb0">${fullDate(e.start_at)} · ${e.location}</p></div>${e.mine ? html`<span class="badge ok">Terdaftar</span>` : ''}</div>
    ${e.mine ? html`<div class="ticket"><div class="ticket-l">🩸</div><div class="grow"><b>Jam donormu: ${fmtTime(e.mine.slot?.start_at || e.start_at)}</b><div class="xs muted">Datang 10 menit lebih awal · bawa KTP · sudah sarapan</div><div class="xs">Pengingat dikirim H-1 dan pada hari-H.</div></div>
      <button class="btn sm ghost" data-cancel="${e.id}">Batalkan</button></div><p class="xs muted mt-xs">Ingin ganti jam? Pilih jam lain di bawah.</p>` : html`<p class="small">Pilih jam donor — sisa kuota per jam terlihat agar tidak perlu mengantre.</p>`}
    <div class="slot-grid" role="group" aria-label="Pilihan jam">${e.slots.map((s) => {
      const full = s.left <= 0; const mine = e.mine?.slot_id === s.id; const pct = Math.round(((s.quota - s.left) / s.quota) * 100);
      return html`<button type="button" class="slot ${mine ? 'mine' : ''} ${full ? 'full' : ''}" data-slot="${s.id}" data-e="${e.id}" ${full && !mine ? 'disabled' : ''} aria-pressed="${String(mine)}">
        <b>${fmtTime(s.start_at)}</b><span class="pbar"><span style="width:${pct}%"></span></span><small>${mine ? 'Jam pilihanmu' : full ? 'Penuh' : `Sisa ${s.left} dari ${s.quota}`}</small></button>`;
    })}</div></article>`;
  view.innerHTML = html`<div class="stack">
    ${hero('Donor Darah BRILiaN', html`Setetes darahmu, harapan bagi sesama. ${d.donated ? html`Kamu sudah berdonor <b>${d.donated}×</b> lewat BRIVANA — terima kasih! ❤️` : 'Daftar dengan PN-mu dan pilih jam yang nyaman.'}`)}
    <div class="grid g-main"><div class="stack">${d.events.length ? d.events.map(evCard) : html`<div class="card">${empty('Belum ada jadwal donor darah di wilayahmu.', '🩸')}</div>`}</div>
      <aside class="card"><h3>Syarat donor</h3><ul class="small check-list">${d.requirements.map((r) => html`<li>${r}</li>`)}</ul>
        <h3 class="mt">Alurnya</h3><ol class="flow-steps small"><li>Pilih kegiatan & jam</li><li>Terima konfirmasi + pengingat H-1</li><li>Pop-up pengingat di hari-H</li><li>Datang, cek kesehatan oleh PMI, donor</li></ol></aside></div></div>`;
  on(view, 'click', '[data-slot]', async (e, b) => {
    if (b.classList.contains('mine')) return;
    const moving = !!b.closest('.donor-card')?.querySelector('.slot.mine');
    if (!(await confirmBox(moving ? `Pindah jadwal donor ke pukul ${b.querySelector('b').textContent}?` : `Daftar donor pukul ${b.querySelector('b').textContent}?`, { ok: moving ? 'Pindahkan' : 'Daftar' }))) return;
    try { await api.post(`/api/donor/${b.dataset.e}/register`, { slot_id: Number(b.dataset.slot) }); toast('Terdaftar! Sampai jumpa di lokasi donor 🩸', 'success'); rerender(); } catch (ex) { toast(ex.message, 'error'); rerender(); }
  });
  on(view, 'click', '[data-cancel]', async (e, b) => { if (await confirmBox('Batalkan pendaftaran donor?', { danger: true })) { await api.post(`/api/donor/${b.dataset.cancel}/cancel`); toast('Pendaftaran dibatalkan.'); rerender(); } });
}

// ---------------- Wellness Day ----------------
// Code 39 (n = sempit, w = lebar; bar-spasi bergantian) — kupon dapat dipindai di booth.
const C39 = { 0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw', 5: 'wnnwwnnnn', 6: 'nnwwwnnnn', 7: 'nnnwnnwnw', 8: 'wnnwnnwnn', 9: 'nnwwnnwnn',
  A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn', K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn',
  N: 'nnnnwnnww', O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn', S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '*': 'nwnnwnwnn' };
export function barcodeSvg(text, h = 64) {
  const chars = `*${String(text).toUpperCase().replace(/[^0-9A-Z-]/g, '')}*`.split('');
  let x = 10; const bars = [];
  for (const ch of chars) { [...C39[ch]].forEach((w, i) => { const wd = w === 'w' ? 3 : 1; if (i % 2 === 0) bars.push(`<rect x="${x}" y="0" width="${wd}" height="${h}"/>`); x += wd; }); x += 1; }
  return raw(`<svg class="barcode" viewBox="0 0 ${x + 10} ${h}" preserveAspectRatio="none" role="img" aria-label="Barcode ${String(text).replace(/[^0-9A-Z-]/gi, '')}"><rect width="100%" height="100%" fill="#fff"/><g fill="#0B1E3A">${bars.join('')}</g></svg>`);
}
const couponHtml = (e) => html`<div class="coupon"><div class="coupon-top"><b>${e.title}</b><span class="xs">${fullDate(e.start_at)} · ${fmtTime(e.start_at)}–${fmtTime(e.end_at)}</span><span class="xs">${e.location}</span></div>
  <div class="coupon-code">${barcodeSvg(e.mine.coupon)}<code>${e.mine.coupon}</code></div><p class="xs muted mb0 center">Tunjukkan barcode ini di setiap booth. Satu kupon per pegawai.</p></div>`;
export async function wellnessDay(view) {
  const d = await api.get('/api/wellness');
  const card = (e) => html`<article class="card wd-card">
    <div class="card-head"><div><h3 class="mb0">${e.title}</h3><p class="small muted mb0">${fullDate(e.start_at)} · ${fmtTime(e.start_at)}–${fmtTime(e.end_at)} · ${e.location}</p></div>
      ${e.mine ? html`<span class="badge ok">Terdaftar</span>` : e.open ? html`<span class="badge orange">Pendaftaran dibuka</span>` : html`<span class="badge gray">Dibuka ${fmtDate(e.opens_at, { day: 'numeric', month: 'short' })}</span>`}</div>
    <div class="booth-grid">${(e.meta.booths || []).map((b) => html`<div class="booth"><span class="booth-e" aria-hidden="true">${b.icon}</span><b class="small">${b.name}</b><small>${b.desc}</small></div>`)}</div>
    <div class="row gap wrap mt">${e.mine ? html`<button class="btn primary" data-coupon="${e.id}">${icon('grid', 16)} Lihat kupon barcode</button><button class="btn ghost sm" data-wcancel="${e.id}">Batalkan</button>`
      : e.open ? html`<button class="btn primary" data-wreg="${e.id}">Daftar sekarang</button><span class="xs muted">${e.registered}${e.quota ? ` / ${e.quota}` : ''} pendaftar</span>`
        : html`<button class="btn" disabled>Daftar</button><span class="xs muted">Pendaftaran online dibuka H-${d.open_days} (${fmtDate(e.opens_at, { dateStyle: 'long' })}).</span>`}</div></article>`;
  view.innerHTML = html`<div class="stack">
    ${hero('Wellness Day', 'Satu hari penuh untuk kesehatanmu: mini MCU, BRILiaN Talks, vaksin gratis, art journaling, dan booth lainnya. Daftar online → dapat kupon barcode → tunjukkan di booth.')}
    <ol class="flow-row" aria-label="Alur Wellness Day"><li><b>1</b>Daftar online (H-${d.open_days})</li><li><b>2</b>Kupon barcode terbit</li><li><b>3</b>Pengingat H-1</li><li><b>4</b>Pindai di booth</li></ol>
    ${d.events.length ? d.events.map(card) : html`<div class="card">${empty('Belum ada Wellness Day terjadwal di wilayahmu.', '🌿')}</div>`}</div>`;
  const find = (id) => d.events.find((x) => x.id === Number(id));
  const showCoupon = (e) => modal(html`${couponHtml(e)}<div class="row gap mt"><button class="btn primary block" data-x>Tutup</button></div>`, { label: 'Kupon Wellness Day', onMount: (m, close) => on(m, 'click', '[data-x]', () => close()) });
  on(view, 'click', '[data-coupon]', (ev, b) => showCoupon(find(b.dataset.coupon)));
  on(view, 'click', '[data-wreg]', async (ev, b) => { b.disabled = true; try { const r = await api.post(`/api/wellness/${b.dataset.wreg}/register`); toast('Kupon Wellness Day siap! 🎟️', 'success'); await rerender(); showCoupon(r.event); } catch (ex) { b.disabled = false; toast(ex.message, 'error'); } });
  on(view, 'click', '[data-wcancel]', async (ev, b) => { if (await confirmBox('Batalkan pendaftaran Wellness Day? Kupon akan hangus.', { danger: true })) { await api.post(`/api/wellness/${b.dataset.wcancel}/cancel`); rerender(); } });
}

// ---------------- Pop-up hari-H (donor & Wellness Day) ----------------
/** Mengembalikan true bila pop-up ditampilkan (menggantikan pop-up mood hari itu). */
export async function dayHPopup(me) {
  const key = `wb-dayH-${me.user.id}-${new Date(me.today).toISOString().slice(0, 10)}`;
  try { if (localStorage.getItem(key)) return false; } catch { return false; }
  const rows = await api.get('/api/today').catch(() => []);
  if (!rows.length) return false;
  try { localStorage.setItem(key, '1'); } catch { /* */ }
  const r = rows[0];
  modal(html`<div class="center"><div style="font-size:2.6rem" aria-hidden="true">${r.kind === 'DONOR' ? '🩸' : '🌿'}</div><h2>Hari ini: ${r.title}</h2>
    <p>${r.kind === 'DONOR' ? html`Jam donormu pukul <b>${fmtTime(r.slot_at || r.start_at)}</b>` : html`Mulai pukul <b>${fmtTime(r.start_at)}</b>`} · ${r.location}</p>
    <p class="small muted">${r.kind === 'DONOR' ? 'Pastikan sudah sarapan, cukup tidur, dan bawa KTP.' : 'Siapkan kupon barcode-mu untuk dipindai di setiap booth.'}</p></div>
    <div class="row gap mt"><a class="btn primary grow" href="${r.kind === 'DONOR' ? '#/donor' : '#/wellness-day'}" data-x>${r.kind === 'DONOR' ? 'Lihat detail' : 'Buka kupon'}</a><button class="btn ghost" data-x>Tutup</button></div>`,
  { label: `Pengingat ${r.title}`, onMount: (m, close) => on(m, 'click', '[data-x]', () => close()) });
  return true;
}
