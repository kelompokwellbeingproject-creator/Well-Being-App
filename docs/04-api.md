# 04 · Daftar endpoint API

Semua endpoint di bawah `/api`, JSON, sesi via cookie HttpOnly `wb_sid`. Permintaan POST/PUT/DELETE wajib header `X-Requested-With: wellbeing-hub` (proteksi CSRF).

## Autentikasi
| Metode | Path | Keterangan |
|---|---|---|
| POST | /auth/login | `{pn, password}`; kunci 15 menit setelah 5 gagal |
| POST | /auth/logout | |
| GET | /auth/demo-accounts | Hanya prototipe (`WB_HIDE_DEMO=1` untuk mematikan) |

## Pekerja (role PEKERJA)
| Metode | Path | Keterangan |
|---|---|---|
| GET | /me | Profil, tahap karier, status consent/onboarding, periode, kelayakan assessment, jumlah notifikasi |
| POST | /onboarding/complete | Selesai welcoming |
| GET/PUT | /profile, /profile/prefs | Partisipasi; preferensi aksesibilitas |
| GET/POST | /consent/text, /consent, /consent/withdraw | BR-09 |
| POST/GET | /privacy/delete-request, /privacy/export | Hak subjek data |
| GET/POST | /mood | Check-in harian |
| GET | /assessment/status | Kelayakan, draf, instrumen |
| POST | /assessment/start | Buat/lanjut draf (`{code}`) |
| PUT | /assessment/:id/answers | Autosave |
| POST | /assessment/:id/submit | Skor + Tahap 3 → `{id, tier, referralId}` |
| GET | /results, /results/:id\|latest | Riwayat & detail |
| GET/POST | /support/:id, /support/:id/respond | Layar dukungan & jawaban "boleh dihubungi" |
| GET | /home | Ringkasan beranda + rekomendasi |
| GET/POST | /programs, /programs/:code, /programs/:code/join | Katalog |
| GET/POST | /challenges/:code, /challenges/:code/log | Challenge & leaderboard |
| GET/POST | /events, /events/:id/register\|cancel\|checkin\|feedback | Kalender |
| GET/POST | /booking/:type, /bookings, /my/bookings, /bookings/:id/cancel | Booking |
| GET | /contents, /contents/:id | Konten |
| POST | /finance/log | Catat penggunaan kalkulator |
| GET/POST | /communities, /communities/interests, /communities/:id/join\|leave, /communities/:id/messages | Komunitas & chat |
| GET/POST | /physic/fit, /gmcu, /donor, /wellness, /today, /community-feed, /communities/:id/(profile\|posts\|manage\|events\|attend\|profile-edit), /community-requests/:id/decide, /soul/*, /teman-cerita, /learning/:dim, /quiz/:code, /contents/:id/(meta\|bookmark\|progress), /talks, /sobat, /finance/hub | Program Inisiatif 2.0 — lihat `15-program-inisiatif.md` |
| GET/POST | /timeline, /posts/:id/like | Timeline |
| GET/POST | /notifications, /notifications/read-all, /notifications/:id/read | |
| GET | /stream | Server-Sent Events (notifikasi & chat real-time) |

## Dashboard agregat
| Metode | Path | Keterangan |
|---|---|---|
| GET | /analytics/overview?view=unit\|ro\|ctr&period=&groupBy=&unit= | Cakupan ditegakkan di server |
| GET | /analytics/story?view=unit\|ro\|ctr&tw=&groupBy=&unit= | Dashboard bercerita per TW (agregat; lihat docs/13) |
| POST | /analytics/export-log {card, view} | Catat unduhan kartu dashboard ke audit |
| GET | /analytics/pilots | Admin RO/CTR: daftar dataset hasil piloting |
| GET | /analytics/pilots/:id | Admin RO/CTR: dataset agregat **tanpa** butir/psikometri · audit `PILOT_VIEW` |
| POST | /analytics/pilots/:id/export-log `{card}` | Catat unduhan kartu piloting (RO) · audit `PILOT_EXPORT` |
| GET | /analytics/export.csv | Ekspor agregat (tersupresi) |

## Pihak ketiga / RHCBP
| GET | /provider/overview | Rujukan (HSC) + booking + slot |
|---|---|---|
| PUT | /provider/referrals/:id, /provider/bookings/:id | Ubah status |
| POST/DELETE | /provider/slots, /provider/slots/:id | Ketersediaan |

## Admin RO & Super Admin
| Path | Role |
|---|---|
| GET /admin/units | RO, CTR |
| GET/POST/PUT/DELETE /admin/events | RO (wilayahnya), CTR |
| GET /admin/feedback | RO, CTR |
| GET/POST/PUT /admin/programs | RO (program wilayah), CTR |
| POST /admin/broadcast | RO, CTR |
| GET /admin/broadcasts | RO (wilayah sendiri), CTR — riwayat siaran dari audit `BROADCAST` |
| GET /admin/ops/summary | RO, CTR — angka ringkas tab Program & Kegiatan |
| GET /admin/communities | RO (lihat saja), CTR — daftar komunitas + jumlah anggota/pesan/kegiatan (agregat, tanpa nama anggota) |
| POST /admin/communities · PUT /admin/communities/:id | CTR — kelola komunitas, tautan grup & sosmed (host diverifikasi per platform), aturan main, aktif/nonaktif; audit `COMMUNITY_UPDATE` |
| GET/POST/DELETE /admin/contents | CTR |
| GET/PUT /admin/instruments, PUT /admin/items/:id, POST /admin/instruments/:id/items | CTR |
| GET/PUT /admin/params, /admin/mapping | CTR |
| GET/PUT /admin/users | CTR |
| GET/POST/DELETE /admin/grants | CTR |
| GET /admin/audit, /admin/deletion-requests; POST /admin/deletion-requests/:id/process | CTR |
| GET /admin/jobs; POST /admin/jobs/run | CTR |
| GET /admin/research/summary, /admin/research/export.csv | CTR |

## Siklus monitoring (`/api/monitoring`)
| Metode | Path | Role |
|---|---|---|
| GET/POST/PUT | /cycles, /cycles/:id | GET: CTR/RO/Atasan · POST/PUT: CTR |
| GET | /board?cycle= | CTR (pipeline seluruh RO + konsolidasi nasional) |
| GET | /case?cycle=&ro= | CTR (semua), Admin RO (wilayahnya), Atasan (baca saja; UKO hanya rencana unitnya) |
| PUT | /case/:id | Kolom per peran: RO (`ro_analysis`, `ro_confirmation`, `ro_conclusion`), CTR (`ctr_review`, `ctr_validation`, `priority`, `directive`, `target`, `standard`, `evaluation`, `next_cycle`); `stage` mengikuti matriks |
| POST | /case/:id/plans | Admin RO/CTR |
| PUT/DELETE | /plans/:id | RO/CTR penuh · pimpinan UKO: status, progres, laporan, benefit unitnya |
| POST | /case/:id/notes | CTR: ARAHAN/REVIEW/CATATAN · RO: KONFIRMASI/LAPORAN/CATATAN · UKO: KLARIFIKASI/EVIDENCE/LAPORAN |
| POST | /remind | RO/CTR (wilayah), pimpinan UKO (unitnya) |
| GET | /my-plans | Pimpinan UKO |
| GET | /report-options | Admin CTR: Nasional + 36 RO/RAO; Admin RO/RAO & pimpinan RO/RAO: wilayahnya · daftar TW (TW berjalan s.d. TW assessment pertama) |
| GET | /report?ro=<RO/RAO\|NASIONAL>&tw=YYYY-Qn | Paket data agregat laporan TW + `steps` (tahapan proses & durasi) + `stamp`; audit `REPORT_GENERATE`. Pimpinan UKO/pegawai ditolak |
| GET | /report-stamp | Tanda tangan data (assessment, check-in, partisipasi, tindak lanjut, consent, parameter) untuk pembaruan laporan real-time |
| POST | /report-export `{format: PPTX\|PDF, ro: <RO/RAO>\|NASIONAL, tw}` | Cek hak akses + audit `REPORT_EXPORT` sebelum laporan diunduh/dicetak (file PowerPoint disusun di peramban dari data agregat yang sama) |

`/api/analytics/overview?view=ro&unit=<UKO>&groupBy=unit|ukotype|...` — drill-down Admin RO hingga UKO (hanya wilayahnya).


### Kalender (target audiens)
| Metode | Path | Role |
|---|---|---|
| GET | /api/admin/events | CTR: semua agenda · Admin RO: agenda wilayahnya (dapat diubah) + agenda nasional yang menjangkau wilayahnya (`editable:false`); setiap baris memuat `target_label` |
| GET | /api/admin/event-audience | Pilihan target sesuai kewenangan (jenis unit + daftar unit) |
| POST/PUT | /api/admin/events | Body `target: null \| {types:[KP,RO,RAO,KC,KCP,KK,UNIT], units:[unit_id]}`; respons POST memuat jumlah pegawai yang dijangkau |

### Program (pengaturan katalog)
| Metode | Path | Role |
|---|---|---|
| GET | /api/admin/programs | Daftar program terurut seperti tampilan pegawai + `participants` (agregat, null bila < n minimal) + `editable` |
| POST | /api/admin/programs/:id/move `{dir:-1\|1}` | Naik/turun urutan dalam aspek yang sama (CTR: semua; Admin RO: program wilayahnya) |
| PUT | /api/admin/programs/:id/feature `{featured}` | Tandai unggulan (tampil paling atas) |
| PUT | /api/admin/programs/:id `{is_active}` | Aktif/nonaktif cepat |
| POST/PUT | /api/admin/programs | Program Builder: `kind`, `status` (DRAF/TERBIT), `start_date`, `end_date`, `target` `{types, units, stages}`, `config` `{template, blocks:[{type,...}]}` — blok divalidasi di `server/lib/program-config.js` |
| GET | /api/programs/:code | Pegawai: hanya program terbit, dalam periode & sesuai target; memuat `config`, `events`, `contents`, `communities` |

### Instrumen & Riset (`/api/admin/lab`, CTR)
| Metode | Path | Keterangan |
|---|---|---|
| POST | /instruments/:id/items/import `{rows, mode: append\|upsert, dryRun}` | Impor butir dari Excel/CSV (divalidasi per baris; dry-run untuk pratinjau) |
| POST | /instruments/:id/version `{version, name}` | Salin instrumen menjadi versi baru (DRAFT) |
| GET | /codebook.csv?instrument= | Kamus data riset |
| GET | /overview | Ringkasan kerja Instrumen & Riset: kondisi instrumen, daftar tindak lanjut, aktivitas terbaru (agregat) |
| GET | /pilots | `{minN, schema, datasets}` daftar dataset hasil piloting |
| GET | /pilots/:id | Dataset agregat (ambang anonimitas terkini ditegakkan ulang) · audit `PILOT_VIEW` |
| POST | /pilots | Simpan dataset agregat `BRIVANA-PILOT v1` hasil olahan peramban; server memvalidasi ulang & membuang kelompok/unit n < minimal + supresi komplementer · audit `PILOT_UPLOAD` |
| POST | /pilots/:id/export-log `{card}` | Catat unduhan kartu dashboard piloting · audit `PILOT_EXPORT` |
| DELETE | /pilots/:id | Hapus dataset · audit `PILOT_DELETE` |
| GET/POST/PUT/DELETE | /surveys, /surveys/:id | Kelola survei (pertanyaan terkunci setelah ada jawaban) |
| GET | /surveys/:id/results | Hasil agregat (supresi < n minimal) |
| GET | /api/admin/params, /api/admin/params/meta | Parameter + penjelasan, nilai bawaan, rentang |
| GET | /api/admin/research/summary?instrument=&period=&target= | + kesiapan instrumen, cakupan sampel, floor/ceiling, kandidat revisi |

### Pegawai
| Metode | Path | Keterangan |
|---|---|---|
| GET | /api/my-report | Laporan wellbeing pribadi: 4 aspek + rincian aspek (subdimensi WBA-34/WB-MINI) & konteks kerja, masing-masing dengan makna & satu langkah (`server/data/facet-advice.js`), saran psikologis & kebiasaan, program & kegiatan, rencana 30 hari, kontak dukungan (audit `SELF_REPORT_VIEW`) |
| GET | /api/surveys, /api/surveys/:id | Survei terbit sesuai target |
| POST | /api/surveys/:id/respond | Satu kali jawab |
