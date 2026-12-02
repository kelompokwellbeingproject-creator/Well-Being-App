# 08 · UI/UX: sitemap & design system

**Platform:** web responsif + PWA (dapat dipasang di ponsel). Layout desktop: sidebar; mobile: bottom navigation (Beranda, Jelajahi, Kalender, Komunitas, Profil).

## Sitemap (v2 — hasil enhancement UX)
Prinsip: **satu tempat untuk satu hal**. Beranda = ringkasan pribadi; menu 4 aspek = semua isi per pilar; "Jelajahi semua program" hanya diakses dari Beranda/navigasi bawah.
```
Login (animasi + sambutan bergantian) → layar "Halo, <nama>!"
├─ Welcoming pegawai baru → Informed consent → Mini Assessment
├─ Beranda
│  ├─ Kondisi wellbeing-mu: 4 kartu pilar (skor & kategori; "Belum diisi" bila belum dinilai) → Rincian per pilar
│  ├─ Rekomendasi untukmu (maks 5) → [Jelajahi semua program]
│  └─ Agenda terdekat (3)
├─ Wellbeing 4 Aspek (dropdown, satu terbuka)
│  ├─ Happy Physic: Ringkasan & kondisiku · Program & challenge · Kegiatan · Komunitas olahraga · Konten kesehatan
│  ├─ Happy Soul: Ringkasan · Layanan & program · Konseling Teman Cerita · Kegiatan · Konten mental health
│  ├─ Happy Social: Ringkasan · Program · Komunitas & chat · Kegiatan · BRILiaN Talks & konten
│  └─ Happy Financial: Ringkasan · Program · Kalkulator finansial · Konsultasi CFP · Edukasi finansial
├─ Aktivitas Saya: Hasil assessment (→ rincian indikator per pilar) · Kalender · Komunitas saya · Booking & kegiatan · Kabar & timeline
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
- **Warna 4 aspek:** Physic biru #307FE2 · Soul merah muda #E8578A · Social hijau #1FA27A · Financial emas #E59A12.
- **Kategori:** Baik (hijau) · Perlu Penguatan (kuning) · Perlu Dukungan (merah lembut) — tanpa label "buruk".
- **Logo/maskot 4 aspek:** karakter SVG ceria (Happy Physic, Happy Soul, Happy Social, Happy Financial).
- **Mood tracker:** Cerah (bahagia) · Berawan (tenang/netral) · Berangin (cemas/gelisah) · Hujan (sedih/lelah) · Badai (marah/stres berat), ikon cuaca beranimasi.
- **Tipografi:** Plus Jakarta Sans (fallback font sistem), basis 16 px, opsi 18/20 px.
- **Komponen:** kartu radius 16 px, tombol min. 44 px, chip, badge, modal, toast, tabel, kalender.
- **Nada bahasa:** hangat, suportif, sapaan "kamu", tidak menghakimi ("Setiap hasil adalah titik awal, bukan penilaian").


## Laporan PowerPoint format resmi (Format Laporan KP & RO)
Halaman **Cetak Laporan & Kesimpulan** (`#/report`) memiliki tombol utama **Unduh PowerPoint (format resmi BRI)**. File disusun otomatis setiap kali diunduh, memakai template `public/assets/laporan-template.pptx` (versi ramping dari *Format_Laporan_KP_dan_RO.pptx*: logo Danantara & BRI, latar, footer *Strictly Confidential*, nomor halaman).

| Slide | Layout template | Laporan RO/RAO | Laporan Nasional (KP/CTR) |
|---|---|---|---|
| 1 | Cover | Judul, siklus & periode, penyusun, tanggal, "Rahasia · Data Agregat" | sama |
| 2 | 2_White – Top Line | Daftar isi otomatis | sama |
| 3… | White_No Line | Ringkasan eksekutif (KPI + narasi), kondisi per aspek (bar Baik/Penguatan/Dukungan), partisipasi & kondisi per unit (tabel ber-heatmap, otomatis berlanjut), isu teridentifikasi, analisis wilayah & arahan Pusat, rekomendasi ide intervensi, action plan & progres, kesimpulan | Ringkasan eksekutif (+ wilayah indeks/partisipasi terendah), kondisi per aspek nasional + progres siklus, status siklus 36 RO/RAO (berlanjut), RO/RAO perhatian khusus, kesimpulan & rekomendasi |
| akhir | Closing | Terima Kasih | sama |

Prinsip: hanya data agregat (unit kecil tetap "disembunyikan"), teks panjang dipotong/dilanjutkan ke slide berikut agar tidak meluber, semua elemen dapat diedit di PowerPoint. Setiap unduhan tercatat di audit (`REPORT_EXPORT`). Mesin PPTX (`public/js/pptx.js`) murni JavaScript tanpa dependensi sehingga berjalan sama di server maupun versi GitHub Pages. Untuk mengganti template, jalankan `tools/slim-laporan-template.py` pada file format baru (layout harus tetap: Cover, White_No Line, Closing, 2_White – Top Line).
