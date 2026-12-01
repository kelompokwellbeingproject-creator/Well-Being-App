'use strict';
// Katalog master: instrumen (DRAF — menunggu expert judgement & piloting), program, peta rekomendasi (BR-04),
// komunitas, dan konten edukasi. Semua dapat dikelola Super Admin lewat aplikasi.

const INSTRUMENTS = [
  {
    code: 'WB-MINI', name: 'Mini Wellbeing Assessment', kind: 'MINI', version: '0.9-draft', status: 'PILOT',
    description: 'Assessment singkat 12 item (Likert 1-5) saat pertama kali membuka aplikasi dan pada periode Mei & Oktober.',
    items: [
      ['MP1', 'PHYSIC', 'Dalam sebulan terakhir, saya berolahraga minimal 150 menit setiap minggu.'],
      ['MP2', 'PHYSIC', 'Saya tidur cukup (sekitar 7 jam) dan bangun dengan badan segar.'],
      ['MP3', 'PHYSIC', 'Saya menjaga pola makan sehat (sayur, buah, membatasi gula, garam, dan lemak).'],
      ['MS1', 'SOUL', 'Saya mampu mengelola tekanan pekerjaan dengan baik.'],
      ['MS2', 'SOUL', 'Saya merasa lelah secara emosional karena pekerjaan.', 1],
      ['MS3', 'SOUL', 'Secara umum, saya merasa tenang dan bersemangat menjalani hari.'],
      ['MC1', 'SOCIAL', 'Saya punya rekan kerja yang bisa saya andalkan saat membutuhkan bantuan.'],
      ['MC2', 'SOCIAL', 'Saya merasa nyaman menyampaikan ide atau pendapat di tim saya.'],
      ['MC3', 'SOCIAL', 'Saya aktif terlibat dalam komunitas atau kegiatan bersama di luar pekerjaan.'],
      ['MF1', 'FINANCIAL', 'Saya memiliki dana darurat yang cukup untuk minimal 3 bulan pengeluaran.'],
      ['MF2', 'FINANCIAL', 'Saya merasa khawatir dengan kondisi keuangan saya bulan ini.', 1],
      ['MF3', 'FINANCIAL', 'Saya mencatat dan merencanakan pengeluaran bulanan saya.'],
    ],
  },
  {
    code: 'WB-SA30', name: 'Self Assessment Well-being (30 item)', kind: 'FULL', version: '0.9-draft', status: 'PILOT',
    description: 'Self assessment lengkap 30 item. DRAF: butir, dimensi, dan item pemicu menunggu expert judgement & HSC.',
    items: [
      ['P1', 'PHYSIC', 'Dalam sebulan terakhir, saya berolahraga minimal 150 menit setiap minggu.'],
      ['P2', 'PHYSIC', 'Saya tidur cukup (sekitar 7 jam) dan bangun dengan badan segar.'],
      ['P3', 'PHYSIC', 'Saya menjaga pola makan sehat (sayur, buah, membatasi gula, garam, dan lemak).'],
      ['P4', 'PHYSIC', 'Saya mengikuti medical check-up dan memahami hasilnya.'],
      ['P5', 'PHYSIC', 'Saya sering merasakan keluhan fisik (pegal, sakit kepala, mata lelah) yang mengganggu pekerjaan.', 1],
      ['P6', 'PHYSIC', 'Saya minum air putih yang cukup setiap hari.'],
      ['P7', 'PHYSIC', 'Saya sering duduk lebih dari 2 jam tanpa jeda bergerak.', 1],
      ['P8', 'PHYSIC', 'Energi fisik saya cukup untuk menjalani aktivitas sehari-hari.'],
      ['S1', 'SOUL', 'Saya mampu mengelola tekanan pekerjaan dengan baik.'],
      ['S2', 'SOUL', 'Saya merasa lelah secara emosional karena pekerjaan.', 1],
      ['S3', 'SOUL', 'Saya mulai kehilangan semangat atau merasa sinis terhadap pekerjaan saya.', 1],
      ['S4', 'SOUL', 'Saya merasa pekerjaan saya bermakna.'],
      ['S5', 'SOUL', 'Saya bisa beristirahat dan melepaskan pikiran tentang pekerjaan di luar jam kerja.'],
      ['S6', 'SOUL', 'Saya tahu ke mana harus mencari bantuan jika membutuhkan dukungan mental.'],
      ['S7', 'SOUL', 'Secara umum, saya merasa tenang dan bersemangat menjalani hari.'],
      ['S8', 'SOUL', 'Dalam dua minggu terakhir, saya merasa putus asa atau tidak ada harapan.', 1, 4],
      ['C1', 'SOCIAL', 'Saya punya rekan kerja yang bisa saya andalkan saat membutuhkan bantuan.'],
      ['C2', 'SOCIAL', 'Saya merasa nyaman menyampaikan ide atau pendapat di tim saya.'],
      ['C3', 'SOCIAL', 'Atasan saya menghargai masukan dan pendapat saya.'],
      ['C4', 'SOCIAL', 'Saya aktif terlibat dalam komunitas atau kegiatan bersama di luar pekerjaan.'],
      ['C5', 'SOCIAL', 'Saya merasa sendirian atau terasing di tempat kerja.', 1],
      ['C6', 'SOCIAL', 'Saya memiliki hubungan yang baik dengan keluarga dan teman di luar pekerjaan.'],
      ['C7', 'SOCIAL', 'Saya ikut berkontribusi dalam kegiatan sosial atau kerelawanan.'],
      ['F1', 'FINANCIAL', 'Saya memiliki dana darurat yang cukup untuk minimal 3 bulan pengeluaran.'],
      ['F2', 'FINANCIAL', 'Saya merasa khawatir dengan kondisi keuangan saya bulan ini.', 1],
      ['F3', 'FINANCIAL', 'Saya mencatat dan merencanakan pengeluaran bulanan saya.'],
      ['F4', 'FINANCIAL', 'Total cicilan saya lebih dari 30% penghasilan bulanan.', 1],
      ['F5', 'FINANCIAL', 'Saya memiliki rencana keuangan jangka panjang (pensiun, pendidikan anak).'],
      ['F6', 'FINANCIAL', 'Saya memiliki proteksi (asuransi) yang memadai untuk diri dan keluarga.'],
      ['F7', 'FINANCIAL', 'Saya rutin menyisihkan tabungan atau investasi setiap bulan.'],
    ],
  },
];

// code, name, dimension, kind, description, provider, recurring, effort(1 ringan-3 berat), career_stage, action
const PROGRAMS = [
  ['WAM', 'Weekly Active Morning', 'PHYSIC', 'CHALLENGE', 'Olahraga pagi bersama setiap Jumat. Catat menit aktifmu dan kumpulkan poin.', 'CTR & RO', 1, 1, null, '#/challenge/WAM'],
  ['MMR', 'Morning Miles with RCEO', 'PHYSIC', 'CHALLENGE', 'Lari/jalan pagi bersama RCEO di wilayahmu. Catat jarak tempuhmu.', 'RO', 1, 2, null, '#/challenge/MMR'],
  ['CKK', 'Challenge Kelola Kalori', 'PHYSIC', 'CHALLENGE', 'Tantangan 30 hari membakar kalori lewat aktivitas apa saja yang kamu suka.', 'CTR', 1, 2, null, '#/challenge/CKK'],
  ['MCU', 'Mini MCU', 'PHYSIC', 'MCU', 'Pemeriksaan kesehatan singkat: tekanan darah, gula darah, kolesterol, asam urat, dan mata.', 'BRIMEDIKA', 1, 2, null, '#/program/MCU'],
  ['MCU-REM', 'Pengingat MCU Tahunan', 'PHYSIC', 'PENGINGAT', 'Aktifkan pengingat jadwal MCU tahunan dan lihat ringkasan poin kritis hasil MCU-mu.', 'HC', 0, 1, null, '#/program/MCU-REM'],
  ['KONS-KES', 'Konsultasi Kesehatan BRIMEDIKA', 'PHYSIC', 'BOOKING', 'Konsultasi dengan dokter rekanan BRI secara online maupun tatap muka.', 'BRIMEDIKA', 1, 2, null, '#/booking/KESEHATAN'],
  ['BSC', 'Brilian Sport Community', 'PHYSIC', 'KOMUNITAS', 'Gabung komunitas olahraga: lari, sepeda, badminton, padel, futsal, yoga, hiking.', 'Komunitas', 0, 2, null, '#/community'],
  ['KLAIM', 'Informasi Klaim Asuransi', 'PHYSIC', 'INFO', 'Panduan dan pengajuan klaim asuransi kesehatan pekerja.', 'HC', 1, 1, null, '#/program/KLAIM'],
  ['MHE', 'Mental Health Education', 'SOUL', 'EDUKASI', 'Artikel, video, dan audio singkat tentang mengelola stres, burnout, dan emosi.', 'HSC', 1, 1, null, '#/content?dim=SOUL'],
  ['RHCBP', 'Ngobrol dengan RHCBP', 'SOUL', 'BOOKING', 'Sesi berbincang santai dengan HC Business Partner di regionmu.', 'RHCBP', 1, 2, null, '#/booking/RHCBP'],
  ['HSC', 'Konseling HSC — Teman Cerita', 'SOUL', 'BOOKING', 'Ruang aman untuk bercerita dengan psikolog profesional. Rahasia terjaga.', 'HSC', 1, 3, null, '#/booking/HSC'],
  ['ARTJ', 'Art Journaling', 'SOUL', 'EVENT', 'Ekspresikan diri melalui seni untuk kesehatan mental.', 'HSC', 1, 2, null, '#/calendar?program=ARTJ'],
  ['TALKS', 'BRILiaN Talks', 'SOCIAL', 'EVENT', 'Berbagi inspirasi dari insan BRI dan para ahli.', 'CTR', 1, 2, null, '#/calendar?program=TALKS'],
  ['TALKS-CH', 'Challenge Pasca BRILiaN Talks', 'SOCIAL', 'CHALLENGE', 'Praktikkan insight BRILiaN Talks bersama tim selama 2 minggu.', 'CTR', 1, 2, null, '#/challenge/TALKS-CH'],
  ['TALKS-REC', 'Rekaman BRILiaN Talks', 'SOCIAL', 'EDUKASI', 'Tonton ulang sesi BRILiaN Talks kapan saja.', 'CTR', 1, 1, null, '#/content?series=BRILiaN%20Talks'],
  ['COMM', 'BRILiaN Community sesuai minat', 'SOCIAL', 'KOMUNITAS', 'Pilih minatmu dan langsung tergabung di saluran komunitas.', 'Komunitas', 0, 2, null, '#/community'],
  ['BAKTI', 'Relawan Bakti BUMN', 'SOCIAL', 'EVENT', 'Kegiatan sosial dan kerelawanan bersama insan BUMN.', 'CTR', 1, 3, null, '#/calendar?program=BAKTI'],
  ['CALC-DARURAT', 'Kalkulator Dana Darurat', 'FINANCIAL', 'KALKULATOR', 'Hitung dana darurat ideal sesuai kondisimu.', 'CTR', 1, 1, 'EARLY', '#/finance/darurat'],
  ['CALC-CICILAN', 'Kalkulator Kesehatan Cicilan', 'FINANCIAL', 'KALKULATOR', 'Cek apakah rasio cicilanmu masih sehat.', 'CTR', 1, 1, 'EARLY', '#/finance/cicilan'],
  ['CALC-TABUNGAN', 'Kalkulator Rencana Tabungan', 'FINANCIAL', 'KALKULATOR', 'Hitung tabungan per bulan untuk mencapai tujuanmu.', 'CTR', 1, 1, 'EARLY', '#/finance/tabungan'],
  ['CALC-PENDIDIKAN', 'Kalkulator Dana Pendidikan Anak', 'FINANCIAL', 'KALKULATOR', 'Rencanakan biaya pendidikan anak dengan memperhitungkan inflasi.', 'CTR', 1, 1, 'MID', '#/finance/pendidikan'],
  ['CALC-ASURANSI', 'Kalkulator Kebutuhan Proteksi', 'FINANCIAL', 'KALKULATOR', 'Hitung uang pertanggungan jiwa yang dibutuhkan keluarga.', 'CTR', 1, 1, 'MID', '#/finance/asuransi'],
  ['CALC-INVESTASI', 'Kalkulator Investasi', 'FINANCIAL', 'KALKULATOR', 'Simulasikan pertumbuhan investasi rutin dengan bunga majemuk.', 'CTR', 1, 1, 'MID', '#/finance/investasi'],
  ['CALC-PENSIUN', 'Kalkulator Dana Pensiun', 'FINANCIAL', 'KALKULATOR', 'Hitung kebutuhan dana pensiun dan investasi bulanan yang diperlukan.', 'CTR', 1, 1, 'PRE', '#/finance/pensiun'],
  ['CALC-ARUSKAS', 'Kalkulator Arus Kas Pensiun', 'FINANCIAL', 'KALKULATOR', 'Simulasikan berapa lama dana pensiunmu cukup.', 'CTR', 1, 1, 'PRE', '#/finance/aruskas'],
  ['EDU-FIN-EARLY', 'Edukasi Finansial: Early Career', 'FINANCIAL', 'EDUKASI', 'Budgeting, dana darurat, dan pengelolaan kredit.', 'CFP', 1, 1, 'EARLY', '#/content?dim=FINANCIAL&stage=EARLY'],
  ['EDU-FIN-MID', 'Edukasi Finansial: Mid Career', 'FINANCIAL', 'EDUKASI', 'Proteksi keluarga, aset, dan investasi.', 'CFP', 1, 1, 'MID', '#/content?dim=FINANCIAL&stage=MID'],
  ['EDU-FIN-PRE', 'Edukasi Finansial: Pre-retirement', 'FINANCIAL', 'EDUKASI', 'Rencana pensiun, arus kas, dan aset.', 'CFP', 1, 1, 'PRE', '#/content?dim=FINANCIAL&stage=PRE'],
  ['TALKS-FIN', 'BRILiaN Talks Financial Series', 'FINANCIAL', 'EDUKASI', 'Rekaman BRILiaN Talks seri keuangan.', 'CTR', 1, 1, null, '#/content?series=Financial%20Series'],
  ['CFP', 'Konsultasi Certified Financial Planner', 'FINANCIAL', 'BOOKING', 'Konsultasi pribadi dan rahasia dengan perencana keuangan bersertifikat.', 'CFP', 1, 3, null, '#/booking/CFP'],
];

// BR-04: dimensi, kategori, [kode program berurutan]. CALC & EDU-FIN di-resolve sesuai tahap masa kerja (BR-05).
const REC_MAP = [
  ['PHYSIC', 'BAIK', ['WAM', 'MMR']],
  ['PHYSIC', 'PENGUATAN', ['WAM', 'MMR', 'MCU', 'CKK']],
  ['PHYSIC', 'DUKUNGAN', ['MCU', 'MCU-REM', 'KONS-KES']],
  ['SOUL', 'BAIK', ['MHE']],
  ['SOUL', 'PENGUATAN', ['MHE', 'RHCBP']],
  ['SOUL', 'DUKUNGAN', ['HSC', 'MHE']],
  ['SOCIAL', 'BAIK', ['TALKS', 'TALKS-CH']],
  ['SOCIAL', 'PENGUATAN', ['COMM', 'BAKTI']],
  ['SOCIAL', 'DUKUNGAN', ['TALKS-REC', 'COMM', 'RHCBP']],
  ['FINANCIAL', 'BAIK', ['CALC']],
  ['FINANCIAL', 'PENGUATAN', ['CALC', 'EDU-FIN']],
  ['FINANCIAL', 'DUKUNGAN', ['CALC', 'TALKS-FIN', 'CFP']],
];

const COMMUNITIES = [
  ['RUN', 'Brilian Runners', 'OLAHRAGA', 'PHYSIC', 'Lari bareng tiap akhir pekan. Semua pace welcome!', '🏃'],
  ['CYC', 'Brilian Cycling', 'OLAHRAGA', 'PHYSIC', 'Gowes santai sampai fun ride antarkota.', '🚴'],
  ['BDM', 'Brilian Badminton', 'OLAHRAGA', 'PHYSIC', 'Main badminton rutin setiap Rabu sore.', '🏸'],
  ['PDL', 'Brilian Padel', 'OLAHRAGA', 'PHYSIC', 'Komunitas padel untuk pemula hingga mahir.', '🎾'],
  ['FTS', 'Brilian Futsal', 'OLAHRAGA', 'PHYSIC', 'Futsal antarunit dan fun match.', '⚽'],
  ['YGA', 'Brilian Yoga', 'OLAHRAGA', 'PHYSIC', 'Yoga & stretching untuk pekerja kantoran.', '🧘'],
  ['HIK', 'Brilian Hiking', 'OLAHRAGA', 'PHYSIC', 'Jelajah alam dan pendakian ringan.', '⛰️'],
  ['MND', 'Mindfulness Circle', 'MENTAL', 'SOUL', 'Latihan napas, meditasi, dan berbagi cerita dengan aman.', '🌿'],
  ['ART', 'Art Journaling Club', 'MENTAL', 'SOUL', 'Menggambar, menulis, dan berkreasi untuk relaksasi.', '🎨'],
  ['ROH', 'Kerohanian Lintas Iman', 'MENTAL', 'SOUL', 'Kegiatan kerohanian sesuai keyakinan masing-masing.', '🙏'],
  ['PHO', 'Brilian Photography', 'HOBI', 'SOCIAL', 'Hunting foto dan belajar fotografi bersama.', '📷'],
  ['MUS', 'Brilian Music', 'HOBI', 'SOCIAL', 'Band, paduan suara, dan jamming session.', '🎸'],
  ['BOK', 'Brilian Book Club', 'HOBI', 'SOCIAL', 'Satu buku sebulan, diskusi santai.', '📚'],
  ['VOL', 'Relawan Bakti BUMN', 'SOSIAL', 'SOCIAL', 'Aksi sosial, donor darah, dan kerelawanan.', '🤝'],
  ['COK', 'Brilian Cooking', 'HOBI', 'SOCIAL', 'Berbagi resep sehat dan masak bersama.', '🍳'],
  ['MNY', 'Brilian Smart Money', 'FINANSIAL', 'FINANCIAL', 'Diskusi budgeting, dana darurat, dan bebas utang.', '💰'],
  ['INV', 'Brilian Investor Club', 'FINANSIAL', 'FINANCIAL', 'Belajar investasi yang aman dan sesuai profil risiko.', '📈'],
];

// title, type, dimension, summary, duration, stage, series, program_code
const CONTENTS = [
  ['Kenali Tanda Burnout Sebelum Terlambat', 'ARTIKEL', 'SOUL', 'Kelelahan emosional, sinis terhadap pekerjaan, dan merasa tidak efektif adalah tiga tanda utama burnout.', 5, null, null, 'MHE'],
  ['Teknik Napas 4-7-8 untuk Redakan Cemas', 'VIDEO', 'SOUL', 'Latihan napas sederhana 3 menit yang bisa dilakukan di meja kerja.', 3, null, null, 'MHE'],
  ['Meditasi 10 Menit untuk Tidur Lebih Baik', 'AUDIO', 'SOUL', 'Audio panduan relaksasi sebelum tidur.', 10, null, null, 'MHE'],
  ['Kelola Stres di Tempat Kerja', 'VIDEO', 'SOUL', 'Psikolog HSC berbagi strategi praktis menghadapi target dan tenggat.', 9, null, null, 'MHE'],
  ['Berani Bersuara: Membangun Psychological Safety di Tim', 'ARTIKEL', 'SOCIAL', 'Tim yang aman secara psikologis lebih inovatif. Mulai dari hal kecil: bertanya dan mendengar.', 6, null, null, null],
  ['Batas Sehat Antara Kerja dan Rumah', 'ARTIKEL', 'SOUL', 'Cara sederhana melepaskan pikiran pekerjaan setelah jam kerja.', 4, null, null, 'MHE'],
  ['Kolesterol, Hipertensi, Asam Urat: Kenali Angkamu', 'ARTIKEL', 'PHYSIC', 'Panduan membaca hasil MCU dan batas normal yang perlu kamu ketahui.', 6, null, null, 'MCU-REM'],
  ['Jaga Kesehatan Mata Saat Kerja di Depan Layar', 'ARTIKEL', 'PHYSIC', 'Aturan 20-20-20 dan pengaturan layar untuk mencegah mata lelah.', 4, null, null, null],
  ['Peregangan 5 Menit di Meja Kerja', 'VIDEO', 'PHYSIC', 'Gerakan sederhana untuk leher, bahu, dan punggung.', 5, null, null, 'WAM'],
  ['Piring Makanku: Porsi Sehat Sehari-hari', 'ARTIKEL', 'PHYSIC', 'Isi setengah piring dengan sayur dan buah, seperempat protein, seperempat karbohidrat.', 4, null, null, 'CKK'],
  ['Mulai Lari dari Nol: Program 4 Minggu', 'ARTIKEL', 'PHYSIC', 'Kombinasi jalan dan lari agar tubuh beradaptasi tanpa cedera.', 7, null, null, 'MMR'],
  ['Leadership untuk Dampak Lebih Luas', 'VIDEO', 'SOCIAL', 'BRILiaN Talks bersama pimpinan BRI tentang memimpin dengan empati.', 45, null, 'BRILiaN Talks', 'TALKS-REC'],
  ['Membangun Budaya Kerja Positif', 'VIDEO', 'SOCIAL', 'BRILiaN Talks: kolaborasi lintas unit dan saling menguatkan.', 38, null, 'BRILiaN Talks', 'TALKS-REC'],
  ['Inspirasi untuk Indonesia Maju', 'PODCAST', 'SOCIAL', 'Cerita insan BRILiaN yang berdampak bagi masyarakat.', 30, null, 'BRILiaN Talks', 'TALKS-REC'],
  ['Kerelawanan yang Membahagiakan', 'ARTIKEL', 'SOCIAL', 'Riset menunjukkan berbagi dengan sesama meningkatkan rasa bermakna.', 4, null, null, 'BAKTI'],
  ['Budgeting 50/30/20 untuk Gaji Pertama', 'ARTIKEL', 'FINANCIAL', 'Bagi penghasilan: 50% kebutuhan, 30% keinginan, 20% tabungan & investasi.', 5, 'EARLY', null, 'EDU-FIN-EARLY'],
  ['Dana Darurat: Berapa yang Ideal?', 'VIDEO', 'FINANCIAL', 'Lajang 3-6x, menikah 6-9x, punya anak 9-12x pengeluaran bulanan.', 8, 'EARLY', null, 'EDU-FIN-EARLY'],
  ['Kredit Bijak: Kapan Boleh Berutang', 'ARTIKEL', 'FINANCIAL', 'Bedakan utang produktif dan konsumtif; jaga cicilan di bawah 30%.', 6, 'EARLY', null, 'EDU-FIN-EARLY'],
  ['Proteksi Keluarga Sebelum Investasi', 'ARTIKEL', 'FINANCIAL', 'Urutan sehat: dana darurat, proteksi, baru investasi.', 6, 'MID', null, 'EDU-FIN-MID'],
  ['Merencanakan Dana Pendidikan Anak', 'VIDEO', 'FINANCIAL', 'Inflasi pendidikan bisa 10-15% per tahun. Mulai lebih awal.', 12, 'MID', null, 'EDU-FIN-MID'],
  ['Diversifikasi Aset untuk Pemula', 'ARTIKEL', 'FINANCIAL', 'Reksa dana, obligasi negara, dan emas: kenali profil risikomu.', 7, 'MID', null, 'EDU-FIN-MID'],
  ['Siap Pensiun: Hitung Kebutuhanmu', 'VIDEO', 'FINANCIAL', 'Simulasi kebutuhan dana pensiun dengan memperhitungkan inflasi.', 15, 'PRE', null, 'EDU-FIN-PRE'],
  ['Mengelola Arus Kas Setelah Pensiun', 'ARTIKEL', 'FINANCIAL', 'Strategi penarikan dana agar cukup sepanjang masa pensiun.', 6, 'PRE', null, 'EDU-FIN-PRE'],
  ['Aset Produktif Menjelang Pensiun', 'ARTIKEL', 'FINANCIAL', 'Pilih aset yang menghasilkan arus kas dan minim risiko.', 6, 'PRE', null, 'EDU-FIN-PRE'],
  ['Financial Series #1: Bebas dari Jerat Paylater', 'VIDEO', 'FINANCIAL', 'BRILiaN Talks Financial Series bersama Certified Financial Planner.', 40, null, 'Financial Series', 'TALKS-FIN'],
  ['Financial Series #2: Investasi Sesuai Tahap Hidup', 'VIDEO', 'FINANCIAL', 'BRILiaN Talks Financial Series: dari early career hingga pensiun.', 42, null, 'Financial Series', 'TALKS-FIN'],
  ['Financial Series #3: Mengelola Keuangan Keluarga', 'PODCAST', 'FINANCIAL', 'Diskusi terbuka soal uang bersama pasangan.', 35, null, 'Financial Series', 'TALKS-FIN'],
];



// Ide program intervensi untuk RO/UKO (rekomendasi tindak lanjut tingkat unit, bukan individu).
// level: UKO = dapat dijalankan pimpinan unit; RO = dikoordinasikan RO/RHCBP.
const IDEAS = {
  PHYSIC: [
    ['UKO', 'Gerak 10 menit sebelum briefing pagi', 'Peregangan bersama dipandu duta wellbeing unit setiap hari kerja.', 'WAM'],
    ['RO', 'Mini MCU keliling ke KCP, Kantor Kas & BRI Unit', 'Jadwalkan BRIMEDIKA mendatangi UKO yang jauh dari klinik.', 'MCU'],
    ['RO', 'Challenge langkah antar-UKO bulanan', 'Kompetisi sehat antarunit dengan papan peringkat regional.', 'CKK'],
    ['UKO', 'Pojok air minum & buah di kantor', 'Sediakan air minum dan buah untuk mendukung pola makan sehat.', null],
  ],
  SOUL: [
    ['RO', 'Sesi Teman Cerita HSC on-site', 'Konselor HSC hadir terjadwal di KC; pegawai dapat booking secara rahasia.', 'HSC'],
    ['UKO', 'Mindfulness 5 menit sebelum layanan dibuka', 'Latihan napas bersama untuk menurunkan stres sebelum melayani nasabah.', 'MHE'],
    ['UKO', 'Review beban kerja & target bersama pimpinan UKO', 'Diskusi terbuka pembagian target dan dukungan sumber daya (indikasi burnout).', null],
    ['RO', 'Coffee morning RHCBP keliling unit', 'RHCBP berkunjung dan ngobrol santai tanpa agenda kinerja.', 'RHCBP'],
    ['UKO', 'Batas jam pesan kerja (tanpa chat kerja setelah 19.00)', 'Kesepakatan tim untuk menjaga waktu istirahat.', null],
  ],
  SOCIAL: [
    ['UKO', 'Apresiasi mingguan "BRILiaN of the Week"', 'Pengakuan sederhana untuk kontribusi rekan di briefing.', null],
    ['UKO', 'Forum suara karyawan bulanan', 'Ruang aman menyampaikan ide (psychological safety), difasilitasi bukan oleh atasan langsung.', null],
    ['UKO', 'Nobar BRILiaN Talks + diskusi tim', 'Menonton rekaman bersama lalu merumuskan satu aksi tim.', 'TALKS-REC'],
    ['RO', 'Bakti BUMN bersama komunitas sekitar', 'Kegiatan sosial lintas UKO untuk mempererat kebersamaan.', 'BAKTI'],
  ],
  FINANCIAL: [
    ['RO', 'Klinik keuangan CFP keliling KC', 'Konsultasi rahasia dengan Certified Financial Planner.', 'CFP'],
    ['RO', 'Kelas literasi keuangan per tahap karier', 'Early career: budgeting & kredit; mid: proteksi & investasi; pre-retirement: pensiun.', 'EDU-FIN-MID'],
    ['UKO', 'Edukasi bahaya pinjol & paylater di briefing', 'Materi singkat 10 menit + kalkulator kesehatan cicilan.', 'CALC-CICILAN'],
    ['RO', 'Pendampingan restrukturisasi cicilan pegawai', 'Koordinasi dengan HC untuk opsi keringanan secara rahasia.', null],
  ],
  PARTISIPASI: [
    ['UKO', 'Sosialisasi assessment di briefing pagi', 'Jelaskan kerahasiaan data dan manfaatnya; sediakan waktu 5 menit mengisi.', null],
    ['RO', 'Duta wellbeing di setiap UKO', 'Satu pegawai per UKO sebagai penggerak kegiatan & pengingat.', null],
  ],
};

// Indikator per butir (untuk rincian hasil per pilar) + tips singkat yang suportif.
const INDICATORS = {
  PHYSIC: {
    P1: ['Aktivitas fisik', 'Mulai dari jalan cepat 15 menit setelah makan siang, lalu tambah perlahan hingga 150 menit per minggu.'],
    P2: ['Kualitas tidur', 'Coba tidur & bangun di jam yang sama, dan jauhkan gawai 30 menit sebelum tidur.'],
    P3: ['Pola makan', 'Isi setengah piring dengan sayur & buah, kurangi minuman manis.'],
    P4: ['Pemeriksaan kesehatan (MCU)', 'Daftar Mini MCU di kantormu dan konsultasikan hasilnya dengan dokter BRIMEDIKA.'],
    P5: ['Keluhan fisik saat bekerja', 'Atur posisi layar sejajar mata dan lakukan peregangan 5 menit tiap 2 jam.'],
    P6: ['Kecukupan minum air', 'Siapkan botol minum di meja; targetkan 8 gelas sehari.'],
    P7: ['Kebiasaan duduk lama', 'Pasang pengingat untuk berdiri & bergerak sebentar setiap jam.'],
    P8: ['Energi fisik', 'Energi tumbuh dari tidur cukup, makan teratur, dan gerak rutin — mulai dari satu kebiasaan.'],
  },
  SOUL: {
    S1: ['Manajemen stres', 'Teknik napas 4-7-8 selama 3 menit bisa membantu meredakan tekanan.'],
    S2: ['Kelelahan emosional', 'Beri jeda singkat di sela pekerjaan dan ceritakan bebanmu pada orang yang kamu percaya.'],
    S3: ['Semangat terhadap pekerjaan', 'Diskusikan beban dan harapanmu dengan atasan atau RHCBP; burnout bisa dipulihkan.'],
    S4: ['Makna pekerjaan', 'Ingat kembali dampak pekerjaanmu bagi nasabah dan rekan — catat satu hal yang kamu syukuri.'],
    S5: ['Batas kerja & waktu istirahat', 'Tetapkan jam berhenti memeriksa pesan kerja di luar jam kantor.'],
    S6: ['Akses bantuan mental', 'Teman Cerita HSC siap mendengarkan secara rahasia — kamu bisa booking kapan saja.'],
    S7: ['Ketenangan & semangat', 'Luangkan waktu untuk hal yang kamu nikmati, sekecil apa pun.'],
    S8: ['Harapan & optimisme', 'Jika hari terasa sangat berat, kamu tidak sendiri. Hubungi Teman Cerita HSC atau kontak darurat 24 jam.'],
  },
  SOCIAL: {
    C1: ['Dukungan rekan kerja', 'Mulai dari hal kecil: ajak rekan makan siang atau menawarkan bantuan.'],
    C2: ['Keamanan psikologis di tim', 'Sampaikan ide dengan bertanya "bagaimana kalau…"; ruang aman tumbuh dari kebiasaan kecil.'],
    C3: ['Dihargai atasan', 'Manfaatkan sesi one-on-one atau ngobrol dengan RHCBP untuk menyampaikan masukan.'],
    C4: ['Keterlibatan komunitas', 'Pilih satu komunitas sesuai minatmu — kamu langsung tergabung di saluran chatnya.'],
    C5: ['Rasa keterhubungan', 'Ikut kegiatan bersama atau BRILiaN Talks bisa membantu merasa lebih terhubung.'],
    C6: ['Relasi keluarga & teman', 'Jadwalkan waktu berkualitas tanpa gawai bersama orang terdekat.'],
    C7: ['Kontribusi sosial', 'Ikut Relawan Bakti BUMN atau aksi donor darah terdekat.'],
  },
  FINANCIAL: {
    F1: ['Dana darurat', 'Hitung target dana darurat dengan kalkulator dan sisihkan otomatis di tanggal gajian.'],
    F2: ['Rasa aman finansial', 'Mulai dari mencatat pemasukan & pengeluaran sebulan untuk melihat gambaran utuh.'],
    F3: ['Perencanaan pengeluaran', 'Coba metode 50/30/20 untuk membagi penghasilan.'],
    F4: ['Beban cicilan', 'Cek rasio cicilanmu; idealnya ≤ 30% penghasilan. Prioritaskan utang berbunga tinggi.'],
    F5: ['Rencana jangka panjang', 'Tentukan satu tujuan (pensiun/pendidikan anak) dan hitung kebutuhannya.'],
    F6: ['Proteksi & asuransi', 'Pastikan proteksi kesehatan dan jiwa memadai sebelum berinvestasi.'],
    F7: ['Kebiasaan menabung/investasi', 'Mulai dengan nominal kecil tapi rutin setiap bulan.'],
  },
};
// Butir Mini Assessment memakai indikator yang sama dengan butir 30-item.
const MINI_TO_FULL = { MP1: 'P1', MP2: 'P2', MP3: 'P3', MS1: 'S1', MS2: 'S2', MS3: 'S7', MC1: 'C1', MC2: 'C2', MC3: 'C4', MF1: 'F1', MF2: 'F2', MF3: 'F3' };
function indicatorOf(code) {
  const c = MINI_TO_FULL[code] || code;
  for (const d of Object.values(INDICATORS)) if (d[c]) return { indicator: d[c][0], tip: d[c][1] };
  return { indicator: null, tip: null };
}

module.exports = { INSTRUMENTS, PROGRAMS, REC_MAP, COMMUNITIES, CONTENTS, INDICATORS, indicatorOf, IDEAS };
