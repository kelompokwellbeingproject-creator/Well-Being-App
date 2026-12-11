# 06 · Pengujian, penerimaan & kebutuhan non-fungsional

## Uji otomatis
`npm test` — 34 uji (termasuk 12 uji regresi keamanan di `test/security.test.js`): skoring & reverse, red flag/tingkat risiko, periode Mei/Oktober, tahap karier, hari kerja, mesin rekomendasi, supresi anonimitas, Cronbach's α, kalkulator finansial, serta integrasi API (CSRF, validasi PN, cakupan atasan, izin RHCBP, alur consent→assessment→kunci→retake, notifikasi rujukan hanya ke HSC, isolasi hasil antar pegawai).

## Skenario UAT
| # | Aktor (PN) | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| 1 | Pegawai baru 23456789 | Login | Welcoming 4 slide + mood tracker → consent → Mini Assessment otomatis |
| 2 | 23456789 | Isi sebagian, tutup, buka lagi | Jawaban draf tetap ada |
| 3 | 23456789 | Kirim | Hasil per dimensi + teks suportif; tombol program; jawaban tidak bisa diubah |
| 4 | 23456789 | Buka Assessment lagi | Ditolak: retake sukarela min. 30 hari |
| 5 | Pegawai (isi Soul rendah) | Kirim | Layar dukungan Tingkat 1, pertanyaan "Bolehkah konselor HSC menghubungi Anda?" |
| 6 | 90000005 HSC | Buka Klien | Rujukan muncul (nama, kontak, status) tanpa skor/jawaban; ubah status tercatat di audit |
| 7 | 12345678 | Beranda | ≤ 5 rekomendasi dimulai dari Financial (terendah); kalkulator Mid Career; penanda hasil periode lalu |
| 8 | 12345678 | Kalender → daftar kegiatan besok → CTR jalankan job | Notifikasi H-1 diterima |
| 9 | 12345678 | Komunitas → pilih minat | Langsung masuk saluran chat; pesan real-time |
| 10 | 90000003 Atasan | Wellbeing Unit | Hanya agregat Digital Transformation Group; Desk UX (< 5) disembunyikan |
| 11 | 81000006 Admin RO | Rincian per jenis kelamin | Ditolak sampai CTR memberi izin; setelah izin → tampil (n ≥ 5) |
| 12 | 80000001 Admin CTR | Parameter: tanggal simulasi 2027-05-03 | Jendela periode Mei terbuka; pegawai diminta mengisi |
| 13 | 80000001 | Riset → ekspor CSV | ID pseudonim, tanpa PN/nama; tercatat di audit |
| 14 | Pegawai | Profil → tarik consent | Tidak bisa assessment baru; dikecualikan dari dashboard |
| 15a | 80000001 Admin CTR | Siklus monitoring → kartu RO Surabaya (tahap 3) → validasi & arahan | RO pindah ke tahap 4; Admin RO menerima notifikasi |
| 15b | 81000006 Admin RO | Monitoring wellbeing → tab 1 ingatkan UKO, tab 2 isu UKO, tab 4 "Jadikan action plan", Laporan TW | Pengingat tanpa identitas; action plan tersimpan; laporan A4 dengan kesimpulan; **Unduh PowerPoint** menghasilkan .pptx format resmi BRI (cover → daftar isi → isi → penutup) |
| 15c | 81000006 Admin RO | Laporan TW → pilih TW III 2026 → Generate laporan | Langkah proses tampil satu per satu; laporan & PowerPoint TW III (tanpa siklus monitoring) tersusun; hanya RO Jakarta 1 yang dapat dipilih |
| 15d | 80000001 Admin CTR | Laporan TW → Konsolidasi Nasional, lalu RO Medan → Generate & unduh | PowerPoint nasional (status 36 RO/RAO) dan PowerPoint TW RO Medan terunduh; tercatat di audit `REPORT_GENERATE`/`REPORT_EXPORT` |
| 15e | 81000006 + 23456789 | Laporan TW terbuka, lalu pegawai melakukan check-in suasana hati | Dalam ≤ 15 detik indikator menampilkan data baru dan laporan diperbarui otomatis (atau tombol "Generate ulang" bila otomatis dimatikan) |
| 15f | 80000001 Admin CTR | Pengguna & role → beri peran Admin RO ke akun pribadi 90000002 | Ditolak: peran admin hanya untuk akun fungsional; akun fungsional tidak bisa membuka fitur wellbeing pribadi |
| 15g | 80000001 Admin CTR | Program & Kegiatan → Kalender → Tambah agenda → Target: Jenis unit kerja = BRI Unit | Agenda tersimpan dengan jumlah pegawai terjangkau; hanya pegawai BRI Unit yang melihatnya |
| 15h | 81000006 Admin RO | Kalender Wellbeing → Tambah agenda → Unit kerja tertentu = KC Jakarta Kelapa Gading | Pegawai KC tsb. (termasuk KCP/Kantor Kas/BRI Unit di bawahnya) melihat agenda; unit lain tidak. Agenda nasional tampil dengan label "dikelola CTR" |
| 15i | 81000006 Admin RO | Laporan TW → Pratinjau PowerPoint | Slide tampil di browser (cover, daftar isi, isi, penutup) tanpa mengunduh; tombol Unduh tersedia di pratinjau |
| 15j | 80000001 Admin CTR | Instrumen & Riset → Instrumen & Butir → Unduh format Excel, isi 2 baris, Unggah | Pratinjau BARU/PERBARUI + kesalahan per baris; impor berhasil |
| 15k | 80000001 Admin CTR | Survei → Survei baru (skala + pilihan) → Terbitkan; 12345678 menjawab dari beranda | Notifikasi terkirim; jawaban hanya sekali; hasil tampil bila responden ≥ 5 |
| 15l | 80000001 Admin CTR | Parameter & Aturan → ubah cut-off Baik | Bar kategori berubah langsung; tinjau perubahan sebelum simpan; tombol kembalikan ke bawaan |
| 15m | 12345678 Pekerja | Hasil & Riwayat → Laporan Wellbeing Pribadi → Unduh PDF | Laporan 4 aspek + saran + program + rencana 30 hari + kontak bantuan |
| 15c | 90000009 Pimpinan KC | Tindak lanjut unit → perbarui progres & laporan, kirim evidence | Hanya action plan unitnya; tidak dapat mengubah judul/target |
| 15 | Semua | Mode mobile 390 px, teks besar, kontras tinggi | Navigasi bawah, tanpa scroll horizontal, terbaca |

**Persetujuan siap produksi (usulan):** CTR Group (pemilik proses & data), HSC (alur risiko tinggi & red flag), Compliance/Kepatuhan Data (PDP), IT Security & Arsitektur TI BRI (POJK 11/2022), perwakilan pegawai region (uji keterbacaan).

## Kebutuhan non-fungsional (usulan)
| Aspek | Target |
|---|---|
| Pengguna | ± 80.000 pekerja; puncak saat jendela Mei/Okt & pagi hari (pop-up mood) ± 8.000 sesi konkuren |
| Kecepatan | Halaman utama < 2 dtk di 4G; API p95 < 500 ms; dashboard agregat < 3 dtk (gunakan tabel agregat terjadwal/materialized view di produksi) |
| Ketersediaan | 99,5% jam kerja; pemeliharaan di luar jam kerja & di luar jendela assessment |
| Backup | Harian terenkripsi, retensi 30 hari, uji restore per kuartal; RPO 24 jam, RTO 4 jam |
| Aksesibilitas | WCAG 2.1 AA: kontras, ukuran teks 3 level, target sentuh ≥ 44 px, navigasi keyboard, label ARIA, bahasa Indonesia sederhana |
| Skalabilitas | Stateless API (sesi di DB/Redis), notifikasi via message broker (Kafka/RabbitMQ) menggantikan EventEmitter |


Catatan: data dummy & seluruh tampilan waktu memakai **WIB (Asia/Jakarta)**, termasuk bila server berjalan di cloud dengan zona waktu UTC (`npm run seed` dan server menetapkan zona waktu bawaan WIB bila variabel `TZ` tidak diisi).
