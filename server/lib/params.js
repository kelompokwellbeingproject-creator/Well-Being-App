'use strict';
// Seluruh [parameter] dari aturan bisnis. Nilai dapat diubah Super Admin (CTR) tanpa mengubah logika app.
const db = require('../db');

const DEFAULTS = [
  // key, value, label, unit, group, rule
  ['cutoff_baik', '66.7', 'Batas bawah kategori Baik (skor 0-100; hasil piloting: rata-rata butir ≥ 3,00 dari 4)', 'skor', 'Skoring', 'Kategori'],
  ['cutoff_penguatan', '33.3', 'Batas bawah kategori Perlu Penguatan / Cukup (di bawahnya = Perlu Dukungan; piloting: rata-rata < 2,00)', 'skor', 'Skoring', 'Kategori'],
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
  ['period_months', '3,6,9,12', 'Bulan jendela assessment triwulanan (bulan terakhir tiap TW: Mar, Jun, Sep, Des)', 'bulan', 'Assessment', 'BR-15'],
  ['periodic_instrument', 'WBA-34', 'Instrumen assessment triwulanan (lengkap)', 'kode', 'Assessment', 'BR-15'],
  ['entrance_instrument', 'WB-MINI', 'Instrumen mini assessment (pertama kali & pengisian ulang sukarela)', 'kode', 'Assessment', 'BR-15'],
  ['anonymity_min_n', '5', 'Minimal responden agar data agregat ditampilkan', 'orang', 'Privasi', 'Anonimitas'],
  ['critical_pct', '30', 'Ambang % pekerja "Perlu Dukungan" pada satu aspek untuk notifikasi intervensi unit', '%', 'Monitoring', 'Notifikasi'],
  ['early_career_max_years', '4', 'Batas masa kerja Early Career', 'tahun', 'Financial', 'BR-05'],
  ['retirement_age', '56', 'Usia pensiun normal', 'tahun', 'Financial', 'BR-05'],
  ['pre_retirement_years', '5', 'Tahun menjelang pensiun = Pre-retirement', 'tahun', 'Financial', 'BR-05'],
  ['new_hire_days', '90', 'Pegawai dianggap baru (fitur welcoming) selama', 'hari', 'Onboarding', 'Welcoming'],
  ['session_idle_minutes', '30', 'Sesi otomatis berakhir bila tidak aktif', 'menit', 'Keamanan', 'Keamanan'],
  ['data_retention_years', '5', 'Masa simpan data assessment sebelum dianonimkan permanen', 'tahun', 'Privasi', 'Keamanan'],
  ['community_approval_days', '7', 'Batas waktu Humas memproses pendaftaran komunitas sebelum diingatkan', 'hari', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['community_reapply_days', '30', 'Jeda daftar ulang setelah pendaftaran komunitas ditolak', 'hari', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['sobat_daily_target', '30', 'Target poin harian Si SoBat BRILiaN (poin di atas target pada hari itu tidak dihitung)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['sobat_badge_bronze', '150', 'Ambang badge Bronze (akumulasi poin setahun)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['sobat_badge_silver', '500', 'Ambang badge Silver (akumulasi poin setahun)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['sobat_badge_gold', '1200', 'Ambang badge Gold (akumulasi poin setahun)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_talks_attend', '30', 'Poin hadir agenda BRILiaN Talks (check-in)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_talks_watch', '10', 'Poin menonton rekaman (min. 80% durasi, sekali per video)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_talks_watch_daily', '3', 'Maksimal video berpoin per hari', 'video', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_talks_challenge', '20', 'Poin menyelesaikan challenge agenda', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_talks_quiz_max', '20', 'Poin maksimal quiz (sesuai skor, hanya percobaan pertama)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['talks_challenge_days', '14', 'Masa berlaku challenge agenda setelah sesi', 'hari', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_comm_join', '20', 'Poin keanggotaan disetujui (sekali per komunitas)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_comm_join_max', '3', 'Maksimal komunitas yang memberi poin keanggotaan per tahun', 'komunitas', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_comm_attend', '30', 'Poin hadir kegiatan/latihan komunitas (check-in Humas)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_comm_compete', '40', 'Poin ikut sparing, turnamen, atau penampilan/lomba', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['pts_comm_post', '5', 'Poin membuat postingan di timeline komunitas (maks. 1 per hari)', 'poin', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['video_demo_speed', '60', 'Kecepatan pemutar video simulasi (prototipe; 1 = waktu nyata untuk produksi)', 'kali', 'Komunitas & SoBat', 'Program Inisiatif'],
  ['wellness_reg_open_days', '3', 'Pendaftaran Wellness Day dibuka H-sekian sebelum acara', 'hari', 'Kegiatan', 'Program Inisiatif'],
  ['soul_screening_interval_days', '30', 'Jeda minimal pengisian ulang Soul Profile', 'hari', 'Kegiatan', 'Program Inisiatif'],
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

// Penjelasan bahasa sehari-hari untuk halaman Parameter & Aturan (apa pengaruhnya bila diubah).
const META = {
  cutoff_baik: { icon: 'chart', help: 'Skor 0–100 di atas batas ini masuk kategori Baik. Menaikkan batas membuat lebih sedikit pegawai dinilai Baik.', type: 'slider' },
  cutoff_penguatan: { icon: 'chart', help: 'Skor di antara batas ini dan batas Baik = Perlu Penguatan; di bawahnya = Perlu Dukungan (rekomendasi lebih intensif).', type: 'slider' },
  trend_delta: { icon: 'activity', help: 'Selisih skor antar-periode yang dianggap "naik" atau "turun" pada hasil pegawai dan isu otomatis wilayah.', type: 'number' },
  max_recommendations: { icon: 'sparkle', help: 'Jumlah program yang disarankan di beranda pegawai. Terlalu banyak membuat pilihan membingungkan (3–5 ideal).', type: 'number' },
  hsc_contact_workdays: { icon: 'phone', help: 'Batas waktu konselor HSC menghubungi pegawai risiko tinggi yang bersedia dihubungi (Tingkat 1).', type: 'number' },
  tier1_reminder_days: { icon: 'bell', help: 'Bila pegawai menolak dihubungi, sistem mengingatkan sekali setelah sekian hari bahwa layanan tetap tersedia.', type: 'number' },
  hsc_urgent_hours: { icon: 'phone', help: 'Batas waktu HSC menghubungi pegawai dengan red flag (Tingkat 2) yang mengizinkan kontak langsung.', type: 'number' },
  emergency_contact: { icon: 'shield', help: 'Ditampilkan kepada pegawai saat hasil menunjukkan risiko tinggi dan di laporan pribadi. Pastikan nomor aktif 24 jam.', type: 'textarea' },
  nudge_days: { icon: 'bell', help: 'Pegawai yang belum mengikuti program rekomendasi selama sekian hari mendapat satu pengingat ramah.', type: 'number' },
  nudge_max_per_month: { icon: 'bell', help: 'Batas pengingat per bulan agar pegawai tidak merasa terganggu.', type: 'number' },
  draft_retention_days: { icon: 'clock', help: 'Jawaban assessment yang belum dikirim akan dihapus otomatis setelah sekian hari.', type: 'number' },
  voluntary_retake_days: { icon: 'refresh', help: 'Jeda minimal sebelum pegawai boleh mengisi ulang assessment secara sukarela di luar periode.', type: 'number' },
  period_months: { icon: 'calendar', help: 'Bulan dibukanya pengisian periodik (angka bulan dipisah koma). Contoh: 3,6,9,12 = akhir setiap triwulan; 5,10 = Mei & Oktober.', type: 'months' },
  entrance_instrument: { icon: 'file', help: 'Mini assessment (12 butir terbaik hasil piloting) untuk pengguna baru dan pengisian ulang sukarela di luar jendela triwulan.', type: 'instrument' },
  periodic_instrument: { icon: 'file', help: 'Instrumen yang dipakai pada pengisian periodik. Hanya instrumen aktif berstatus PILOT/FINAL.', type: 'instrument' },
  anonymity_min_n: { icon: 'lock', help: 'Data agregat hanya tampil bila jumlah responden mencapai angka ini. Minimal 5 dan tidak dapat diturunkan (perlindungan privasi).', type: 'number' },
  critical_pct: { icon: 'activity', help: 'Bila persentase pegawai "Perlu Dukungan" pada satu aspek mencapai ambang ini, unit ditandai kritis dan pimpinan/RO diberi notifikasi.', type: 'slider' },
  early_career_max_years: { icon: 'user', help: 'Masa kerja sampai batas ini = Early Career (memengaruhi kalkulator & edukasi finansial yang disarankan).', type: 'number' },
  retirement_age: { icon: 'user', help: 'Usia pensiun normal untuk menentukan tahap Pre-retirement.', type: 'number' },
  pre_retirement_years: { icon: 'user', help: 'Berapa tahun sebelum pensiun pegawai masuk tahap Pre-retirement.', type: 'number' },
  new_hire_days: { icon: 'sparkle', help: 'Selama periode ini pegawai baru mendapat alur welcoming (perkenalan aplikasi).', type: 'number' },
  session_idle_minutes: { icon: 'lock', help: 'Sesi keluar otomatis bila tidak ada aktivitas — menjaga keamanan di perangkat bersama.', type: 'number' },
  data_retention_years: { icon: 'shield', help: 'Lama data assessment disimpan sebelum dianonimkan permanen (sesuai kebijakan retensi data).', type: 'number' },
  sobat_daily_target: { icon: 'trophy', help: 'Setiap hari pegawai punya target poin; setelah tercapai, poin tambahan hari itu tidak dihitung dan progres kembali ke nol esok hari (WIB).', type: 'number' },
  video_demo_speed: { icon: 'play', help: 'Hanya untuk prototipe: pemutar rekaman disimulasikan lebih cepat. Setel 1 saat video asli digunakan agar validasi durasi tonton berlaku penuh.', type: 'number' },
  wellness_reg_open_days: { icon: 'calendar', help: 'Pendaftaran Wellness Day dapat diakses mulai H-sekian sebelum acara hingga acara dimulai.', type: 'number' },
  soul_screening_interval_days: { icon: 'refresh', help: 'Agar tidak menjadi beban asesmen berulang, Soul Profile dapat diisi ulang setelah jeda ini (ditetapkan dengan pertimbangan psikolog).', type: 'number' },
  demo_date: { icon: 'calendar', help: 'Khusus uji coba/UAT: mensimulasikan tanggal sistem. Kosongkan untuk tanggal sebenarnya.', type: 'date' },
};
const GROUP_META = {
  Skoring: { icon: 'chart', desc: 'Cara skor 0–100 diterjemahkan menjadi kategori hasil.' },
  Rekomendasi: { icon: 'sparkle', desc: 'Seberapa banyak program yang disarankan kepada pegawai.' },
  'Risiko tinggi': { icon: 'shield', desc: 'Tindak lanjut pegawai dengan hasil risiko tinggi (HSC).' },
  Partisipasi: { icon: 'bell', desc: 'Pengingat ramah agar pegawai mengikuti program.' },
  Assessment: { icon: 'clipboard', desc: 'Jadwal & aturan pengisian assessment.' },
  Privasi: { icon: 'lock', desc: 'Perlindungan data & anonimitas.' },
  Monitoring: { icon: 'activity', desc: 'Ambang yang memicu alert intervensi unit.' },
  Financial: { icon: 'wallet', desc: 'Penentuan tahap karier untuk rekomendasi finansial.' },
  Onboarding: { icon: 'sparkle', desc: 'Pengalaman pegawai baru.' },
  Keamanan: { icon: 'lock', desc: 'Keamanan sesi pengguna.' },
  'Komunitas & SoBat': { icon: 'trophy', desc: 'Persetujuan komunitas, poin, target harian & badge Si SoBat BRILiaN.' },
  Kegiatan: { icon: 'calendar', desc: 'Pendaftaran kegiatan & jeda screening.' },
  Demo: { icon: 'calendar', desc: 'Pengaturan khusus uji coba.' },
};

module.exports = { DEFAULTS, META, GROUP_META, seedDefaults, all, num, str, set, invalidate, now };
