# 15 — Program Inisiatif 2.0 (4 aspek well-being)

Sumber acuan: *Kertas Kerja Program Inisiatif 2.0*. Seluruh program dummy pada aspek terkait diganti/dilengkapi dengan program di dokumen tersebut. Semua program tetap terbuka; personalisasi (tahap karier, hasil assessment, hasil Soul Profile) hanya mengurutkan dan menandai "Untukmu".

## Peta fitur

| Aspek | Program | Rute pegawai | Catatan |
|---|---|---|---|
| Physic | FIT Journey (Employee Life Stage) — FIT START / BUILD / SUSTAIN / THRIVE, 16 program + fondasi | `#/fit` | Tahap ditentukan dari masa kerja (`lifeStage`), tahap pegawai ditandai "Tahapmu" |
| Physic | GMCU & mini MCU | `#/gmcu` | Hanya temuan NORMAL/RINGAN; temuan berat tidak ditampilkan; saran per tahap; konsultasi BRIMedika |
| Physic | Donor Darah | `#/donor` | Slot per jam + kuota, pindah jam, pengingat H-1, pop-up hari-H |
| Physic | Wellness Day | `#/wellness-day` | Booth/sub-kegiatan, pendaftaran dibuka H-3, kupon barcode (Code 39), pengingat H-1, pop-up hari-H |
| Physic & Social | BRILiaN Community (29 komunitas) | `#/community`, `#/community/:id` | Explore logo, timeline (Semua / Sparing·Penampilan / Latihan / Postingan), My Community FAB, profil, pendaftaran → persetujuan Humas |
| Soul | Soul Profile | `#/soul-profile` | Skrining stres eksternal (6), internal (6), kecemasan (7, pola GAD-7), suasana hati (9, pola PHQ-9) — laporan pribadi, riwayat, skrining ulang tiap 30 hari |
| Soul | Soul Library | `#/learning/SOUL` | 7 topik · video/modul · kuis · bookmark · riwayat · waktu baca |
| Soul | Soul Journey | `#/soul-journey` | Napas 4-7-8, mindfulness, jurnal syukur, refleksi, relaksasi otot; challenge 7 & 14 hari; refleksi terenkripsi & pribadi |
| Soul | Teman Cerita | `#/teman-cerita` | Direktori psikolog, kanal online/in-house, booking (layanan HSC yang ada), info darurat terpisah, SLA |
| Social | BRILiaN Talks Center | `#/talks` | Agenda + daftar, check-in kode, on-demand (posisi tersimpan), challenge 2 minggu, kuis |
| Social | Si SoBat BRILiaN | `#/sobat` | Poin, badge Bronze/Silver/Gold, target harian, papan peringkat Nasional/RO/Unit, riwayat |
| Financial | Happy Financial Hub | `#/finance` | 6 kalkulator utama (Budget, Dana Darurat, Investasi, Utang, Pendidikan, Pensiun) + kalkulator lain |
| Financial | Financial Learning | `#/learning/FINANCIAL` | 4 journey (Foundation/Growth/Stability/Preparation) + kuis 10 soal, ditandai sesuai tahap karier |
| Financial | BRIght Future | `#/booking/CFP` | Konsultasi CFP/RFP (sukarela, tidak untuk menjual produk) |
| Admin | Program & Kegiatan → tab Talks & SoBat / Komunitas | `#/ops?tab=inisiatif`, `#/ops?tab=komunitas` | Talks (agenda, kode check-in, agregat), Si SoBat (nilai, koreksi, pemenang); pengurus komunitas di tab Komunitas. Rute lama `#/ctr/initiatives` dialihkan. |

Pintu masuk: kartu **Program unggulan** di tab Ringkasan tiap halaman aspek (sidebar cukup satu tautan per aspek) dan kelompok aspek di lembar **Semua fitur**.

## Alur pendaftaran komunitas

```mermaid
sequenceDiagram
  participant P as Pegawai
  participant A as BRIVANA
  participant H as Humas komunitas
  P->>A: Gabung (nama/PN/unit otomatis, WA, pengalaman, alasan, setuju aturan)
  A-->>P: Status "Menunggu persetujuan" + tombol WhatsApp ke Humas
  A->>H: Notifikasi pendaftar baru
  Note over A,H: > 7 hari belum diproses → pengingat ke Humas (community_approval_days)
  alt Disetujui
    H->>A: Setujui
    A-->>P: Notifikasi + timeline, chat, grup terbuka (+20 poin, maks. 3 komunitas/tahun)
  else Ditolak
    H->>A: Tolak + alasan (wajib)
    A-->>P: Notifikasi alasan; daftar ulang setelah 30 hari (community_reapply_days)
  end
```

Peran: non-anggota (lihat profil, kegiatan, aturan), anggota (timeline, posting, chat, ikut kegiatan, lapor posting), Humas (proses pendaftaran, check-in kehadiran, sembunyikan posting), pengurus lain (buat kegiatan, ubah profil & Wall of Fame), admin divisi = Super Admin CTR (tetapkan pengurus/Humas via PN). Keluar komunitas → logo kembali ke Explore, poin tetap. Riwayat keputusan (`decided_by`) tetap tersimpan saat Humas berganti.

## Donor & Wellness Day

```mermaid
flowchart LR
  D1[Pilih jadwal donor] --> D2[Pilih jam & lihat sisa kuota] --> D3[Pengingat H-1] --> D4[Pop-up hari-H] --> D5[Donor]
  W1[Pendaftaran dibuka H-3] --> W2[Daftar online] --> W3[Kupon barcode] --> W4[Pengingat H-1 + pop-up hari-H] --> W5[Pindai di setiap booth]
```

## Si SoBat BRILiaN

| Aktivitas | Poin (parameter) | Batas |
|---|---|---|
| Hadir Talks (check-in kode) | 30 `pts_talks_attend` | sekali per agenda |
| Tonton rekaman ≥ 80% | 10 `pts_talks_watch` | sekali per video, maks. 3 video/hari |
| Challenge Talks | 20 `pts_talks_challenge` | berlaku 14 hari setelah sesi |
| Kuis Talks | skor × 20 `pts_talks_quiz_max` | hanya percobaan pertama |
| Gabung komunitas | 20 `pts_comm_join` | sekali per komunitas, maks. 3/tahun |
| Hadir kegiatan komunitas | 30 `pts_comm_attend` | dicatat Humas |
| Sparing / turnamen / penampilan / lomba | 40 `pts_comm_compete` | dicatat Humas |
| Posting komunitas | 5 `pts_comm_post` | 1 per hari; batal bila posting dihapus/disembunyikan |

Aturan: satu aktivitas = satu kali poin (`UNIQUE(user_id, activity, ref)`), batas harian = target harian (30), reset harian 00.00 WIB, reset tahunan 1 Januari, badge 150/500/1200, pemenang tahunan nasional + per RO, poin tetap saat cuti, perubahan nilai berlaku ke depan. Pegawai dapat menyamarkan nama di papan peringkat.

## Privasi & keamanan (CLAUDE.md)

- Hasil Soul Profile & MCU hanya untuk pemiliknya (rute lain → 404); jawaban skrining dienkripsi, refleksi self-care dienkripsi.
- Skrining dengan indikasi krisis menampilkan kontak darurat; **tidak** ada notifikasi otomatis ke HSC (aturan 3: perlu persetujuan pegawai).
- Admin hanya melihat agregat (rerata kuis tampil bila n ≥ `anonymity_min_n`); kode check-in hanya untuk Super Admin.
- Akun fungsional tidak memiliki fitur pribadi (403) dan tidak dapat menjadi pengurus komunitas.
- Tautan WhatsApp dibuat lewat `safeLink()` (`https://wa.me/62…`) dan dirender dengan `safeHref()`.
- Uji: `test/security.test.js` blok `[INISIATIF]`.

## Data baru

Tabel: `community_requests`, `community_posts`, `community_post_reports`, `event_slots`, `mcu_results`, `soul_screenings`, `selfcare_logs`, `selfcare_challenges`, `content_bookmarks`, `content_progress`, `quiz_attempts`, `talks_challenge_done`, `sobat_points`, `sobat_winners`. Kolom: `programs.life_stage`; `communities.requires_approval/structure/wall`; `events.kind/meta/checkin_code`; `event_regs.slot_id/coupon`; `contents.topic/module_code/points`.

## Variasi terhadap kertas kerja (perlu konfirmasi)

1. Semua 29 komunitas memakai persetujuan Humas; komunitas dummy lama dipetakan ulang.
2. "Admin divisi" = Super Admin CTR; Humas tidak dapat memproses pendaftarannya sendiri.
3. Poin gabung komunitas dibatasi 3 komunitas/tahun; batas harian = target harian, zona WIB.
4. Kehadiran Talks via kode (belum pemindai QR kamera); poin tonton memakai pemutar tersimulasi.
5. "H-3" Wellness Day = dibuka pukul 00.00 tiga hari sebelum acara.
6. Butir Soul Profile adalah draf (pola GAD-7/PHQ-9) — wajib divalidasi psikolog.
7. E-Sport, Bikers, Financial Management Club diklasifikasikan Social.
8. Bank soal kuis di katalog server (unggah kuis oleh admin belum dibuat); direktori psikolog masih dummy.
