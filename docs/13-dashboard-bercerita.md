# 13 — Beranda Admin & Dashboard Bercerita

## Beranda admin (CTR & Admin RO/RAO)
Akun fungsional kini mendarat di **Beranda** (`#/admin/home`), bukan langsung ke Monitoring:
- Sapaan + 4 KPI (indeks & selisih vs TW sebelumnya, partisipasi assessment, partisipasi program 90 hari, aspek prioritas).
- **Perlu tindakan Anda** — CTR: wilayah menunggu tinjauan/evaluasi, wilayah perhatian khusus, survei berjalan; RO: tahap monitoring berjalan & action plan lewat tenggat.
- **Kondisi aspek** (kartu mini), **Cerita minggu ini** (4 fakta otomatis), pintasan menu, agenda 14 hari.

## Dashboard (Atasan `#/unit`, Admin RO `#/ro/dashboard`, CTR `#/ctr/dashboard`)
Satu sumber data: `GET /api/analytics/story?view=&unit=&tw=&groupBy=` (agregat, lewat `analytics.js`).

| Bagian | Isi |
|---|---|
| Cerita dari data | Narasi otomatis: indeks & selisih TW, aspek terkuat/terlemah, perubahan terbesar, unit prioritas, partisipasi rendah, program teratas, tren mood. |
| Hasil keseluruhan | Kartu per aspek: skor, keterangan Baik / Perlu Penguatan / Perlu Dukungan **di atas** batang bertumpuk, perbandingan vs TW sebelumnya **di bawah**, lalu **Rincian** (subdimensi aspek tsb., mis. Soul → Kesehatan emosi (EH) & Bebas burnout (PB)) dengan skor, sebaran & selisih. Konteks kerja (WDD, WDR) tampil sebagai baris tersendiri di bawah keempat kartu karena tidak masuk indeks. |
| Kuadran pencapaian unit | X = partisipasi assessment, Y = indeks. Garis = target partisipasi (dapat diubah, default 80%) & rata-rata indeks. 4 ruang: Teladan, Prioritas intervensi, Dorong partisipasi, Perhatian ganda. |
| Heatmap aspek | Baris = rincian aktif (wilayah/unit/UKO/demografi), baris pertama = seluruh cakupan. Kolom dikelompokkan per aspek: skor aspek lalu rinciannya "(KODE)"; aspek dengan satu rincian cukup satu kolom. Warna hijau/merah menurut selisih dari rata-rata; baris n < minimal tampil "—". |
| Tren aspek per TW | Hingga 6 TW; tiap TW memakai periode assessment yang berlaku di akhir TW. |
| Rincian unit | Batang horizontal berwarna kategori. Filter: rincian per (wilayah/unit/UKO/jenis UKO/demografi*), metrik (indeks atau aspek), kategori, urutan, jumlah tampil, target partisipasi, pencarian. |
| Tren program | Peserta unik per bulan, 6 program teratas, 6 bulan. |
| Tren mood | Sebaran check-in mingguan 12 minggu. |

\* Rincian demografis RO butuh izin CTR (BR-11); bila ditolak, filter kembali ke pilihan sebelumnya.

**Unduh untuk bisnis:** setiap kartu punya tombol PNG (grafik + judul), CSV (aman dari formula injection), **Salin** (TSV → tempel ke Excel/PowerPoint), dan **Unduh dashboard (Excel)** berisi semua kartu + lembar Info. Unduhan dicatat di audit (`POST /api/analytics/export-log` → `EXPORT_AGGREGATE`).

Dashboard **Hasil Piloting** (`#/ctr/pilot`, desain yang sama) dijelaskan di [14-hasil-piloting.md](14-hasil-piloting.md).

## Sumber data (CTR)
Pilihan **Sumber data** di bilah filter memisahkan:
- **Assessment triwulan (data dummy)** — data sistem/seed untuk uji coba.
- **Hasil piloting (data riil)** — dataset agregat hasil piloting; menampilkan dashboard piloting lengkap (`#/ctr/dashboard?src=pilot&id=…`).

Metrik "Rincian unit" juga dapat memilih rincian aspek (dikelompokkan per aspek).

## Privasi
- Kelompok/minggu/bulan dengan n < `anonymity_min_n` disembunyikan (termasuk supresi komplementer di rincian unit); program yang semua bulannya < n minimal tidak ditampilkan.
- Pegawai yang menarik persetujuan tidak diikutkan. Tidak ada data individu di respons (diuji di `test/security.test.js`).
