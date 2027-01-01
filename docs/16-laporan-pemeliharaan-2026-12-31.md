# 16 · Laporan Pemeliharaan Sistem (31 Desember 2026)

Ruang lingkup: kode server, frontend, versi demo statis, dan dependensi. Metode: tinjauan kode, percobaan lewat API pada aplikasi yang berjalan, penelusuran ±85 halaman untuk 5 peran di layar desktop (1366 px) dan ponsel (375 px), serta uji otomatis.

**Hasil:** 73 uji otomatis lulus (63 lama + 10 baru di `test/security.test.js`), `npm audit` 0 kerentanan, tidak ada galat halaman pada penelusuran ulang. Semua temuan di tabel sudah diperbaiki.

## A. Keamanan & privasi
| # | Tingkat | Temuan | Perbaikan |
|---|---|---|---|
| 1 | **Tinggi** | Kode kehadiran BRILiaN Talks ikut terkirim ke semua pegawai lewat kalender (dan ke Admin RO), sehingga poin hadir bisa diklaim tanpa datang. Check-in dari kalender juga melewati kode | Kode dibuang dari semua respons selain layar Super Admin; check-in Talks wajib kode; kode baru 6 angka; maks. 5 salah per 15 menit |
| 2 | **Tinggi** | Penghapusan data (UU PDP) hanya menghapus assessment & mood. Hasil Soul Profile, jurnal self-care, salinan MCU, jawaban survei, dan catatan booking tetap tersimpan | Semua ikut dihapus; teks konfirmasi di aplikasi disesuaikan |
| 3 | **Tinggi** | "Unduh salinan dataku" tidak memuat data yang sama | Ditambahkan: Soul Profile, self-care, MCU, survei, komunitas, poin. Temuan MCU berat tetap hanya lewat dokter |
| 4 | **Tinggi** | Audit log yang disamarkan masih memuat ID pengguna & IP, sehingga CTR bisa menelusuri siapa yang mendapat rujukan (BR-10) | ID & IP ikut dikosongkan |
| 5 | **Tinggi** | Nilai & komentar umpan balik tampil walau penilainya 1–4 orang; penarik persetujuan ikut dihitung | Lewat `analytics.js`: disembunyikan bila penilai < n minimal; penarik persetujuan dikecualikan |
| 6 | **Tinggi** | Siaran Admin RO tampil di timeline seluruh BRI | Kolom `posts.ro_id`; hanya wilayahnya yang melihat. Siaran lama diisi otomatis dari audit log |
| 7 | **Tinggi** | Dashboard unit menampilkan program yang hanya diikuti segelintir orang (mis. konseling oleh 1 pegawai) | Program/aktivitas hanya tampil bila diikuti ≥ n pegawai |
| 8 | Sedang | Potongan pesan chat komunitas terkirim ke non-anggota | Hanya untuk anggota |
| 9 | Sedang | Penyedia layanan bisa "membatalkan" booking yang sudah final, membuka lagi slot yang sudah dipakai orang lain | Status final terkunci; slot ganda, tanggal & mode tidak valid ditolak |
| 10 | Sedang | Statistik butir riset dihitung walau responden < 5 (setara jawaban individu) | Disembunyikan bila < n minimal |
| 11 | Rendah | Cookie atau JSON rusak menghasilkan error 500 | Menjadi 400/413; cookie rusak diabaikan |
| 12 | Rendah | Sesi kedaluwarsa menumpuk di database | Dibersihkan oleh penjadwal |

## B. Bug fungsi
| Temuan | Perbaikan |
|---|---|
| **Demo online:** daftar Wellness Day, buat agenda Talks, dan koreksi poin gagal (fungsi acak tidak tersedia di browser) | Pengganti `node:crypto` untuk demo |
| Donor & Wellness Day bisa didaftar dari kalender tanpa jam/kuota/kupon | Diarahkan ke halaman masing-masing |
| Status "Hadir" bisa turun lagi; daftar–batal–daftar menggandakan statistik partisipasi | Status terkunci; partisipasi dicatat sekali |
| Umpan balik tanpa bintang tersimpan sebagai bintang 1 | Bintang wajib dipilih |
| Dua draf assessment bisa dikirim berurutan, melewati jeda BR-18 | Kelayakan dicek lagi saat kirim |
| Pilihan "sembunyikan namaku" selalu terbaca aktif-tampil di halaman Si SoBat | Preferensi dibaca benar; tautan ke pengaturan diperbaiki |
| Beranda menampilkan kegiatan untuk unit lain; instrumen DRAFT muncul sebagai pilihan | Disaring |
| Label minggu mood bisa "32/12"; laporan TW memakai tanggal UTC, meleset 7 jam | Memakai tanggal WIB |
| Pengingat program masih dikirim ke pegawai yang menarik persetujuan | Dikecualikan |

## C. UI/UX & animasi
| Temuan | Perbaikan |
|---|---|
| Mode "kurangi animasi" di perangkat membuat animasi berulang tiap 1 ms (berkedip cepat, berisiko bagi pengguna fotosensitif) | Animasi berjalan sekali lalu berhenti |
| Animasi Napas 4-7-8 berdenyut 8 detik, tidak sesuai tekniknya | Pemandu sungguhan: tarik 4, tahan 7, hembuskan 8, 4 siklus, dengan hitungan |
| Dialog aktivitas Soul Journey terbuka lagi setelah selesai | Hanya terbuka sekali |
| Tab keyboard lolos ke belakang dialog; fokus hilang setelah dialog ditutup | Fokus terjaga & dikembalikan; Esc = batal |
| Aksi gagal/koneksi putus kadang tanpa pesan atau berbahasa Inggris | Pesan ramah berbahasa Indonesia |
| Halaman melebar di ponsel: Hasil Piloting (749 px) & Analisis Butir (384 px) | Pas di layar 375 px |
| Tombol/kolom tanpa nama untuk pembaca layar; kode mentah (mis. `SELFCARE`) di Profil; notifikasi komunitas & SoBat tanpa ikon | Dilengkapi |
| — | Animasi kecil saat menyukai kabar; tampilan kosong di timeline |

## D. Perlu diputuskan / belum dikerjakan
1. **Permintaan penghapusan yang sudah selesai diproses sebelum versi ini** masih menyisakan data pada temuan A2. Bila sudah ada data nyata, perlu dibersihkan ulang.
2. Masa simpan data (`data_retention_years`) bisa diatur, tetapi belum ada proses anonimisasi otomatisnya. Perlu keputusan kebijakan Compliance.
3. Membuka halaman video langsung dihitung "selesai" di Learning Center, walau belum ditonton. Perlu keputusan pemilik program.
4. SSO/MFA, kunci HSM/KMS, dan pentest independen tetap wajib sebelum produksi (lihat [09](09-audit-keamanan.md)).

## Catatan rilis
- Database server diperbarui otomatis saat dijalankan. Data demo di browser pengunjung kembali ke awal sekali karena struktur berubah.
- Super Admin tetap melihat kode Talks; bagikan hanya di lokasi/sesi.
