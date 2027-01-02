# 18 · Laporan Pemeliharaan Sistem (2 Januari 2027)

**Hasil:** 101 uji otomatis lulus (95 lama + 6 baru), `npm audit` 0 kerentanan. Uji keamanan juga diulang dengan jam digeser ke 31 Maret 2027, 1 Juli 2027, dan 29 Februari 2028. Penelusuran 144 tampilan halaman (6 akun, desktop 1366 px & ponsel 375 px) tidak menemukan galat skrip atau halaman melebar. Alur yang diubah dicoba langsung di browser, dan demo HTML sudah dibangun ulang.

Branch ini melanjutkan hasil pemeliharaan 31 Desember & 1 Januari yang **belum masuk `main`** ([16a](16-laporan-pemeliharaan.md), [16b](16-laporan-pemeliharaan-2026-12-31.md), [17](17-laporan-pemeliharaan-2027-01-01.md)). Cukup branch ini yang ditinjau dan digabung.

## A. Keamanan & privasi
| # | Tingkat | Temuan | Perbaikan |
|---|---|---|---|
| 1 | **Tinggi** | Kondisi kelompok 2–4 orang dapat dihitung dari "total − kelompok yang tampil". Aturan lama hanya menangani satu kelompok tersembunyi. Pada data contoh terjadi di 12 rincian wilayah (jabatan, status kepegawaian, masa kerja) | Kelompok terkecil berikutnya ikut disembunyikan sampai sisanya ≥ n minimal. Berlaku juga untuk impor hasil piloting |
| 2 | **Tinggi** | Tabel unit di Monitoring & Laporan: kondisi pegawai yang bekerja langsung di unit induk dapat dihitung dengan cara yang sama (8 unit pada data contoh) | Pegawai langsung dihitung sebagai kelompok tersendiri |
| 3 | Sedang | Laporan triwulan mengirim jumlah aktivitas walau pesertanya di bawah batas; corong kegiatan menghitung 1 orang di 6 kegiatan sebagai 6 peserta | Jumlah disembunyikan; batas memakai pegawai unik |
| 4 | Sedang | "Unduh salinan dataku" belum memuat kegiatan & umpan balik, pesan/postingan/pendaftaran komunitas, kuis, refleksi Talks, dan status dukungan HSC | Ditambahkan |
| 5 | Rendah | Masukan berbentuk objek/array menghasilkan error 500 di sedikitnya 15 permintaan; jenis blok tidak dikenal (`constructor`) lolos di Program Builder | Ditolak dengan pesan (400/404) |
| 6 | Rendah | Chat komunitas tanpa batas kirim | Maks. 20 pesan per menit per pegawai |

## B. Bug fungsi
| Temuan | Perbaikan |
|---|---|
| Penyedia layanan gagal menghapus jadwal yang pernah dibooking lalu dibatalkan (error 500) | Bisa dihapus; riwayat booking tetap ada |
| Pegawai bisa membooking dua sesi pada jam yang sama | Ditolak dengan pesan |
| Sesi yang sudah lewat masih bisa dibatalkan pegawai | Ditolak; status akhir dicatat penyedia |
| RHCBP/konselor nonaktif masih muncul, bisa dibooking, atau dihitung sebagai jadwal tersedia | Hanya akun aktif |
| Mengubah mood hari ini menghapus catatan pribadi sebelumnya | Catatan dipertahankan bila kolomnya dikosongkan |
| Permintaan "mulai" berulang pada challenge self-care yang berjalan mengulang hitungan hari dari nol | Diabaikan selama masih berjalan |
| Kegiatan yang dijadwal ulang tidak mendapat pengingat H-1/hari-H baru | Pengingat mengikuti tanggal baru |
| Agenda Talks yang sedang berlangsung tampil ganda di Challenge | Tampil sekali |
| Mengaktifkan siklus monitoring lama membuat dua siklus berjalan | Siklus lain otomatis selesai |
| Nama kolom ekspor riset `PB_2_R_R` tidak cocok dengan codebook | Disamakan (`PB_2_R`) |

## C. UI/UX
| Temuan | Perbaikan |
|---|---|
| Jam aplikasi berhenti di waktu masuk: tombol check-in bisa tidak muncul dan mood hari baru tidak ditanyakan sampai halaman dimuat ulang | Jam terus berjalan; hari baru dikenali otomatis |
| Setelah aplikasi lama di latar belakang atau koneksi putus, pesan chat dan angka lonceng tertinggal | Diselaraskan otomatis saat kembali |
| Layar dukungan menyebut "kamu belum menyetujui pemberitahuan ke HSC" padahal pegawai setuju dan sedang didampingi | Pesan sesuai status pendampingan |
| Kalender: klik cepat bisa menampilkan kegiatan bulan yang salah; tanggal abu-abu selalu terlihat kosong | Diperbaiki |
| Kode mentah seperti `TIDAK_HADIR` dan `OFFLINE` di booking, kegiatan, dan layar konselor | "Tidak hadir", "Tatap muka", dst. |
| Check-in mood ulang tidak menunjukkan pilihan sebelumnya; halaman tidak diperbarui bila hasil kuis ditutup dengan × atau Esc | Diperbaiki |

## D. Perlu keputusan pemilik sistem
1. **Rincian per unit (drill-down).** Unit yang disembunyikan sebagai penyamar masih bisa dibuka satu per satu oleh Admin RO/CTR karena respondennya sendiri ≥ 5. Dengan menggabungkan beberapa layar, kelompok kecil masih mungkin diperkirakan. Menutupnya berarti membatasi rincian unit tertentu; perlu keputusan Compliance.
2. **Persetujuan ditarik saat rujukan HSC masih berjalan.** Saat ini konselor tetap melihat kontak pegawai. Hentikan otomatis, atau lanjutkan demi keselamatan?
3. Keputusan dari laporan sebelumnya masih terbuka: penghapusan hasil MCU, pengisian mood/Soul Profile setelah persetujuan ditarik, masa simpan data, dan video yang langsung dihitung selesai (lihat [17, bagian D](17-laporan-pemeliharaan-2027-01-01.md)).
4. Sebelum produksi: SSO + MFA, kunci HSM/KMS, dan pentest independen.

## Catatan rilis
- Tidak ada perubahan struktur database.
- Sebagian kelompok yang sebelumnya tampil di dashboard kini bertanda disembunyikan. Ini disengaja (temuan A1–A2).
- Dataset piloting yang sudah tersimpan tidak berubah; aturan baru berlaku untuk impor berikutnya.
