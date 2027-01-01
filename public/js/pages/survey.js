// Survei pegawai — satu kali jawab, anonim di laporan (hanya agregat ≥ batas anonimitas).
import { api, html, $, toast, fmtDate, empty } from '../core.js';
import { icon } from '../art.js';

const LIKERT = ['Sangat tidak setuju', 'Tidak setuju', 'Netral', 'Setuju', 'Sangat setuju'];

export async function surveyPage(view, params) {
  let s;
  try { s = await api.get(`/api/surveys/${params.id}`); } catch (e) { view.innerHTML = html`<div class="card">${empty(e.message, '🗳️')}</div>`; return; }
  document.getElementById('page-title').textContent = s.title;
  if (s.answered) { view.innerHTML = html`<div class="card center" style="max-width:640px">${empty('Kamu sudah mengisi survei ini. Terima kasih atas masukanmu! 💙', '✅')}<a class="btn" href="#/home">Kembali ke beranda</a></div>`; return; }
  view.innerHTML = html`<form class="stack" style="max-width:760px" data-sv>
    <div class="card"><h2 class="mb0">${s.title}</h2>${s.description ? html`<p class="mt">${s.description}</p>` : ''}
      <p class="xs muted mb0">${icon('lock', 14)} Jawabanmu anonim — hanya dilaporkan secara agregat (minimal 5 orang) dan tidak memengaruhi penilaian kinerja.${s.end_date ? ` Survei ditutup ${fmtDate(s.end_date)}.` : ''}</p></div>
    ${s.questions.map((q, i) => html`<fieldset class="card sv-item"><legend class="small"><b>${i + 1}. ${q.text}</b>${q.required ? '' : html` <span class="xs muted">(opsional)</span>`}</legend>
      ${q.type === 'LIKERT5' ? html`<div class="sv-likert">${LIKERT.map((l, k) => html`<label><input type="radio" name="${q.id}" value="${k + 1}"><span><b>${k + 1}</b>${l}</span></label>`)}</div>`
      : q.type === 'PILIHAN' ? html`<div class="stack" style="gap:6px">${q.options.map((o) => html`<label class="check"><input type="radio" name="${q.id}" value="${o}"> ${o}</label>`)}</div>`
      : s.allow_text ? html`<textarea name="${q.id}" aria-label="${q.text}" rows="3" maxlength="500" placeholder="Tulis jawabanmu (hindari menyebut nama atau identitas)"></textarea>` : ''}</fieldset>`)}
    <div class="row gap"><button class="btn primary">Kirim jawaban</button><a class="btn ghost" href="#/home">Nanti saja</a></div></form>`;
  $('[data-sv]', view).addEventListener('submit', async (e) => {
    e.preventDefault();
    const answers = {};
    for (const q of s.questions) {
      const el = q.type === 'TEKS' ? $(`[name="${q.id}"]`, view) : $(`[name="${q.id}"]:checked`, view);
      if (el && el.value) answers[q.id] = el.value;
    }
    try { await api.post(`/api/surveys/${s.id}/respond`, { answers }); toast('Terima kasih! Jawabanmu sudah terkirim.', 'success'); location.hash = '#/home'; } catch (ex) { toast(ex.message, 'error'); }
  });

}
