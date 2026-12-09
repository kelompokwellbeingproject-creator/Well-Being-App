# 14 · Hasil piloting → instrumen & dashboard

Sumber: workbook *Wellbeing Assessment – Data Dashboard & Hasil Uji Psikometri* (piloting Desember 2026, n = 915, 32 unit dengan ≥ 5 responden). Workbook berisi data per responden sehingga **tidak disimpan di repositori**; yang dipakai sistem hanya agregatnya (`server/data/pilot-2026-12.json`, dibuat dengan `node scripts/build-pilot.mjs <workbook.xlsx>`).

## Keputusan yang diambil dari piloting
| Temuan piloting | Keputusan di sistem |
|---|---|
| Skala 4 poin setuju (STS–SS) & frekuensi (Tidak Pernah–Selalu) untuk butir burnout | `items.answer_type` = AGREE4 / FREQ4; skor 0–100 = `(rata2 − 1) / 3 × 100` |
| 8 skor dimensi direkomendasikan: EH, PB, FS, PH, SC, PS, WD_Demands, WD_Resources | Subdimensi (`items.facet`) → pilar: EH+PB = SOUL, FS = FINANCIAL, PH = PHYSIC, SC+PS = SOCIAL; WDD+WDR = **Konteks Kerja** (dilaporkan terpisah, tidak masuk indeks) |
| SC_8 & FS_6_R loading rendah; X_1–X_3 cek perhatian | Tidak dimasukkan ke instrumen (tetap terlihat di dashboard piloting sebagai "tidak dipakai") |
| Kategori Azwar: Baik ≥ 3,00 · Cukup 2,00–2,99 · Perlu Perhatian < 2,00 | `cutoff_baik` 66,7 · `cutoff_penguatan` 33,3 (Cukup ≙ Perlu Penguatan, Perlu Perhatian ≙ Perlu Dukungan) |
| Skor total 1-faktor ditolak (CFI 0,63) | Indeks = rata-rata pilar dipertahankan sebagai *ringkasan profil*; KPI utama = **jumlah dimensi Perlu Perhatian** |
| Reliabilitas subdimensi α 0,78–0,90; WD dipisah (α 0,65 → 2 skor) | Analisis riset kini per subdimensi (α, r item-total, floor/ceiling sesuai jumlah poin) |

## Instrumen
| Kode | Dipakai untuk | Butir |
|---|---|---|
| **WBA-34** v1.0 FINAL | Assessment **triwulanan** (`periodic_instrument`; jendela di bulan 3, 6, 9, 12) | 34 butir model skoring piloting (EH 6 · PB 4 · FS 6 · PH 5 · SC 7 · PS 2 · WDD 2 · WDR 2) |
| **WB-MINI** v1.0 FINAL | Assessment awal saat onboarding & sukarela (`entrance_instrument`) | 12 butir loading CFA tertinggi, 3 per pilar: PH_2, PH_4, PH_1 · EH_2, EH_1, PB_2_R · SC_3, SC_2, PS_2 · FS_1, FS_5, FS_4 |

Teks PH_3 dan PS_1 terpotong di workbook dan dilengkapi — **perlu dikonfirmasi tim psikometri** (`server/catalog.js › PILOT_ITEMS`).

Instrumen piloting tidak memiliki butir krisis/red flag. Tingkat 1 HSC tetap berjalan (pilar Soul = Perlu Dukungan + persetujuan pegawai); Tingkat 2 dari jawaban baru aktif setelah HSC menetapkan butir krisis lewat versi baru instrumen.

## Dashboard Hasil Piloting (`#/ctr/pilot`, CTR)
Desain sama dengan dashboard bercerita ([13](13-dashboard-bercerita.md)):

| Kartu | Isi |
|---|---|
| Cerita dari data piloting | Narasi otomatis: indeks profil & KPI, subdimensi terkuat/terlemah, konteks kerja, unit prioritas, perbedaan kelompok signifikan (Holm), putusan psikometri |
| KPI | Responden, indeks profil, % tanpa dimensi Perlu Perhatian, % Baik di semua dimensi |
| Hasil per aspek | Kartu skor + sebaran Baik/Penguatan/Dukungan per aspek, dengan subdimensi sebagai **Rincian** di dalam kartu aspeknya; konteks kerja di baris tersendiri |
| Jumlah dimensi Perlu Perhatian | Batang % pegawai dengan 0/1/2/3+ dimensi Perlu Dukungan & belum Baik |
| Kuadran unit | Y = indeks profil, X = subdimensi pilihan (default Tuntutan kerja). Ruang: Praktik baik · Tangguh di bawah tekanan · Cari faktor lain · Prioritas intervensi |
| Rincian unit | Batang horizontal; filter tipe unit, metrik (indeks/pilar/subdimensi), kategori, urutan, jumlah, cari |
| Kelompok demografis | 8 variabel (tipe unit, jabatan, generasi, usia, masa kerja, jenis kelamin, pernikahan, tanggungan) + tabel uji beda |
| Heatmap aspek per kelompok | Pilih variabel kelompok; baris pertama "Seluruh responden", sel = skor 0–100 berwarna menurut selisih dari rata-rata (hanya kelompok n ≥ minimal) |
| Heatmap aspek per kelompok jabatan | Tetap: variabel *Level Jabatan* (Pelaksana … Senior Manager ke atas, Trainee) |
| Heatmap aspek per unit kerja | Sama, per unit (n ≥ minimal), diurutkan menurut n |
| Sebaran jawaban per butir* | Batang 100% per butir per subdimensi + tabel mean, r item-total, loading |
| Kualitas instrumen* | Reliabilitas (α, α ordinal, ω, AVE), fit CFA M0–M5, catatan butir, kesimpulan tim psikometri |

\* Hanya di halaman ini (Instrumen & Riset); tidak ditampilkan saat piloting dibuka dari Dashboard HC/RO.

Setiap kartu: PNG, CSV, Salin; seluruh dashboard: Excel. Unduhan dicatat (`PILOT_EXPORT`).

## Piloting di Dashboard HC & Laporan
- **Dashboard HC** dan **Pusat Laporan** (CTR) punya pilihan **Sumber data**: *Assessment triwulan (data dummy)* atau *Hasil piloting (data riil)*. **Dashboard RO** juga punya pilihan ini (agregat nasional piloting, tanpa analisis psikometri); Pusat Laporan versi piloting tetap khusus CTR.
- **Laporan hasil piloting** (`GET /api/monitoring/pilot-report?id=`; pratinjau, PDF & PowerPoint): ringkasan eksekutif, kondisi per aspek & rinciannya, jumlah dimensi Perlu Perhatian, kelompok demografis, unit kerja, serta putusan & rekomendasi tim psikometri. Dibuat dan diunduh tercatat di audit (`REPORT_GENERATE` / `REPORT_EXPORT`, `source: PILOT`).
- Laporan TW (data sistem) menampilkan **Rincian per aspek** dengan kolom pembanding hasil piloting terbaru (`latestSummary()`: indeks, skor aspek & rincian, n). Monitoring CTR menampilkan kartu "Dibanding hasil piloting".

Batas kategori di semua tampilan & laporan mengikuti parameter `cutoff_baik` / `cutoff_penguatan` (default 66,7 / 33,3).

## Mengunggah hasil piloting berikutnya
**Instrumen & Riset → Hasil Piloting**: pilih workbook dengan format yang sama. Workbook diolah **di peramban** (`public/js/pilot-parse.js`); yang dikirim ke server hanya agregat. Server (`server/lib/pilot.js`) memvalidasi ulang seluruh struktur, membuang kelompok/unit n < `anonymity_min_n` beserta supresi komplementer, dan menegakkan ulang ambang terbaru saat dataset dibuka.

## Catatan untuk tindak lanjut
- Nama unit pada piloting diisi bebas oleh responden (32 unit dapat ditampilkan, 421 responden di unit kecil). Assessment triwulan memakai unit dari HRIS; bila piloting diulang, gunakan pilihan unit (dropdown).
- Supresi komplementer menyembunyikan sebagian kelompok kecil (mis. Gen X, kelompok usia 41–45) — sesuai aturan anonimitas.
- Data demo (seed) dikalibrasi ke sebaran jawaban per butir piloting, sehingga dashboard triwulan mencerminkan pola nyata (mis. Tuntutan kerja ≈ 54).
