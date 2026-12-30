# 08 · UI/UX: sitemap & design system

**Platform:** web responsif + PWA (dapat dipasang di ponsel). Layout desktop: sidebar; mobile: bottom navigation (Beranda, Jelajahi, Kalender, Komunitas, Profil).

## Sitemap (v2 — hasil enhancement UX)
Prinsip: **satu tempat untuk satu hal**. Beranda = ringkasan pribadi; menu 4 aspek = semua isi per pilar; "Jelajahi semua program" hanya diakses dari Beranda/navigasi bawah.
```
Login (satu layar biru penuh beranimasi; logo, sambutan, maskot, dan kartu masuk bertumpuk di tengah — tidak dibagi kiri–kanan) → layar "Halo, <nama>!"
├─ Welcoming pegawai baru → Informed consent → Mini Assessment
├─ Beranda
│  ├─ Kondisi wellbeing-mu: 4 kartu pilar (skor & kategori; "Belum diisi" bila belum dinilai) → Rincian per pilar
│  ├─ Rekomendasi untukmu (maks 5) → [Jelajahi semua program]
│  └─ Agenda terdekat (3)
├─ Wellbeing 4 Aspek (satu tautan per aspek → halaman aspek; tanpa dropdown)
│  └─ Halaman aspek: Ringkasan (kondisiku + kartu Program unggulan + saran) · Program & kegiatan · Konten
├─ Aktivitas Saya: Hasil assessment · Kalender & booking · Komunitas saya · Kabar & timeline
├─ Akun: Notifikasi · Profil, privasi & tampilan
└─ Menu role (Atasan / Admin RO / Pihak ketiga / Super Admin) — tidak berubah
Navigasi bawah (mobile): Beranda · Program · Hasil · Kalender · Profil
```

## Identitas: BRIVANA
- **Nama:** BRI + *Vana* (Sanskerta: hutan, ruang tumbuh yang teduh), bergema dengan *nirvana*. Tagline: *Your Journey to Better Living*.
- **Logo** (SVG di `public/assets/`): `brivana-mark.svg` (lotus berwarna), `brivana-mark-white.svg` (versi negatif di latar biru), `brivana-icon.svg` (logo tunggal dengan pita BRI — sidebar, ikon aplikasi), `brivana-icon-small.svg` (≤ 32 px tanpa tulisan BRI — favicon), PNG 180/192/512 untuk ikon layar utama HP.
- **Aturan pakai:** sidebar terbuka = logo tunggal + wordmark BRIVANA (BRI putih, VANA Sky Blue di latar gelap); sidebar ringkas/favicon = logo tunggal saja.
- **Palet:** BRI Blue #00529C · Nusantara Blue #0A7BD8 · Sky Blue #7CC8F2. Nama & path logo diatur di `BRAND` (`public/js/core.js`).
- Logo di repo adalah rekonstruksi vektor dari konsep desain; ganti file SVG dengan file master dari desainer bila tersedia (nama file tetap).

## Design system
- **Warna:** palet BRIVANA di atas; aksen oranye #F37021 untuk ajakan utama.
- **Warna 4 aspek:** Physic biru #307FE2 · Soul merah muda #E8578A · Social hijau #22A447 · Financial emas #E59A12.
- **Logo/maskot 4 aspek** (mengikuti *Wellness Day Communication Assets*, digambar ulang sebagai SVG di `art.js` → `mascot()`): Physic = kubus biru berbando oranye, bersepatu & memegang dumbel; Soul = hati merah muda memeluk hati kecil; Social = blok hijau dengan balon chat; Financial = koin emas memegang koin Rp. Semua elemen yang menampilkan logo aspek memanggil `mascot()`, jadi cukup diubah di satu tempat.
- **Kategori:** Baik (hijau) · Perlu Penguatan (kuning) · Perlu Dukungan (merah lembut) — tanpa label "buruk".
- **Logo/maskot 4 aspek:** karakter SVG ceria (Happy Physic, Happy Soul, Happy Social, Happy Financial).
- **Mood tracker:** Cerah (bahagia) · Berawan (tenang/netral) · Berangin (cemas/gelisah) · Hujan (sedih/lelah) · Badai (marah/stres berat), ikon cuaca beranimasi.
- **Tipografi:** Plus Jakarta Sans (fallback font sistem), basis 16 px, opsi 18/20 px.
- **Komponen:** kartu radius 16 px, tombol min. 44 px, chip, badge, modal, toast, tabel, kalender.
- **Nada bahasa:** hangat, suportif, sapaan "kamu", tidak menghakimi ("Setiap hasil adalah titik awal, bukan penilaian").


## Laporan PowerPoint format resmi (Format Laporan KP & RO)
**Pusat Laporan per Triwulan** (`#/report`, menu *Laporan TW*): pilih cakupan (CTR: Konsolidasi Nasional atau RO/RAO mana pun; Admin RO/RAO & pimpinan RO/RAO: wilayahnya saja) dan triwulan, lalu tekan **Generate laporan**. Tahapan proses tampil satu per satu (ambil data → hitung indeks & supresi → isu & ide intervensi → aktivitas triwulan → narasi → pratinjau → slide) beserta durasinya. Setelah siap tersedia **Unduh PowerPoint** dan **Cetak / PDF**. Indikator hijau menandakan data terkini; sistem memeriksa tanda tangan data setiap 15 detik dan — bila *Perbarui otomatis* aktif — menyusun ulang laporan saat ada data baru (assessment, check-in, partisipasi, tindak lanjut). TW memakai periode assessment yang berlaku pada akhir TW; TW tanpa siklus monitoring tetap dapat dilaporkan (bagian tindak lanjut diberi keterangan). File PowerPoint disusun otomatis setiap kali laporan digenerate, memakai template `public/assets/laporan-template.pptx` (versi ramping dari *Format_Laporan_KP_dan_RO.pptx*: logo Danantara & BRI, latar, footer *Strictly Confidential*, nomor halaman).

| Slide | Layout template | Laporan RO/RAO | Laporan Nasional (KP/CTR) |
|---|---|---|---|
| 1 | Cover | Judul, siklus & periode, penyusun, tanggal, "Rahasia · Data Agregat" | sama |
| 2 | 2_White – Top Line | Daftar isi otomatis | sama |
| 3… | White_No Line | Ringkasan eksekutif (KPI + narasi), kondisi per aspek (bar Baik/Penguatan/Dukungan), **aktivitas wellbeing TW** (partisipasi program, sebaran check-in suasana hati, agenda monitoring), partisipasi & kondisi per unit (tabel ber-heatmap, otomatis berlanjut), isu teridentifikasi, analisis wilayah & arahan Pusat, rekomendasi ide intervensi, action plan & progres, kesimpulan | Ringkasan eksekutif (+ wilayah indeks/partisipasi terendah), kondisi per aspek nasional + progres siklus, aktivitas wellbeing TW nasional, status siklus 36 RO/RAO (berlanjut), RO/RAO perhatian khusus, kesimpulan & rekomendasi |
| akhir | Closing | Terima Kasih | sama |

Prinsip: hanya data agregat (unit kecil tetap "disembunyikan"), teks panjang dipotong/dilanjutkan ke slide berikut agar tidak meluber, semua elemen dapat diedit di PowerPoint. Setiap unduhan tercatat di audit (`REPORT_EXPORT`). Mesin PPTX (`public/js/pptx.js`) murni JavaScript tanpa dependensi sehingga berjalan sama di server maupun versi GitHub Pages. Untuk mengganti template, jalankan `tools/slim-laporan-template.py` pada file format baru (layout harus tetap: Cover, White_No Line, Closing, 2_White – Top Line).


## Menu admin ringkas
- **Monitoring & Laporan** menjadi satu menu (sidebar & navigasi bawah). Di dalamnya ada tab **Monitoring wilayah** dan **Laporan TW**.
- **Program & Kegiatan** (`#/ops`, CTR & Admin RO): satu menu bertab menggantikan menu terpisah Kalender, Program, Umpan Balik, dan Siaran Info. Label tab menampilkan angka ringkas (agenda 30 hari, program aktif, rata-rata ★ umpan balik). Rute lama (`#/ro/events`, `#/ro/programs`, `#/ro/feedback`, `#/broadcast`) tetap berfungsi dan membuka tab yang sesuai. *Umpan Balik*: cari, urutkan (nilai terendah/terbanyak/terbaru), kartu bernilai < 3,5 ditandai. *Siaran Info*: penghitung karakter, pratinjau, konfirmasi kirim, dan **riwayat siaran** (Admin RO hanya melihat siaran wilayahnya).
- **Kalender Wellbeing / Kalender Nasional** tetap tersedia bagi akun fungsional: daftar agenda per bulan, filter *Semua / Nasional / Wilayah*, tombol **Tambah agenda** dengan pilihan **Target audiens** (seluruh pegawai · jenis unit kerja · unit kerja tertentu dengan pencarian). Pegawai melihat keterangan "Untuk: …" pada agenda yang ditargetkan.

- **Kalender** admin punya dua tampilan: **Kalender** (grid bulanan yang sama dengan aplikasi pegawai — klik tanggal untuk melihat agenda, tombol *+ Agenda* untuk menambah di tanggal tersebut, klik agenda untuk detail/ubah/hapus) dan **Daftar** (tabel per bulan).
- **Program** admin punya dua tampilan: **Seperti pegawai** (kartu per aspek, urutan sama dengan halaman *Jelajahi program*) dan **Tabel**. Kontrol di setiap kartu: ▲▼ urutan tampil, ★ unggulan (tampil paling atas), sakelar aktif/nonaktif (nonaktif = tidak tampil di pegawai), ubah. Jumlah peserta ditampilkan agregat (disembunyikan bila < n minimal). CTR mengatur semua program; Admin RO mengatur program wilayahnya, program nasional berlabel "diatur CTR".

- **Laporan TW**: tombol **Pratinjau PowerPoint** menampilkan seluruh slide (latar template resmi, navigasi panah & thumbnail) sebelum mengunduh.
- **Program**: tampilan **Katalog** (kartu per aspek) dan **Tabel**.
- **Instrumen & Riset** (CTR): satu menu dengan tab Ringkasan (perlu ditindaklanjuti) · Instrumen & Butir · Analisis Butir · Hasil Piloting · Survei · Parameter & Aturan (lihat docs/12).
- **Laporan Wellbeing Pribadi** (pegawai, `#/my-report`): booklet A4 bergaya BRIVANA ±12 halaman — sampul sapaan ("Halo, Nama!"), kondisimu saat ini (label pesan utama, skor 4 aspek, cuaca hati 30 hari, kekuatan vs yang perlu dirawat), peta 4 aspek (tabel skor, grafik perkembangan, cara membaca skor), konteks kerjamu (tuntutan & sumber daya kerja, tidak masuk skor), satu halaman per aspek sesuai prioritas (pesan utama, makna, rincian aspek beserta makna & langkahnya, kekuatan, indikator & tips, langkah awal, program & kegiatan BRI), Wellbeing Self-Care + kurva tekanan, rencana 30 hari, ke mana mencari bantuan (layanan internal + kontak darurat), dan penutup. Tombol **Unduh PDF** (cetak A4 tanpa margin). Laporan bukan diagnosis dan bersifat rahasia.
- **Survei pegawai**: kartu di beranda → `#/survey/:id` (skala 1–5 berupa tombol besar, pilihan, isian).

## Aksi dibuka di tempat (tanpa pindah halaman)
Tombol aksi membuka jendela (modal) di halaman yang sedang dibuka; **Batal/Esc mengembalikan pengguna ke posisi semula**, dan setelah simpan halaman yang sama dimuat ulang + toast konfirmasi.
- Instrumen & Riset → Ringkasan: **+ Survei baru** & **Unggah piloting** membuka editor/unggahan di Ringkasan (tidak lagi pindah ke tab Survei/Hasil Piloting).
- Unggah hasil piloting (tab Hasil Piloting, Ringkasan, dashboard piloting kosong) memakai satu jendela `pilotUploadModal`; setelah simpan tetap di halaman asal.
- Pegawai: **Gabung komunitas** & **Booking** tetap di halaman (chat dibuka dari tombol "Buka chat"; booking terlihat di menu "Booking & kegiatan saya").
- Monitoring: simpan siklus tidak mengubah alamat halaman.
- Tautan yang memang berpindah halaman diberi label "Buka …" (mis. "Buka laporan pribadi", "Buka dashboard").

## Komunitas BRILiaN
- **Komunitas saya** punya dua tab: *Komunitasku* (yang diikuti: pesan terakhir, jadwal rutin, kegiatan terdekat, tombol Buka chat & Gabung grup) dan *Jelajahi* (cari + filter aspek).
- **Gabung** membuka jendela di tempat: ringkasan komunitas → **aturan main** (wajib dicentang) → layar "Kamu sudah bergabung!" berisi langkah berikutnya: buka chat, gabung grup WhatsApp/Telegram/Discord, ikuti media sosial, datang ke kegiatan rutin. Alur yang sama dipakai di Wellbeing Corner dan halaman program.
- Panel kanan saluran chat menampilkan anggota, jadwal rutin, PIC, tombol grup, media sosial, dan aturan main.
- Admin: **Program & Kegiatan → Komunitas** (CTR mengelola, Admin RO melihat). Peringatan bila komunitas aktif belum punya tautan grup.
- Tautan pada data contoh (seed) bertanda "contoh" — ganti dengan tautan resmi komunitas.

## Menu akun di pojok kanan atas
Grup "Akun" di menu samping dihapus agar menu samping fokus pada fitur. Semua akses akun ada di tombol avatar + nama di pojok kanan atas (dropdown): identitas (nama, PN/ID akun fungsional), **Profil saya**, **Notifikasi** (dengan jumlah belum dibaca), **Tampilan & aksesibilitas**, **Privasi & data saya** (pegawai), dan **Keluar**. Menu tertutup saat klik di luar, memilih item, atau Esc. Butir *Tampilan* dan *Privasi* langsung menggulir ke bagiannya di halaman profil (`#/profile?s=tampilan|privasi`). Navigasi bawah ponsel: tombol Profil diganti **Komunitas** (pegawai) dan **Riset** (CTR) karena profil sudah ada di pojok kanan atas.

## Lonceng notifikasi bergoyang
Lonceng di pojok kanan atas bergoyang singkat (±0,8 detik setiap ±3 detik) dan titik jumlahnya berdenyut selama ada notifikasi **baru yang belum dilihat**. Goyangan berhenti begitu halaman Notifikasi dibuka, tetap diam setelah muat ulang, dan muncul lagi hanya bila ada notifikasi baru (jumlah belum dibaca naik melewati yang terakhir dilihat). Patokan "sudah dilihat" disimpan per akun di peramban (fallback memori bila penyimpanan diblokir). Selain goyangan, lonceng diberi bingkai oranye lembut (penanda diam). Bila Windows/OS mengaktifkan "kurangi animasi" (umum di laptop kantor), lonceng tetap bergoyang tetapi lebih halus & jarang (±5 detik sekali), karena ini penanda fungsional. Bila pengguna memilih **Kurangi animasi di aplikasi** (Profil → Tampilan), hanya penanda diam yang tampil. Label aksesibilitas lonceng menyebut jumlah belum dibaca.

## Panel notifikasi mengambang
Lonceng di pojok kanan atas membuka **panel mengambang** (bukan pindah halaman): daftar ringkas (ikon jenis, judul, waktu relatif, 2 baris isi, titik oranye = belum dibaca), tombol *Tandai semua dibaca*, dan tautan *Lihat semua notifikasi*. **Klik satu notifikasi → rincian lengkap di panel yang sama** (jenis, judul, waktu lengkap, isi utuh, tombol *Buka halaman terkait* bila ada tautan) dan notifikasi itu langsung ditandai dibaca; tombol ← kembali ke daftar. Panel tertutup dengan ×, Esc, atau klik di luar. Menu akun → *Notifikasi* membuka panel yang sama. Di ponsel panel melebar selebar layar. Halaman *Lihat semua* (`#/notifications`) juga membuka rincian di jendela, tanpa pindah halaman. Goyangan lonceng berhenti saat panel dibuka (patokan "sudah dilihat" v2 — patokan lama direset).

## Login muat satu layar
Pada zoom 100% kolom PN, password, dan tombol *Masuk* selalu terlihat tanpa scroll: maskot "mengintip" di atas kartu (tidak lagi satu baris sendiri), teks pengantar dipersingkat, dan pada layar pendek (tinggi ≤ 820/700/600 px) hiasan dipangkas bertahap. Diuji di 1920×1080 (juga zoom 125%), 1536×864, 1440×900, 1366×768, 1280×720, dan ponsel 390/360 px.

## Mobile rapi & fitur mudah ditemukan
Tujuan: pengguna mengenal semua fitur tanpa perlu diberi tahu.
- **Tombol "Semua fitur"** — item terakhir di bilah bawah (mobile) dan ikon kotak-kotak di topbar (desktop). Membuka lembar berisi seluruh fitur sesuai peran, dikelompokkan (Mulai di sini · 4 aspek · Layanan & dukungan · Aktivitas saya · menu peran admin/atasan · Akun), tiap fitur dengan satu baris penjelasan, plus kolom **cari fitur**. Di ponsel tampil sebagai *bottom sheet*.
- **Tur panduan (coach marks)** — muncul sekali saat pertama membuka beranda (pegawai, admin, atasan, penyedia layanan): kartu 4 aspek, check-in mood, menu utama, Semua fitur, lonceng, menu akun. Bisa dilewati (Esc) dan **diputar ulang** dari menu akun → "Panduan fitur" atau dari lembar fitur. Pegawai baru di alur sambutan tidak diganggu tur. Status tur disimpan di perangkat (localStorage, aman bila diblokir).
- **Gulir horizontal berpetunjuk** — tab, chip filter, segmen menu, dan tabel yang lebih lebar dari layar dapat digeser; tepi yang masih berlanjut memudar sebagai isyarat, dan tab aktif otomatis terlihat. Semua tabel di halaman/modal otomatis dibungkus agar halaman tidak pernah bergeser ke samping; tabel ≥ 4 kolom diberi lebar minimum agar isi tidak terpecah per kata.
- **Kartu kegiatan & booking** — di ponsel status/aksi (mis. "Lihat & daftar", "Batalkan") turun ke baris bawah sehingga judul tidak terhimpit.
- **Topbar** — tombol ☰ disembunyikan di mobile (semua menu ada di "Semua fitur"), judul halaman memakai versi ringkas (mis. "Semua Program", "Dashboard HC").
- **Lain-lain** — kartu 4 aspek beranda dengan maskot di atas label (label tidak terpotong), tombol laporan pribadi selebar layar, ukuran teks minimal ±12 px, label sumbu grafik tidak dimiringkan di layar sempit, judul modal tidak tertimpa tombol tutup.
- **Verifikasi** — audit otomatis 46 halaman × 5 peran pada lebar 390 px dan 360 px: 0 halaman dengan geser horizontal; uji e2e tur & lembar fitur 23 cek.

## Menu 4 aspek disederhanakan
Tujuan: satu pola yang sama untuk semua peran, tanpa menu bertingkat.

- **Pekerja & Atasan (akun pribadi):** sidebar hanya 4 tautan aspek (tanpa dropdown). Setiap aspek membuka halaman aspek dengan **3 tab**: Ringkasan · Program & kegiatan · Konten. Fitur unggulan (FIT Journey, Soul Profile, Talks, Financial Hub, dll.) muncul sebagai kartu **Program unggulan** di Ringkasan. Saat membuka halaman fitur (mis. `#/talks`), aspek induknya tetap tersorot.
- Tab lama dialihkan otomatis: `?tab=kegiatan` → Program & kegiatan; `?tab=komunitas` → BRILiaN Community aspek itu (Physic/Social) atau Program & kegiatan (Soul/Financial).
- "Aktivitas Saya" jadi 4 item: *Booking & kegiatan saya* dipindah ke dalam Kalender (pintasan di atas kalender).
- **Semua fitur:** satu kelompok per aspek (Pusat aspek + fitur unggulannya), tanpa kelompok campuran dan tanpa tautan ganda.
- **Admin RO & Super Admin:** menu *Program Inisiatif* dan *Konten* dilebur ke **Program & Kegiatan** sebagai tab: Kalender · Program · Komunitas · Talks & SoBat · Konten (khusus CTR) · Umpan Balik · Siaran. Penetapan pengurus/Humas komunitas ada di tab Komunitas (tombol *Pengurus*, khusus CTR). Rute lama `#/ctr/initiatives` dan `#/ctr/content` tetap berfungsi (dialihkan ke tab terkait).

### Dashboard HC 4 tab (Admin RO & Super Admin)
Ringkasan · Aspek · Unit kerja · Program & Mood dengan bilah filter menempel. Diagram dibuat sebagai SVG ringan (gauge, sparkline, diverging bar, dumbbell, slope, peta Indonesia, kuadran gelembung, corong, area mood) tanpa pustaka baru dan aman CSP. Warna kategori tetap Baik #1E8E5A · Penguatan #E9A93A · Dukungan #C93C3C; warna aspek mengikuti maskot. Label diletakkan langsung di ujung garis/titik (tanpa legenda terpisah bila memungkinkan). Di layar ≤ 720 px kartu tersusun 1 kolom dan tabel lebar bergulir di dalam kartu. Rincian di [13-dashboard-bercerita.md](13-dashboard-bercerita.md).
