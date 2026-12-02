# 01 · PRD ringkas & matriks hak akses

## Latar belakang (dari kertas kerja)
Klaim asuransi meningkat (gangguan penglihatan, kolesterol, hipertensi, asam urat), pola hidup sehat belum membudaya, awareness kesehatan fisik & mental rendah (terutama di region), burnout tinggi, psychological safety belum optimal, belum ada wadah on-demand untuk program/komunitas, dan pengukuran finansial belum berkelanjutan.

## Tujuan → fitur
| Tujuan | Fitur di sistem |
|---|---|
| Informasi kondisi kesehatan (MCU) | Program Mini MCU (pendaftaran per RO), Pengingat MCU, konsultasi dokter BRIMEDIKA. *Integrasi hasil MCU = fase berikut.* |
| Informasi & keikutsertaan Brilian Sport Community | Komunitas olahraga + saluran chat otomatis, event komunitas di kalender, challenge |
| Pemahaman pola hidup sehat | Konten edukasi (artikel/video/audio) per aspek & tahap karier |
| Meningkatkan partisipasi | Rekomendasi personal, nudge (BR-13), pengingat H-1, gamifikasi poin & leaderboard |
| Rekomendasi sesuai kondisi | Mesin rekomendasi BR-03…BR-06 |
| Monitoring & tindak lanjut | Dashboard HC/RO/Unit agregat, notifikasi intervensi unit, alur risiko tinggi HSC |

## Ruang lingkup MVP
**Masuk:** login PN + password (adaptor SSO), welcoming pegawai baru + mood tracker, informed consent, Mini Assessment 12 butir, Self Assessment 30 butir (versi pilot), hasil & riwayat, rekomendasi, tindak lanjut risiko tinggi, booking (HSC, CFP, dokter, RHCBP), challenge, konten, kalkulator finansial (8), komunitas + chat, wellbeing calendar, timeline, notifikasi in-app real-time, dashboard agregat 3 level, mode riset, administrasi (instrumen, parameter, peta rekomendasi, program, konten, role, izin akses, audit, penghapusan data).
**Tidak masuk (fase berikut):** integrasi SSO/HRIS/BRIMEDIKA riil, push notification mobile native, aplikasi native iOS/Android, wearable/smartwatch sync, video call terintegrasi.

## Pemisahan akun pribadi & akun fungsional
Peran **Super Admin (CTR)** dan **Admin RO/RAO** dijalankan melalui **akun fungsional** (mis. `80000001` Admin CTR, `81000006` Admin RO Jakarta 1) yang tidak memuat nama/identitas orang, tidak termasuk populasi pegawai, dan tidak dapat memakai fitur wellbeing pribadi. Pegawai yang bertugas sebagai admin (RHCBP, tim CTR) tetap memakai **akun pribadinya** untuk wellbeing dirinya. Server menolak pemberian peran admin kepada akun pribadi dan peran pegawai kepada akun fungsional. Seluruh aktivitas akun fungsional tetap tercatat di audit log (saran produksi: login akun fungsional melalui SSO dengan delegasi bernama agar operator sebenarnya ikut tercatat).

## Matriks hak akses (role × fitur)
✅ = boleh · 🔸 = terbatas · — = tidak

| Fitur | Pekerja | Atasan | Admin RO/RAO (akun fungsional) | Pihak ketiga | Super Admin CTR (akun fungsional) |
|---|---|---|---|---|---|
| Isi assessment, lihat hasil pribadi | ✅ | ✅ (sebagai pekerja) | — (pakai akun pribadi) | — | — (pakai akun pribadi) |
| Rekomendasi & booking layanan | ✅ | ✅ | — | — | — |
| Hasil individu orang lain | — | — | — | 🔸 HSC: nama, kontak, status risiko klien yang setuju (tanpa jawaban) | — |
| Wellbeing Unit (agregat unit sendiri) | — | ✅ unit yang dipimpin, n ≥ 5 | — | — | — |
| Dashboard RO (agregat RO sendiri) | — | — | ✅ drill-down hingga UKO (KC/KCP/Kantor Kas/BRI Unit); rincian demografis 🔸 hanya bila diberi izin CTR | — | — |
| Dashboard HC seluruh BRI | — | — | — | — | ✅ |
| Kelola kalender & program | — | — | ✅ wilayahnya | — | ✅ nasional |
| Siaran informasi | — | — | ✅ wilayahnya | — | ✅ |
| Klien & jadwal layanan | — | — | ✅ sesi RHCBP | ✅ kliennya | — |
| Instrumen, parameter, peta rekomendasi, konten | — | — | — | — | ✅ |
| Pengguna & role, izin akses, audit log, penghapusan data | — | — | — | — | ✅ |
| Mode riset (ekspor anonim) | — | — | — | — | ✅ |
| Siklus monitoring (5 tahap) | — | 🔸 pimpinan UKO: klarifikasi, evidence, implementasi & laporan action plan unitnya | ✅ koordinasi data, analisis & isu, konfirmasi, action plan, laporan ke CTR | — | ✅ orchestrator: jadwal & rencana TW, konsolidasi, validasi & prioritas, arahan, evaluasi |
| Rekomendasi ide intervensi & **Laporan TW** (Generate, PowerPoint format resmi, PDF) | — | 🔸 RCEO/Kepala RAO: laporan TW wilayahnya | ✅ wilayahnya, setiap TW | — | ✅ setiap RO/RAO per TW + konsolidasi nasional |
| Notifikasi | personal | + alert intervensi unit | + alert intervensi RO | booking & rujukan | + alert semua unit |

## Fitur, user story & kriteria penerimaan
| Fitur | User story | Kriteria "jadi" |
|---|---|---|
| Mini Wellbeing Assessment | Sebagai pekerja, saya ingin mengisi assessment singkat saat pertama membuka app agar konten & program dipersonalisasi | Muncul otomatis setelah consent bila belum ada hasil; 12 butir Likert 1–5, 4 aspek; draf tersimpan otomatis; hasil langsung tampil |
| Jadwal Mei & Oktober | …agar perkembangan terlihat setiap ±6 bulan | Jendela dibuka di bulan parameter `period_months`; notifikasi pengingat sekali per periode; penjelasan alasan jadwal tampil |
| Self Assessment 30 butir | …untuk gambaran lengkap | Instrumen versi pilot dapat dipilih pada pengisian periodik/sukarela; dapat diedit CTR sampai FINAL |
| Welcoming pegawai baru | Sebagai BFLP/EH/Magang/Trainee, saya ingin disambut & mengenal BRI | Tampil untuk pegawai ≤ `new_hire_days` yang belum onboarding; 4 slide termasuk mood tracker cuaca beranimasi |
| Mood tracker | …agar bisa menyampaikan perasaan harian | Pop-up "Bagaimana perasaanmu hari ini?" maks 1×/hari; 5 pilihan cuaca; badai/hujan beruntun → tawaran dukungan tanpa memberi tahu siapa pun |
| Hasil & skor | …melihat skor per dimensi & kategori | Skor 0–100, kategori Baik/Perlu Penguatan/Perlu Dukungan (= tinggi/sedang/rendah), teks suportif, radar, perbandingan naik/tetap/turun |
| Rekomendasi intervensi | …mendapat program sesuai kondisi | Maks 5, mulai dari dimensi terendah, tidak mengulang program non-berulang, financial sesuai tahap |
| Booking | …booking konseling/konsultasi | Pilih penyedia & slot; slot terkunci; notifikasi ke kedua pihak; pembatalan mengembalikan slot |
| Konten edukasi | …belajar pola hidup sehat | Filter aspek/format/tahap; pembacaan tercatat |
| Dashboard HC | Sebagai CTR/RHCBP/atasan, saya ingin tren per unit, wilayah, periode | Lihat "Dashboard" di matriks; supresi n < 5 |
| Notifikasi | …notifikasi sesuai role | Lihat 02-aturan-bisnis (job) |
| Mode piloting | Sebagai CTR, saya ingin ekspor data mentah anonim | Cronbach's α & analisis butir di UI; CSV dengan ID pseudonim |
| Saluran komunitas | …langsung tergabung saat memilih minat | Pilih minat → otomatis anggota → chat real-time |
| Wellbeing calendar | …melihat kegiatan; admin RO menyesuaikan | Kalender bulan, filter, daftar/check-in/umpan balik; Admin RO CRUD kegiatan wilayahnya |
| Notif H-1 & ulang tahun | …diingatkan | Job harian; "Tetap sehat selalu ya!" |
