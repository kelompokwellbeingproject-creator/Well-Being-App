# 02 · Aturan bisnis → implementasi

Kode BR sesuai kertas kerja. Semua **[parameter]** ada di tabel `settings` dan dapat diubah di **Parameter & Aturan** (Super Admin).

## Rumus skoring & kategori
Instrumen ditetapkan dari hasil piloting Desember 2026 (n = 915) — lihat [14-hasil-piloting.md](14-hasil-piloting.md).
1. Skala per butir (`items.answer_type`): **AGREE4** (Sangat Tidak Setuju–Sangat Setuju), **FREQ4** (Tidak Pernah–Selalu, butir kelelahan kerja), atau LIKERT5. Butir *reverse*: nilai' = (poin + 1) − nilai.
2. Skor **subdimensi** (`items.facet`: EH, PB, FS, PH, SC, PS, WDD, WDR) = rata-rata butir → 0–100: `(rata2 − 1) / (poin − 1) × 100`. Butir tanpa subdimensi dihitung langsung ke pilar.
3. Skor **pilar** (PHYSIC/SOUL/SOCIAL/FINANCIAL) = rata-rata subdimensinya, bobot setara. Subdimensi **Konteks Kerja** (WDD Tuntutan kerja terkelola, WDR Sumber daya kerja) disimpan di `facet_scores`, dilaporkan terpisah, **tidak** masuk pilar/indeks.
4. Kategori: **Baik** ≥ `cutoff_baik` (66,7 ≙ rata-rata 3,00 skala 1–4); **Perlu Penguatan** ≥ `cutoff_penguatan` (33,3 ≙ 2,00); selain itu **Perlu Dukungan**.
5. Indeks wellbeing = rata-rata 4 pilar — dipakai sebagai **ringkasan profil**. CFA piloting menolak skor total tunggal (CFI 1-faktor 0,63), sehingga KPI utama dashboard piloting adalah **jumlah dimensi Perlu Perhatian** per pegawai.
6. Red flag: butir dengan `red_flag_threshold` terjawab ≥ ambang (nilai mentah). Instrumen piloting **tidak memiliki butir krisis**, sehingga WBA-34 & WB-MINI saat ini tidak memicu Tingkat 2 dari jawaban — HSC perlu menetapkan butir krisis (ditambahkan lewat versi baru instrumen). Tingkat 1 tetap dari pilar Soul = Perlu Dukungan.
Implementasi: `server/lib/rules.js › scoreAnswers()`.

| BR | Implementasi | Lokasi |
|---|---|---|
| BR-01 Halaman hasil | Skor per dimensi, teks suportif, tombol "Lihat program untukmu"; hanya pemilik | `routes/employee.js /results/:id`, `pages/assess.js result` |
| BR-02 Riwayat | Riwayat + perbandingan naik/tetap/turun (selisih ≥ `trend_delta`) | `rules.compareScores` |
| BR-03 Prinsip rekomendasi | Hanya urutan; menu Jelajahi menampilkan semua program | `rules.recommend`, `pages/employee.js explore` |
| BR-04 Pemetaan | Tabel `recommendation_map` (dapat diedit) | `catalog.js REC_MAP` |
| BR-05 Financial per masa kerja | Early ≤ 4 th masa kerja; Pre-retirement bila usia ≥ 56 − 5; selain itu Mid. `CALC`/`EDU-FIN` di-resolve sesuai tahap; kalkulator tahapnya tampil teratas | `rules.careerStage` |
| BR-06 Prioritas | Maks `max_recommendations`, round-robin mulai dimensi terendah, skip program non-berulang yang sudah diikuti, semua Baik → challenge & event berjalan | `rules.recommend` |
| BR-07 Kapan Tahap 3 | Soul = Perlu Dukungan → Tingkat 1; red flag → Tingkat 2 | `rules.riskTier` |
| BR-08 Alur | T1: layar dukungan + "Bolehkah konselor HSC menghubungi Anda?" → ya: HSC (beban terendah) diberi tahu, SLA `hsc_contact_workdays` hari kerja; tidak: tak ada yang diberi tahu, 1 pengingat setelah `tier1_reminder_days`. T2: kontak darurat 24 jam + HSC diberi tahu (SLA `hsc_urgent_hours`) hanya jika `allow_tier2` di consent | `wellbeing.openReferral/respondTier1`, `jobs.tier1Reminders/referralSla` |
| BR-09 Consent | 5 poin wajib + persetujuan khusus Tingkat 2 (opsional), versi tersimpan, dapat ditarik | `routes/employee.js /consent` |
| BR-10 Tidak menerima data individu | Atasan/CTR/RHCBP hanya lewat `analytics.js`; notifikasi rujukan hanya ke HSC | diuji di `test/api.test.js` |
| BR-11 Hak akses data | Tabel `access_grants`: CTR memberi izin RHCBP (berbatas waktu) untuk rincian demografis RO | `routes/admin.js /grants` |
| BR-12 Partisipasi | Tabel `participations` (challenge, check-in, MCU, Talks, kalkulator, konten, booking, komunitas) | `logPart()` |
| BR-13 Nudge | ≥ `nudge_days` tanpa ikut program rekomendasi → 1 pengingat program teringan (`effort`); maks `nudge_max_per_month`/bulan | `jobs.nudges`, `notify.canRemind` |
| BR-14 Umpan balik | 1–2 pertanyaan opsional setelah check-in; rekap anonim untuk topik Talks (REFLECT) | `/events/:id/feedback`, `/admin/feedback` |
| BR-15 Periode | Assessment **triwulanan**: jendela di bulan terakhir tiap TW (`period_months` = 3,6,9,12 → `YYYY-MAR/JUN/SEP/DES`), instrumen `periodic_instrument` = WBA-34. Assessment awal & sukarela memakai `entrance_instrument` = WB-MINI (12 butir). Periode berlaku dari bulan jendela sampai jendela berikutnya; rekomendasi memakai hasil terakhir dengan penanda "hasil periode lalu" | `rules.periodOf` |
| BR-16 Perubahan rekomendasi | Otomatis dari hasil terbaru; apresiasi dimensi naik; turun ke Perlu Dukungan → Tahap 3 | `home`, `result` |
| BR-17 Perubahan jawaban | Draf autosave, kedaluwarsa `draft_retention_days`; setelah kirim terkunci (HTTP 409) | `ownDraft()` |
| BR-18 Isi ulang sukarela | ≥ `voluntary_retake_days` sejak pengisian terakhir; dashboard memakai hasil terakhir per periode | `wellbeing.eligibility`, `analytics.latestPerPeriod` |
| BR-19 Pulse check | Maks 1×/hari, tidak mengubah kategori; tren mood agregat mingguan (n ≥ 5) | `maybeMood()`, `analytics.moodWeekly` |

## Anonimitas
- Kelompok n < `anonymity_min_n` (5) disembunyikan; **supresi komplementer**: bila hanya satu saudara tersembunyi, atau sisa (total − yang tampil) masih di bawah n minimal, saudara terkecil ikut disembunyikan agar tak bisa dihitung dari total.
- Mood mingguan disembunyikan bila < 5 pegawai check-in.

## Notifikasi per role (job `server/lib/jobs.js`, tiap 15 menit + manual)
| Job | Penerima |
|---|---|
| Pengingat H-1 kegiatan (didaftarkan atau komunitas yang diikuti) | Pekerja |
| Ulang tahun "Tetap sehat selalu ya!" | Pekerja |
| Pengingat periode assessment (sekali per periode) | Pekerja yang sudah consent & belum mengisi |
| Nudge BR-13, pengingat dukungan T1 | Pekerja (dibatasi 2/bulan) |
| Rujukan baru & SLA terlewat | Konselor HSC yang ditugaskan |
| Alert intervensi unit (% Perlu Dukungan ≥ `critical_pct` pada satu aspek, n ≥ 5) | Atasan unit tsb, Admin RO wilayahnya, Super Admin |
| Booking/kegiatan baru/siaran | Sesuai target |

## Ringkasan parameter
Lihat UI Parameter & Aturan atau `server/lib/params.js` (nilai default: cut-off 70/50, maks rekomendasi 5, SLA HSC 3 hari kerja / 24 jam, pengingat penolakan 7 hari, nudge 14 hari & 2/bulan, draf 7 hari, retake 30 hari, n minimal 5, ambang kritis 30%, early ≤ 4 th, pensiun 56, pra-pensiun 5 th, pegawai baru 90 hari, sesi idle 30 menit, retensi 5 th).

## Siklus monitoring wellbeing (matriks kewenangan)
**Prinsip UX:** matriks berjalan di belakang layar. Pengguna tidak melihat istilah tahapan; setiap peran hanya melihat satu *tugas sekarang* dengan bahasa sehari-hari:
- **Admin RO — "Monitoring wilayah":** (1) *Kirim ringkasan kondisi wilayah ke Pusat* (draf otomatis dari data; tahap 1–2 → 3), (2) menunggu tinjauan, (3) *Jalankan tindak lanjut* + *Kirim laporan hasil ke Pusat* (4 → 5). Unit yang perlu perhatian tampil dengan tombol "Buat tindak lanjut" (ide program tinggal dipilih); rincian semua UKO tersembunyi di "Lihat rincian semua unit".
- **CTR — "Monitoring wilayah":** antrean "wilayah menunggu tindakan Anda" → *Tinjau* (Setujui & kirim arahan / Minta perbaikan, tandai perhatian khusus; 3 → 4 atau kembali ke 2) dan *Evaluasi* (5 → selesai).
- **Pimpinan UKO — "Tugas unit":** geser progres lalu Kirim; laporan singkat opsional; kirim info ke wilayah.

Implementasi: `server/lib/monitoring.js`, `server/routes/monitoring.js`, halaman `public/js/pages/monitoring.js`.

| Tahap | CTR (orchestrator) | RO/RAO (koordinator regional) | UKO (KC/KCP/Kantor Kas/BRI Unit) |
|---|---|---|---|
| 1. Persiapan & pengumpulan data | Menetapkan siklus, jadwal & rencana monitoring TW | Memantau partisipasi per UKO, kirim pengingat (tanpa identitas) | Dukungan survei; pimpinan dapat mengingatkan unitnya |
| 2. Analisis & identifikasi | Konsolidasi seluruh RO (papan pipeline + tabel) | Analisis kondisi per UKO + isu otomatis; kirim analisis ke CTR (→ tahap 3) | Klarifikasi data & kondisi lokal |
| 3. Validasi & prioritas | Review, validasi, tetapkan RO "perhatian khusus"; validasi → tahap 4 | Konfirmasi kondisi regional | Input konteks & evidence |
| 4. Tindak lanjut | Arahan intervensi, target, standar | Rekomendasi ide program → action plan per UKO | Implementasi & update progres |
| 5. Monitoring & evaluasi | Evaluasi efektivitas, rekomendasi, next cycle; tutup siklus | Monitoring progres, kesimpulan, kirim laporan ke CTR (→ tahap 5) | Laporan pelaksanaan & benefit |

**Isu otomatis:** % Perlu Dukungan ≥ `critical_pct` (prioritas tinggi bila ≥ ambang+15), rata-rata aspek turun ≥ `trend_delta`, partisipasi < 60% (tinggi < 40%).
**Anonimitas:** unit dengan pegawai < n minimal disembunyikan; responden < n minimal disupresi; supresi komplementer per kelompok saudara — konsisten dengan dashboard (diuji). Jumlah penerima pengingat tidak ditampilkan untuk unit kecil. Catatan koordinasi tidak boleh memuat nama/kondisi individu.
**Laporan & kesimpulan:** halaman cetak (A4, simpan PDF) per RO dan nasional; kesimpulan naratif otomatis + kesimpulan RO + evaluasi CTR.
**Laporan per triwulan (TW):** TW I = Jan–Mar … TW IV = Okt–Des. Untuk setiap TW: periode assessment = periode yang berlaku pada akhir TW (atau hari ini bila TW berjalan; contoh TW III 2026 → Mei 2026, TW IV 2026 → Oktober 2026); aktivitas TW = partisipasi program & check-in suasana hati dalam rentang TW (agregat, disupresi bila < n minimal); siklus monitoring = siklus yang beririsan dengan TW (bila tidak ada, bagian tindak lanjut diberi keterangan). Admin RO/RAO hanya wilayahnya; CTR setiap RO/RAO + konsolidasi nasional. Setiap generate tercatat `REPORT_GENERATE`, setiap unduhan `REPORT_EXPORT`. Laporan diperbarui otomatis bila tanda tangan data berubah.


## Kalender wellbeing & target audiens
- **Super Admin (CTR)** mengelola kalender nasional dan dapat memilih target audiens: seluruh pegawai BRI, **jenis unit kerja** (Kantor Pusat, Kantor RO, RAO, KC, KCP, Kantor Kas, BRI Unit — mis. hanya BRI Unit se-Indonesia), atau **unit kerja tertentu** hingga level BRI Unit.
- **Admin RO/RAO** membuat agenda untuk wilayahnya dengan target seluruh pegawai wilayah, jenis unit di wilayahnya, atau unit tertentu (KC/KCP/Kantor Kas/BRI Unit) di bawahnya. Server menolak target di luar wilayah. Agenda nasional dari CTR yang menjangkau wilayahnya ikut tampil (lihat saja).
- Memilih sebuah unit otomatis mencakup unit di bawahnya (KC → KCP, Kantor Kas, BRI Unit). Pegawai hanya melihat & dapat mendaftar agenda yang ditujukan ke unit kerjanya; notifikasi pengumuman hanya dikirim ke pegawai target.
- Implementasi: `rules.audienceMatch`, `server/lib/audience.js`, kolom `events.target` (JSON `{types, units}`).
