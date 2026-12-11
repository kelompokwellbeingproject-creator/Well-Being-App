'use strict';
// Katalog master: instrumen (DRAF — menunggu expert judgement & piloting), program, peta rekomendasi (BR-04),
// komunitas, dan konten edukasi. Semua dapat dikelola Super Admin lewat aplikasi.

// Butir hasil piloting Wellbeing Assessment BRI (Desember 2026, N = 915; uji reliabilitas, EFA/CFA, diskriminan).
// Format: [kode, pilar, pernyataan, reverse, ambang red flag, subdimensi, skala]
// Skala AGREE4: 1 Sangat Tidak Setuju – 4 Sangat Setuju. FREQ4 (burnout): 1 Tidak Pernah – 4 Selalu (dibalik: makin jarang makin baik).
// Model skoring piloting (M3): SC_8 (duplikat SC_7) & FS_6_R (ambigu, loading 0,21) TIDAK dipakai; X_1–X_3 hanya untuk kontrol kualitas piloting.
const PILOT_ITEMS = [
  ['EH_1', 'SOUL', 'Secara keseluruhan, kehidupan saya belakangan ini memuaskan.', 0, null, 'EH', 'AGREE4'],
  ['EH_2', 'SOUL', 'Saya merasa bahagia akhir-akhir ini.', 0, null, 'EH', 'AGREE4'],
  ['EH_3', 'SOUL', 'Saya meyakini akan selalu ada hal baik yang datang di hidup saya.', 0, null, 'EH', 'AGREE4'],
  ['EH_4_R', 'SOUL', 'Saya merasa suasana hati saya menurun sehingga memengaruhi aktivitas sehari-hari.', 1, null, 'EH', 'AGREE4'],
  ['EH_5_R', 'SOUL', 'Saya merasa cemas atau gelisah.', 1, null, 'EH', 'AGREE4'],
  ['EH_6', 'SOUL', 'Saya mampu mengendalikan emosi saya saat berada di situasi-situasi yang menekan.', 0, null, 'EH', 'AGREE4'],
  ['PB_1_R', 'SOUL', 'Saya merasa kelelahan secara mental saat bekerja.', 1, null, 'PB', 'FREQ4'],
  ['PB_2_R', 'SOUL', 'Saya sulit menemukan antusiasme dalam bekerja.', 1, null, 'PB', 'FREQ4'],
  ['PB_3_R', 'SOUL', 'Saya mengalami kesulitan untuk berkonsentrasi saat bekerja.', 1, null, 'PB', 'FREQ4'],
  ['PB_4_R', 'SOUL', 'Masalah kecil dalam bekerja membuat saya bereaksi lebih emosional dari biasanya.', 1, null, 'PB', 'FREQ4'],
  ['FS_1', 'FINANCIAL', 'Saya mampu memenuhi biaya hidup setiap bulan tanpa merasa kesulitan.', 0, null, 'FS', 'AGREE4'],
  ['FS_2', 'FINANCIAL', 'Kondisi keuangan saya tidak menjadi hambatan dalam mencapai tujuan hidup saya.', 0, null, 'FS', 'AGREE4'],
  ['FS_3', 'FINANCIAL', 'Saya sudah memiliki perencanaan keuangan masa depan yang memadai.', 0, null, 'FS', 'AGREE4'],
  ['FS_4', 'FINANCIAL', 'Saya mampu menghadapi pengeluaran tak terduga dalam jumlah besar.', 0, null, 'FS', 'AGREE4'],
  ['FS_5', 'FINANCIAL', 'Saya memiliki dana darurat yang dapat digunakan saat menghadapi kondisi keuangan yang tidak terduga.', 0, null, 'FS', 'AGREE4'],
  ['FS_7_R', 'FINANCIAL', 'Saya merasa terbebani oleh jumlah tanggungan keuangan yang saya miliki.', 1, null, 'FS', 'AGREE4'],
  ['PH_1', 'PHYSIC', 'Kondisi kesehatan saya baik-baik saja.', 0, null, 'PH', 'AGREE4'],
  ['PH_2', 'PHYSIC', 'Kondisi fisik saya memungkinkan saya menjalankan aktivitas sehari-hari dengan baik.', 0, null, 'PH', 'AGREE4'],
  // Teks PH_3 & PS_1 terpotong di kamus piloting (111 karakter); bagian akhir dilengkapi — konfirmasi redaksi final dengan tim instrumen.
  ['PH_3', 'PHYSIC', 'Saya rutin melakukan aktivitas untuk menunjang kesehatan saya (misalnya: menjaga pola makan, berolahraga, melakukan pemeriksaan kesehatan).', 0, null, 'PH', 'AGREE4'],
  ['PH_4', 'PHYSIC', 'Saya yakin dapat mempertahankan kondisi kesehatan yang baik dalam jangka panjang.', 0, null, 'PH', 'AGREE4'],
  ['PH_5', 'PHYSIC', 'Di malam hari saya mendapatkan durasi tidur yang cukup.', 0, null, 'PH', 'AGREE4'],
  ['SC_1', 'SOCIAL', 'Saya memiliki orang-orang yang membuat saya merasa nyaman untuk meminta bantuan mereka kapan saja.', 0, null, 'SC', 'AGREE4'],
  ['SC_2', 'SOCIAL', 'Saya merasa terhubung dengan lingkungan sosial yang ada di sekitar saya.', 0, null, 'SC', 'AGREE4'],
  ['SC_3', 'SOCIAL', 'Saya merasa berada dalam lingkungan sosial yang saling mempercayai dan menghargai satu sama lain.', 0, null, 'SC', 'AGREE4'],
  ['SC_4_R', 'SOCIAL', 'Saya merasa kesepian ketika berada di lingkungan kantor.', 1, null, 'SC', 'AGREE4'],
  ['SC_5', 'SOCIAL', 'Saya memiliki hubungan yang baik dengan rekan kerja.', 0, null, 'SC', 'AGREE4'],
  ['SC_6', 'SOCIAL', 'Saya dapat mengandalkan atasan untuk memberikan dukungan ketika saya membutuhkannya.', 0, null, 'SC', 'AGREE4'],
  ['SC_7', 'SOCIAL', 'Saya dapat mengandalkan rekan kerja untuk memberikan dukungan ketika saya membutuhkannya.', 0, null, 'SC', 'AGREE4'],
  ['PS_1', 'SOCIAL', 'Saya merasa aman untuk menyampaikan pendapat, termasuk pendapat yang berbeda, kepada atasan tanpa khawatir akan dampak negatif bagi saya.', 0, null, 'PS', 'AGREE4'],
  ['PS_2', 'SOCIAL', 'Ide yang saya berikan di tempat kerja selalu dihargai dan didengarkan oleh tim.', 0, null, 'PS', 'AGREE4'],
  ['WD_1_R', 'CONTEXT', 'Saya menghadapi tekanan waktu atau tenggat yang sulit dicapai.', 1, null, 'WDD', 'AGREE4'],
  ['WD_2', 'CONTEXT', 'Saya memahami dengan jelas tugas dan tanggung jawab pekerjaan saya.', 0, null, 'WDR', 'AGREE4'],
  ['WD_3_R', 'CONTEXT', 'Saya menghadapi pekerjaan yang menguras emosi.', 1, null, 'WDD', 'AGREE4'],
  ['WD_4', 'CONTEXT', 'Saya merasa pekerjaan yang saya lakukan bermakna.', 0, null, 'WDR', 'AGREE4'],
];
// Mini assessment: 12 butir dengan loading CFA tertinggi per subdimensi (3 per pilar) — tetap mewakili 6 subdimensi pilar.
const MINI_CODES = ['PH_2', 'PH_4', 'PH_1', 'EH_2', 'EH_1', 'PB_2_R', 'SC_3', 'SC_2', 'PS_2', 'FS_1', 'FS_5', 'FS_4'];
const INSTRUMENTS = [
  {
    code: 'WB-MINI', name: 'Mini Wellbeing Assessment', kind: 'MINI', version: '1.0', status: 'FINAL', scale: 4, source: 'Piloting Des 2026 (N=915) — short form',
    description: 'Cek singkat kondisi wellbeing-mu.',
    items: MINI_CODES.map((c) => PILOT_ITEMS.find((x) => x[0] === c)),
  },
  {
    code: 'WBA-34', name: 'Wellbeing Assessment BRI (34 butir)', kind: 'FULL', version: '1.0', status: 'FINAL', scale: 4, source: 'Piloting Des 2026 (N=915) — model skoring M3',
    description: 'Cek wellbeing rutin setiap akhir triwulan.',
    items: PILOT_ITEMS,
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
  SOUL: {
    EH_1: ['Kepuasan hidup', 'Luangkan 5 menit di akhir pekan untuk mencatat hal yang berjalan baik — kecil pun berarti.'],
    EH_2: ['Rasa bahagia', 'Sisipkan satu kegiatan yang kamu nikmati setiap hari, walau hanya 15 menit.'],
    EH_3: ['Optimisme', 'Saat pikiran negatif muncul, tanyakan: "apa satu hal yang masih bisa aku kendalikan?"'],
    EH_4_R: ['Suasana hati sehari-hari', 'Bila suasana hati menurun berhari-hari dan mengganggu aktivitas, ceritakan pada Teman Cerita HSC — rahasia & gratis.'],
    EH_5_R: ['Rasa cemas & gelisah', 'Coba napas 4-7-8 selama 3 menit dan batasi konsumsi berita/kafein saat gelisah.'],
    EH_6: ['Pengendalian emosi', 'Beri jeda 10 detik sebelum merespons situasi menekan; tarik napas, lalu pilih responsmu.'],
    PB_1_R: ['Kelelahan mental', 'Ambil jeda singkat tiap 90 menit kerja; menjauh dari layar sejenak membantu pemulihan.'],
    PB_2_R: ['Antusiasme kerja', 'Diskusikan harapan dan beban kerjamu dengan atasan atau RHCBP — burnout bisa dipulihkan.'],
    PB_3_R: ['Konsentrasi', 'Kerjakan satu tugas penting di awal hari dengan notifikasi dimatikan (teknik fokus 25 menit).'],
    PB_4_R: ['Reaksi emosional', 'Reaksi berlebihan sering tanda lelah; perhatikan tidur dan beri dirimu waktu jeda.'],
  },
  FINANCIAL: {
    FS_1: ['Kecukupan biaya hidup', 'Catat pemasukan & pengeluaran selama sebulan untuk melihat gambaran utuh.'],
    FS_2: ['Keuangan & tujuan hidup', 'Tulis satu tujuan finansial dan pecah jadi target tabungan bulanan.'],
    FS_3: ['Perencanaan masa depan', 'Mulai dari satu rencana (pensiun/pendidikan anak) dan hitung kebutuhannya dengan kalkulator.'],
    FS_4: ['Siap pengeluaran tak terduga', 'Pisahkan rekening khusus untuk kebutuhan mendadak dan isi otomatis di tanggal gajian.'],
    FS_5: ['Dana darurat', 'Targetkan dana darurat 3–6 kali pengeluaran bulanan; mulai dari nominal kecil tapi rutin.'],
    FS_7_R: ['Beban tanggungan', 'Bicarakan pembagian tanggungan dengan keluarga dan konsultasikan dengan CFP bila terasa berat.'],
  },
  PHYSIC: {
    PH_1: ['Kondisi kesehatan', 'Daftar Mini MCU di kantormu dan konsultasikan hasilnya dengan dokter BRIMEDIKA.'],
    PH_2: ['Kebugaran untuk aktivitas', 'Mulai dari jalan cepat 15 menit setelah makan siang, lalu tambah perlahan.'],
    PH_3: ['Kebiasaan hidup sehat', 'Pilih satu kebiasaan (minum air, sayur, atau olahraga) dan lakukan konsisten 2 minggu.'],
    PH_4: ['Keyakinan sehat jangka panjang', 'Kesehatan jangka panjang dibangun dari kebiasaan kecil — pantau kemajuanmu di aplikasi.'],
    PH_5: ['Kecukupan tidur', 'Tidur & bangun di jam yang sama, dan jauhkan gawai 30 menit sebelum tidur.'],
  },
  SOCIAL: {
    SC_1: ['Tempat meminta bantuan', 'Kenali 2–3 orang yang bisa kamu hubungi saat butuh bantuan; jaga komunikasinya.'],
    SC_2: ['Keterhubungan sosial', 'Pilih satu komunitas sesuai minatmu — kamu langsung tergabung di saluran chatnya.'],
    SC_3: ['Saling percaya & menghargai', 'Apresiasi kecil (ucapan terima kasih yang spesifik) menumbuhkan rasa saling menghargai.'],
    SC_4_R: ['Rasa kesepian di kantor', 'Ajak satu rekan makan siang atau ikut BRILiaN Talks; rasa terhubung tumbuh dari interaksi kecil.'],
    SC_5: ['Hubungan dengan rekan', 'Tawarkan bantuan kecil atau sapa rekan yang jarang kamu ajak bicara.'],
    SC_6: ['Dukungan atasan', 'Manfaatkan one-on-one untuk menyampaikan kebutuhan dukunganmu secara spesifik.'],
    SC_7: ['Dukungan rekan kerja', 'Bangun kebiasaan saling bantu di tim; minta bantuan juga merupakan kekuatan.'],
    PS_1: ['Aman menyampaikan pendapat', 'Sampaikan pendapat dengan data dan pertanyaan "bagaimana kalau…"; ruang aman tumbuh dari kebiasaan kecil.'],
    PS_2: ['Ide dihargai tim', 'Ajukan ide di forum yang tepat dan ajak rekan memberi masukan sebelum rapat.'],
  },
  CONTEXT: {
    WD_1_R: ['Tekanan tenggat', 'Petakan prioritas bersama atasan; sepakati tenggat yang realistis sejak awal.'],
    WD_2: ['Kejelasan peran', 'Konfirmasi ekspektasi & tanggung jawab dengan atasan bila ada yang belum jelas.'],
    WD_3_R: ['Pekerjaan menguras emosi', 'Setelah interaksi berat, beri dirimu jeda pemulihan singkat dan berbagi dengan rekan tepercaya.'],
    WD_4: ['Makna pekerjaan', 'Ingat dampak pekerjaanmu bagi nasabah & rekan — catat satu hal yang kamu syukuri hari ini.'],
  },
};
function indicatorOf(code) {
  for (const d of Object.values(INDICATORS)) if (d[code]) return { indicator: d[code][0], tip: d[code][1] };
  return { indicator: null, tip: null };
}

// Contoh tautan & jadwal rutin untuk prototipe (DUMMY — ganti dengan tautan resmi komunitas lewat menu Program & Kegiatan → Komunitas).
const COMMUNITY_EXTRAS = {
  RUN: { schedule: 'Sabtu 06.00 · GBK Senayan & kota masing-masing', pic: 'Koordinator Brilian Runners (dummy)', links: { group: { type: 'WHATSAPP', url: 'https://chat.whatsapp.com/ContohBrilianRunners' }, socials: [{ type: 'INSTAGRAM', url: 'https://www.instagram.com/contoh.brilianrunners' }, { type: 'STRAVA', url: 'https://www.strava.com/clubs/contoh-brilian-runners' }] } },
  CYC: { schedule: 'Minggu 06.00 · fun ride', links: { group: { type: 'WHATSAPP', url: 'https://chat.whatsapp.com/ContohBrilianCycling' }, socials: [{ type: 'STRAVA', url: 'https://www.strava.com/clubs/contoh-brilian-cycling' }] } },
  BDM: { schedule: 'Rabu 17.30', links: { group: { type: 'WHATSAPP', url: 'https://chat.whatsapp.com/ContohBrilianBadminton' }, socials: [] } },
  YGA: { schedule: 'Selasa & Kamis 17.15 · daring', links: { group: { type: 'TELEGRAM', url: 'https://t.me/contoh_brilian_yoga' }, socials: [{ type: 'YOUTUBE', url: 'https://www.youtube.com/@contoh-brilian-yoga' }] } },
  MND: { schedule: 'Jumat 12.15 · daring 20 menit', links: { group: { type: 'TELEGRAM', url: 'https://t.me/contoh_mindfulness_circle' }, socials: [] } },
  PHO: { schedule: 'Hunting foto tiap bulan', links: { group: { type: 'WHATSAPP', url: 'https://chat.whatsapp.com/ContohBrilianPhoto' }, socials: [{ type: 'INSTAGRAM', url: 'https://www.instagram.com/contoh.brilianphotography' }] } },
  BOK: { schedule: 'Diskusi buku Kamis terakhir tiap bulan', links: { group: { type: 'DISCORD', url: 'https://discord.gg/contoh-brilian-bookclub' }, socials: [] } },
  MNY: { schedule: 'Kelas daring dua mingguan', links: { group: { type: 'TELEGRAM', url: 'https://t.me/contoh_brilian_smartmoney' }, socials: [{ type: 'YOUTUBE', url: 'https://www.youtube.com/@contoh-brilian-smartmoney' }] } },
};

module.exports = { COMMUNITY_EXTRAS, INSTRUMENTS, PROGRAMS, REC_MAP, COMMUNITIES, CONTENTS, INDICATORS, indicatorOf, IDEAS };
