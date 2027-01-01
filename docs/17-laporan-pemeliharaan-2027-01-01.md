# 17 · Laporan Pemeliharaan Sistem (1 Januari 2027)

**Hasil:** 95 uji otomatis lulus. Uji diulang dengan jam digeser ke beberapa tanggal rawan (pergantian tahun, awal triwulan, 29 Februari). Penelusuran 964 tampilan halaman (6 akun, desktop 1366 px & ponsel 375 px) tidak menemukan galat skrip atau halaman melebar.

## A. Temuan baru: kerusakan saat pergantian tahun
| # | Tingkat | Temuan | Perbaikan |
|---|---|---|---|
| 1 | **Tinggi** | Mulai 1 Januari 2027, data contoh yang dibuat baru (demo HTML, demo server baru) kehilangan seluruh assessment 34 butir karena periodenya menempel pada tahun berjalan. Tren, konteks kerja, dan laporan triwulan kosong | Periode & siklus monitoring contoh kini dihitung mundur dari hari ini |
| 2 | **Tinggi** | 4 uji otomatis gagal karena hal yang sama. Deploy ke GitHub Pages menjalankan uji lebih dulu, sehingga setiap deploy akan gagal | Uji memakai tanggal relatif, termasuk satu uji yang akan kedaluwarsa 1 Maret 2027 |
| 3 | **Tinggi** | Dashboard memberi label "TW I 2027" pada hasil assessment Desember 2026 dan membandingkannya dengan TW III | Bawaan kini TW assessment terakhir (TW IV 2026). TW berjalan tetap bisa dipilih, dengan keterangan bahwa belum ada assessment baru |
| 4 | Sedang | Umumkan pemenang Si SoBat: pada awal tahun formulir terisi tahun baru. Bila tahun itu belum punya poin, pengumuman lama terhapus dan layar tetap melaporkan berhasil | Januari–Maret terisi tahun lalu; tahun tanpa poin dan tahun mendatang ditolak |
| 5 | Rendah | Tren program bulanan memakai bulan UTC, sehingga aktivitas sebelum pukul 07.00 WIB tanggal 1 masuk bulan sebelumnya | Memakai WIB |

## B. Perbaikan lain
| Temuan | Perbaikan |
|---|---|
| Halaman masuk demo HTML tidak menampilkan daftar akun demo | Daftar tampil (13 akun) |
| Pilihan mood "Badai" terpotong di ponsel | Kartu disusun 3 + 2 |
| Catatan booking yang masih terjadwal saat penghapusan data diproses tertinggal selamanya | Dihapus otomatis setelah sesinya final |
| Kolom parameter, arahan, survei, dan postingan komunitas tanpa nama untuk pembaca layar | Dilengkapi |

## C. Penggabungan dua hasil pemeliharaan 31 Desember
Dua sesi kemarin bekerja terpisah dan belum masuk `main`. Keduanya kini disatukan di branch ini, sehingga cukup satu branch yang ditinjau. Rinciannya: [laporan pertama](16-laporan-pemeliharaan.md) dan [laporan kedua](16-laporan-pemeliharaan-2026-12-31.md). Bila keduanya berbeda perilaku, yang berlaku:

- **Hasil MCU tidak ikut terhapus** saat permintaan hapus data diproses (laporan kedua semula menghapusnya), karena penghapusan tidak bisa dibatalkan. Lihat keputusan 1.
- Daftar/batal setelah tercatat hadir ditolak dengan pesan.
- Pemandu napas 4-7-8 memakai versi laporan pertama.

## D. Perlu keputusan pemilik sistem
1. **Hasil MCU:** ikut dihapus saat pegawai meminta penghapusan data, atau dipertahankan sebagai rekam medis penyelenggara? Perlu Compliance.
2. **Setelah persetujuan ditarik,** apakah mood, Soul Profile, dan self-care masih boleh diisi? Saat ini boleh.
3. **Masa simpan data** (`data_retention_years`) belum menjalankan anonimisasi otomatis.
4. Permintaan penghapusan yang selesai diproses sebelum versi ini masih menyisakan sebagian data; perlu dibersihkan ulang bila sudah ada data nyata.
5. Membuka halaman video langsung dihitung selesai di Learning Center.
6. Sebelum produksi: SSO + MFA, kunci HSM/KMS, dan pentest independen.

## Catatan rilis
- Data demo di browser pengunjung kembali ke awal satu kali.
- Database server yang sudah ada diperbarui otomatis tanpa kehilangan data. Data contoh lama di server tidak dibuat ulang; jalankan `npm run seed` bila ingin menyegarkannya (menghapus isi database).
