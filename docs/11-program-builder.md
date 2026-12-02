# 11 · Program Builder — menambah program tanpa koding

## Masalah
Setiap program wellbeing punya "menu" berbeda: ada yang perlu jadwal & pendaftaran, ada challenge dengan leaderboard, ada booking konsultasi, ada panduan langkah demi langkah. Bila setiap program baru membutuhkan halaman/kode baru, biaya pemeliharaan naik terus dan tim HC bergantung pada developer.

## Prinsip
1. **Halaman program = susunan blok** yang disimpan sebagai data (`programs.config` JSON), bukan kode.
2. **Blok dapat dipakai ulang** dan sudah terhubung ke fitur yang ada (kalender, challenge, booking, konten, komunitas, kalkulator, partisipasi).
3. **Template** sebagai titik awal; admin bebas menambah, mengurutkan, atau menghapus blok.
4. **Satu renderer** (`public/js/program-blocks.js`) dipakai halaman pegawai dan pratinjau admin → apa yang dilihat admin = apa yang dilihat pegawai.
5. **Developer hanya bekerja satu kali per *jenis* blok baru**, bukan per program.

## Blok yang tersedia
| Blok | Fungsi | Terhubung ke |
|---|---|---|
| Teks & panduan | Paragraf, poin (`- `), langkah (`1. `) | — |
| Jadwal kegiatan | Agenda kalender yang dihubungkan ke program, pegawai bisa langsung daftar | Kalender (pengingat H-1, target audiens agenda) |
| Tombol ikut / pengingat | Tandai tertarik / ikut / aktifkan pengingat | Partisipasi (BR-12), nudge |
| Challenge & leaderboard | Catat aktivitas, poin, papan peringkat | Challenge (batas wajar anti-manipulasi) |
| Booking layanan | HSC, CFP, dokter BRIMEDIKA, RHCBP | Booking & slot layanan |
| Konten terkait | Artikel/video/audio per seri atau aspek | Pustaka konten |
| Komunitas | Kartu komunitas + gabung | Komunitas & chat |
| Kalkulator finansial | 8 kalkulator | Kalkulator finansial |
| Tombol tautan | Halaman aplikasi `#/…` atau situs resmi `https://…` (wajib `safeLink`) | — |
| Tanya jawab (FAQ) | Pertanyaan umum dalam lipatan | — |

## Template
Kegiatan/event · Challenge · Layanan konsultasi · Edukasi & konten · Komunitas · Informasi/panduan · Pengingat · Rakit sendiri.

## Alur kerja admin (keberlanjutan)
1. **Program baru** → pilih template → isi info dasar → **target audiens** (seluruh pegawai / jenis unit kerja / unit tertentu, plus tahap karier Early/Mid/Pre) & **periode tampil** → susun blok sambil melihat pratinjau.
2. **Simpan draf** (belum tampil) atau **Terbitkan** (langsung tampil sesuai target).
3. Program berakhir otomatis tersembunyi setelah tanggal *Berakhir*.
4. **Duplikat** program yang berhasil untuk periode/wilayah berikutnya (status kembali Draf).
5. Atur urutan, unggulan, dan aktif/nonaktif dari halaman Program. Hubungkan agenda kalender ke program agar blok *Jadwal* terisi otomatis.
6. Kewenangan: CTR untuk seluruh BRI hingga BRI Unit; Admin RO untuk unit di wilayahnya. Semua perubahan tercatat di audit (`PROGRAM_CREATE/UPDATE/REORDER/FEATURE`).

Program lama (tanpa `config`) otomatis memakai susunan bawaan sesuai jenisnya, dan menjadi dapat diedit di Program Builder.

## Untuk developer: menambah JENIS blok baru
1. Server — `server/lib/program-config.js`: tambahkan entri di `BLOCKS` (sanitasi & validasi kolom; tautan wajib `V.safeLink`).
2. Frontend — `public/js/program-blocks.js`: tambahkan entri di `BLOCK_DEFS` (label, ikon, isian) dan cabang di `blockCard()` atau `actionBtn()`.
3. Bila blok butuh data, tambahkan di `GET /api/programs/:code` (`server/routes/employee.js`).
4. Tambah uji di `test/security.test.js`.
Setelah itu blok langsung bisa dipakai oleh semua program tanpa perubahan kode lain.

## Ide pengembangan berikutnya
- Blok **Survei singkat / pre-post test** untuk mengukur efektivitas program (agregat, n ≥ 5).
- **Penjadwalan terbit** & **persetujuan berjenjang** (RO mengajukan → CTR menyetujui program nasional).
- **Pustaka template bersama**: program sukses di satu RO dijadikan template untuk RO lain.
- Integrasi peta rekomendasi: saat menerbitkan, pilih kategori hasil assessment yang direkomendasikan (BR-04).
