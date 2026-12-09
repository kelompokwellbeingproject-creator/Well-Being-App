// Titik masuk versi HTML statis: inisialisasi SQLite (WebAssembly) di browser, data dummy, lalu SPA yang sama.
import initSqlJs from 'sql.js/dist/sql-wasm.js';
import wasmBinary from 'sql.js/dist/sql-wasm.wasm';
import server from './server.js';

const DB_KEY = 'wellbeing-db', VERSION = 'v12';
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('wb-demo', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function load() { try { const d = await idb(); return await new Promise((ok) => { const g = d.transaction('kv').objectStore('kv').get(DB_KEY + VERSION); g.onsuccess = () => ok(g.result || null); g.onerror = () => ok(null); }); } catch { return null; } }
async function save() { try { const d = await idb(); d.transaction('kv', 'readwrite').objectStore('kv').put(server.db.exportBytes(), DB_KEY + VERSION); } catch { /* penyimpanan tidak tersedia: data hanya selama tab terbuka */ } }
let saveTimer = null;
const scheduleSave = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 250); };
addEventListener('pagehide', () => { clearTimeout(saveTimer); save(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(saveTimer); save(); } });

async function boot() {
  const root = document.getElementById('root');
  const SQL = await initSqlJs({ wasmBinary });
  server.db.setSql(SQL);
  const saved = await load();
  if (saved) { server.db.open(saved); server.params.invalidate(); }
  else {
    root.innerHTML = '<div class="loading"><span class="spinner"></span> Menyiapkan data demo (sekali saja)…</div>';
    await new Promise((r) => setTimeout(r, 30));
    server.seed();
    server.params.invalidate();
    await save();
  }
  server.db.takeDirty();
  server.jobs.runAll();
  setInterval(() => { server.jobs.runAll(); if (server.db.takeDirty()) scheduleSave(); }, 15 * 60e3);

  window.WB_DEMO = {
    async request(method, url, body) {
      const r = await server.handle(method, url, body ? JSON.parse(JSON.stringify(body)) : undefined);
      if (url.startsWith('/api/me') && r.status === 200) server.setCurrentUser(r.data.user.id);
      if (url.startsWith('/api/auth/logout')) server.setCurrentUser(null);
      if (server.db.takeDirty()) scheduleSave();
      return r;
    },
    async download(url) {
      const r = await server.handle('GET', url);
      if (r.status >= 400) { alert(r.data?.error || 'Gagal mengunduh.'); return; }
      const name = (/filename="([^"]+)"/.exec(r.headers['content-disposition'] || '') || [])[1] || 'unduhan.txt';
      const content = typeof r.data === 'string' ? r.data : JSON.stringify(r.data, null, 2);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([content], { type: name.endsWith('.csv') ? 'text/csv' : 'application/json' }));
      a.download = name; document.body.append(a); a.click(); a.remove();
    },
    onEvent: (f) => server.setListener(f),
    async reset() {
      if (!confirm('Kembalikan seluruh data demo ke kondisi awal? Semua perubahan di browser ini akan hilang.')) return;
      try { const d = await idb(); d.transaction('kv', 'readwrite').objectStore('kv').clear(); } catch { /* */ }
      try { localStorage.clear(); } catch { /* */ }
      await new Promise((r) => setTimeout(r, 300));
      location.hash = '#/login'; location.reload();
    },
  };

  const badge = document.createElement('button');
  badge.className = 'demo-badge'; badge.type = 'button';
  badge.title = 'Versi demo: data tersimpan di browser ini saja. Klik untuk reset data.';
  badge.textContent = 'DEMO · Reset data';
  badge.addEventListener('click', () => window.WB_DEMO.reset());
  document.body.append(badge);

  await import('../public/js/app.js');
}

boot().catch((e) => {
  console.error(e);
  document.getElementById('root').innerHTML = `<div class="card" style="margin:24px"><b>Demo gagal dimuat.</b><p>${String(e.message || e)}</p><p>Gunakan Chrome/Edge versi terbaru.</p></div>`;
});
