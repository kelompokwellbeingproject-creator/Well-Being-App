// Mood tracker "Bagaimana keadaanmu hari ini?" dengan metafora cuaca beranimasi.
import { api, html, modal, toast, state, MOODS, MOOD_KEYS, $$ } from '../core.js';
import { weather } from '../art.js';

export const moodPicker = (selected = null) => html`<div class="mood-grid" role="group" aria-label="Pilih kondisi perasaanmu">
  ${MOOD_KEYS.map((k) => html`<button type="button" class="mood-opt" data-mood="${k}" aria-pressed="${selected === k}">${weather(k, 58)}<b>${MOODS[k].label}</b><small>${MOODS[k].feel}</small></button>`)}</div>`;

export function bindPicker(root, onPick) {
  $$('[data-mood]', root).forEach((b) => b.addEventListener('click', () => {
    $$('[data-mood]', root).forEach((x) => x.setAttribute('aria-pressed', 'false'));
    b.setAttribute('aria-pressed', 'true');
    onPick(b.dataset.mood);
  }));
}

export async function saveMood(mood, note = '') {
  const r = await api.post('/api/mood', { mood, note });
  if (state.me) state.me.moodToday = mood;
  return r;
}

export function supportNudge() {
  modal(html`<div class="center">${weather('HUJAN', 88)}<h2>Terima kasih sudah jujur dengan perasaanmu 💙</h2>
    <p class="muted">Hari yang berat bisa dialami siapa saja. Jika kamu ingin bercerita, Teman Cerita HSC siap mendengarkan secara rahasia. Pilihan ini sepenuhnya milikmu — tidak ada yang diberi tahu.</p>
    <div class="row gap" style="justify-content:center"><a class="btn primary" href="#/booking/HSC" data-close>Booking Teman Cerita</a><a class="btn ghost" href="#/soul-journey?do=BREATH" data-close>Coba latihan napas</a></div></div>`, { label: 'Dukungan' });
}

export function moodModal() {
  let pick = state.me?.moodToday || null; const again = !!pick; // sudah check-in: pilihan sebelumnya ditandai
  const name = state.me?.user?.name?.split(' ')[0] || '';
  modal(html`<div class="center"><h2>Bagaimana perasaanmu hari ini, ${name}?</h2><p class="muted small">Ceritakan sedikit tentang perasaanmu. Hanya kamu yang melihat catatan pribadimu.</p></div>
    ${moodPicker(pick)}
    <label class="field mt"><span>Catatan singkat (opsional)</span><textarea name="note" rows="2" maxlength="500" placeholder="${again ? 'Kosongkan bila catatan sebelumnya tidak perlu diganti' : 'Apa yang membuatmu merasa begitu?'}"></textarea></label>
    <button class="btn primary block" data-save ${again ? '' : 'disabled'}>${again ? 'Simpan perubahan' : 'Lanjutkan'}</button>
    <p class="xs muted center mt mb0">Muncul maksimal 1 kali sehari. Hasil mood check-in tidak mengubah kategori hasil assessment.</p>`, {
    label: 'Mood check-in',
    onMount: (m, close) => {
      bindPicker(m, (k) => { pick = k; m.querySelector('[data-save]').disabled = false; });
      m.querySelector('[data-save]').onclick = async (ev) => {
        const b = ev.currentTarget; b.disabled = true; // cegah kirim ganda
        try {
          const r = await saveMood(pick, m.querySelector('textarea').value);
          close();
          toast(`Mood hari ini: ${MOODS[pick].label} — tercatat ✨`, 'success');
          if (r.offerSupport) setTimeout(supportNudge, 400);
          window.dispatchEvent(new Event('wb-mood'));
        } catch (e) { b.disabled = false; toast(e.message, 'error'); }
      };
    },
  });
}
