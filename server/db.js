'use strict';
// Lapisan akses data: SQLite bawaan Node (node:sqlite) agar prototipe tanpa dependensi native.
// Untuk produksi, skema ini dapat dipindahkan ke PostgreSQL/Oracle sesuai standar TI BRI.
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = process.env.WB_DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_FILE = process.env.WB_DB_FILE || path.join(DATA_DIR, 'wellbeing.db');

let db;
const cache = new Map();

function open(file = DB_FILE) {
  db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  cache.clear();
  return db;
}

function norm(v) {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}
/** Nilai query hanya boleh teks/angka. Objek/array dari permintaan (mis. {"slotId":{}} atau ?ro=a&ro=b) = masukan tidak valid (400), bukan galat server. */
function normArgs(args) {
  return args.map((a) => {
    if (a && typeof a === 'object' && !(a instanceof Uint8Array)) throw Object.assign(new Error('Data yang dikirim tidak valid.'), { status: 400 });
    return norm(a);
  });
}
function prep(sql) {
  if (!db) open();
  let s = cache.get(sql);
  if (!s) { s = db.prepare(sql); cache.set(sql, s); }
  return s;
}
const all = (sql, ...a) => prep(sql).all(...normArgs(a));
const get = (sql, ...a) => prep(sql).get(...normArgs(a));
const run = (sql, ...a) => prep(sql).run(...normArgs(a));
function exec(sql) { if (!db) open(); db.exec(sql); }
function tx(fn) {
  if (!db) open();
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

const SCHEMA = require('./schema');

function migrate() {
  exec(SCHEMA);
  // Migrasi ringan untuk database yang dibuat versi sebelumnya.
  const cols = all('PRAGMA table_info(items)').map((c) => c.name);
  if (!cols.includes('indicator')) exec('ALTER TABLE items ADD COLUMN indicator TEXT; ALTER TABLE items ADD COLUMN tip TEXT;');
  // Instrumen 4 poin + subdimensi (hasil piloting): kolom baru & dimensi CONTEXT (bangun ulang tabel items bila CHECK lama).
  if (!all('PRAGMA table_info(instruments)').some((c) => c.name === 'source')) exec('ALTER TABLE instruments ADD COLUMN source TEXT');
  if (!all('PRAGMA table_info(items)').some((c) => c.name === 'facet')) exec("ALTER TABLE items ADD COLUMN facet TEXT; ALTER TABLE items ADD COLUMN answer_type TEXT NOT NULL DEFAULT 'LIKERT5';");
  const itemsSql = get("SELECT sql FROM sqlite_master WHERE type='table' AND name='items'")?.sql || '';
  if (!itemsSql.includes("'CONTEXT'")) {
    exec('PRAGMA foreign_keys = OFF');
    try {
      tx(() => {
        exec(`CREATE TABLE items_new(id INTEGER PRIMARY KEY, instrument_id INTEGER NOT NULL REFERENCES instruments(id), code TEXT NOT NULL,
          dimension TEXT NOT NULL CHECK(dimension IN ('PHYSIC','SOUL','SOCIAL','FINANCIAL','CONTEXT')), text TEXT NOT NULL, indicator TEXT, tip TEXT,
          reverse INTEGER NOT NULL DEFAULT 0, red_flag_threshold INTEGER, order_no INTEGER NOT NULL, is_active INTEGER NOT NULL DEFAULT 1,
          facet TEXT, answer_type TEXT NOT NULL DEFAULT 'LIKERT5', UNIQUE(instrument_id, code))`);
        exec('INSERT INTO items_new(id,instrument_id,code,dimension,text,indicator,tip,reverse,red_flag_threshold,order_no,is_active,facet,answer_type) SELECT id,instrument_id,code,dimension,text,indicator,tip,reverse,red_flag_threshold,order_no,is_active,facet,answer_type FROM items');
        exec('DROP TABLE items'); exec('ALTER TABLE items_new RENAME TO items');
      });
    } finally { exec('PRAGMA foreign_keys = ON'); }
  }
  if (!all('PRAGMA table_info(users)').some((c) => c.name === 'account_type')) exec("ALTER TABLE users ADD COLUMN account_type TEXT NOT NULL DEFAULT 'PERSONAL'");
  const pcols = all('PRAGMA table_info(programs)').map((c) => c.name);
  if (!pcols.includes('sort_order')) exec('ALTER TABLE programs ADD COLUMN sort_order INTEGER');
  for (const [c, def] of [['config', 'TEXT'], ['target', 'TEXT'], ['status', "TEXT NOT NULL DEFAULT 'TERBIT'"], ['start_date', 'TEXT'], ['end_date', 'TEXT']]) if (!pcols.includes(c)) exec(`ALTER TABLE programs ADD COLUMN ${c} ${def}`);
  if (!pcols.includes('featured')) exec('ALTER TABLE programs ADD COLUMN featured INTEGER NOT NULL DEFAULT 0');
  if (!all('PRAGMA table_info(events)').some((c) => c.name === 'target')) exec('ALTER TABLE events ADD COLUMN target TEXT');
  const ccols = all('PRAGMA table_info(communities)').map((c) => c.name); // tautan grup & sosmed, jadwal rutin, PIC, aturan main
  for (const [c, def] of [['links', 'TEXT'], ['schedule', 'TEXT'], ['pic', 'TEXT'], ['rules', 'TEXT'], ['is_active', 'INTEGER NOT NULL DEFAULT 1']]) if (!ccols.includes(c)) exec(`ALTER TABLE communities ADD COLUMN ${c} ${def}`);
  // Program Inisiatif 2.0: kolom tambahan (aditif)
  const addCols = (table, list) => { const have = all(`PRAGMA table_info(${table})`).map((c) => c.name); for (const [c, def] of list) if (!have.includes(c)) exec(`ALTER TABLE ${table} ADD COLUMN ${c} ${def}`); };
  addCols('programs', [['life_stage', 'TEXT']]);
  addCols('communities', [['requires_approval', 'INTEGER NOT NULL DEFAULT 0'], ['structure', 'TEXT'], ['wall', 'TEXT']]);
  if (!all('PRAGMA table_info(posts)').some((c) => c.name === 'ro_id')) {
    exec('ALTER TABLE posts ADD COLUMN ro_id TEXT');
    // Siaran wilayah yang sudah terbit: cakupannya diambil dari catatan audit BROADCAST.
    for (const a of all("SELECT detail FROM audit_logs WHERE action='BROADCAST'")) { try { const d = JSON.parse(a.detail || '{}'); if (d?.ro && d.post) run('UPDATE posts SET ro_id=? WHERE id=?', d.ro, d.post); } catch { /* catatan lama tidak terbaca */ } }
  }
  addCols('events', [['kind', 'TEXT'], ['meta', 'TEXT'], ['checkin_code', 'TEXT']]);
  addCols('event_regs', [['slot_id', 'INTEGER'], ['coupon', 'TEXT']]);
  addCols('contents', [['topic', 'TEXT'], ['module_code', 'TEXT'], ['points', 'TEXT']]);
  // Program Inisiatif 2.0 pada database lama: tambahkan program, komunitas resmi, dan konten yang belum ada (tidak mengubah data yang sudah ada).
  if (get("SELECT 1 FROM programs WHERE code='CTR' OR code='WAM' LIMIT 1")) {
    const INI = require('./catalog-initiatives');
    for (const [code, name, dim, kind, desc, prov, rec, effort, stage, action, life] of INI.PROGRAMS)
      run('INSERT OR IGNORE INTO programs(code,name,dimension,kind,description,provider,recurring,effort,career_stage,action,life_stage) VALUES(?,?,?,?,?,?,?,?,?,?,?)', code, name, dim, kind, desc, prov, rec, effort, stage, action, life);
    for (const [code, name, cat, dim, desc, emoji] of INI.COMMUNITIES)
      run('INSERT OR IGNORE INTO communities(code,name,category,dimension,description,emoji,requires_approval) VALUES(?,?,?,?,?,?,1)', code, name, cat, dim, desc, emoji);
    if (!get('SELECT 1 FROM contents WHERE module_code IS NOT NULL LIMIT 1')) for (const [title, type, dim, summary, dur, topic, mod, pcode, series, points] of INI.CONTENTS)
      run('INSERT INTO contents(title,type,dimension,summary,body,media_url,duration_min,series,program_code,published_at,topic,module_code,points) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', title, type, dim, summary, `${summary}\n\n${points.map((x) => `• ${x}`).join('\n')}`, type === 'ARTIKEL' ? null : 'demo', dur, series, pcode, new Date().toISOString(), topic, mod, JSON.stringify(points));
  }
  const { indicatorOf } = require('./catalog');
  for (const it of all('SELECT id, code FROM items WHERE indicator IS NULL')) { const x = indicatorOf(it.code); if (x.indicator) run('UPDATE items SET indicator=?, tip=? WHERE id=?', x.indicator, x.tip, it.id); }
  // Deskripsi instrumen yang tampil ke pegawai dipersingkat (versi lama berisi detail teknis psikometri).
  run("UPDATE instruments SET description='Cek singkat kondisi wellbeing-mu.' WHERE code='WB-MINI' AND description LIKE '%loading CFA%'");
  run("UPDATE instruments SET description='Cek wellbeing rutin setiap akhir triwulan.' WHERE code='WBA-34' AND description LIKE '%Reliabilitas%'");
}

module.exports = { open, all, get, run, exec, tx, migrate, DATA_DIR, DB_FILE, raw: () => db };
