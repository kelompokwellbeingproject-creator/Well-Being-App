'use strict';
// Pihak ketiga (Konselor HSC, CFP, Dokter) dan RHCBP: hanya data klien yang ditanganinya.
const express = require('express');
const db = require('../db');
const params = require('../lib/params');
const { encrypt, decrypt } = require('../lib/security');
const { audit, has } = require('../lib/auth');
const { notify } = require('../lib/notify');
const V = require('../lib/validate');

const router = express.Router();
const iso = () => params.now().toISOString();
router.use((req, res, next) => (has(req.user, 'PIHAK_KETIGA') || has(req.user, 'ADMIN_RO') ? next() : res.status(403).json({ error: 'Khusus pihak ketiga / RHCBP.' })));

router.get('/overview', (req, res) => {
  const me = req.user;
  const isHsc = me.provider_type === 'HSC';
  // BR-08: HSC menerima nama, kontak, dan status risiko — TANPA rincian jawaban/skor.
  const referrals = isHsc ? db.all(`SELECT f.id, f.tier, f.status, f.due_at, f.created_at, f.contacted_at, f.closed_at, f.notes_enc, u.name, u.pn, u.phone, u.email, ro.name ro_name
      FROM referrals f JOIN users u ON u.id=f.user_id LEFT JOIN units ro ON ro.id=u.ro_id WHERE f.provider_id=? AND f.consent_contact=1 ORDER BY (f.status IN ('SELESAI')) , f.tier DESC, f.due_at`, me.id)
    .map((r) => ({ ...r, notes: decrypt(r.notes_enc), notes_enc: undefined, overdue: r.status === 'MENUNGGU_KONTAK' && new Date(r.due_at) < params.now() })) : [];
  const bookings = db.all(`SELECT b.id, b.type, b.start_at, b.mode, b.status, b.topic, b.notes_enc, u.name, u.pn, u.phone, u.email FROM bookings b JOIN users u ON u.id=b.user_id
    WHERE b.provider_id=? ORDER BY b.status='DIJADWALKAN' DESC, b.start_at`, me.id).map((b) => ({ ...b, notes: decrypt(b.notes_enc), notes_enc: undefined }));
  const slots = db.all('SELECT * FROM provider_slots WHERE provider_id=? AND start_at>=? ORDER BY start_at', me.id, iso());
  audit(req, 'VIEW_CLIENT_LIST', null, { referrals: referrals.length, bookings: bookings.length });
  res.json({ providerType: me.provider_type || 'RHCBP', referrals, bookings, slots, sla: { tier1Days: params.num('hsc_contact_workdays'), tier2Hours: params.num('hsc_urgent_hours') } });
});

const FLOW = ['MENUNGGU_KONTAK', 'DIHUBUNGI', 'PENDAMPINGAN', 'SELESAI', 'TIDAK_TERJANGKAU'];
router.put('/referrals/:id', (req, res) => {
  const r = db.get('SELECT * FROM referrals WHERE id=? AND provider_id=? AND consent_contact=1', req.params.id, req.user.id);
  if (!r) return res.status(404).json({ error: 'Rujukan tidak ditemukan.' });
  const status = req.body?.status;
  if (status && !FLOW.includes(status)) return res.status(400).json({ error: 'Status tidak valid.' });
  const st = status || r.status;
  db.run('UPDATE referrals SET status=?, contacted_at=coalesce(contacted_at, ?), closed_at=?, notes_enc=coalesce(?, notes_enc) WHERE id=?',
    st, st !== 'MENUNGGU_KONTAK' ? iso() : null, ['SELESAI', 'TIDAK_TERJANGKAU'].includes(st) ? iso() : null, req.body?.note != null ? encrypt(String(req.body.note).slice(0, 2000)) : null, r.id);
  audit(req, 'REFERRAL_UPDATE', r.user_id, { referral: r.id, status: st });
  res.json({ ok: true });
});

router.put('/bookings/:id', (req, res) => {
  const b = db.get('SELECT * FROM bookings WHERE id=? AND provider_id=?', req.params.id, req.user.id);
  if (!b) return res.status(404).json({ error: 'Booking tidak ditemukan.' });
  const st = req.body?.status;
  if (!['SELESAI', 'DIBATALKAN', 'TIDAK_HADIR'].includes(st)) return res.status(400).json({ error: 'Status tidak valid.' });
  // Hanya sesi terjadwal: membatalkan ulang booking lama dapat membuka slot yang sudah dipakai pegawai lain.
  if (b.status !== 'DIJADWALKAN') return res.status(409).json({ error: 'Status sesi ini sudah final dan tidak dapat diubah.' });
  db.run('UPDATE bookings SET status=? WHERE id=?', st, b.id);
  if (st === 'DIBATALKAN' && b.slot_id) db.run('UPDATE provider_slots SET is_booked=0 WHERE id=?', b.slot_id);
  if (st === 'DIBATALKAN') notify(b.user_id, { type: 'BOOKING', title: 'Jadwal layanan dibatalkan penyedia', body: 'Silakan pilih jadwal lain. Mohon maaf atas ketidaknyamanannya.', link: '#/my-bookings', key: `bkp:${b.id}` });
  audit(req, 'BOOKING_UPDATE', b.user_id, { booking: b.id, status: st });
  res.json({ ok: true });
});

router.post('/slots', (req, res) => {
  const { date, times = [], mode = 'ONLINE' } = req.body || {};
  if (!V.isYmd(date)) return res.status(400).json({ error: 'Tanggal tidak valid.' });
  if (!Array.isArray(times) || !times.length || times.length > 48) return res.status(400).json({ error: 'Pilih minimal satu jam.' });
  if (!['ONLINE', 'OFFLINE', 'CHAT'].includes(mode)) return res.status(400).json({ error: 'Mode sesi tidak valid.' });
  let c = 0;
  for (const t of new Set(times)) if (/^\d{2}:\d{2}$/.test(t)) { const at = new Date(`${date}T${t}:00`);
    if (at > params.now() && !db.get('SELECT 1 FROM provider_slots WHERE provider_id=? AND start_at=?', req.user.id, at.toISOString())) { db.run('INSERT INTO provider_slots(provider_id,start_at,mode) VALUES(?,?,?)', req.user.id, at.toISOString(), mode); c++; } }
  res.json({ ok: true, created: c });
});
router.delete('/slots/:id', (req, res) => {
  const s = db.get('SELECT id, is_booked FROM provider_slots WHERE id=? AND provider_id=?', req.params.id, req.user.id);
  if (!s) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
  if (s.is_booked) return res.status(409).json({ error: 'Jadwal sudah dibooking pegawai. Batalkan sesinya terlebih dahulu.' });
  // Booking yang pernah batal masih merujuk slot ini: rujukannya dilepas (waktu sesi tetap tersimpan di booking).
  db.tx(() => { db.run('UPDATE bookings SET slot_id=NULL WHERE slot_id=?', s.id); db.run('DELETE FROM provider_slots WHERE id=?', s.id); });
  res.json({ ok: true });
});

module.exports = router;
