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
| Heatmap aspek per kelompok jabatan | CTR (dan RO dengan izin BR-11): kelompok jabatan dari job grade — Pelaksana ≤ 9, Supervisor/Junior Manager 10–12, Manager 13–14, Senior Manager ke atas ≥ 15 (`story.byJabatan`, agregat + supresi). Juga tersedia sebagai pilihan "Rincian per → Kelompok jabatan". |
| Tren aspek per TW | Hingga 6 TW; tiap TW memakai periode assessment yang berlaku di akhir TW. |
| Rincian unit | Batang horizontal berwarna kategori. Filter: rincian per (wilayah/unit/UKO/jenis UKO/demografi*), metrik (indeks atau aspek), kategori, urutan, jumlah tampil, target partisipasi, pencarian. |
| Tren program | Peserta unik per bulan, 6 program teratas, 6 bulan. |
| Tren mood | Sebaran check-in mingguan 12 minggu. |

\* Rincian demografis RO butuh izin CTR (BR-11); bila ditolak, filter kembali ke pilihan sebelumnya.

**Unduh untuk bisnis:** setiap kartu punya tombol PNG (grafik + judul), CSV (aman dari formula injection), **Salin** (TSV → tempel ke Excel/PowerPoint), dan **Unduh dashboard (Excel)** berisi semua kartu + lembar Info. Unduhan dicatat di audit (`POST /api/analytics/export-log` → `EXPORT_AGGREGATE`).

Dashboard **Hasil Piloting** (`#/ctr/pilot`, desain yang sama) dijelaskan di [14-hasil-piloting.md](14-hasil-piloting.md).

## Sumber data (CTR & Admin RO)
Pilihan **Sumber data** di bilah filter memisahkan:
- **Assessment triwulan (data dummy)** — data sistem/seed untuk uji coba.
- **Hasil piloting (data riil)** — dataset agregat hasil piloting (`#/ctr/dashboard?src=pilot&id=…`, `#/ro/dashboard?src=pilot&id=…`). Di Dashboard HC/RO tampil kartu cerita s.d. heatmap (kelompok, **kelompok jabatan**, unit); *Sebaran jawaban per butir* dan *Kualitas instrumen / rekomendasi tim psikometri* hanya ada di Instrumen & Riset → Hasil Piloting (`#/ctr/pilot`).
- Admin RO membaca lewat `GET /api/analytics/pilots[/:id]` yang tidak mengirim butir, reliabilitas, CFA, uji beda, maupun kesimpulan psikometri; akses `PILOT_VIEW` & unduhan `PILOT_EXPORT` tercatat dengan `view: ro`.

Metrik "Rincian unit" juga dapat memilih rincian aspek (dikelompokkan per aspek).

## Dashboard HC 4 tab (Admin RO & Super Admin)
`#/ctr/dashboard` dan `#/ro/dashboard` memakai `public/js/pages/hcdash.js` untuk **kedua** sumber data (Atasan `#/unit` tetap memakai tampilan di atas; `#/ctr/pilot` di Instrumen & Riset tetap `pilot.js` lengkap dengan butir & psikometri). Bilah filter menempel di atas (Cakupan · Triwulan · Sumber data · Mode presentasi · Unduh Excel), lalu 4 tab — pilihan tab diingat selama sesi:
- **Ringkasan** — gauge indeks dengan penanda batas Baik, KPI dengan sparkline (partisipasi, ikut program 90 hari, responden, SLA HSC khusus CTR / unit di bawah target untuk RO), kartu **Hasil keseluruhan** (maskot + cincin skor, legenda Baik/Penguatan/Dukungan, bar bertumpuk, perubahan vs TW lalu, *Rincian* subdimensi, dan strip *Konteks kerja* yang tidak masuk indeks), 3 sorotan (Kabar baik · Perlu perhatian · Saran tindak lanjut), daftar cerita otomatis, peta wilayah ringkas (CTR, Seluruh BRI) atau daftar unit yang perlu dikunjungi (RO), dan slope *Paling naik & paling turun*.
- **Aspek** — diverging bar sebaran kategori, dumbbell per subdimensi (TW lalu → TW ini), tren per TW dengan label di ujung garis, pita zona Baik, dan tombol pilih garis.
- **Unit kerja** — breadcrumb drill-down (klik titik peta/gelembung/baris ranking), peta Indonesia (Natural Earth 1:10m, domain publik, disederhanakan → `public/assets/indonesia-map.json`, dimuat lokal; label Jawa & Bali disebar dengan garis penunjuk, tanpa perbesaran terpisah), kuadran gelembung berlabel kode (A· = RAO) + daftar per kuadran beserta tindak lanjutnya, ranking lengkap (Δ vs TW lalu, partisipasi, kategori, tren 4 TW, saringan Naik/Turun/Perlu Dukungan/di bawah target, cari, urutkan; baris n kecil tampil "disembunyikan"), heatmap rinci yang kolom subdimensinya dapat dibuka/tutup per aspek, dan heatmap kelompok jabatan.
- **Program & Mood** — program terpopuler (warna aspek + tren bulanan), corong kegiatan 90 hari (mendaftar → hadir → memberi ulasan), area 100% mood mingguan, layanan HSC (CTR), dan kartu **Peserta vs bukan peserta program** — **khusus Super Admin**.

**Sumber "Hasil piloting"** memakai tampilan yang sama. Dataset agregat piloting diubah di peramban ke bentuk data yang sama (`fromPilot`), tanpa mengubah dataset maupun endpoint `GET /api/admin/lab/pilots/:id` / `GET /api/analytics/pilots/:id`. Bedanya: tidak ada triwulan/pembanding, program, mood, dan drill-down; peta menampilkan unit piloting di lokasi kotanya (dicocokkan dari nama unit, mis. "Bo Klaten" → Klaten; unit tipe Kantor Pusat / Divisi seperti Fma & Edm → Jakarta; unit tanpa nama kota disebut di bawah peta, 5 indeks terendah diberi label); KPI memakai indikator piloting (tanpa dimensi Perlu Perhatian, Baik di semua dimensi, belum Baik di ≥ 3 dimensi); kuadran memakai sumbu X *Tuntutan kerja terkelola (WDD)* vs rata-rata piloting; tab ke-4 menjadi **Kelompok** (perbandingan per variabel demografis + heatmap). Unduhan dicatat lewat log piloting (`PILOT_EXPORT`).

Simbol ▲ naik · ▼ turun dijelaskan di bawah KPI dan ranking; perubahan partisipasi ditulis dalam poin persen. Ranking memakai satu kolom **Tren vs TW lalu** (panah + selisih indeks; menggantikan kolom Δ dan sparkline agar tidak ganda) dan **Partisipasi** berupa lingkaran persentase (biru = mencapai target, abu = di bawah target).

Data tambahan bersifat aditif di `GET /api/analytics/story` (sumber dan perhitungan lama tidak berubah):
- `eventFunnel` — hitungan agregat pendaftaran kegiatan 90 hari; tahap < n minimal → `null`.
- `programImpact` — hanya untuk `view=ctr`: rata-rata skor aspek program pada periode terpilih untuk pegawai yang pernah ikut vs belum; tampil hanya bila **kedua** kelompok ≥ n minimal. Untuk evaluasi program, bukan penilaian kinerja, dan bukan bukti sebab-akibat.
- Perubahan per unit & tren 4 TW diambil dari endpoint yang sama dengan `tw` sebelumnya (tanpa endpoint baru).
Kartu baru (`kpi`, `dist`, `movers`, `map`, `funnel`, `impact`) ikut tercatat di log unduhan. PNG dibuat dari diagram SVG di peramban.

## Privasi
- Kelompok/minggu/bulan dengan n < `anonymity_min_n` disembunyikan (termasuk supresi komplementer di rincian unit); program yang semua bulannya < n minimal tidak ditampilkan.
- Pegawai yang menarik persetujuan tidak diikutkan. Tidak ada data individu di respons (diuji di `test/security.test.js`).
