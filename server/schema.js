'use strict';
// Skema database (dipakai server Node.js dan versi demo HTML statis).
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
  account_type TEXT NOT NULL DEFAULT 'PERSONAL', -- PERSONAL (pegawai/mitra) | FUNGSIONAL (akun admin tanpa identitas pribadi)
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
  version TEXT NOT NULL, status TEXT NOT NULL, description TEXT, is_active INTEGER NOT NULL DEFAULT 1, source TEXT);

CREATE TABLE IF NOT EXISTS items(
  id INTEGER PRIMARY KEY, instrument_id INTEGER NOT NULL REFERENCES instruments(id),
  code TEXT NOT NULL, dimension TEXT NOT NULL CHECK(dimension IN ('PHYSIC','SOUL','SOCIAL','FINANCIAL','CONTEXT')),
  text TEXT NOT NULL, indicator TEXT, tip TEXT, reverse INTEGER NOT NULL DEFAULT 0, red_flag_threshold INTEGER,
  order_no INTEGER NOT NULL, is_active INTEGER NOT NULL DEFAULT 1, facet TEXT, answer_type TEXT NOT NULL DEFAULT 'LIKERT5', UNIQUE(instrument_id, code));

CREATE INDEX IF NOT EXISTS ix_consents_user ON consents(user_id, id);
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

-- Skor subdimensi (facet) — termasuk konteks kerja (CONTEXT) yang tidak masuk skor pilar.
CREATE TABLE IF NOT EXISTS facet_scores(
  assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  facet TEXT NOT NULL, pillar TEXT NOT NULL, score REAL NOT NULL, category TEXT NOT NULL,
  PRIMARY KEY(assessment_id, facet));

-- Dataset hasil piloting / studi eksternal: HANYA agregat (N >= batas anonimitas), tanpa data individu.
CREATE TABLE IF NOT EXISTS pilot_datasets(
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, period_label TEXT, n INTEGER NOT NULL, data TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1, created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL);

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
  is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER, featured INTEGER NOT NULL DEFAULT 0,
  config TEXT, target TEXT, status TEXT NOT NULL DEFAULT 'TERBIT', start_date TEXT, end_date TEXT, life_stage TEXT); -- config: blok halaman (Program Builder)

CREATE TABLE IF NOT EXISTS recommendation_map(
  id INTEGER PRIMARY KEY, dimension TEXT NOT NULL, category TEXT NOT NULL,
  program_code TEXT NOT NULL, priority INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS communities(
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL,
  dimension TEXT NOT NULL, description TEXT, emoji TEXT, links TEXT, schedule TEXT, pic TEXT, rules TEXT, is_active INTEGER NOT NULL DEFAULT 1,
  requires_approval INTEGER NOT NULL DEFAULT 0, structure TEXT, wall TEXT); -- structure: [{role,user_id}] pengurus/Humas; wall: Wall of Fame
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
  target TEXT, -- JSON target audiens {types:[...], units:[...]}; kosong = semua pegawai dalam cakupan penyelenggara
  created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL,
  kind TEXT, meta TEXT, checkin_code TEXT); -- kind: DONOR|WELLNESS|TALKS|LATIHAN|SPARING|TURNAMEN|PENAMPILAN; meta: JSON (booth, challenge, dll.)
CREATE TABLE IF NOT EXISTS event_regs(
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, status TEXT NOT NULL,
  registered_at TEXT NOT NULL, checkin_at TEXT, feedback_rating INTEGER, feedback_text TEXT,
  slot_id INTEGER, coupon TEXT,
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
  program_code TEXT, published_at TEXT NOT NULL, topic TEXT, module_code TEXT, points TEXT);
CREATE TABLE IF NOT EXISTS content_views(
  content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, viewed_at TEXT NOT NULL,
  PRIMARY KEY(content_id, user_id));

CREATE TABLE IF NOT EXISTS posts(
  id INTEGER PRIMARY KEY, author TEXT NOT NULL, ro_id TEXT, community_id INTEGER REFERENCES communities(id), -- ro_id: siaran khusus wilayah (kosong = nasional)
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

-- ===== Siklus monitoring wellbeing (matriks kewenangan CTR → RO/RAO → UKO) =====
CREATE TABLE IF NOT EXISTS monitoring_cycles(
  id INTEGER PRIMARY KEY, period_code TEXT NOT NULL, title TEXT NOT NULL, start_date TEXT NOT NULL, end_date TEXT NOT NULL,
  tw_plan TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'AKTIF', created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ro_cases(
  id INTEGER PRIMARY KEY, cycle_id INTEGER NOT NULL REFERENCES monitoring_cycles(id) ON DELETE CASCADE, ro_id TEXT NOT NULL REFERENCES units(id),
  stage INTEGER NOT NULL DEFAULT 1, priority INTEGER NOT NULL DEFAULT 0, priority_reason TEXT,
  ro_analysis TEXT, ro_confirmation TEXT NOT NULL DEFAULT 'BELUM', ro_conclusion TEXT,
  ctr_review TEXT, ctr_validation TEXT NOT NULL DEFAULT 'BELUM', directive TEXT, target TEXT, standard TEXT,
  evaluation TEXT, next_cycle TEXT, updated_at TEXT NOT NULL, UNIQUE(cycle_id, ro_id));
CREATE TABLE IF NOT EXISTS action_plans(
  id INTEGER PRIMARY KEY, case_id INTEGER NOT NULL REFERENCES ro_cases(id) ON DELETE CASCADE, unit_id TEXT NOT NULL REFERENCES units(id),
  dimension TEXT, title TEXT NOT NULL, program_code TEXT, target_metric TEXT, due_date TEXT,
  status TEXT NOT NULL DEFAULT 'RENCANA', progress INTEGER NOT NULL DEFAULT 0, report TEXT, benefit TEXT,
  updated_by INTEGER REFERENCES users(id), updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS case_notes(
  id INTEGER PRIMARY KEY, case_id INTEGER NOT NULL REFERENCES ro_cases(id) ON DELETE CASCADE, author_id INTEGER REFERENCES users(id),
  role TEXT NOT NULL, kind TEXT NOT NULL, unit_id TEXT, body TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS surveys(
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT, questions TEXT NOT NULL, target TEXT,
  start_date TEXT, end_date TEXT, status TEXT NOT NULL DEFAULT 'DRAF', allow_text INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER REFERENCES users(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS survey_responses(
  survey_id INTEGER NOT NULL REFERENCES surveys(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers TEXT NOT NULL, submitted_at TEXT NOT NULL, PRIMARY KEY(survey_id, user_id));
-- ===== Program Inisiatif 2.0 =====
CREATE TABLE IF NOT EXISTS community_requests( -- pendaftaran komunitas yang disetujui Humas
  id INTEGER PRIMARY KEY, community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, wa TEXT, experience TEXT, reason TEXT,
  status TEXT NOT NULL, decided_by INTEGER REFERENCES users(id), decided_at TEXT, reject_reason TEXT, reminded_at TEXT, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_creq ON community_requests(community_id, status);
CREATE TABLE IF NOT EXISTS community_posts(
  id INTEGER PRIMARY KEY, community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, body TEXT NOT NULL,
  official INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, hidden_by INTEGER, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS community_post_reports(
  post_id INTEGER NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT, created_at TEXT NOT NULL, PRIMARY KEY(post_id, user_id));
CREATE TABLE IF NOT EXISTS event_slots(
  id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE, start_at TEXT NOT NULL, quota INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS mcu_results( -- hanya ditampilkan ke pegawai ybs; temuan berat tidak ditampilkan
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, exam_date TEXT NOT NULL, provider TEXT, items TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS soul_screenings( -- hasil Soul Profile: hanya pegawai ybs
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, answers_enc TEXT, scores TEXT NOT NULL, level TEXT NOT NULL, crisis INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS selfcare_logs(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, activity TEXT NOT NULL, date TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 0, note_enc TEXT, mood_after INTEGER, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS selfcare_challenges(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL, started_at TEXT NOT NULL, PRIMARY KEY(user_id, code));
CREATE TABLE IF NOT EXISTS content_bookmarks(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE, created_at TEXT NOT NULL, PRIMARY KEY(user_id, content_id));
CREATE TABLE IF NOT EXISTS content_progress(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  pct INTEGER NOT NULL DEFAULT 0, pos_sec INTEGER NOT NULL DEFAULT 0, started_at TEXT NOT NULL, updated_at TEXT NOT NULL, completed_at TEXT, PRIMARY KEY(user_id, content_id));
CREATE TABLE IF NOT EXISTS quiz_attempts(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, quiz_code TEXT NOT NULL, correct INTEGER NOT NULL, total INTEGER NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS talks_challenge_done(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE, reflection TEXT, created_at TEXT NOT NULL, PRIMARY KEY(user_id, event_id));
CREATE TABLE IF NOT EXISTS sobat_points( -- Si SoBat BRILiaN: satu aktivitas = satu entri (unik)
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, source TEXT NOT NULL, pillar TEXT, activity TEXT NOT NULL, ref TEXT NOT NULL,
  label TEXT, raw INTEGER NOT NULL, points INTEGER NOT NULL, day TEXT NOT NULL, year INTEGER NOT NULL, voided INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, UNIQUE(user_id, activity, ref));
CREATE INDEX IF NOT EXISTS ix_sobat_year ON sobat_points(year, user_id);
CREATE TABLE IF NOT EXISTS sobat_winners( -- pemenang tahunan Si SoBat (nasional & per RO)
  year INTEGER NOT NULL, scope TEXT NOT NULL, rank INTEGER NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  total INTEGER NOT NULL, announced_at TEXT NOT NULL, PRIMARY KEY(year, scope, rank));
`;

module.exports = SCHEMA;
