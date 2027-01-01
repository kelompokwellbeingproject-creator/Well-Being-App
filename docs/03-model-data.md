# 03 · Model data

Skema lengkap: `server/db.js`. SQLite pada prototipe; struktur siap dipindah ke PostgreSQL/Oracle.

```mermaid
erDiagram
  UNITS ||--o{ UNITS : parent
  UNITS ||--o{ USERS : "unit_id"
  USERS ||--o{ USER_ROLES : has
  USERS ||--o{ CONSENTS : gives
  INSTRUMENTS ||--o{ ITEMS : contains
  USERS ||--o{ ASSESSMENTS : fills
  INSTRUMENTS ||--o{ ASSESSMENTS : uses
  ASSESSMENTS ||--o{ ANSWERS : has
  ITEMS ||--o{ ANSWERS : answered
  ASSESSMENTS ||--o{ SCORES : produces
  ASSESSMENTS ||--o| REFERRALS : triggers
  USERS ||--o{ REFERRALS : "pegawai / provider"
  PROGRAMS ||--o{ RECOMMENDATION_MAP : mapped
  PROGRAMS ||--o{ EVENTS : schedules
  COMMUNITIES ||--o{ EVENTS : hosts
  EVENTS ||--o{ EVENT_REGS : registrations
  USERS ||--o{ PROVIDER_SLOTS : offers
  PROVIDER_SLOTS ||--o| BOOKINGS : booked
  USERS ||--o{ BOOKINGS : makes
  USERS ||--o{ PARTICIPATIONS : logs
  PROGRAMS ||--o{ PARTICIPATIONS : in
  COMMUNITIES ||--o{ COMMUNITY_MEMBERS : members
  COMMUNITIES ||--o{ MESSAGES : chat
  USERS ||--o{ MOODS : checkin
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ ACCESS_GRANTS : granted
  USERS ||--o{ AUDIT_LOGS : acts
```

## Kamus data (entitas inti)
| Tabel | Kolom penting (tipe, wajib*) | Keterangan |
|---|---|---|
| units | id* TEXT, name*, type* (KP/GROUP/DIVISI/RO/RAO/KC/KCP/KK/UNIT), parent_id, ro_id, path* | Hierarki unit dari HRIS; `path` untuk query subtree. `ro_id` = wilayah koordinasi (RO atau RAO; Kantor Pusat = KP). Nama resmi: `server/data/bri-units.js` |
| users | id*, pn* CHAR(8) unik, name*, email, phone, password_hash* (scrypt; produksi = SSO), gender, birth_date, join_date, position, job_grade, employment_type, unit_id, ro_id, leads_unit_id, provider_type, onboarded_at, prefs JSON, account_type (PERSONAL/FUNGSIONAL) | Sinkron HRIS. `leads_unit_id` = cakupan atasan. Akun FUNGSIONAL (Admin CTR/RO/RAO) tanpa unit_id & data pribadi, `ro_id` = cakupan |
| user_roles | user_id*, role* (PEKERJA/ATASAN/ADMIN_RO/PIHAK_KETIGA/SUPER_ADMIN) | Role bersifat aditif |
| consents | user_id*, version*, purposes*, allow_tier2* BOOL, given_at*, withdrawn_at | Riwayat consent (UU PDP) |
| instruments | code* unik, name*, kind* (MINI/FULL), version*, status* (DRAFT/PILOT/FINAL) | FINAL = butir terkunci |
| items | instrument_id*, code*, dimension* (pilar atau CONTEXT), facet (EH/PB/FS/PH/SC/PS/WDD/WDR), answer_type* (AGREE4/FREQ4/LIKERT5), text*, reverse*, red_flag_threshold, order_no*, is_active* | |
| assessments | user_id*, instrument_id*, status* (DRAFT/SUBMITTED), period_code, is_voluntary, red_flag, overall, started_at*, updated_at*, submitted_at | |
| answers | assessment_id*, item_id*, value* 1–jumlah poin skala | Data individu — tidak pernah keluar ke dashboard |
| scores | assessment_id*, dimension*, score* REAL, category* | Disimpan saat submit (immutable) |
| facet_scores | assessment_id*, facet*, pillar*, score* REAL, category* | Skor subdimensi & konteks kerja; dashboard hanya agregat |
| pilot_datasets | title*, period_label, n*, data* (JSON agregat `BRIVANA-PILOT v1`), created_by, created_at | Hasil piloting — tanpa data per responden |
| referrals | user_id*, assessment_id, tier* (1/2), status*, consent_contact, provider_id, due_at, created_at*, contacted_at, closed_at, reminder_sent_at, notes_enc | Tindak lanjut HSC; catatan terenkripsi |
| moods | user_id*, date*, mood* (CERAH…BADAI), note_enc | Unik per hari |
| programs | code* unik, name*, dimension*, kind*, recurring*, effort* (1–3), career_stage, ro_id, action, is_active*, sort_order, featured, config (JSON blok Program Builder), target (JSON audiens), status (DRAF/TERBIT), start_date, end_date | `ro_id` null = nasional |
| recommendation_map | dimension*, category*, program_code*, priority* | BR-04 |
| events / event_regs | event: title*, start_at*, ro_id, program_id, community_id, quota · reg: status* (TERDAFTAR/HADIR/BATAL), checkin_at, feedback_rating, feedback_text | Wellbeing calendar |
| provider_slots / bookings | slot: provider_id*, start_at*, mode*, is_booked* · booking: user_id*, type* (HSC/CFP/KESEHATAN/RHCBP), provider_id, slot_id, status*, topic, notes_enc | |
| participations | user_id*, program_id, activity*, ref, created_at* | BR-12 |
| challenge_logs | user_id*, program_id*, date*, minutes*, km, kcal | Gamifikasi |
| communities / community_members / messages | `links` (JSON: `group` {type,url} + `socials` [{type,url}]), `schedule`, `pic`, `rules`, `is_active` | Saluran komunitas, tautan grup WhatsApp/Telegram/Discord & akun media sosial |
| contents / content_views | title*, type*, dimension*, career_stage, series, program_code | |
| posts / post_likes | ro_id (siaran khusus wilayah; kosong = nasional) | Timeline |
| notifications | user_id*, type*, title*, body, link, dedupe_key unik, read_at | Idempoten |
| settings | key*, value*, label*, unit, grp, rule | [parameter] |
| access_grants | grantee_id*, scope*, reason*, granted_by, expires_at*, revoked_at | BR-11 |
| audit_logs | actor_id, actor_pn, action*, target_user_id, detail JSON, ip, created_at* | Siapa membuka data siapa |
| deletion_requests | user_id*, status*, requested_at*, processed_at, processed_by | Hak hapus UU PDP |
