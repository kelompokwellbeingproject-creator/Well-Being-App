'use strict';
// Pengganti server/db.js: SQLite (sql.js / WebAssembly) di dalam browser, antarmuka sama.
const SCHEMA = require('../../server/schema');
let SQL = null, db = null;
const cache = new Map();
let dirty = false;
function setSql(s) { SQL = s; }
function open(bytes) { db = bytes ? new SQL.Database(bytes) : new SQL.Database(); cache.clear(); db.exec('PRAGMA foreign_keys = ON;'); return db; }
const norm = (v) => { if (v && typeof v === 'object' && !(v instanceof Uint8Array)) throw Object.assign(new Error('Data yang dikirim tidak valid.'), { status: 400 }); return v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v; };
function prep(sql) { if (!db) open(); let s = cache.get(sql); if (!s) { s = db.prepare(sql); cache.set(sql, s); } return s; }
function all(sql, ...a) { const s = prep(sql); s.bind(a.map(norm)); const out = []; while (s.step()) out.push(s.getAsObject()); s.reset(); return out; }
function get(sql, ...a) { const s = prep(sql); s.bind(a.map(norm)); const r = s.step() ? s.getAsObject() : undefined; s.reset(); return r; }
function run(sql, ...a) {
  const s = prep(sql); s.bind(a.map(norm)); s.step(); s.reset();
  dirty = true;
  const changes = db.getRowsModified();
  const id = prep('SELECT last_insert_rowid() id'); id.step(); const lastInsertRowid = id.getAsObject().id; id.reset();
  return { changes, lastInsertRowid };
}
function exec(sql) { if (!db) open(); db.exec(sql); dirty = true; }
function tx(fn) { exec('BEGIN'); try { const r = fn(); exec('COMMIT'); return r; } catch (e) { exec('ROLLBACK'); throw e; } }
function migrate() { exec(SCHEMA); }
// sql.js membebaskan semua prepared statement saat export(), jadi cache harus dikosongkan.
function exportBytes() { const b = db.export(); cache.clear(); db.exec('PRAGMA foreign_keys = ON;'); return b; }
function takeDirty() { const d = dirty; dirty = false; return d; }
module.exports = { open, all, get, run, exec, tx, migrate, setSql, takeDirty, exportBytes, DATA_DIR: '/demo', DB_FILE: '/demo/wellbeing.db', raw: () => db };
