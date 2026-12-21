'use strict';
// Katalog Program Inisiatif 2.0 (Kertas Kerja Program Inisiatif) — data acuan 4 aspek wellbeing.
// Semua nilai bersifat prototipe; angka poin/ambang ada di params.js sehingga dapat diubah admin.

// ---------- BRILiaN Community (29 komunitas tercatat) ----------
// code, nama, kategori, aspek, deskripsi, emoji. Olahraga → Happy Physic; seni, sosial & keagamaan → Happy Social.
const COMMUNITIES = [
  ['PDL', 'BRILiaN Padel Club', 'OLAHRAGA', 'PHYSIC', 'Padel untuk pemula hingga mahir, main rutin & fun match antarunit.', '🎾'],
  ['TNS', 'BRILiaN Tennis Lapangan Club', 'OLAHRAGA', 'PHYSIC', 'Latihan teknik & main ganda di lapangan tenis.', '🎾'],
  ['AER', 'BRILiaN Aerobic Club', 'OLAHRAGA', 'PHYSIC', 'Senam aerobik bersama, cocok untuk semua usia.', '🤸'],
  ['HOP', 'BRILiaN Hoopers Club', 'OLAHRAGA', 'PHYSIC', 'Komunitas bola basket: latihan, sparing, dan liga internal.', '🏀'],
  ['TTM', 'BRILiaN Tennis Meja Club', 'OLAHRAGA', 'PHYSIC', 'Tenis meja santai di sela jam kerja hingga turnamen.', '🏓'],
  ['BWL', 'BRILiaN Bowling Club', 'OLAHRAGA', 'PHYSIC', 'Bowling bareng tiap bulan, terbuka untuk pemula.', '🎳'],
  ['CYC', 'BRILiaN Cycling Club', 'OLAHRAGA', 'PHYSIC', 'Gowes santai sampai fun ride antarkota.', '🚴'],
  ['MAR', 'BRILiaN Martial Art Club', 'OLAHRAGA', 'PHYSIC', 'Pencak silat, karate, taekwondo, dan bela diri lainnya.', '🥋'],
  ['FBL', 'BRILiaN Football Club', 'OLAHRAGA', 'PHYSIC', 'Sepak bola lapangan besar: latihan & sparing antarinstansi.', '⚽'],
  ['FTS', 'BRILiaN Futsal Club', 'OLAHRAGA', 'PHYSIC', 'Futsal antarunit dan fun match.', '⚽'],
  ['VLY', 'BRILiaN Volleyball Club', 'OLAHRAGA', 'PHYSIC', 'Bola voli indoor & pantai, semua level.', '🏐'],
  ['BDM', 'BRILiaN Badminton Club', 'OLAHRAGA', 'PHYSIC', 'Main badminton rutin setiap Rabu sore.', '🏸'],
  ['GLF', 'BRILiaN Golf Club', 'OLAHRAGA', 'PHYSIC', 'Driving range, klinik golf, dan turnamen persahabatan.', '⛳'],
  ['RUN', 'BRILiaN Runners Club', 'OLAHRAGA', 'PHYSIC', 'Lari bareng tiap akhir pekan. Semua pace welcome!', '🏃'],
  ['DIV', 'BRILiaN Dive Club', 'OLAHRAGA', 'PHYSIC', 'Selam rekreasi & pelestarian terumbu karang.', '🤿'],
  ['FSH', 'BRILiaN Fishing Club', 'OLAHRAGA', 'PHYSIC', 'Mancing bersama di laut, danau, dan kolam pemancingan.', '🎣'],
  ['TRL', 'BRILiaN Trail Adventure (BRITAC)', 'OLAHRAGA', 'PHYSIC', 'Trail run & jelajah jalur alam.', '🥾'],
  ['PAL', 'BRILiaN Pecinta Alam Club (BRIPALA)', 'OLAHRAGA', 'PHYSIC', 'Pendakian, berkemah, dan konservasi alam.', '⛰️'],
  ['FIT', 'BRILiaN Fitness Club', 'OLAHRAGA', 'PHYSIC', 'Latihan kebugaran & kekuatan bersama pelatih.', '🏋️'],
  ['ESP', 'BRILiaN E-Sport Club', 'HOBI', 'SOCIAL', 'Mabar & turnamen e-sport antarunit — sportif dan seru.', '🎮'],
  ['BKR', 'BRILiaN Bikers Club', 'HOBI', 'SOCIAL', 'Touring motor aman & bakti sosial di perjalanan.', '🏍️'],
  ['BND', 'BRILiaN Band Club', 'SENI', 'SOCIAL', 'Ngeband, jamming, dan tampil di acara BRI.', '🎸'],
  ['DNC', 'BRILiaN Dance Club', 'SENI', 'SOCIAL', 'Tari modern & tradisional, latihan dan penampilan.', '💃'],
  ['VOI', 'BRILiaN Voice Club', 'SENI', 'SOCIAL', 'Paduan suara & vokal grup BRILiaN.', '🎤'],
  ['PHO', 'BRILiaN Fotografer Club', 'SENI', 'SOCIAL', 'Hunting foto dan belajar fotografi bersama.', '📷'],
  ['MNY', 'BRILiaN Financial Management Club', 'SOSIAL', 'SOCIAL', 'Diskusi budgeting, dana darurat, dan bebas utang bersama sesama BRILiaN.', '💰'],
  ['VOL', 'Team Elang Relawan BRILiaN (Social Movement)', 'SOSIAL', 'SOCIAL', 'Aksi sosial, tanggap bencana, dan kerelawanan.', '🦅'],
  ['BPI', 'BRILiaN Badan Pengurus Keagamaan Islam (BAPEKIS)', 'KEAGAMAAN', 'SOCIAL', 'Kajian, kegiatan Ramadan, dan kepedulian sosial umat.', '🕌'],
  ['BPK', 'BRILiaN Badan Keagamaan Kristen (BAPEKRIS)', 'KEAGAMAAN', 'SOCIAL', 'Persekutuan doa, ibadah bersama, dan pelayanan sosial.', '⛪'],
];
// Struktur, jadwal, Wall of Fame (contoh/dummy) untuk beberapa komunitas.
const COMMUNITY_PROFILE = {
  RUN: { schedule: 'Sabtu 06.00 · GBK Senayan & kota masing-masing', wall: [['Finisher Jakarta Marathon', '2026', '42 anggota menyelesaikan kategori 10K–42K'], ['Juara 2 Relay BUMN Run', '2025', 'Tim estafet 4×5 km']] },
  BDM: { schedule: 'Rabu 17.30 · GOR Bulungan', wall: [['Juara 1 Ganda Campuran Piala BUMN', '2026', 'Pasangan RO Bandung'], ['Fun match antarunit', '2026', '64 peserta dari 12 unit']] },
  CYC: { schedule: 'Minggu 06.00 · fun ride', wall: [['Gowes Jakarta–Bandung', '2025', '35 rider, 150 km']] },
  FTS: { schedule: 'Kamis 18.30 · lapangan sewa', wall: [['Juara 3 Liga Futsal BUMN', '2026', '']] },
  BND: { schedule: 'Latihan Jumat 18.00 · studio KP', wall: [['Penampil HUT BRI ke-131', '2026', 'Membawakan 5 lagu di panggung utama']] },
  DNC: { schedule: 'Selasa 17.30 · aula KP', wall: [['Juara 1 Lomba Tari Kreasi BUMN', '2025', '']] },
  VOI: { schedule: 'Rabu 17.00 · ruang serbaguna', wall: [['Paduan suara upacara 17 Agustus', '2026', '']] },
  VOL: { schedule: 'Sesuai kebutuhan aksi sosial', wall: [['Tanggap bencana banjir', '2026', '120 relawan, 3.000 paket bantuan']] },
};

// ---------- Happy Physic: program per Employee Life Stage (FIT) ----------
// Tahap ditentukan dari masa kerja: 0–3, 3–10, 10–20, 20+ tahun (Usulan Program Happy Physic).
const LIFE_STAGES = [
  { key: 'FIT_START', phase: '01 Exploration', label: 'FIT START', who: 'Early Career · 0–3 tahun', tag: 'Build Healthy Habits', min: 0, max: 3, color: '#2B8BE6' },
  { key: 'FIT_BUILD', phase: '02 Establishment', label: 'FIT BUILD', who: 'Growing Professional · 3–10 tahun', tag: 'Build Strength & Balance', min: 3, max: 10, color: '#1FA37A' },
  { key: 'FIT_SUSTAIN', phase: '03 Maintenance', label: 'FIT SUSTAIN', who: 'Established Leader · 10–20 tahun', tag: 'Maintain Performance', min: 10, max: 20, color: '#7A5AE0' },
  { key: 'FIT_THRIVE', phase: '04 Transition', label: 'FIT THRIVE', who: 'Senior & Beyond · 20+ tahun', tag: 'Thrive with Purpose', min: 20, max: 99, color: '#E88A1A' },
];
// code, nama, aspek, jenis, deskripsi, penyelenggara, berulang, effort, career_stage, action, life_stage
const PROGRAMS = [
  // Existing foundation (Happy Physic)
  ['GMCU', 'GMCU — General Medical Check Up', 'PHYSIC', 'MCU', 'Ringkasan riwayat MCU-mu, saran pencegahan sesuai tahap kariermu, dan jadwal mini MCU gratis.', 'HC & BRIMEDIKA', 1, 1, null, '#/gmcu', null],
  ['DONOR', 'Donor Darah BRILiaN', 'PHYSIC', 'EVENT', 'Daftar donor darah dengan memilih jam & melihat sisa kuota. Pengingat H-1 dan pada hari-H.', 'HC & PMI', 1, 2, null, '#/donor', null],
  ['SPORTACULAR', 'BRILiaN Sportacular', 'PHYSIC', 'EVENT', 'Ajang olahraga inklusif: kategori pemula, tim, dan rekreasi.', 'CTR', 1, 2, null, '#/program/SPORTACULAR', null],
  ['WELLNESS', 'Wellness Day', 'PHYSIC', 'EVENT', 'Hari kesehatan tahunan: mini MCU, BRILiaN Talks kesehatan, vaksin gratis, art journaling & booth lainnya. Daftar online, tunjukkan kupon barcode di booth.', 'HC', 1, 2, null, '#/wellness-day', null],
  // 01 FIT START
  ['FIT-30D', '30 Days Fit Start', 'PHYSIC', 'CHALLENGE', 'Tantangan 30 hari: latihan dasar, postur, dan kebiasaan sehat. Catat aktivitas harianmu.', 'CTR', 1, 1, null, '#/challenge/FIT-30D', 'FIT_START'],
  ['FIT-MOVE', 'Move with BRI', 'PHYSIC', 'EVENT', 'Kelas latihan dasar & edukasi postur kerja bersama instruktur.', 'CTR', 1, 1, null, '#/program/FIT-MOVE', 'FIT_START'],
  ['FIT-FUEL', 'Fuel Right Basics', 'PHYSIC', 'EDUKASI', 'Panduan gizi & pola makan sehat untuk energi sepanjang hari kerja.', 'BRIMEDIKA', 1, 1, null, '#/program/FIT-FUEL', 'FIT_START'],
  ['FIT-CONNECT', 'Active Connect', 'PHYSIC', 'KOMUNITAS', 'Gabung BRILiaN Community olahraga & aktivitas dukungan sebaya.', 'Komunitas', 0, 1, null, '#/community?dim=PHYSIC', 'FIT_START'],
  // 02 FIT BUILD
  ['FIT-STRENGTH', 'Strength Builder', 'PHYSIC', 'CHALLENGE', 'Latihan kekuatan & kebugaran mental bertahap selama 4 minggu.', 'CTR', 1, 2, null, '#/challenge/FIT-STRENGTH', 'FIT_BUILD'],
  ['FIT-BALANCE', 'Balance & Mind', 'PHYSIC', 'EVENT', 'Kelas manajemen stres & mind-body (yoga, stretching, napas).', 'CTR & HSC', 1, 2, null, '#/program/FIT-BALANCE', 'FIT_BUILD'],
  ['FIT-NUTRI', 'Smart Nutrition', 'PHYSIC', 'EDUKASI', 'Gizi personal & perencanaan kesehatan mental-tubuh.', 'BRIMEDIKA', 1, 1, null, '#/program/FIT-NUTRI', 'FIT_BUILD'],
  ['FIT-TEAM', 'Team Challenge', 'PHYSIC', 'CHALLENGE', 'Tantangan wellness berbasis tim & kegiatan bersama unit.', 'CTR & RO', 1, 2, null, '#/challenge/FIT-TEAM', 'FIT_BUILD'],
  // 03 FIT SUSTAIN
  ['FIT-PERFORM', 'Performance Sustain', 'PHYSIC', 'CHALLENGE', 'Gerak harian, hidrasi & performa — catat menit aktif setiap hari.', 'CTR', 1, 1, null, '#/challenge/FIT-PERFORM', 'FIT_SUSTAIN'],
  ['FIT-RECOVERY', 'Recovery & Vitality', 'PHYSIC', 'EDUKASI', 'Pemulihan, kualitas tidur & manajemen energi.', 'BRIMEDIKA', 1, 1, null, '#/program/FIT-RECOVERY', 'FIT_SUSTAIN'],
  ['FIT-PREVENT', 'Prevent & Protect', 'PHYSIC', 'MCU', 'Kesehatan personal & skrining wellness: tindak lanjut hasil MCU.', 'BRIMEDIKA', 1, 2, null, '#/gmcu', 'FIT_SUSTAIN'],
  ['FIT-INSPIRE', 'Inspire Others', 'PHYSIC', 'KOMUNITAS', 'Mentorship & memimpin wellbeing dengan teladan — jadi penggerak komunitas.', 'Komunitas', 0, 2, null, '#/program/FIT-INSPIRE', 'FIT_SUSTAIN'],
  // 04 FIT THRIVE
  ['FIT-LONGEVITY', 'Active Longevity', 'PHYSIC', 'EVENT', 'Latihan daya tahan & program mobilitas sendi.', 'CTR & BRIMEDIKA', 1, 1, null, '#/program/FIT-LONGEVITY', 'FIT_THRIVE'],
  ['FIT-MINDSHARP', 'Mind Sharp', 'PHYSIC', 'EDUKASI', 'Kesehatan kognitif & mental wellbeing di usia matang.', 'HSC', 1, 1, null, '#/program/FIT-MINDSHARP', 'FIT_THRIVE'],
  ['FIT-MEANING', 'Meaningful Life', 'PHYSIC', 'EVENT', 'Gizi personal & keterlibatan sosial yang bermakna.', 'CTR', 1, 1, null, '#/program/FIT-MEANING', 'FIT_THRIVE'],
  ['FIT-LEGACY', 'Legacy Impact', 'PHYSIC', 'KOMUNITAS', 'Berbagi pengalaman & membangun komunitas untuk generasi berikutnya.', 'Komunitas', 0, 1, null, '#/program/FIT-LEGACY', 'FIT_THRIVE'],
  // Happy Soul
  ['SOUL-PROFILE', 'Soul Profile — Personal Mental Health Screening', 'SOUL', 'SCREENING', 'Kenali sumber stres & indikasi kondisi psikologismu, dapatkan laporan pribadi dan rekomendasi self-care. Rahasia & bukan diagnosis.', 'HSC', 1, 1, null, '#/soul-profile', null],
  ['SOUL-LIBRARY', 'Soul Library — Mental Health Learning Center', 'SOUL', 'EDUKASI', 'Artikel, video microlearning, modul & kuis untuk meningkatkan literasi kesehatan mental.', 'HSC', 1, 1, null, '#/learning/SOUL', null],
  ['SOUL-JOURNEY', 'Soul Journey — Personalized Self-care', 'SOUL', 'PROGRAM', 'Perjalanan self-care harian: napas, mindfulness, jurnal syukur, refleksi emosi & relaksasi, plus challenge 7 & 14 hari.', 'HSC', 1, 1, null, '#/soul-journey', null],
  // Happy Social
  ['TALKS-CENTER', 'BRILiaN Talks Center', 'SOCIAL', 'PROGRAM', 'Satu tempat untuk agenda BRILiaN Talks, rekaman on demand, challenge & quiz. Setiap aktivitas menambah poin Si SoBat BRILiaN.', 'CTR', 1, 1, null, '#/talks', null],
  ['SOBAT', 'Si SoBat BRILiaN', 'SOCIAL', 'PROGRAM', 'Si Sosial Bersemangat BRILiaN: kumpulkan poin dari Talks Center & BRILiaN Community, naik badge Bronze–Silver–Gold, dan raih peringkat tahunan.', 'CTR', 1, 1, null, '#/sobat', null],
  ['COMM-SENI', 'BRILiaN Community: Seni & Sosial', 'SOCIAL', 'KOMUNITAS', 'Komunitas seni, sosial & keagamaan: Band, Dance, Voice, Fotografer, Team Elang, BAPEKIS, BAPEKRIS, dan lainnya.', 'Komunitas', 0, 2, null, '#/community?dim=SOCIAL', null],
  // Happy Financial
  ['FIN-HUB', 'Happy Financial — Ekosistem Financial Wellbeing', 'FINANCIAL', 'PROGRAM', 'Kalkulator, Financial Learning, BRIght Future (konsultasi), dan artikel keuangan dalam satu halaman.', 'CTR', 1, 1, null, '#/finance', null],
  ['FIN-LEARN', 'Financial Learning — 4 Financial Journeys', 'FINANCIAL', 'EDUKASI', 'Foundation, Growth, Stability & Preparation: video, modul, dan kuis 10 soal sesuai kebutuhanmu.', 'CFP', 1, 1, null, '#/learning/FINANCIAL', null],
  ['CALC-BUDGET', 'Budget Calculator', 'FINANCIAL', 'KALKULATOR', 'Hitung & atur alokasi pendapatanmu (kebutuhan, keinginan, tabungan).', 'CTR', 1, 1, null, '#/finance/budget', null],
  ['CALC-UTANG', 'Debt Calculator', 'FINANCIAL', 'KALKULATOR', 'Hitung kemampuan bayar dan estimasi waktu pelunasan utang.', 'CTR', 1, 1, null, '#/finance/utang', null],
];

// ---------- Soul Profile: kuesioner screening (draf — WAJIB divalidasi psikolog sebelum produksi) ----------
// Skala: 0 Tidak pernah · 1 Beberapa hari · 2 Lebih dari separuh hari · 3 Hampir setiap hari (2 minggu terakhir).
// Bagian kecemasan & depresi mengikuti pola GAD-7 & PHQ-9 (domain publik), kalimat diadaptasi.
const SOUL_SCALE = ['Tidak pernah', 'Beberapa hari', 'Lebih dari separuh hari', 'Hampir setiap hari'];
const SOUL_SECTIONS = [
  { key: 'EXT', label: 'Stres eksternal', desc: 'Sumber stres dari pekerjaan, keluarga/rumah, dan pengalaman berat.', items: [
    ['EXT1', 'Beban atau target pekerjaan terasa menekan'], ['EXT2', 'Hubungan dengan atasan atau rekan kerja membuatku tegang'],
    ['EXT3', 'Urusan keluarga atau rumah tangga membebani pikiranku'], ['EXT4', 'Masalah keuangan keluarga membuatku khawatir'],
    ['EXT5', 'Aku sulit membagi waktu antara pekerjaan dan kehidupan pribadi'], ['EXT6', 'Ingatan tentang pengalaman yang berat/traumatis muncul dan menggangguku']] },
  { key: 'INT', label: 'Stres internal', desc: 'Tekanan dari dalam diri: ekspektasi, kritik diri, pengorbanan diri, menyalahkan diri.', items: [
    ['INT1', 'Aku menuntut diriku harus sempurna'], ['INT2', 'Aku mengkritik diri sendiri dengan keras saat melakukan kesalahan'],
    ['INT3', 'Aku mengorbankan kebutuhanku sendiri demi orang lain atau pekerjaan'], ['INT4', 'Aku menyalahkan diri sendiri atas hal yang di luar kendaliku'],
    ['INT5', 'Aku merasa tidak cukup baik meskipun sudah berusaha'], ['INT6', 'Aku sulit memaafkan diriku sendiri']] },
  { key: 'ANX', label: 'Gejala kecemasan', desc: 'Indikasi gejala cemas.', items: [
    ['ANX1', 'Merasa gugup, cemas, atau tegang'], ['ANX2', 'Tidak mampu menghentikan atau mengendalikan rasa khawatir'],
    ['ANX3', 'Terlalu mengkhawatirkan berbagai hal'], ['ANX4', 'Sulit untuk bersantai'], ['ANX5', 'Sangat gelisah sehingga sulit duduk diam'],
    ['ANX6', 'Mudah kesal atau jengkel'], ['ANX7', 'Merasa takut seolah sesuatu yang buruk akan terjadi']] },
  { key: 'DEP', label: 'Gejala depresi', desc: 'Indikasi gejala depresi.', items: [
    ['DEP1', 'Kurang berminat atau kurang senang melakukan sesuatu'], ['DEP2', 'Merasa sedih, murung, atau putus asa'],
    ['DEP3', 'Sulit tidur, sering terbangun, atau terlalu banyak tidur'], ['DEP4', 'Merasa lelah atau kurang bertenaga'],
    ['DEP5', 'Nafsu makan berkurang atau makan berlebihan'], ['DEP6', 'Merasa buruk tentang diri sendiri, merasa gagal atau mengecewakan'],
    ['DEP7', 'Sulit berkonsentrasi, misalnya saat membaca atau bekerja'], ['DEP8', 'Bergerak/berbicara sangat lambat, atau justru sangat gelisah'],
    ['DEP9', 'Terpikir lebih baik mati atau ingin menyakiti diri sendiri']] },
];
const CRISIS_ITEM = 'DEP9';

// ---------- Soul Journey: aktivitas self-care terpandu ----------
const SELFCARE = [
  { key: 'BREATH', name: 'Napas 4-7-8', icon: '🌬️', minutes: 3, desc: 'Tarik napas 4 hitungan, tahan 7, hembuskan 8. Ulangi 4 kali untuk menenangkan saraf.', steps: ['Duduk tegak, bahu rileks', 'Tarik napas lewat hidung 4 hitungan', 'Tahan 7 hitungan', 'Hembuskan lewat mulut 8 hitungan', 'Ulangi 4 siklus'] },
  { key: 'MINDFUL', name: 'Mindfulness 5 menit', icon: '🧘', minutes: 5, desc: 'Body scan singkat: sadari napas dan sensasi tubuh dari kepala hingga kaki.', steps: ['Pejamkan mata atau tatap satu titik', 'Sadari napas masuk & keluar', 'Pindai tubuh dari kepala ke kaki', 'Saat pikiran melayang, kembali ke napas'] },
  { key: 'GRATITUDE', name: 'Jurnal syukur', icon: '📔', minutes: 4, desc: 'Tuliskan 3 hal yang kamu syukuri hari ini — sekecil apa pun.', note: true, prompt: 'Tiga hal yang aku syukuri hari ini…' },
  { key: 'REFLECT', name: 'Refleksi emosi', icon: '💭', minutes: 4, desc: 'Kenali emosimu: apa yang kamu rasakan, apa pemicunya, dan apa yang kamu butuhkan.', note: true, prompt: 'Aku merasa… karena… yang aku butuhkan adalah…' },
  { key: 'RELAX', name: 'Relaksasi otot progresif', icon: '🌙', minutes: 7, desc: 'Tegangkan lalu lemaskan kelompok otot satu per satu untuk melepas ketegangan.', steps: ['Kepalkan tangan 5 detik, lepaskan', 'Angkat bahu ke telinga, lepaskan', 'Kerutkan wajah, lepaskan', 'Tegangkan perut & kaki, lepaskan', 'Rasakan tubuh yang lebih ringan'] },
];
const SELFCARE_CHALLENGES = [
  { key: 'MINDFUL7', name: '7-Day Mindfulness Challenge', days: 7, activities: ['MINDFUL', 'BREATH'], desc: 'Lakukan mindfulness atau latihan napas 7 hari berbeda.' },
  { key: 'SELFCARE14', name: '14-Day Self-care Challenge', days: 14, activities: null, desc: 'Lakukan aktivitas self-care apa saja selama 14 hari berbeda.' },
];

// ---------- Konten edukasi baru (Soul Library, Financial, FIT, Talks) ----------
// judul, jenis, aspek, ringkasan, durasi (menit), topik, kode modul, program_code, seri, poin rangkuman
const CONTENTS = [
  // Soul Library — 7 topik
  ['Mengenali Stres dan Burnout Sejak Dini', 'ARTIKEL', 'SOUL', 'Stres sesaat itu wajar; burnout muncul saat stres berkepanjangan tanpa pemulihan.', 5, 'Mengenali stres & burnout', 'SL-STRES', 'SOUL-LIBRARY', null, ['Kenali 3 tanda burnout: lelah emosional, sinis, merasa tidak efektif', 'Bedakan stres akut vs kronis', 'Pemulihan = istirahat, batasan, dukungan']],
  ['Video: 3 Menit Kenali Sinyal Stres Tubuh', 'VIDEO', 'SOUL', 'Microlearning tentang sinyal stres di tubuh: bahu tegang, napas pendek, sulit tidur.', 3, 'Mengenali stres & burnout', 'SL-STRES', 'SOUL-LIBRARY', null, ['Tubuh memberi sinyal lebih dulu', 'Cek bahu, rahang, dan napasmu']],
  ['Regulasi Emosi: Jeda Sebelum Bereaksi', 'ARTIKEL', 'SOUL', 'Teknik STOP (Stop, Take a breath, Observe, Proceed) untuk mengelola emosi di kantor.', 5, 'Regulasi emosi & manajemen stres', 'SL-EMOSI', 'SOUL-LIBRARY', null, ['Beri nama emosimu', 'Gunakan teknik STOP', 'Pilih respons, bukan reaksi']],
  ['Infografis: Kotak Alat Manajemen Stres', 'VIDEO', 'SOUL', 'Ringkasan visual 6 cara cepat menurunkan stres di sela pekerjaan.', 2, 'Regulasi emosi & manajemen stres', 'SL-EMOSI', 'SOUL-LIBRARY', null, ['Napas, gerak, jeda layar, bicara, tulis, tidur']],
  ['Resiliensi & Self-compassion', 'ARTIKEL', 'SOUL', 'Bersikap baik pada diri sendiri membuat kita lebih cepat bangkit dari kegagalan.', 6, 'Resiliensi & self-compassion', 'SL-RESILIEN', 'SOUL-LIBRARY', null, ['Self-compassion ≠ memanjakan diri', 'Bicara pada diri seperti pada sahabat', 'Kegagalan adalah pengalaman manusiawi']],
  ['Work-life Integration yang Realistis', 'ARTIKEL', 'SOUL', 'Bukan soal seimbang sempurna, tapi mengatur batas dan prioritas yang bisa dijalani.', 5, 'Work-life integration', 'SL-WLI', 'SOUL-LIBRARY', null, ['Tetapkan jam "offline"', 'Ritual transisi pulang kerja', 'Komunikasikan batasan']],
  ['Mengelola Kecemasan & Tekanan Pekerjaan', 'ARTIKEL', 'SOUL', 'Strategi praktis saat cemas menghadapi target, presentasi, atau perubahan.', 6, 'Mengelola kecemasan & tekanan kerja', 'SL-CEMAS', 'SOUL-LIBRARY', null, ['Pecah tugas besar jadi langkah kecil', 'Teknik grounding 5-4-3-2-1', 'Batasi "doom scrolling"']],
  ['Video: Grounding 5-4-3-2-1', 'VIDEO', 'SOUL', 'Latihan 4 menit untuk menenangkan diri saat cemas.', 4, 'Mengelola kecemasan & tekanan kerja', 'SL-CEMAS', 'SOUL-LIBRARY', null, ['5 hal dilihat, 4 disentuh, 3 didengar, 2 dicium, 1 dirasa']],
  ['Membangun Hubungan Sehat di Tempat Kerja', 'ARTIKEL', 'SOUL', 'Komunikasi asertif, empati, dan menyelesaikan konflik dengan hormat.', 5, 'Hubungan sehat di tempat kerja', 'SL-RELASI', 'SOUL-LIBRARY', null, ['Dengarkan untuk memahami', 'Gunakan kalimat "aku"', 'Konflik bisa jadi peluang']],
  ['Kesadaran Kesehatan Mental & Melawan Stigma', 'ARTIKEL', 'SOUL', 'Mencari bantuan adalah tanda kekuatan. Kenali stigma dan cara mendukung rekan.', 5, 'Kesadaran kesehatan mental & stigma', 'SL-STIGMA', 'SOUL-LIBRARY', null, ['Gangguan mental bisa dialami siapa saja', 'Hindari label negatif', 'Arahkan rekan ke Teman Cerita']],
  // Financial — 4 journeys + artikel
  ['Mengelola Gaji agar Tidak Habis di Tengah Bulan', 'ARTIKEL', 'FINANCIAL', 'Tips mengatur pengeluaran dan membangun kebiasaan menabung sejak gajian.', 5, 'Financial Foundation', 'FJ-FOUNDATION', 'FIN-LEARN', null, ['Bayar diri sendiri dulu (auto-debit tabungan)', 'Catat pengeluaran 30 hari', 'Pakai pos 50/30/20']],
  ['Video: Dasar-dasar Mengelola Keuangan', 'VIDEO', 'FINANCIAL', 'Langkah awal membangun kebiasaan finansial yang sehat.', 8, 'Financial Foundation', 'FJ-FOUNDATION', 'FIN-LEARN', null, ['Anggaran, dana darurat, utang sehat']],
  ['Pentingnya Dana Darurat untuk Kondisi Tak Terduga', 'ARTIKEL', 'FINANCIAL', 'Alasan, besaran ideal, dan cara menyiapkan dana darurat.', 6, 'Financial Foundation', 'FJ-FOUNDATION', 'FIN-LEARN', null, ['3–12× pengeluaran bulanan sesuai tanggungan', 'Simpan di instrumen likuid', 'Isi kembali setelah dipakai']],
  ['Mulai Berinvestasi: Apa yang Perlu Dipahami?', 'ARTIKEL', 'FINANCIAL', 'Memahami risiko dan pilihan instrumen investasi sesuai tujuan keuangan.', 7, 'Financial Growth', 'FJ-GROWTH', 'FIN-LEARN', null, ['Kenali profil risikomu', 'Tetapkan tujuan & jangka waktu', 'Diversifikasi']],
  ['Video: Mulai Berinvestasi dengan Aman', 'VIDEO', 'FINANCIAL', 'Pahami jenis instrumen, risiko, dan cara memilih yang sesuai.', 10, 'Financial Growth', 'FJ-GROWTH', 'FIN-LEARN', null, ['Hindari investasi bodong: cek legal & logis']],
  ['Mengelola Utang dengan Bijak', 'ARTIKEL', 'FINANCIAL', 'Strategi snowball vs avalanche dan menjaga rasio cicilan sehat.', 6, 'Financial Stability', 'FJ-STABILITY', 'FIN-LEARN', null, ['Rasio cicilan ≤ 30% penghasilan', 'Lunasi bunga tertinggi dulu', 'Hindari gali lubang tutup lubang']],
  ['Perencanaan Keuangan Keluarga & Proteksi', 'ARTIKEL', 'FINANCIAL', 'Asuransi, pendidikan anak, dan pengelolaan kekayaan keluarga.', 7, 'Financial Stability', 'FJ-STABILITY', 'FIN-LEARN', null, ['Proteksi sebelum investasi', 'Rencanakan dana pendidikan lebih awal']],
  ['Persiapan Pensiun Sejak Sekarang', 'ARTIKEL', 'FINANCIAL', 'Menghitung kebutuhan, mengelola dana pensiun, dan rencana pascapensiun.', 7, 'Financial Preparation', 'FJ-PREPARATION', 'FIN-LEARN', null, ['Target 70–80% pengeluaran saat ini', 'Manfaatkan DPLK/BPJS', 'Rencanakan aktivitas pascapensiun']],
  ['Video: Mengelola Dana Pensiun', 'VIDEO', 'FINANCIAL', 'Strategi penarikan dan menjaga dana pensiun cukup sepanjang masa pensiun.', 9, 'Financial Preparation', 'FJ-PREPARATION', 'FIN-LEARN', null, ['Aturan penarikan 4%', 'Pilih aset minim risiko']],
  // Happy Physic — konten FIT
  ['Postur Kerja Sehat di Meja', 'VIDEO', 'PHYSIC', 'Atur kursi, layar, dan posisi tubuh untuk mencegah nyeri punggung.', 5, 'FIT', null, 'FIT-MOVE', null, ['Layar sejajar mata', 'Kaki menapak', 'Berdiri tiap 30 menit']],
  ['Isi Piringku untuk Energi Kerja', 'ARTIKEL', 'PHYSIC', 'Panduan porsi makan seimbang agar tidak mudah lelah dan mengantuk.', 4, 'FIT', null, 'FIT-FUEL', null, ['½ sayur & buah', '¼ protein', '¼ karbohidrat kompleks']],
  ['Gizi Personal: Sesuaikan dengan Aktivitasmu', 'ARTIKEL', 'PHYSIC', 'Kebutuhan kalori dan protein berbeda untuk tiap tingkat aktivitas.', 5, 'FIT', null, 'FIT-NUTRI', null, ['Hitung kebutuhan kalori', 'Cukupi protein harian']],
  ['Tidur Berkualitas & Pemulihan', 'ARTIKEL', 'PHYSIC', 'Kebiasaan tidur yang membantu pemulihan fisik dan mental.', 5, 'FIT', null, 'FIT-RECOVERY', null, ['Jadwal tidur konsisten', 'Batasi layar 1 jam sebelum tidur']],
  ['Menjaga Ketajaman Otak', 'ARTIKEL', 'PHYSIC', 'Aktivitas kognitif, sosial, dan fisik untuk kesehatan otak jangka panjang.', 5, 'FIT', null, 'FIT-MINDSHARP', null, ['Belajar hal baru', 'Tetap aktif bergerak', 'Jaga relasi sosial']],
  // BRILiaN Talks On Demand
  ['BRILiaN Talks: Sehat Finansial di Era Digital', 'VIDEO', 'SOCIAL', 'Rekaman BRILiaN Talks bersama CFP tentang paylater, investasi bodong, dan literasi digital.', 35, 'Keuangan', null, 'TALKS-REC', 'BRILiaN Talks', ['Waspadai paylater', 'Cek legalitas investasi']],
  ['BRILiaN Talks: Mental Health at Work', 'VIDEO', 'SOCIAL', 'Rekaman BRILiaN Talks bersama psikolog HSC tentang menjaga kesehatan mental di kantor.', 30, 'Kesehatan mental', null, 'TALKS-REC', 'BRILiaN Talks', ['Kenali tanda burnout', 'Teman Cerita siap membantu']],
];

// ---------- Modul pembelajaran (Soul Library & Financial Learning) ----------
// code, aspek, track, judul, ringkasan, tahap karier yang direkomendasikan (null = semua)
const MODULES = [
  ['SL-STRES', 'SOUL', 'Mengenali stres & burnout', 'Mengenali Stres & Burnout', 'Bedakan stres wajar dan burnout, serta tanda-tandanya.', null],
  ['SL-EMOSI', 'SOUL', 'Regulasi emosi & manajemen stres', 'Regulasi Emosi & Manajemen Stres', 'Teknik mengelola emosi dan stres di tempat kerja.', null],
  ['SL-RESILIEN', 'SOUL', 'Resiliensi & self-compassion', 'Resiliensi & Self-compassion', 'Bangkit dari tekanan dengan bersikap baik pada diri sendiri.', null],
  ['SL-WLI', 'SOUL', 'Work-life integration', 'Work-life Integration', 'Mengatur batas dan prioritas kerja-hidup yang realistis.', null],
  ['SL-CEMAS', 'SOUL', 'Mengelola kecemasan & tekanan kerja', 'Mengelola Kecemasan & Tekanan Kerja', 'Strategi praktis menghadapi rasa cemas.', null],
  ['SL-RELASI', 'SOUL', 'Hubungan sehat di tempat kerja', 'Hubungan Sehat di Tempat Kerja', 'Komunikasi asertif dan empati.', null],
  ['SL-STIGMA', 'SOUL', 'Kesadaran kesehatan mental & stigma', 'Mental Health Awareness & Stigma', 'Mencari bantuan adalah kekuatan.', null],
  ['FJ-FOUNDATION', 'FINANCIAL', 'Financial Foundation', 'Financial Foundation', 'Pengelolaan gaji, budgeting, kebiasaan menabung, dan dana darurat.', 'EARLY'],
  ['FJ-GROWTH', 'FINANCIAL', 'Financial Growth', 'Financial Growth', 'Literasi investasi, pengenalan risiko, financial goal setting, dan pengembangan aset.', 'MID'],
  ['FJ-STABILITY', 'FINANCIAL', 'Financial Stability', 'Financial Stability', 'Pengelolaan utang, keuangan keluarga, proteksi, dan pengelolaan kekayaan.', 'MID'],
  ['FJ-PREPARATION', 'FINANCIAL', 'Financial Preparation', 'Financial Preparation', 'Persiapan pensiun, pengelolaan dana pensiun, dan kebutuhan pascapensiun.', 'PRE'],
];

// ---------- Kuis (kunci jawaban hanya di server) ----------
// code → { title, questions: [pertanyaan, [opsi...], indeks jawaban benar] }
const q = (t, o, a) => [t, o, a];
const QUIZZES = {
  'SL-STRES': { title: 'Kuis: Stres & Burnout', questions: [
    q('Tiga tanda utama burnout adalah…', ['Lelah emosional, sinis, merasa tidak efektif', 'Lapar, haus, mengantuk', 'Bahagia, semangat, fokus'], 0),
    q('Stres yang berlangsung lama tanpa pemulihan disebut…', ['Stres akut', 'Stres kronis', 'Eustres'], 1),
    q('Langkah pemulihan burnout yang tepat…', ['Menambah jam lembur', 'Istirahat cukup, batasan, dan dukungan', 'Mengabaikan perasaan'], 1),
    q('Sinyal stres di tubuh antara lain…', ['Bahu tegang & napas pendek', 'Rambut tumbuh cepat', 'Suara makin merdu'], 0),
    q('Bila stres terasa berat, kita dapat…', ['Memendam sendiri', 'Menghubungi Teman Cerita BRILiaN', 'Menunggu hilang sendiri'], 1)] },
  'SL-EMOSI': { title: 'Kuis: Regulasi Emosi', questions: [
    q('Huruf "T" pada teknik STOP berarti…', ['Take a breath', 'Talk loudly', 'Turn away'], 0),
    q('Memberi nama pada emosi membantu…', ['Memperbesar emosi', 'Menenangkan & memahami emosi', 'Melupakan emosi'], 1),
    q('Respons berbeda dari reaksi karena…', ['Dipilih dengan sadar', 'Lebih cepat', 'Selalu marah'], 0),
    q('Cara cepat menurunkan stres di sela kerja…', ['Jeda layar & tarik napas', 'Minum kopi 5 gelas', 'Begadang'], 0),
    q('Menulis perasaan bermanfaat untuk…', ['Mengurai pikiran', 'Membuat masalah baru', 'Tidak ada'], 0)] },
  'SL-RESILIEN': { title: 'Kuis: Resiliensi', questions: [
    q('Self-compassion artinya…', ['Memanjakan diri', 'Bersikap baik pada diri sendiri saat sulit', 'Menyalahkan orang lain'], 1),
    q('Saat gagal, cara bicara yang sehat pada diri sendiri…', ['"Aku memang payah"', '"Wajar, aku bisa belajar dari ini"', '"Tidak boleh gagal"'], 1),
    q('Resiliensi adalah kemampuan…', ['Bangkit dari kesulitan', 'Tidak pernah sedih', 'Menghindari masalah'], 0),
    q('Kegagalan adalah…', ['Pengalaman manusiawi', 'Tanda tidak berharga', 'Harus disembunyikan'], 0),
    q('Dukungan sosial membantu resiliensi?', ['Ya', 'Tidak', 'Hanya untuk orang lemah'], 0)] },
  'SL-WLI': { title: 'Kuis: Work-life Integration', questions: [
    q('Jam "offline" berguna untuk…', ['Memberi batas pemulihan', 'Menunda pekerjaan selamanya', 'Tidak ada'], 0),
    q('Ritual transisi pulang kerja contohnya…', ['Jalan kaki singkat/mandi', 'Cek email terus', 'Rapat malam'], 0),
    q('Work-life integration menekankan…', ['Batas & prioritas realistis', 'Seimbang 50:50 tiap hari', 'Kerja tanpa henti'], 0),
    q('Mengomunikasikan batasan kepada tim adalah…', ['Wajar & sehat', 'Tidak sopan', 'Dilarang'], 0),
    q('Istirahat yang cukup meningkatkan…', ['Produktivitas', 'Kesalahan', 'Kelelahan'], 0)] },
  'SL-CEMAS': { title: 'Kuis: Kecemasan', questions: [
    q('Teknik grounding 5-4-3-2-1 menggunakan…', ['Panca indera', 'Kalkulator', 'Hitungan uang'], 0),
    q('Tugas besar sebaiknya…', ['Dipecah jadi langkah kecil', 'Dikerjakan semalam', 'Dihindari'], 0),
    q('Doom scrolling cenderung…', ['Menambah cemas', 'Menghilangkan cemas', 'Tidak berpengaruh'], 0),
    q('Cemas sesekali saat presentasi adalah…', ['Wajar', 'Tanda gangguan berat', 'Harus dihukum'], 0),
    q('Bila cemas mengganggu aktivitas harian berminggu-minggu…', ['Cari bantuan profesional', 'Abaikan', 'Tambah beban'], 0)] },
  'SL-RELASI': { title: 'Kuis: Hubungan Sehat', questions: [
    q('Kalimat "aku" contohnya…', ['"Aku merasa khawatir saat tenggat mepet"', '"Kamu selalu salah"', '"Terserah"'], 0),
    q('Mendengarkan aktif berarti…', ['Mendengar untuk memahami', 'Menunggu giliran bicara', 'Memotong pembicaraan'], 0),
    q('Konflik di tim sebaiknya…', ['Diselesaikan dengan hormat', 'Dibiarkan', 'Dibahas di media sosial'], 0),
    q('Empati adalah…', ['Memahami perasaan orang lain', 'Setuju pada semua hal', 'Mengasihani'], 0),
    q('Komunikasi asertif itu…', ['Jujur dan menghargai', 'Agresif', 'Pasif'], 0)] },
  'SL-STIGMA': { title: 'Kuis: Stigma Kesehatan Mental', questions: [
    q('Mencari bantuan psikolog adalah…', ['Tanda kekuatan', 'Tanda lemah', 'Memalukan'], 0),
    q('Gangguan mental dapat dialami…', ['Siapa saja', 'Hanya orang tertentu', 'Tidak ada'], 0),
    q('Cara mendukung rekan yang sedang sulit…', ['Mendengarkan tanpa menghakimi', 'Menertawakan', 'Menjauhi'], 0),
    q('Layanan konseling BRI bernama…', ['Teman Cerita BRILiaN', 'BRImo', 'BRISPOT'], 0),
    q('Hasil konseling bersifat…', ['Rahasia', 'Diumumkan', 'Dilaporkan ke atasan'], 0)] },
  'FJ-FOUNDATION': { title: 'Kuis Financial Foundation (10 soal)', questions: [
    q('Pos 50/30/20: 20% untuk…', ['Tabungan & investasi', 'Hiburan', 'Cicilan konsumtif'], 0),
    q('"Bayar diri sendiri dulu" artinya…', ['Menabung di awal gajian', 'Belanja dulu', 'Bayar utang teman'], 0),
    q('Dana darurat lajang idealnya…', ['3–6× pengeluaran bulanan', '1× gaji', '24× gaji'], 0),
    q('Dana darurat sebaiknya disimpan di…', ['Instrumen likuid', 'Properti', 'Saham spekulatif'], 0),
    q('Mencatat pengeluaran membantu…', ['Mengetahui kebocoran anggaran', 'Menambah utang', 'Tidak ada'], 0),
    q('Kebutuhan berbeda dari keinginan karena…', ['Wajib untuk hidup layak', 'Lebih mahal', 'Lebih murah'], 0),
    q('Setelah dana darurat dipakai, sebaiknya…', ['Diisi kembali', 'Dibiarkan habis', 'Pinjam paylater'], 0),
    q('Auto-debit tabungan dilakukan…', ['Tanggal gajian', 'Akhir bulan bila sisa', 'Setahun sekali'], 0),
    q('Anggaran yang baik bersifat…', ['Realistis & dievaluasi', 'Kaku selamanya', 'Tidak perlu'], 0),
    q('Gaya hidup naik setiap gaji naik disebut…', ['Lifestyle inflation', 'Deflasi', 'Diversifikasi'], 0)] },
  'FJ-GROWTH': { title: 'Kuis Financial Growth (10 soal)', questions: [
    q('Profil risiko menentukan…', ['Instrumen investasi yang cocok', 'Besar gaji', 'Jabatan'], 0),
    q('Diversifikasi berarti…', ['Menyebar investasi', 'Satu instrumen saja', 'Tidak berinvestasi'], 0),
    q('Investasi bodong ciri-cirinya…', ['Imbal hasil tidak wajar & dijamin', 'Terdaftar OJK', 'Risiko dijelaskan'], 0),
    q('Tujuan jangka pendek (<3 th) cocok di…', ['Instrumen pasar uang', 'Saham agresif', 'Kripto'], 0),
    q('Bunga majemuk paling efektif bila…', ['Dimulai sejak dini', 'Dimulai menjelang pensiun', 'Ditarik tiap bulan'], 0),
    q('Prinsip 2L sebelum investasi:', ['Legal & logis', 'Laris & lucu', 'Lama & lambat'], 0),
    q('Risiko dan imbal hasil umumnya…', ['Berbanding lurus', 'Tidak berhubungan', 'Berbanding terbalik selalu'], 0),
    q('Tujuan keuangan yang baik itu…', ['Spesifik, terukur, berjangka waktu', 'Samar', 'Tanpa target'], 0),
    q('Sebelum investasi, sebaiknya sudah punya…', ['Dana darurat', 'Mobil baru', 'Utang kartu kredit'], 0),
    q('Reksa dana dikelola oleh…', ['Manajer investasi', 'Teman kantor', 'Pemerintah daerah'], 0)] },
  'FJ-STABILITY': { title: 'Kuis Financial Stability (10 soal)', questions: [
    q('Rasio cicilan sehat maksimal…', ['30% penghasilan', '70% penghasilan', '100% penghasilan'], 0),
    q('Metode avalanche melunasi utang dengan…', ['Bunga tertinggi dulu', 'Saldo terkecil dulu', 'Acak'], 0),
    q('Metode snowball melunasi utang dengan…', ['Saldo terkecil dulu', 'Bunga tertinggi dulu', 'Tidak membayar'], 0),
    q('Urutan sehat keuangan keluarga…', ['Dana darurat → proteksi → investasi', 'Investasi → utang → proteksi', 'Belanja → utang'], 0),
    q('Gali lubang tutup lubang artinya…', ['Berutang untuk membayar utang', 'Menabung', 'Investasi'], 0),
    q('Asuransi jiwa penting bagi…', ['Pencari nafkah dengan tanggungan', 'Anak kecil', 'Tidak ada'], 0),
    q('Inflasi pendidikan biasanya…', ['Lebih tinggi dari inflasi umum', 'Nol', 'Negatif'], 0),
    q('Utang produktif contohnya…', ['Modal usaha terencana', 'Paylater gaya hidup', 'Pinjol untuk liburan'], 0),
    q('Kebiasaan sehat mengelola kartu kredit…', ['Bayar lunas tiap bulan', 'Bayar minimum terus', 'Tarik tunai rutin'], 0),
    q('Rencana waris & dokumen keluarga sebaiknya…', ['Disiapkan dan dikomunikasikan', 'Diabaikan', 'Dirahasiakan dari keluarga'], 0)] },
  'FJ-PREPARATION': { title: 'Kuis Financial Preparation (10 soal)', questions: [
    q('Target dana pensiun umumnya…', ['70–80% pengeluaran saat ini', '10% pengeluaran', '200% gaji'], 0),
    q('Aturan penarikan 4% bertujuan…', ['Dana pensiun cukup lebih lama', 'Menghabiskan cepat', 'Membayar pajak'], 0),
    q('Menjelang pensiun, porsi aset berisiko sebaiknya…', ['Dikurangi bertahap', 'Ditambah drastis', 'Dihapus total'], 0),
    q('Program pensiun BRI terkait…', ['BRILiaN Retirement Preparation Program (BRPP)', 'BRImo Rewards', 'Sportacular'], 0),
    q('Biaya kesehatan saat pensiun cenderung…', ['Meningkat', 'Turun drastis', 'Nol'], 0),
    q('Aset produktif menjelang pensiun…', ['Menghasilkan arus kas', 'Hanya untuk dipamerkan', 'Spekulatif'], 0),
    q('Mulai merencanakan pensiun sebaiknya…', ['Sedini mungkin', 'H-1 pensiun', 'Setelah pensiun'], 0),
    q('Rencana pascapensiun mencakup…', ['Keuangan, kesehatan & aktivitas bermakna', 'Hanya liburan', 'Tidak perlu'], 0),
    q('Menggunakan pesangon untuk usaha tanpa rencana…', ['Berisiko tinggi', 'Selalu untung', 'Wajib'], 0),
    q('Konsultasi perencanaan pensiun dapat melalui…', ['BRIght Future (CFP)', 'Media sosial anonim', 'Tebakan'], 0)] },
  'TALKS-FIN-DIGITAL': { title: 'Quiz: Sehat Finansial di Era Digital', questions: [
    q('Sebelum memakai paylater, sebaiknya…', ['Hitung kemampuan bayar', 'Pakai sebanyak mungkin', 'Abaikan bunga'], 0),
    q('Ciri investasi bodong…', ['Imbal hasil dijamin tinggi', 'Terdaftar OJK', 'Prospektus jelas'], 0),
    q('Data OTP sebaiknya…', ['Tidak dibagikan ke siapa pun', 'Dibagikan ke CS', 'Diposting'], 0),
    q('Literasi keuangan digital membantu…', ['Menghindari penipuan', 'Menambah utang', 'Tidak ada'], 0),
    q('Rasio cicilan sehat maksimal…', ['30%', '80%', '100%'], 0)] },
  'TALKS-MH-WORK': { title: 'Quiz: Mental Health at Work', questions: [
    q('Tanda burnout antara lain…', ['Lelah emosional berkepanjangan', 'Selalu bersemangat', 'Tidur nyenyak'], 0),
    q('Teman Cerita BRILiaN adalah layanan…', ['Konseling psikolog', 'Kredit', 'Asuransi'], 0),
    q('Hasil konseling dapat dilihat atasan?', ['Tidak, rahasia', 'Ya', 'Kadang'], 0),
    q('Istirahat singkat di sela kerja…', ['Membantu fokus', 'Membuang waktu', 'Dilarang'], 0),
    q('Mendukung rekan yang sedih dengan…', ['Mendengarkan', 'Mengejek', 'Menghindar'], 0)] },
};
// Rekaman Talks → kode kuis
const TALKS_QUIZ = { 'BRILiaN Talks: Sehat Finansial di Era Digital': 'TALKS-FIN-DIGITAL', 'BRILiaN Talks: Mental Health at Work': 'TALKS-MH-WORK' };

// Tantangan pasca-agenda BRILiaN Talks (berlaku 2 minggu setelah sesi)
const TALKS_CHALLENGES = [
  'Bagikan satu insight dari sesi ini kepada timmu dan praktikkan selama seminggu.',
  'Lakukan satu kebiasaan kecil dari materi sesi selama 7 hari berturut-turut.',
  'Tulis refleksi singkat: apa yang akan kamu ubah setelah mengikuti sesi ini?',
];

// ---------- Teman Cerita BRILiaN: direktori psikolog (dummy) ----------
const PSYCHOLOGISTS = [
  { name: 'Dian Puspita, M.Psi., Psikolog', type: 'In-house', region: 'Kantor Pusat · Jakarta', focus: ['Stres kerja', 'Kecemasan', 'Keluarga'], channels: ['ONLINE', 'OFFLINE', 'CHAT'] },
  { name: 'Bagas Aditya, M.Psi., Psikolog', type: 'In-house', region: 'RO Jakarta 1', focus: ['Burnout', 'Relasi kerja', 'Karier'], channels: ['ONLINE', 'OFFLINE', 'CHAT'] },
  { name: 'Biro Psikologi Mitra Sehat Jiwa', type: 'Mitra biro', region: 'Bandung · Surabaya · Medan', focus: ['Konseling individu', 'Pasangan', 'Remaja'], channels: ['ONLINE', 'OFFLINE'] },
  { name: 'Psikolog Shared Coverage RO Timur', type: 'Shared psychologist', region: 'RO Makassar · Manado · Jayapura', focus: ['Stres kerja', 'Duka & kehilangan'], channels: ['ONLINE', 'CHAT'] },
];

// ---------- GMCU: saran per tahap & pemeriksaan (data MCU dummy) ----------
const GMCU_ADVICE = {
  FIT_START: 'Kamu di awal karier — saat terbaik membangun kebiasaan sehat. Lakukan MCU dasar setahun sekali agar kondisimu tercatat di BRIVANA, dan ikuti mini MCU gratis bila belum punya riwayat MCU.',
  FIT_BUILD: 'Beban kerja dan tanggung jawab bertambah. Pantau tekanan darah, gula darah, dan berat badan; tindak lanjuti temuan ringan sebelum berkembang.',
  FIT_SUSTAIN: 'Di tahap ini risiko penyakit metabolik meningkat. Lakukan MCU rutin tahunan, skrining kolesterol & gula darah, dan konsultasikan temuan dengan dokter BRIMEDIKA.',
  FIT_THRIVE: 'Fokus pada pencegahan & mobilitas. MCU lengkap tahunan, cek kepadatan tulang, mata, dan jantung; konsultasi rutin dengan dokter.',
};
// nama, satuan, normal (teks), generator nilai ringan/normal, saran bila ringan
const MCU_TESTS = [
  ['Tekanan darah', 'mmHg', '< 120/80', 'Kurangi garam, rutin bergerak 30 menit, kelola stres. Cek ulang dalam 1 bulan.'],
  ['Kolesterol total', 'mg/dL', '< 200', 'Kurangi gorengan & lemak jenuh, perbanyak serat, olahraga aerobik 150 menit/minggu.'],
  ['Gula darah puasa', 'mg/dL', '70–99', 'Batasi gula & minuman manis, pilih karbohidrat kompleks, jaga berat badan.'],
  ['Asam urat', 'mg/dL', '3,5–7,0', 'Kurangi jeroan & seafood tertentu, perbanyak minum air putih.'],
  ['Indeks massa tubuh', 'kg/m²', '18,5–22,9', 'Atur porsi makan dan tambah aktivitas fisik harian.'],
  ['Ketajaman penglihatan', '', 'Normal', 'Terapkan aturan 20-20-20 dan periksa ke dokter mata bila perlu kacamata.'],
];

// Acak urutan opsi jawaban secara deterministik (stabil antar-restart) agar kunci tidak selalu di opsi pertama.
for (const [code, q] of Object.entries(QUIZZES)) {
  q.questions = q.questions.map(([text, options, ans], qi) => {
    let h = 2166136261; for (const ch of `${code}:${qi}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const idx = options.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return [text, idx.map((i) => options[i]), idx.indexOf(ans)];
  });
}

module.exports = { COMMUNITIES, COMMUNITY_PROFILE, LIFE_STAGES, PROGRAMS, SOUL_SCALE, SOUL_SECTIONS, CRISIS_ITEM, SELFCARE, SELFCARE_CHALLENGES, CONTENTS, MODULES, QUIZZES, TALKS_QUIZ, TALKS_CHALLENGES, PSYCHOLOGISTS, GMCU_ADVICE, MCU_TESTS };
