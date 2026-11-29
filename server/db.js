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
function normArgs(args) {
  return args.map((a) =>
    a && typeof a === 'object' && !Array.isArray(a) && !(a instanceof Uint8Array)
      ? Object.fromEntries(Object.entries(a).map(([k, v]) => [k, norm(v)]))
      : norm(a)
  );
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

const SCHEMA = `
CREATE TABLE IF NOT EXISTS units(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL,
  parent_id TEXT REFERENCES units(id), ro_id TEXT, path TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, pn TEXT UNIQUE NOT NULL CHECK(length(pn)=8),
  name TEXT NOT NULL, email TEXT, phone TEXT, password_hash TEXT NOT NULL,
  gender TEXT, birth_date TEXT, join_date TEXT, position TEXT, job_grade INTEGER,
  employment_type TEXT, unit_id TEXT REFERENCES units(id), ro_id TEXT,
  leads_unit_id TEXT REFERENCES units(id), provider_type TEXT,
  onboarded_at TEXT, prefs TEXT NOT NULL DEFAULT '{}', is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS ix_users_unit ON users(unit_id);
CREATE INDEX IF NOT EXISTS ix_users_ro ON users(ro_id);

CREATE TABLE IF NOT EXISTS user_roles(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL,
  PRIMARY KEY(user_id, role));

CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL, last_seen TEXT NOT NULL, expires_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS consents(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version TEXT NOT NULL, purposes TEXT NOT NULL, allow_tier2 INTEGER NOT NULL DEFAULT 0,
  given_at TEXT NOT NULL, withdrawn_at TEXT);

CREATE TABLE IF NOT EXISTS instruments(
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL,
  version TEXT NOT NULL, status TEXT NOT NULL, description TEXT, is_active INTEGER NOT NULL DEFAULT 1);

CREATE TABLE IF NOT EXISTS items(
  id INTEGER PRIMARY KEY, instrument_id INTEGER NOT NULL REFERENCES instruments(id),
  code TEXT NOT NULL, dimension TEXT NOT NULL CHECK(dimension IN ('PHYSIC','SOUL','SOCIAL','FINANCIAL')),
  text TEXT NOT NULL, reverse INTEGER NOT NULL DEFAULT 0, red_flag_threshold INTEGER,
  order_no INTEGER NOT NULL, is_active INTEGER NOT NULL DEFAULT 1, UNIQUE(instrument_id, code));

CREATE TABLE IF NOT EXISTS assessments(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  instrument_id INTEGER NOT NULL REFERENCES instruments(id), status TEXT NOT NULL,
  period_code TEXT, is_voluntary INTEGER NOT NULL DEFAULT 0, red_flag INTEGER NOT NULL DEFAULT 0,
  overall REAL, started_at TEXT NOT NULL, updated_at TEXT NOT NULL, submitted_at TEXT);
CREATE INDEX IF NOT EXISTS ix_ass_user ON assessments(user_id, status);
CREATE INDEX IF NOT EXISTS ix_ass_period ON assessments(period_code, status);

CREATE TABLE IF NOT EXISTS answers(
  assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  item_id INTEGER NOT NULL REFERENCES items(id), value INTEGER NOT NULL CHECK(value BETWEEN 1 AND 5),
  PRIMARY KEY(assessment_id, item_id));

CREATE TABLE IF NOT EXISTS scores(
  assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  dimension TEXT NOT NULL, score REAL NOT NULL, category TEXT NOT NULL,
  PRIMARY KEY(assessment_id, dimension));

CREATE TABLE IF NOT EXISTS referrals(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assessment_id INTEGER REFERENCES assessments(id) ON DELETE SET NULL,
  tier INTEGER NOT NULL, status TEXT NOT NULL, consent_contact INTEGER,
  provider_id INTEGER REFERENCES users(id), due_at TEXT, created_at TEXT NOT NULL,
  responded_at TEXT, contacted_at TEXT, closed_at TEXT, reminder_sent_at TEXT, notes_enc TEXT);

CREATE TABLE IF NOT EXISTS moods(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL, mood TEXT NOT NULL, note_enc TEXT, created_at TEXT NOT NULL,
  UNIQUE(user_id, date));

CREATE TABLE IF NOT EXISTS programs(
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, dimension TEXT NOT NULL,
  kind TEXT NOT NULL, description TEXT, provider TEXT, recurring INTEGER NOT NULL DEFAULT 0,
  effort INTEGER NOT NULL DEFAULT 2, career_stage TEXT, ro_id TEXT, action TEXT,
  is_active INTEGER NOT NULL DEFAULT 1);

CREATE TABLE IF NOT EXISTS recommendation_map(
  id INTEGER PRIMARY KEY, dimension TEXT NOT NULL, category TEXT NOT NULL,
  program_code TEXT NOT NULL, priority INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS communities(
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL,
  dimension TEXT NOT NULL, description TEXT, emoji TEXT);
CREATE TABLE IF NOT EXISTS community_members(
  community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, joined_at TEXT NOT NULL,
  PRIMARY KEY(community_id, user_id));
CREATE TABLE IF NOT EXISTS messages(
  id INTEGER PRIMARY KEY, community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL, created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS events(
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT, dimension TEXT,
  program_id INTEGER REFERENCES programs(id), community_id INTEGER REFERENCES communities(id),
  ro_id TEXT, start_at TEXT NOT NULL, end_at TEXT, location TEXT, mode TEXT, quota INTEGER,
  created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS event_regs(
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, status TEXT NOT NULL,
  registered_at TEXT NOT NULL, checkin_at TEXT, feedback_rating INTEGER, feedback_text TEXT,
  PRIMARY KEY(event_id, user_id));

CREATE TABLE IF NOT EXISTS provider_slots(
  id INTEGER PRIMARY KEY, provider_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_at TEXT NOT NULL, mode TEXT NOT NULL, is_booked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS bookings(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL, provider_id INTEGER REFERENCES users(id), slot_id INTEGER REFERENCES provider_slots(id),
  start_at TEXT NOT NULL, mode TEXT, status TEXT NOT NULL, topic TEXT, notes_enc TEXT, created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS participations(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id INTEGER REFERENCES programs(id), activity TEXT NOT NULL, ref TEXT, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_part_user ON participations(user_id, created_at);

CREATE TABLE IF NOT EXISTS challenge_logs(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id INTEGER NOT NULL REFERENCES programs(id), date TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 0, km REAL NOT NULL DEFAULT 0, kcal INTEGER NOT NULL DEFAULT 0,
  activity TEXT, created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS contents(
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, type TEXT NOT NULL, dimension TEXT NOT NULL,
  summary TEXT, body TEXT, media_url TEXT, duration_min INTEGER, career_stage TEXT, series TEXT,
  program_code TEXT, published_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS content_views(
  content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, viewed_at TEXT NOT NULL,
  PRIMARY KEY(content_id, user_id));

CREATE TABLE IF NOT EXISTS posts(
  id INTEGER PRIMARY KEY, author TEXT NOT NULL, community_id INTEGER REFERENCES communities(id),
  dimension TEXT, title TEXT NOT NULL, body TEXT NOT NULL, image TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS post_likes(
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(post_id, user_id));

CREATE TABLE IF NOT EXISTS notifications(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL, title TEXT NOT NULL, body TEXT, link TEXT, dedupe_key TEXT UNIQUE,
  created_at TEXT NOT NULL, read_at TEXT);
CREATE INDEX IF NOT EXISTS ix_notif_user ON notifications(user_id, read_at);

CREATE TABLE IF NOT EXISTS settings(
  key TEXT PRIMARY KEY, value TEXT NOT NULL, label TEXT NOT NULL, unit TEXT, grp TEXT, rule TEXT);

CREATE TABLE IF NOT EXISTS access_grants(
  id INTEGER PRIMARY KEY, grantee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL, ro_id TEXT, reason TEXT NOT NULL, granted_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT);

CREATE TABLE IF NOT EXISTS audit_logs(
  id INTEGER PRIMARY KEY, actor_id INTEGER, actor_pn TEXT, action TEXT NOT NULL,
  target_user_id INTEGER, detail TEXT, ip TEXT, created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS deletion_requests(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT, status TEXT NOT NULL, requested_at TEXT NOT NULL, processed_at TEXT, processed_by INTEGER);

CREATE TABLE IF NOT EXISTS job_runs(
  id INTEGER PRIMARY KEY, job TEXT NOT NULL, ran_at TEXT NOT NULL, result TEXT);
`;

function migrate() { exec(SCHEMA); }

module.exports = { open, all, get, run, exec, tx, migrate, DATA_DIR, DB_FILE, raw: () => db };
