'use strict';
// Seluruh [parameter] dari aturan bisnis. Nilai dapat diubah Super Admin (CTR) tanpa mengubah logika app.
const db = require('../db');

const DEFAULTS = [
  // key, value, label, unit, group, rule
  ['cutoff_baik', '70', 'Batas bawah kategori Baik (skor 0-100)', 'skor', 'Skoring', 'Kategori'],
  ['cutoff_penguatan', '50', 'Batas bawah kategori Perlu Penguatan (di bawahnya = Perlu Dukungan)', 'skor', 'Skoring', 'Kategori'],
  ['trend_delta', '5', 'Selisih skor minimal untuk disebut naik/turun', 'poin', 'Skoring', 'BR-02'],
  ['max_recommendations', '5', 'Maksimal rekomendasi di beranda', 'program', 'Rekomendasi', 'BR-06'],
  ['hsc_contact_workdays', '3', 'SLA HSC menghubungi pegawai (Tingkat 1)', 'hari kerja', 'Risiko tinggi', 'BR-08'],
  ['tier1_reminder_days', '7', 'Pengingat sekali bila pegawai menolak dihubungi (Tingkat 1)', 'hari', 'Risiko tinggi', 'BR-08'],
  ['hsc_urgent_hours', '24', 'SLA HSC menghubungi pegawai (Tingkat 2)', 'jam', 'Risiko tinggi', 'BR-08'],
  ['emergency_contact', 'Hotline Teman Cerita HSC 24 jam: 0800-1-BRI-CARE (0800-1-274-2273) · WhatsApp 0812-0000-1199 · Darurat: 119 ext 8', 'Kontak darurat 24 jam (ditetapkan HSC)', '', 'Risiko tinggi', 'BR-08'],
  ['nudge_days', '14', 'Pengingat bila belum ikut program rekomendasi', 'hari', 'Partisipasi', 'BR-13'],
  ['nudge_max_per_month', '2', 'Maksimal pengingat app per bulan', 'kali', 'Partisipasi', 'BR-13'],
  ['draft_retention_days', '7', 'Masa simpan draf assessment', 'hari', 'Assessment', 'BR-17'],
  ['voluntary_retake_days', '30', 'Jeda minimal pengisian ulang sukarela', 'hari', 'Assessment', 'BR-18'],
  ['period_months', '5,10', 'Bulan jendela pengisian periodik (Mei, Oktober)', 'bulan', 'Assessment', 'BR-15'],
  ['periodic_instrument', 'WB-MINI', 'Instrumen untuk pengisian periodik', 'kode', 'Assessment', 'BR-15'],
  ['anonymity_min_n', '5', 'Minimal responden agar data agregat ditampilkan', 'orang', 'Privasi', 'Anonimitas'],
  ['critical_pct', '30', 'Ambang % pekerja "Perlu Dukungan" pada satu aspek untuk notifikasi intervensi unit', '%', 'Monitoring', 'Notifikasi'],
  ['early_career_max_years', '4', 'Batas masa kerja Early Career', 'tahun', 'Financial', 'BR-05'],
  ['retirement_age', '56', 'Usia pensiun normal', 'tahun', 'Financial', 'BR-05'],
  ['pre_retirement_years', '5', 'Tahun menjelang pensiun = Pre-retirement', 'tahun', 'Financial', 'BR-05'],
  ['new_hire_days', '90', 'Pegawai dianggap baru (fitur welcoming) selama', 'hari', 'Onboarding', 'Welcoming'],
  ['session_idle_minutes', '30', 'Sesi otomatis berakhir bila tidak aktif', 'menit', 'Keamanan', 'Keamanan'],
  ['data_retention_years', '5', 'Masa simpan data assessment sebelum dianonimkan permanen', 'tahun', 'Privasi', 'Keamanan'],
  ['demo_date', '', 'Tanggal simulasi untuk demo/UAT (kosong = tanggal sebenarnya, format YYYY-MM-DD)', 'tanggal', 'Demo', 'UAT'],
];

let memo = null;
function seedDefaults() {
  for (const [k, v, l, u, g, r] of DEFAULTS)
    db.run('INSERT OR IGNORE INTO settings(key,value,label,unit,grp,rule) VALUES(?,?,?,?,?,?)', k, v, l, u, g, r);
  memo = null;
}
function all() {
  if (!memo) memo = Object.fromEntries(db.all('SELECT key,value FROM settings').map((r) => [r.key, r.value]));
  return memo;
}
function num(key) { return Number(all()[key]); }
function str(key) { return all()[key] ?? ''; }
function set(key, value) { db.run('UPDATE settings SET value=? WHERE key=?', String(value), key); memo = null; }
function invalidate() { memo = null; }

// "Sekarang" menurut sistem; dapat disimulasikan lewat parameter demo_date untuk UAT.
function now() {
  const d = (process.env.WB_NOW || str('demo_date') || '').trim();
  if (d) {
    const real = new Date();
    const base = new Date(d.length === 10 ? `${d}T00:00:00` : d);
    if (!isNaN(base)) {
      if (d.length === 10) base.setHours(real.getHours(), real.getMinutes(), real.getSeconds());
      return base;
    }
  }
  return new Date();
}

module.exports = { DEFAULTS, seedDefaults, all, num, str, set, invalidate, now };
