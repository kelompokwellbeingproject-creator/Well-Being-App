'use strict';
// Saran personal untuk Laporan Wellbeing Pribadi, per aspek × kategori.
// Bahasa hangat & tidak menghakimi; bukan diagnosis. Disusun agar pegawai tahu "apa artinya" dan "apa langkah berikutnya".
module.exports = {
  PHYSIC: {
    label: 'Happy Physic', tag: 'Tubuh sehat, energi untuk melangkah lebih jauh',
    BAIK: {
      makna: 'Kebiasaan fisikmu sudah mendukung energi dan produktivitas. Tantangannya sekarang adalah menjaga konsistensi, terutama saat pekerjaan sedang padat.',
      psikologis: ['Rayakan kebiasaan baik yang sudah berjalan — konsistensi kecil lebih kuat daripada target besar.', 'Jadikan aktivitas fisik sebagai cara mengelola stres, bukan kewajiban tambahan.'],
      kebiasaan: ['Pertahankan 150 menit aktivitas fisik per minggu (mis. 30 menit × 5 hari).', 'Ajak rekan satu unit ikut olahraga bersama agar saling menjaga semangat.', 'Jadwalkan MCU tahunan agar kondisi tetap terpantau.'],
    },
    PENGUATAN: {
      makna: 'Dasarnya sudah ada, namun beberapa kebiasaan (gerak, tidur, atau pola makan) belum stabil. Perbaikan kecil yang rutin akan cepat terasa pada energimu.',
      psikologis: ['Mulai dari langkah sekecil mungkin (mis. 10 menit jalan kaki) agar mudah dijalankan setiap hari.', 'Hindari menyalahkan diri saat terlewat sehari — lanjutkan saja keesokan harinya.'],
      kebiasaan: ['Tetapkan jam tidur dan bangun yang sama, targetkan 7–8 jam.', 'Selipkan peregangan 5 menit setiap 1–2 jam duduk.', 'Kurangi minuman manis; perbanyak air putih (±8 gelas/hari).'],
    },
    DUKUNGAN: {
      makna: 'Tubuhmu sedang memberi sinyal butuh perhatian lebih — bisa karena kelelahan, kurang tidur, atau keluhan kesehatan. Ini saat yang tepat untuk memprioritaskan diri sendiri.',
      psikologis: ['Izinkan dirimu beristirahat; istirahat bukan tanda lemah, melainkan bagian dari kinerja yang sehat.', 'Ceritakan kondisi kesehatanmu kepada orang terdekat agar ada yang membantu mengingatkan.'],
      kebiasaan: ['Konsultasikan keluhan dengan dokter BRIMEDIKA — gratis dan rahasia.', 'Ikuti Mini MCU terdekat untuk mengecek tekanan darah, gula darah, dan kolesterol.', 'Mulai dengan aktivitas ringan (jalan santai 10–15 menit) setelah berkonsultasi.'],
    },
  },
  SOUL: {
    label: 'Happy Soul', tag: 'Pikiran tenang, hati yang lebih kuat',
    BAIK: {
      makna: 'Suasana hatimu cukup terjaga dan kamu mampu mengelola emosi serta kelelahan kerja. Kemampuan ini adalah modal penting — jaga dengan memberi ruang untuk diri sendiri.',
      psikologis: ['Kenali tanda awal stres pada dirimu (mis. sulit tidur, mudah tersinggung) agar bisa ditangani lebih awal.', 'Bagikan cara kamu mengelola stres kepada rekan — dukungan sosial memperkuat ketahanan bersama.'],
      kebiasaan: ['Sisihkan 5–10 menit sehari untuk jeda tenang: napas dalam, doa, atau jalan santai.', 'Tetapkan batas waktu membalas pesan kerja di luar jam kerja.'],
    },
    PENGUATAN: {
      makna: 'Ada beban pikiran, rasa cemas, atau kelelahan kerja yang cukup terasa, namun masih bisa kamu kelola. Memperkuat strategi coping sekarang akan mencegah kelelahan berkepanjangan (burnout).',
      psikologis: ['Tuliskan 3 hal yang kamu syukuri setiap malam — membantu otak fokus pada hal yang berjalan baik.', 'Bedakan hal yang bisa dan tidak bisa kamu kendalikan; curahkan energi pada yang bisa.', 'Teknik napas 4-7-8: tarik napas 4 detik, tahan 7, embuskan 8 — ulangi 4 kali saat tegang.'],
      kebiasaan: ['Bicarakan beban kerja secara terbuka dengan atasan atau RHCBP.', 'Ikuti konten Mental Health Education atau kelas Art Journaling.', 'Kurangi paparan layar 1 jam sebelum tidur.'],
    },
    DUKUNGAN: {
      makna: 'Saat ini kamu tampaknya sedang memikul beban emosional yang berat. Perasaan ini valid dan kamu tidak harus menghadapinya sendirian — dukungan profesional tersedia dan terjaga kerahasiaannya.',
      psikologis: ['Bercerita kepada psikolog Teman Cerita (HSC) adalah langkah berani, bukan kelemahan. Sesi bersifat rahasia dan tidak memengaruhi penilaian kinerja.', 'Jaga rutinitas dasar: tidur, makan teratur, dan bergerak ringan — ketiganya menstabilkan suasana hati.', 'Hubungi orang yang kamu percaya hari ini, meski hanya untuk mengobrol ringan.'],
      kebiasaan: ['Booking sesi Teman Cerita (HSC) — online maupun tatap muka.', 'Bila pikiranmu terasa sangat berat atau muncul keinginan menyakiti diri, segera hubungi kontak darurat 24 jam di bagian akhir laporan ini.'],
    },
  },
  SOCIAL: {
    label: 'Happy Social', tag: 'Bersama, kita ciptakan dampak lebih luas',
    BAIK: {
      makna: 'Relasi dengan rekan, atasan, dan lingkunganmu terasa suportif, dan kamu merasa aman menyampaikan pendapat. Kamu berpotensi menjadi penggerak suasana positif di unitmu.',
      psikologis: ['Apresiasi rekan secara spesifik ("terima kasih sudah membantu laporan tadi") memperkuat budaya saling mendukung.', 'Jaga keseimbangan antara memberi dukungan dan menjaga energimu sendiri.'],
      kebiasaan: ['Ajak rekan baru bergabung di komunitas BRILiaN.', 'Ikuti kegiatan Relawan Bakti BUMN untuk memperluas makna kerja.'],
    },
    PENGUATAN: {
      makna: 'Hubungan sosialmu cukup baik, namun ada ruang untuk merasa lebih terhubung, didukung, dan leluasa menyampaikan pendapat — di tempat kerja maupun di luar.',
      psikologis: ['Mulai dari satu percakapan bermakna per minggu dengan rekan, di luar urusan pekerjaan.', 'Sampaikan kebutuhan atau ide di forum tim — suaramu berharga.'],
      kebiasaan: ['Gabung satu komunitas BRILiaN sesuai minat (olahraga, buku, seni).', 'Hadiri BRILiaN Talks dan diskusikan insight-nya bersama tim.'],
    },
    DUKUNGAN: {
      makna: 'Kamu mungkin sedang merasa kurang terhubung atau kurang didukung. Rasa terisolasi bisa memengaruhi semangat — dan ini bisa diperbaiki pelan-pelan.',
      psikologis: ['Pilih satu orang yang kamu percaya dan ajak bicara minggu ini.', 'Bila ada konflik di tempat kerja, RHCBP dapat menjadi tempat berdiskusi yang aman dan rahasia.'],
      kebiasaan: ['Coba ikut satu kegiatan komunitas berskala kecil terlebih dulu.', 'Booking sesi "Ngobrol dengan RHCBP" untuk mendiskusikan situasi kerjamu.'],
    },
  },
  FINANCIAL: {
    label: 'Happy Financial', tag: 'Kelola keuangan bijak untuk masa depan cerah',
    BAIK: {
      makna: 'Pengelolaan keuanganmu sudah sehat. Saatnya beralih dari "aman hari ini" ke "siap untuk tujuan jangka panjang".',
      psikologis: ['Tetapkan tujuan keuangan yang memotivasi (pendidikan anak, rumah, pensiun) agar disiplin terasa bermakna.'],
      kebiasaan: ['Tinjau kembali dana darurat (ideal 3–6× pengeluaran bulanan).', 'Pelajari diversifikasi investasi sesuai profil risiko.', 'Simulasikan kebutuhan dana pensiun dengan kalkulator.'],
    },
    PENGUATAN: {
      makna: 'Keuanganmu cukup terkendali, namun ada area yang perlu diperkuat — misalnya dana darurat, kesiapan menghadapi pengeluaran tak terduga, atau perencanaan jangka panjang.',
      psikologis: ['Kecemasan finansial wajar; menuliskan angka nyata membantu mengubah kecemasan menjadi rencana.'],
      kebiasaan: ['Catat pengeluaran selama 30 hari untuk melihat pola.', 'Pastikan total cicilan maksimal 30% dari penghasilan.', 'Mulai menabung otomatis di awal bulan, walau kecil.'],
    },
    DUKUNGAN: {
      makna: 'Beban keuangan tampaknya sedang cukup berat dan bisa memengaruhi ketenangan. Dengan pendampingan yang tepat, kondisi ini bisa ditata langkah demi langkah.',
      psikologis: ['Kamu tidak sendirian — banyak orang mengalami masa sulit finansial. Fokus pada langkah pertama, bukan seluruh masalah sekaligus.', 'Hindari keputusan terburu-buru seperti pinjaman online/paylater untuk menutup utang lain.'],
      kebiasaan: ['Konsultasi rahasia dengan Certified Financial Planner (CFP) untuk menyusun rencana pelunasan.', 'Gunakan kalkulator kesehatan cicilan untuk melihat rasio saat ini.', 'Prioritaskan kebutuhan pokok dan cicilan berbunga tertinggi.'],
    },
  },
};
