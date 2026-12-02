# 10 · Daftar akun demo per role

Password semua akun: **Wellbeing@2026**. Data dummy bersifat deterministik: nomor di bawah sama di versi server (setelah `npm run seed`) dan di versi HTML/GitHub Pages (setelah *DEMO · Reset data*).

**Pemisahan akun.** Peran **Super Admin (CTR)** dan **Admin RO/RAO** hanya dipegang **akun fungsional** — akun tanpa nama orang, tanpa data kepegawaian, dan tanpa fitur wellbeing pribadi (tidak ikut populasi, tidak bisa mengisi assessment/check-in). Login memakai **ID akun fungsional 8 digit** pada kolom yang sama dengan PN. Akun pribadi pegawai (mis. RHCBP Rizal, Group Head CTR Dewi) tetap dipakai untuk wellbeing pribadinya dan **tidak** memegang peran admin; server menolak pemberian peran admin ke akun pribadi.

Pola ID akun fungsional: `80000001` = Admin CTR · `810000NN` = Admin RO · `820000NN` = Admin RAO, dengan `NN` = nomor wilayah (01 Medan … 06 Jakarta 1 … 18 Jayapura).

## Akun utama untuk uji coba

| PN / ID | Nama | Role | Unit / cakupan | Untuk mencoba |
|---|---|---|---|---|
| 80000001 | Admin CTR | **Akun fungsional** — Super Admin (CTR) | Seluruh BRI | Monitoring wilayah (Pusat), **Laporan TW** nasional & setiap RO/RAO, Dashboard HC, riset, instrumen, parameter, pengguna, audit |
| 81000006 | Admin RO Jakarta 1 | **Akun fungsional** — Admin RO | Regional Office Jakarta 1 | Monitoring wilayah, **Laporan TW** wilayah, dashboard hingga UKO, kalender, program, siaran, sesi RHCBP |
| 82000006 | Admin RAO Jakarta 1 | **Akun fungsional** — Admin RAO | Regional Audit Office Jakarta 1 | Monitoring & Laporan TW RAO |
| 12345678 | Rina Anggraini | Pekerja | Desk Digital Channel (Kantor Pusat) | Beranda, hasil & rincian per pilar, program, booking, komunitas, kalender |
| 23456789 | Bima Pratama | Pekerja baru (BFLP) | KC Jakarta Kelapa Gading | Welcoming, mood tracker, consent, mini assessment |
| 90000001 | Dewi Kartikasari | Atasan — Group Head CTR (akun pribadi) | Culture Transformation Group | Wellbeing pribadi + Wellbeing Unit group |
| 90000002 | Rizal Ramadhan | Pekerja — RHCBP (akun pribadi) | Regional Office Jakarta 1 | Wellbeing pribadi (tugas admin memakai 81000006) |
| 90000003 | Hendra Wijaya | Atasan — Group Head | Digital Retail Banking Group | Wellbeing Unit (agregat group & desk) |
| 90000004 | Sri Handayani | Atasan — RCEO | Regional Office Jakarta 1 | Wellbeing Unit wilayah, **Laporan TW wilayah** (lihat saja) |
| 90000009 | Agus Setiawan | Atasan — Pimpinan KC (UKO) | KC Jakarta Kelapa Gading + KCP/Kantor Kas/BRI Unit | Wellbeing Unit KC, Tugas unit |
| 90000011 | Gilang Tanjung | Atasan — Kepala RAO | Regional Audit Office Jakarta 1 | Wellbeing Unit RAO, Laporan TW RAO |
| 90000005 | Laras Puspitasari, M.Psi., Psikolog | Pihak ketiga — Konselor HSC | Teman Cerita | Rujukan risiko tinggi, jadwal & slot |
| 90000008 | Bagas Aditya, M.Psi., Psikolog | Pihak ketiga — Konselor HSC | Teman Cerita | Rujukan (konselor kedua) |
| 90000006 | Yudha Prasetyo, CFP® | Pihak ketiga — CFP | Konsultasi keuangan | Klien & jadwal |
| 90000007 | dr. Andini Maharani | Pihak ketiga — Dokter BRIMEDIKA | Konsultasi kesehatan | Klien & jadwal |

## Akun fungsional Admin (37)

| ID akun | Nama akun | Peran | Cakupan |
|---|---|---|---|
| 80000001 | Admin CTR | Super Admin (CTR) | Seluruh BRI (Kantor Pusat) |
| 81000001 | Admin RO Medan | Admin RO | Regional Office Medan |
| 81000002 | Admin RO Pekanbaru | Admin RO | Regional Office Pekanbaru |
| 81000003 | Admin RO Padang | Admin RO | Regional Office Padang |
| 81000004 | Admin RO Palembang | Admin RO | Regional Office Palembang |
| 81000005 | Admin RO Bandar Lampung | Admin RO | Regional Office Bandar Lampung |
| 81000006 | Admin RO Jakarta 1 | Admin RO | Regional Office Jakarta 1 |
| 81000007 | Admin RO Jakarta 2 | Admin RO | Regional Office Jakarta 2 |
| 81000008 | Admin RO Jakarta 3 | Admin RO | Regional Office Jakarta 3 |
| 81000009 | Admin RO Bandung | Admin RO | Regional Office Bandung |
| 81000010 | Admin RO Semarang | Admin RO | Regional Office Semarang |
| 81000011 | Admin RO Yogyakarta | Admin RO | Regional Office Yogyakarta |
| 81000012 | Admin RO Surabaya | Admin RO | Regional Office Surabaya |
| 81000013 | Admin RO Malang | Admin RO | Regional Office Malang |
| 81000014 | Admin RO Banjarmasin | Admin RO | Regional Office Banjarmasin |
| 81000015 | Admin RO Makassar | Admin RO | Regional Office Makassar |
| 81000016 | Admin RO Manado | Admin RO | Regional Office Manado |
| 81000017 | Admin RO Denpasar | Admin RO | Regional Office Denpasar |
| 81000018 | Admin RO Jayapura | Admin RO | Regional Office Jayapura |
| 82000001 | Admin RAO Medan | Admin RAO | Regional Audit Office Medan |
| 82000002 | Admin RAO Pekanbaru | Admin RAO | Regional Audit Office Pekanbaru |
| 82000003 | Admin RAO Padang | Admin RAO | Regional Audit Office Padang |
| 82000004 | Admin RAO Palembang | Admin RAO | Regional Audit Office Palembang |
| 82000005 | Admin RAO Bandar Lampung | Admin RAO | Regional Audit Office Bandar Lampung |
| 82000006 | Admin RAO Jakarta 1 | Admin RAO | Regional Audit Office Jakarta 1 |
| 82000007 | Admin RAO Jakarta 2 | Admin RAO | Regional Audit Office Jakarta 2 |
| 82000008 | Admin RAO Jakarta 3 | Admin RAO | Regional Audit Office Jakarta 3 |
| 82000009 | Admin RAO Bandung | Admin RAO | Regional Audit Office Bandung |
| 82000010 | Admin RAO Semarang | Admin RAO | Regional Audit Office Semarang |
| 82000011 | Admin RAO Yogyakarta | Admin RAO | Regional Audit Office Yogyakarta |
| 82000012 | Admin RAO Surabaya | Admin RAO | Regional Audit Office Surabaya |
| 82000013 | Admin RAO Malang | Admin RAO | Regional Audit Office Malang |
| 82000014 | Admin RAO Banjarmasin | Admin RAO | Regional Audit Office Banjarmasin |
| 82000015 | Admin RAO Makassar | Admin RAO | Regional Audit Office Makassar |
| 82000016 | Admin RAO Manado | Admin RAO | Regional Audit Office Manado |
| 82000017 | Admin RAO Denpasar | Admin RAO | Regional Audit Office Denpasar |
| 82000018 | Admin RAO Jayapura | Admin RAO | Regional Audit Office Jayapura |

Catatan: pegawai RHCBP/Koordinator HC RAO di setiap wilayah tetap ada sebagai **akun pribadi** (tanpa peran admin).

## Atasan — Regional CEO (RO) (18)

| PN | Nama | Jabatan | Unit dipimpin / wilayah |
|---|---|---|---|
| 10002182 | Bunga Hidayat | Regional CEO Bandar Lampung | Regional Office Bandar Lampung |
| 10003375 | Andi Rahmawati | Regional CEO Bandung | Regional Office Bandung |
| 10004865 | Sari Utomo | Regional CEO Banjarmasin | Regional Office Banjarmasin |
| 10005767 | Andi Wardani | Regional CEO Denpasar | Regional Office Denpasar |
| 90000004 | Sri Handayani | Regional CEO Jakarta 1 | Regional Office Jakarta 1 |
| 10002785 | Bunga Halim | Regional CEO Jakarta 2 | Regional Office Jakarta 2 |
| 10003114 | Anisa Halim | Regional CEO Jakarta 3 | Regional Office Jakarta 3 |
| 10006032 | Citra Wijaya | Regional CEO Jayapura | Regional Office Jayapura |
| 10005182 | Olivia Setiawan | Regional CEO Makassar | Regional Office Makassar |
| 10004553 | Mega Hakim | Regional CEO Malang | Regional Office Malang |
| 10005499 | Bunga Daulay | Regional CEO Manado | Regional Office Manado |
| 10001058 | Indah Wibowo | Regional CEO Medan | Regional Office Medan |
| 10001569 | Indah Gunawan | Regional CEO Padang | Regional Office Padang |
| 10001862 | Raka Permana | Regional CEO Palembang | Regional Office Palembang |
| 10001319 | Hana Nasution | Regional CEO Pekanbaru | Regional Office Pekanbaru |
| 10003689 | Sari Wardani | Regional CEO Semarang | Regional Office Semarang |
| 10004277 | Hafiz Sembiring | Regional CEO Surabaya | Regional Office Surabaya |
| 10003977 | Yuni Nasution | Regional CEO Yogyakarta | Regional Office Yogyakarta |

## Atasan — Kepala RAO (18)

| PN | Nama | Jabatan | Unit dipimpin / wilayah |
|---|---|---|---|
| 10000647 | Satria Pratama | Kepala Regional Audit Office Bandar Lampung | Regional Audit Office Bandar Lampung |
| 10000755 | Indah Purba | Kepala Regional Audit Office Bandung | Regional Audit Office Bandung |
| 10000907 | Nurul Santoso | Kepala Regional Audit Office Banjarmasin | Regional Audit Office Banjarmasin |
| 10001002 | Laras Hidayat | Kepala Regional Audit Office Denpasar | Regional Audit Office Denpasar |
| 90000011 | Gilang Tanjung | Kepala Regional Audit Office Jakarta 1 | Regional Audit Office Jakarta 1 |
| 10000694 | Mahesa Hakim | Kepala Regional Audit Office Jakarta 2 | Regional Audit Office Jakarta 2 |
| 10000727 | Ayu Susanti | Kepala Regional Audit Office Jakarta 3 | Regional Audit Office Jakarta 3 |
| 10001023 | Maya Saputra | Kepala Regional Audit Office Jayapura | Regional Audit Office Jayapura |
| 10000945 | Mega Hidayat | Kepala Regional Audit Office Makassar | Regional Audit Office Makassar |
| 10000867 | Rani Pratama | Kepala Regional Audit Office Malang | Regional Audit Office Malang |
| 10000967 | Satria Tanjung | Kepala Regional Audit Office Manado | Regional Audit Office Manado |
| 10000515 | Vina Harahap | Kepala Regional Audit Office Medan | Regional Audit Office Medan |
| 10000573 | Andi Anggraini | Kepala Regional Audit Office Padang | Regional Audit Office Padang |
| 10000608 | Gita Simanjuntak | Kepala Regional Audit Office Palembang | Regional Audit Office Palembang |
| 10000538 | Nanda Tanjung | Kepala Regional Audit Office Pekanbaru | Regional Audit Office Pekanbaru |
| 10000772 | Rizky Nasution | Kepala Regional Audit Office Semarang | Regional Audit Office Semarang |
| 10000838 | Dewi Nugroho | Kepala Regional Audit Office Surabaya | Regional Audit Office Surabaya |
| 10000810 | Eka Santoso | Kepala Regional Audit Office Yogyakarta | Regional Audit Office Yogyakarta |

## Atasan — Pimpinan KC (UKO) (36)

| PN | Nama | Jabatan | Unit dipimpin / wilayah |
|---|---|---|---|
| 10006205 | Andi Saputra | Pimpinan Cabang | KC Abepura |
| 10003403 | Eka Wardani | Pimpinan Cabang | KC Bandung Asia Afrika |
| 10003544 | Taufik Tanjung | Pimpinan Cabang | KC Bandung Dago |
| 10004894 | Fitri Kurniawan | Pimpinan Cabang | KC Banjarmasin Ahmad Yani |
| 10005034 | Oki Nugroho | Pimpinan Cabang | KC Banjarmasin Samudera |
| 10005788 | Utami Harahap | Pimpinan Cabang | KC Denpasar Gajah Mada |
| 10004426 | Tiara Kurniawan | Pimpinan Cabang | KC Gresik |
| 10002809 | Vina Pratama | Pimpinan Cabang | KC Jakarta Ampera |
| 10003137 | Budi Susanti | Pimpinan Cabang | KC Jakarta Daan Mogot |
| 10002967 | Zaki Permana | Pimpinan Cabang | KC Jakarta Fatmawati |
| 10003253 | Nadia Sembiring | Pimpinan Cabang | KC Jakarta Hayam Wuruk |
| 90000009 | Agus Setiawan | Pimpinan Cabang KC Jakarta Kelapa Gading | KC Jakarta Kelapa Gading |
| 10002651 | Mahesa Rahmawati | Pimpinan Cabang | KC Jakarta Tanah Abang |
| 10006059 | Laras Gunawan | Pimpinan Cabang | KC Jayapura |
| 10005204 | Nanda Pane | Pimpinan Cabang | KC Makassar Ahmad Yani |
| 10005376 | Mahesa Pratama | Pimpinan Cabang | KC Makassar Sudirman |
| 10004582 | Joko Permana | Pimpinan Cabang | KC Malang Kawi |
| 10004725 | Nurul Harahap | Pimpinan Cabang | KC Malang Marthadinata |
| 10005523 | Satria Rahmawati | Pimpinan Cabang | KC Manado |
| 10005667 | Andi Putri | Pimpinan Cabang | KC Manado Boulevard |
| 10001083 | Indah Halim | Pimpinan Cabang | KC Medan Putri Hijau |
| 10001593 | Lukman Hakim | Pimpinan Cabang | KC Padang |
| 10001743 | Mahesa Permana | Pimpinan Cabang | KC Padang Panjang |
| 10001893 | Gita Hakim | Pimpinan Cabang | KC Palembang A. Rivai |
| 10002045 | Irfan Halim | Pimpinan Cabang | KC Palembang Sriwijaya |
| 10001337 | Nadia Tanjung | Pimpinan Cabang | KC Pekanbaru Lancang Kuning |
| 10001442 | Rani Pane | Pimpinan Cabang | KC Pekanbaru Sudirman |
| 10001207 | Kartika Pane | Pimpinan Cabang | KC Pematang Siantar |
| 10003715 | Dewi Saputra | Pimpinan Cabang | KC Semarang Ahmad Yani |
| 10003845 | Nanda Purba | Pimpinan Cabang | KC Semarang Brigjen Sudiarto |
| 10005913 | Wahyu Saputra | Pimpinan Cabang | KC Singaraja |
| 10004301 | Raka Pratama | Pimpinan Cabang | KC Surabaya Kertajaya |
| 10002211 | Dani Harahap | Pimpinan Cabang | KC Tanjung Karang |
| 10002356 | Rizky Daulay | Pimpinan Cabang | KC Teluk Betung |
| 10003996 | Utami Hakim | Pimpinan Cabang | KC Yogyakarta Adisucipto |
| 10004130 | Kevin Saputra | Pimpinan Cabang | KC Yogyakarta Mlati |

## Atasan — Group Head Kantor Pusat (5)

| PN | Nama | Jabatan | Unit dipimpin / wilayah |
|---|---|---|---|
| 90000003 | Hendra Wijaya | Group Head Digital Retail Banking | Digital Retail Banking Group |
| 10000307 | Maya Santoso | Group Head | Enterprise & Market Risk Group |
| 10000041 | Rani Daulay | Group Head | Human Capital Business Partner 1 Group |
| 10000233 | Indah Permana | Group Head | IT DC Infrastructure & Operations Group |
| 10000396 | Zahra Kurniawan | Group Head | Micro Business Development Group |

## Pihak ketiga (4)

| PN | Nama | Jabatan | Unit dipimpin / wilayah |
|---|---|---|---|
| 90000005 | Laras Puspitasari, M.Psi., Psikolog | Konselor HSC (Teman Cerita) | - |
| 90000006 | Yudha Prasetyo, CFP® | Certified Financial Planner | - |
| 90000007 | dr. Andini Maharani | Dokter BRIMEDIKA | - |
| 90000008 | Bagas Aditya, M.Psi., Psikolog | Konselor HSC (Teman Cerita) | - |

## Contoh pekerja per jenis unit

| PN | Nama | Unit | Jenis |
|---|---|---|---|
| 10002511 | Wulan Wibowo | KC Jakarta Kelapa Gading | KC |
| 10002561 | Hendra Saputra | KCP Jakarta Stasiun | KCP |
| 10002587 | Eko Setiawan | Kantor Kas Jakarta Plaza | Kantor Kas |
| 10002603 | Hendra Putri | BRI Unit Bojong | BRI Unit |
| 10002487 | Raka Daulay | Regional Office Jakarta 1 | Kantor RO |
| 10000679 | Salsa Wibowo | Regional Audit Office Jakarta 1 | RAO |
| 10000007 | Rani Susanti | Culture Transformation Group | Group Kantor Pusat |
