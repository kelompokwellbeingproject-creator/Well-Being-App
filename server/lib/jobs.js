'use strict';
// Penjadwal (scheduler) notifikasi & pemeliharaan. Seluruh job idempoten (dedupe_key).
const db = require('../db');
const params = require('./params');
const R = require('./rules');
const W = require('./wellbeing');
const A = require('./analytics');
const { notify, canRemind } = require('./notify');

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Pengingat H-1 kegiatan (kegiatan RO/nasional yang didaftarkan & kegiatan komunitas yang diikuti). */
function eventReminders(now) {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
  const evs = db.all('SELECT * FROM events WHERE start_at >= ? AND start_at < ?', from.toISOString(), to.toISOString());
  let c = 0;
  for (const e of evs) {
    const time = new Date(e.start_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const users = new Set(db.all("SELECT user_id FROM event_regs WHERE event_id=? AND status='TERDAFTAR'", e.id).map((r) => r.user_id));
    if (e.community_id) db.all('SELECT user_id FROM community_members WHERE community_id=?', e.community_id).forEach((r) => users.add(r.user_id));
    for (const uid of users) c += notify(uid, { type: 'EVENT', title: `Besok: ${e.title}`, body: `Pukul ${time} · ${e.location || ''}`, link: e.kind === 'DONOR' ? '#/donor' : e.kind === 'WELLNESS' ? '#/wellness-day' : e.kind === 'TALKS' ? '#/talks' : `#/calendar?event=${e.id}`, key: `h1:${e.id}:${ymd(new Date(e.start_at))}:${uid}` }) ? 1 : 0;
  }
  return c;
}

/** Pengingat hari-H donor darah & Wellness Day (selain pop-up di beranda). */
function dayHReminders(now) {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()), to = new Date(+from + 864e5);
  let c = 0;
  for (const r of db.all(`SELECT r.user_id, e.id, e.title, e.kind, e.location, coalesce(s.start_at, e.start_at) at FROM event_regs r JOIN events e ON e.id=r.event_id LEFT JOIN event_slots s ON s.id=r.slot_id
    WHERE r.status='TERDAFTAR' AND e.kind IN ('DONOR','WELLNESS') AND e.start_at>=? AND e.start_at<?`, from.toISOString(), to.toISOString())) {
    const time = new Date(r.at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    c += notify(r.user_id, { type: 'EVENT', title: `Hari ini: ${r.title}`, body: `${r.kind === 'DONOR' ? 'Jam donormu' : 'Mulai'} pukul ${time} · ${r.location || ''}${r.kind === 'WELLNESS' ? ' · siapkan kupon barcode-mu' : ''}`, link: r.kind === 'DONOR' ? '#/donor' : '#/wellness-day', key: `hH:${r.id}:${ymd(new Date(r.at))}:${r.user_id}` }) ? 1 : 0;
  }
  return c;
}

/** Pengingat ke Humas bila pendaftaran komunitas belum diproses ≥ N hari [community_approval_days]. */
function communityRequestReminders(now) {
  const days = params.num('community_approval_days');
  const CF = require('./community-flow');
  let c = 0;
  for (const r of db.all("SELECT r.id, r.community_id, c.name, c.structure FROM community_requests r JOIN communities c ON c.id=r.community_id WHERE r.status='MENUNGGU' AND r.reminded_at IS NULL AND r.created_at<=?", new Date(+now - days * 864e5).toISOString())) {
    for (const h of CF.humasOf(r)) c += notify(h.id, { type: 'KOMUNITAS', title: `Pendaftaran ${r.name} menunggu > ${days} hari`, body: 'Mohon segera setujui atau tolak pendaftaran anggota.', link: `#/community/${r.community_id}?tab=kelola`, key: `crem:${r.id}:${h.id}` }) ? 1 : 0;
    db.run('UPDATE community_requests SET reminded_at=? WHERE id=?', now.toISOString(), r.id);
  }
  return c;
}

function birthdays(now) {
  const md = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let c = 0;
  // Lahir 29 Februari: diberi ucapan 28 Februari pada tahun bukan kabisat.
  const leap = new Date(now.getFullYear(), 1, 29).getMonth() === 1;
  const mds = md === '02-28' && !leap ? ['02-28', '02-29'] : [md];
  for (const u of db.all(`SELECT id,name FROM users WHERE is_active=1 AND substr(birth_date,6,5) IN (${mds.map(() => '?').join(',')})`, ...mds))
    c += notify(u.id, { type: 'BIRTHDAY', title: `Selamat ulang tahun, ${u.name.split(' ')[0]}! 🎂`, body: 'Tetap sehat selalu ya! Semoga tahun ini penuh kebahagiaan dan energi positif.', link: '#/home', key: `bday:${now.getFullYear()}:${u.id}` }) ? 1 : 0;
  return c;
}

function periodReminders(now) {
  const months = W.months();
  if (!R.isWindowOpen(now, months)) return 0;
  const period = R.periodOf(now, months);
  let c = 0;
  const rows = db.all(`SELECT u.id FROM users u WHERE u.is_active=1 AND EXISTS (SELECT 1 FROM consents c WHERE c.user_id=u.id AND c.withdrawn_at IS NULL)
    AND NOT EXISTS (SELECT 1 FROM assessments a WHERE a.user_id=u.id AND a.status='SUBMITTED' AND a.period_code=?)`, period);
  for (const u of rows) c += notify(u.id, { type: 'ASSESSMENT', title: `Cek wellbeing periode ${R.periodLabel(period)}`, body: 'Luangkan 3 menit untuk melihat perkembanganmu sejak periode lalu.', link: '#/assessment', key: `period:${period}:${u.id}` }) ? 1 : 0;
  return c;
}

/** BR-13: 1 pengingat bila dalam N hari belum ikut program rekomendasi; maks M pengingat/bulan. */
function nudges(now) {
  const days = params.num('nudge_days');
  const limit = new Date(+now - days * 864e5).toISOString();
  let c = 0;
  const rows = db.all(`SELECT a.id aid, a.user_id, a.submitted_at FROM assessments a
    WHERE a.status='SUBMITTED' AND a.submitted_at <= ? AND a.submitted_at = (SELECT max(submitted_at) FROM assessments b WHERE b.user_id=a.user_id AND b.status='SUBMITTED')`, limit);
  for (const r of rows) {
    if (db.get('SELECT 1 FROM notifications WHERE dedupe_key=?', `nudge:${r.aid}`)) continue;
    const user = db.get('SELECT * FROM users WHERE id=? AND is_active=1', r.user_id);
    if (!user || !W.consentActive(user.id)) continue; // persetujuan ditarik: hasilnya tidak dipakai untuk pengingat
    const recs = W.recommendationsFor(user).items;
    if (!recs.length) continue;
    const since = W.participatedSet(user.id, r.submitted_at);
    if (recs.some((p) => since.has(p.id))) continue;
    if (!canRemind(user.id, now)) continue;
    const lightest = [...recs].sort((a, b) => a.effort - b.effort)[0];
    c += notify(user.id, { type: 'NUDGE', title: 'Yuk mulai dari yang ringan 🌱', body: `Coba "${lightest.name}" — cukup beberapa menit untuk memulai.`, link: lightest.action || '#/home', key: `nudge:${r.aid}` }) ? 1 : 0;
  }
  return c;
}

/** BR-08 Tingkat 1: pegawai menolak dihubungi -> satu kali pengingat setelah N hari. */
function tier1Reminders(now) {
  const limit = new Date(+now - params.num('tier1_reminder_days') * 864e5).toISOString();
  let c = 0;
  for (const r of db.all("SELECT * FROM referrals WHERE tier=1 AND status='DITOLAK' AND reminder_sent_at IS NULL AND responded_at <= ?", limit)) {
    if (!canRemind(r.user_id, now)) continue;
    notify(r.user_id, { type: 'SUPPORT_REMINDER', title: 'Kami di sini untukmu 💙', body: 'Jika kamu butuh teman bicara, Teman Cerita HSC siap mendengarkan. Rahasia terjaga.', link: '#/booking/HSC', key: `t1rem:${r.id}` });
    db.run('UPDATE referrals SET reminder_sent_at=? WHERE id=?', now.toISOString(), r.id);
    c++;
  }
  return c;
}

/** Rujukan yang sudah disetujui pegawai tetapi belum punya konselor aktif (tidak ada HSC saat itu / akunnya nonaktif) → ditugaskan ulang. */
function assignReferrals() {
  let c = 0;
  for (const r of db.all(`SELECT f.id, f.tier FROM referrals f WHERE f.status IN ('MENUNGGU_KONTAK','DIHUBUNGI','PENDAMPINGAN') AND f.consent_contact=1
    AND NOT EXISTS (SELECT 1 FROM users u JOIN user_roles x ON x.user_id=u.id AND x.role='PIHAK_KETIGA' WHERE u.id=f.provider_id AND u.is_active=1 AND u.provider_type='HSC')`)) {
    const p = W.leastBusyProvider('HSC'); if (!p) break;
    db.run('UPDATE referrals SET provider_id=? WHERE id=?', p, r.id);
    notify(p, { type: 'REFERRAL', title: r.tier === 2 ? 'Rujukan PRIORITAS (Tingkat 2)' : 'Rujukan baru (Tingkat 1)', body: 'Pegawai bersedia dihubungi. Rincian jawaban tidak dibagikan.', link: '#/provider', key: `ref:${r.id}:${p}` });
    c++;
  }
  return c;
}

/** Hapus sesi yang sudah kedaluwarsa agar tabel sesi tidak tumbuh tanpa batas. */
const sessionCleanup = () => Number(db.run('DELETE FROM sessions WHERE expires_at < ? OR last_seen < ?', new Date().toISOString(), new Date(Date.now() - params.num('session_idle_minutes') * 60e3).toISOString()).changes || 0);

/** SLA rujukan terlewati -> pengingat ke konselor HSC yang ditugaskan (bukan ke atasan/CTR). */
function referralSla(now) {
  let c = 0;
  for (const r of db.all("SELECT * FROM referrals WHERE status='MENUNGGU_KONTAK' AND provider_id IS NOT NULL AND due_at < ?", now.toISOString()))
    c += notify(r.provider_id, { type: 'REFERRAL', title: `SLA rujukan #${r.id} terlewati`, body: 'Segera hubungi pegawai dan perbarui status rujukan.', link: '#/provider', key: `sla:${r.id}` }) ? 1 : 0;
  return c;
}

/** Notifikasi intervensi unit untuk Atasan, Admin RO, dan Super Admin (hanya agregat). */
function unitAlerts(now) {
  const period = R.periodOf(now, W.months());
  const periods = db.all("SELECT DISTINCT period_code p FROM assessments WHERE status='SUBMITTED'").map((r) => r.p).sort((a, b) => R.periodSortKey(a) - R.periodSortKey(b));
  const target = periods.includes(period) ? period : periods[periods.length - 1];
  if (!target) return 0;
  let c = 0;
  const supers = db.all("SELECT user_id FROM user_roles WHERE role='SUPER_ADMIN'").map((r) => r.user_id);
  for (const a of A.criticalUnits(target)) {
    const recipients = new Set(supers);
    db.all('SELECT id FROM users WHERE leads_unit_id=?', a.unit.id).forEach((r) => recipients.add(r.id));
    if (a.unit.ro_id && a.unit.ro_id !== 'KP') db.all("SELECT u.id FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='ADMIN_RO' WHERE u.ro_id=?", a.unit.ro_id).forEach((r) => recipients.add(r.id));
    for (const uid of recipients) {
      const link = supers.includes(uid) ? '#/ctr/dashboard' : db.get('SELECT 1 FROM users WHERE id=? AND leads_unit_id=?', uid, a.unit.id) ? '#/unit' : '#/ro/dashboard';
      c += notify(uid, { type: 'UNIT_ALERT', title: `Perlu intervensi: ${a.unit.name}`, body: `${a.pct}% pekerja (dari ${a.n} responden) berada pada kategori Perlu Dukungan di aspek ${R.DIM_LABEL[a.dimension]} — periode ${R.periodLabel(target)}.`, link, key: `unit:${target}:${a.unit.id}:${a.dimension}:${uid}` }) ? 1 : 0;
    }
  }
  return c;
}

/** Survei TERBIT yang lewat tanggal berakhir otomatis ditutup (SELESAI) agar daftar kerja CTR tetap rapi. */
function surveyClose(now) {
  const r = db.run("UPDATE surveys SET status='SELESAI', updated_at=? WHERE status='TERBIT' AND end_date IS NOT NULL AND end_date < ?", now.toISOString(), ymd(now));
  return Number(r.changes || 0);
}

/** UU PDP: catatan sesi yang masih terjadwal saat penghapusan diproses ikut dihapus setelah sesinya final. */
const deletionFollowUp = () => Number(db.run(`UPDATE bookings SET topic=NULL, notes_enc=NULL WHERE status!='DIJADWALKAN' AND (topic IS NOT NULL OR notes_enc IS NOT NULL)
  AND EXISTS (SELECT 1 FROM deletion_requests d WHERE d.user_id=bookings.user_id AND d.status='DIPROSES' AND d.processed_at>=bookings.created_at)`).changes || 0);

const JOBS = { deletionFollowUp, surveyClose, eventReminders, dayHReminders, communityRequestReminders, birthdays, periodReminders, nudges, tier1Reminders, assignReferrals, referralSla, sessionCleanup, unitAlerts, draftCleanup: () => W.cleanupDrafts() };

function runAll() {
  const now = params.now();
  const result = {};
  for (const [name, fn] of Object.entries(JOBS)) {
    try { result[name] = fn(now); } catch (e) { result[name] = `ERROR: ${e.message}`; console.error(name, e); }
  }
  db.run('INSERT INTO job_runs(job,ran_at,result) VALUES(?,?,?)', 'ALL', new Date().toISOString(), JSON.stringify(result));
  return result;
}

let timer = null;
function start(intervalMs = 15 * 60e3) {
  setTimeout(runAll, 1500);
  timer = setInterval(runAll, intervalMs);
  timer.unref?.();
}

module.exports = { runAll, start, JOBS };
