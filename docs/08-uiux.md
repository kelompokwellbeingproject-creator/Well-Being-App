# 08 · UI/UX: sitemap & design system

**Platform:** web responsif + PWA (dapat dipasang di ponsel). Layout desktop: sidebar; mobile: bottom navigation (Beranda, Jelajahi, Kalender, Komunitas, Profil).

## Sitemap
```
Login (PN + password SSO)
├─ Welcoming pegawai baru (4 slide + mood tracker) → Informed consent → Mini Assessment
├─ Pekerja
│  ├─ Beranda (sapaan, mood, 4 pilar, Rekomendasi untukmu, kegiatan, hasil terakhir, konten)
│  ├─ Jelajahi Program → Wellbeing Corner per pilar → Detail program / Challenge / Booking
│  ├─ Hasil & Riwayat → Detail hasil → (Layar dukungan Tingkat 1/2)
│  ├─ Assessment (periodik Mei/Okt · sukarela)
│  ├─ Wellbeing Calendar (detail kegiatan: daftar, check-in, umpan balik)
│  ├─ Komunitas (pilih minat) → Saluran chat
│  ├─ Konten edukasi → Detail
│  ├─ Kalkulator finansial (8) · Timeline · Booking saya · Notifikasi
│  └─ Profil (data HRIS, partisipasi, mood, aksesibilitas, privasi data)
├─ Atasan: Wellbeing Unit
├─ Admin RO: Dashboard RO · Kelola kalender · Program · Umpan balik · Siaran · Sesi RHCBP
├─ Pihak ketiga: Klien & jadwal (rujukan HSC, booking, slot)
└─ Super Admin CTR: Dashboard HC · Piloting & riset · Instrumen · Parameter & aturan · Kalender nasional · Program · Konten · Siaran · Umpan balik · Pengguna & role · Privasi & audit
```

## Design system
- **Warna BRI:** #0857C3 (utama), #307FE2, #71C5E8; aksen oranye #F37021 untuk ajakan utama.
- **Warna 4 aspek:** Physic biru #307FE2 · Soul merah muda #E8578A · Social hijau #1FA27A · Financial emas #E59A12.
- **Kategori:** Baik (hijau) · Perlu Penguatan (kuning) · Perlu Dukungan (merah lembut) — tanpa label "buruk".
- **Logo/maskot 4 aspek:** karakter SVG ceria (Happy Physic, Happy Soul, Happy Social, Happy Financial).
- **Mood tracker:** Cerah (bahagia) · Berawan (tenang/netral) · Berangin (cemas/gelisah) · Hujan (sedih/lelah) · Badai (marah/stres berat), ikon cuaca beranimasi.
- **Tipografi:** Plus Jakarta Sans (fallback font sistem), basis 16 px, opsi 18/20 px.
- **Komponen:** kartu radius 16 px, tombol min. 44 px, chip, badge, modal, toast, tabel, kalender.
- **Nada bahasa:** hangat, suportif, sapaan "kamu", tidak menghakimi ("Setiap hasil adalah titik awal, bukan penilaian").
