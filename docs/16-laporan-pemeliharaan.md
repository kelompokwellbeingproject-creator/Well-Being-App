# 16 · Laporan Pemeliharaan Sistem (31 Desember 2026)

Ruang lingkup: tinjauan kode server, penelusuran seluruh menu utama 6 akun demo (pegawai, pimpinan RO, pimpinan KC, konselor HSC, Admin RO, Admin CTR) pada layar desktop & ponsel, uji interaksi di browser, dan `npm audit` (0 kerentanan).
Hasil uji otomatis: **82 lulus, 0 gagal** (sebelumnya 63). Uji regresi baru ada di `test/security.test.js`, bagian "Pemeliharaan 31 Desember 2026".

## A. Keamanan & privasi
| # | Tingkat | Temuan | Perbaikan |
|---|---|---|---|
| 1 | **Tinggi** | Kode kehadiran BRILiaN Talks ikut terkirim ke aplikasi pegawai (beranda, kalender, halaman program), sehingga poin hadir bisa diklaim tanpa hadir | Kode tidak lagi dikirim ke pegawai; check-in umum ditolak untuk kegiatan berkode |
| 2 | **Tinggi** | Penghapusan data (UU PDP) tidak menghapus Soul Profile, jurnal self-care, dan jawaban survei; salinan data pegawai juga tidak lengkap | Penghapusan & unduhan diperluas. Hasil MCU tidak ikut dihapus (dikelola penyelenggara GMCU); temuan berat tetap tidak dibuka lewat unduhan |
| 3 | **Tinggi** | Dashboard mengirim jumlah aktivitas per program tanpa batas minimal, misalnya "1 orang booking konseling" di unit kecil | Aktivitas/program dengan peserta < 5 disembunyikan |
| 4 | **Tinggi** | Pada audit log rujukan, nama disamarkan tetapi ID, IP, dan jam pelaku masih terkirim sehingga identitas bisa ditebak | ID, IP, dan jam ikut disamarkan; urutan entri tidak lagi menunjukkan pelakunya |
| 5 | **Tinggi** | Penyedia layanan dapat membatalkan ulang booking lama sehingga slot yang sudah dipakai pegawai lain terbuka kembali (jadwal ganda) | Status booking yang sudah final dikunci |
| 6 | **Tinggi** | Pegawai risiko tinggi yang bersedia dihubungi bisa tidak pernah ditangani bila saat itu tidak ada konselor aktif | Rujukan otomatis ditugaskan (ulang) ke konselor HSC aktif; tanpa persetujuan pegawai tetap tidak ada penugasan |
| 7 | **Tinggi** | Kuota jam donor serta jadwal buka & kupon Wellness Day bisa dilewati lewat pendaftaran umum di kalender | Pendaftaran wajib lewat halaman masing-masing |
| 8 | Sedang | Umpan balik "anonim" dan hasil pertanyaan survei tetap tampil walau hanya dijawab 1–4 orang | Disembunyikan bila < 5 penilai/penjawab |
| 9 | Sedang | Notifikasi akun lama masih bisa muncul setelah keluar (perangkat bersama) | Aliran notifikasi ditutup saat keluar atau sesi berakhir |
| 10 | Sedang | Siaran khusus wilayah tampil di timeline seluruh pegawai | Hanya tampil di wilayahnya; siaran lama ikut diperbaiki dari catatan audit |
| 11 | Sedang | Dua draf assessment dapat dikirim berurutan untuk melewati jeda pengisian | Draf kedua ditolak |
| 12 | Rendah | JSON rusak, data terlalu besar, atau cookie cacat menghasilkan error 500 | Kini 400/413 dengan pesan jelas; cookie cacat diabaikan |

## B. Perbaikan fitur
| Fitur | Masalah | Perbaikan |
|---|---|---|
| Umpan balik kegiatan | Mengirim tanpa memilih bintang tercatat sebagai 1 bintang | Bintang wajib dipilih |
| Agenda Talks dari kalender admin | Tidak punya kode hadir dan tidak muncul bila jam selesai kosong | Kode dibuat otomatis; agenda selalu tampil |
| Kehadiran kegiatan | Daftar ulang/batal menghapus status hadir; angka partisipasi berlipat | Status hadir dikunci; partisipasi dihitung sekali |
| Ubah jadwal kegiatan | Peserta tidak diberi tahu | Notifikasi perubahan jadwal/lokasi |
| Kuota kegiatan | Kuota tidak valid diam-diam menjadi "tanpa batas" | Ditolak dengan pesan |
| Si SoBat | Pilihan sembunyikan nama selalu terbaca "tampil", tautannya salah; koreksi admin memakan jatah harian; poin hadir hilang bila Humas salah menandai | Diperbaiki |
| Tautan WhatsApp Humas | Pesan panjang terpotong sehingga tautan rusak | Tidak dipotong lagi |
| Tanggal | 31 Februari diterima; label mingguan mood bisa "32/10"; tanggal laporan mundur sehari sebelum pukul 07.00 WIB | Diperbaiki |
| Instrumen | Mini assessment yang sedang dipakai bisa dinonaktifkan (pegawai baru terhenti) | Ditolak |
| Slot penyedia | Slot ganda dan mode sembarang diterima | Divalidasi |

## C. Tampilan, animasi & aksesibilitas
- **Ponsel:** halaman Hasil Piloting tidak lagi meluber ke samping; tabel lebar bergulir di dalam kartunya.
- **Si SoBat:** nama dan unit tidak menempel lagi; angka poin rata kanan.
- **Napas 4-7-8:** animasi dahulu 8 detik simetris, kini mengikuti 4-7-8 dengan panduan "Tarik napas / Tahan / Hembuskan" untuk 4 siklus.
- **Tidak melompat:** setelah mendaftar/membatalkan/menyimpan, posisi gulir halaman dipertahankan.
- **Animasi baru:** transisi halus saat berpindah halaman dan tanda suka. "Kurangi animasi" kini benar-benar menghentikan animasi berulang.
- **Dialog:** fokus keyboard tetap di dalam dialog, Esc menutup, dan fokus kembali ke tombol asal.
- **Klik ganda** tidak lagi mengirim data dua kali. Tombol Masuk menampilkan "Memeriksa…".
- Pesan koneksi terputus berbahasa Indonesia; ikon notifikasi Komunitas & Si SoBat; label pembaca layar pada kolom pencarian dan tombol ikon; timeline kosong diberi keterangan.

## D. Perlu keputusan pemilik sistem (belum diubah)
1. **Mood, Soul Profile, dan self-care setelah persetujuan ditarik.** Saat ini masih bisa diisi. Perlu keputusan Compliance: diblokir seperti assessment, atau tetap dibuka sebagai dukungan.
2. **Retensi data.** Parameter `data_retention_years` belum menjalankan anonimisasi otomatis.
3. **Sebelum produksi:** SSO + MFA, kunci dari HSM/KMS, dan pentest independen (lihat dokumen 05 & 09).

## Catatan rilis
- Kolom baru `posts.ro_id` ditambahkan otomatis saat server dijalankan; data lama tidak hilang (diuji pada database versi sebelumnya).
- Demo HTML sudah dibangun ulang. Data demo di browser pengguna kembali ke awal karena struktur data berubah.
