'use strict';
// Makna & langkah per RINCIAN aspek (subdimensi instrumen WBA-34 / WB-MINI) × kategori, untuk Laporan Wellbeing Pribadi.
// Bahasa hangat & tidak menghakimi; bukan diagnosis. Satu kalimat makna + satu langkah konkret.
module.exports = {
  PH: {
    BAIK: ['Kondisi fisikmu mendukung aktivitas sehari-hari.', 'Jaga ritme tidur dan aktivitas fisik yang sudah berjalan, serta jadwalkan MCU tahunan.'],
    PENGUATAN: ['Kesehatan fisikmu cukup, namun kebiasaan seperti tidur, gerak, atau pola makan belum stabil.', 'Pilih satu kebiasaan (tidur cukup atau jalan 15 menit) dan jalankan konsisten selama 2 minggu.'],
    DUKUNGAN: ['Tubuhmu memberi sinyal butuh perhatian — bisa karena keluhan kesehatan atau kurang istirahat.', 'Konsultasikan keluhanmu dengan dokter BRIMEDIKA atau ikuti Mini MCU terdekat.'],
  },
  EH: {
    BAIK: ['Suasana hatimu cenderung positif dan kamu cukup mampu mengendalikan emosi.', 'Pertahankan kegiatan yang membuatmu senang dan bagikan energi positifmu.'],
    PENGUATAN: ['Ada saat suasana hati menurun atau rasa cemas muncul, tetapi masih bisa kamu kelola.', 'Luangkan 10 menit sehari untuk aktivitas yang menenangkan, misalnya napas 4-7-8 atau menulis jurnal.'],
    DUKUNGAN: ['Suasana hati yang menurun atau rasa cemas tampaknya cukup mengganggu harimu.', 'Ceritakan pada Teman Cerita HSC — layanan psikolog yang rahasia dan gratis.'],
  },
  PB: {
    BAIK: ['Energimu dalam bekerja terjaga; tanda kelelahan kerja jarang muncul.', 'Tetap sisipkan jeda pemulihan, terutama di masa pekerjaan padat.'],
    PENGUATAN: ['Kadang muncul tanda lelah kerja — sulit fokus, kurang antusias, atau mudah terpancing.', 'Ambil jeda singkat tiap 90 menit dan bicarakan prioritas kerja dengan atasan.'],
    DUKUNGAN: ['Tanda kelelahan kerja (burnout) cukup sering kamu rasakan.', 'Diskusikan beban kerjamu dengan atasan atau RHCBP, dan pertimbangkan berbicara dengan psikolog HSC.'],
  },
  SC: {
    BAIK: ['Kamu merasa terhubung dan punya orang-orang yang bisa diandalkan.', 'Jadilah tempat bersandar bagi rekan yang sedang membutuhkan.'],
    PENGUATAN: ['Hubunganmu cukup baik, namun rasa terhubung dan dukungan dari sekitar masih bisa diperkuat.', 'Ajak satu rekan makan siang minggu ini atau gabung komunitas sesuai minatmu.'],
    DUKUNGAN: ['Kamu mungkin sedang merasa kesepian atau kurang didukung di lingkunganmu.', 'Mulai dari satu orang yang kamu percaya, dan manfaatkan Teman Cerita bila butuh teman bicara.'],
  },
  PS: {
    BAIK: ['Kamu merasa aman menyampaikan pendapat dan idemu dihargai di tim.', 'Gunakan ruang aman ini untuk mengajak rekan lain ikut bersuara.'],
    PENGUATAN: ['Kadang kamu ragu menyampaikan pendapat atau merasa idemu kurang didengar.', 'Sampaikan ide dengan data singkat dan minta masukan rekan sebelum rapat.'],
    DUKUNGAN: ['Kamu tampaknya belum merasa aman menyampaikan pendapat di tempat kerja.', 'Gunakan one-on-one dengan atasan atau RHCBP untuk menyampaikan hal yang mengganjal.'],
  },
  FS: {
    BAIK: ['Keuanganmu cukup aman untuk kebutuhan hari ini dan tujuan ke depan.', 'Lanjutkan ke perencanaan jangka panjang: pensiun, pendidikan, atau investasi.'],
    PENGUATAN: ['Kebutuhan bulanan terpenuhi, namun dana darurat, kesiapan menghadapi pengeluaran tak terduga, atau perencanaan masa depan perlu diperkuat.', 'Sisihkan otomatis di tanggal gajian untuk dana darurat, mulai dari nominal kecil.'],
    DUKUNGAN: ['Beban keuangan atau tanggungan tampaknya cukup berat saat ini.', 'Konsultasikan dengan perencana keuangan (CFP) BRI — gratis dan rahasia.'],
  },
  WDD: {
    BAIK: ['Tuntutan kerjamu (tenggat & beban emosi) masih terkelola dengan baik.', 'Pertahankan cara kerjamu dalam mengatur prioritas.'],
    PENGUATAN: ['Tekanan tenggat atau pekerjaan yang menguras emosi cukup terasa.', 'Petakan prioritas bersama atasan dan sisipkan jeda pemulihan setelah tugas berat.'],
    DUKUNGAN: ['Tuntutan kerjamu terasa berat — tenggat sulit dicapai atau pekerjaan sangat menguras emosi.', 'Bicarakan beban kerja dengan atasan atau RHCBP; ini sinyal kondisi kerja, bukan kelemahanmu.'],
  },
  WDR: {
    BAIK: ['Perannya jelas dan pekerjaanmu terasa bermakna — sumber energi yang kuat.', 'Ingat kembali makna ini saat pekerjaan sedang padat.'],
    PENGUATAN: ['Kejelasan tugas atau rasa bermakna dalam pekerjaan masih bisa diperkuat.', 'Konfirmasi ekspektasi kerja dengan atasan dan catat dampak positif pekerjaanmu.'],
    DUKUNGAN: ['Tugasmu terasa kurang jelas atau kurang bermakna saat ini.', 'Minta waktu one-on-one dengan atasan untuk memperjelas peran dan harapan kerja.'],
  },
};
