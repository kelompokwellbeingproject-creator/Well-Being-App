# BRIVANA — Your Journey to Better Living

Prototipe web system **Well-being App BRI** (sebelumnya bernama kerja *BRI Wellbeing Hub*).

Web system **Well-being App BRI** sesuai *Kertas Kerja Pengembangan Aplikasi Well-being BRI*: mini wellbeing assessment, hasil & rekomendasi 4 aspek (Physic, Soul, Social, Financial), tindak lanjut risiko tinggi, booking konseling, challenge, komunitas, wellbeing calendar, notifikasi per role, dashboard agregat, dan mode piloting/riset.

> Seluruh data pegawai adalah **dummy** (simulasi HRIS). Nama unit kerja (18 Regional Office beserta KC, 18 Regional Audit Office, dan Group Kantor Pusat) mengikuti *Daftar Nama Unit Kerja BRI* (`server/data/bri-units.js`); KCP, Kantor Kas, dan BRI Unit memakai nama dummy di bawah KC resmi karena tidak tercantum di daftar. Instrumen assessment berstatus **PILOT** — menunggu expert judgement.

## Menjalankan
Prasyarat: Node.js **22.13+** (memakai `node:sqlite` bawaan).

```bash
npm install
```
```bash
npm start
```
Buka http://localhost:3000. Database & data dummy dibuat otomatis saat pertama jalan (`data/wellbeing.db`). Reset data: `npm run seed`. Uji otomatis: `npm test`.



## Versi HTML statis (tanpa server)
Folder **`demo-html/`** berisi versi demo yang berjalan sepenuhnya di browser — aturan bisnis dan halaman sama persis dengan versi server (logika server dijalankan di browser memakai SQLite WebAssembly).
- **Paling cepat:** unduh repo (Code → Download ZIP), ekstrak, lalu klik ganda `demo-html/index.html`.
- **Online gratis:** GitHub Pages (workflow `.github/workflows/pages.yml` sudah disiapkan) atau tarik-lepas folder `demo-html` ke https://app.netlify.com/drop.
- **Google Sites:** Insert → Embed → By URL, tempel link GitHub Pages/Netlify.
- Bangun ulang setelah mengubah kode: `npm run build:demo`.

Keterbatasan: data tersimpan di browser masing-masing pengunjung (tombol **DEMO · Reset data** untuk mengembalikan ke awal), tidak ada keamanan server sungguhan — **hanya untuk presentasi dengan data dummy**, bukan untuk data pegawai asli.

## Online untuk demo (Render, gratis)
Repo ini sudah berisi `render.yaml`, jadi dapat di-deploy tanpa mengatur apa pun:
1. Daftar/login di https://render.com dengan akun GitHub.
2. Klik **New + → Blueprint**, pilih repo `well-being-app`, lalu **Apply**.
3. Tunggu ±3–5 menit sampai status **Live**, lalu buka link `https://bri-wellbeing-hub-xxxx.onrender.com`.

Catatan paket gratis: layanan "tidur" setelah ±15 menit tanpa pengunjung (akses pertama berikutnya butuh ±1 menit), dan data dummy kembali ke kondisi awal setiap kali layanan restart atau deploy ulang. Setiap push ke `main` otomatis memicu deploy ulang.

## Akun demo (password semua: `Wellbeing@2026`)
| PN / ID | Role | Untuk mencoba |
|---|---|---|
| 80000001 | **Admin CTR** — akun fungsional Super Admin | Laporan TW nasional & setiap RO/RAO (Generate, pratinjau & unduh PowerPoint), siklus monitoring, Dashboard HC, Instrumen & Riset (unggah Excel, survei, parameter), role, izin akses, audit |
| 81000006 | **Admin RO Jakarta 1** — akun fungsional | Laporan TW wilayah, monitoring wellbeing, dashboard RO hingga UKO, rekomendasi intervensi, action plan |
| 82000006 | **Admin RAO Jakarta 1** — akun fungsional | Monitoring & Laporan TW RAO |
| 12345678 | Pekerja (Rina, Mid Career) | Beranda, hasil & riwayat, **laporan wellbeing pribadi (PDF)**, survei, rekomendasi, challenge, booking, kalkulator, komunitas |
| 23456789 | Pekerja baru BFLP (Bima) | Welcoming + mood tracker → consent → mini assessment (entrance) |
| 90000001 | Pegawai — Dewi, Group Head CTR (akun pribadi) | Wellbeing pribadi + Wellbeing Unit group (tanpa peran admin) |
| 90000002 | Pegawai — Rizal, RHCBP Jakarta 1 (akun pribadi) | Wellbeing pribadi (tanpa peran admin) |
| 90000003 | Atasan — Group Head Digital Retail Banking | Wellbeing Unit (agregat, ada sub-unit < 5 yang disupresi) |
| 90000004 | Atasan — RCEO Jakarta 1 | Wellbeing Unit level RO, Laporan TW wilayah |
| 90000009 | Atasan UKO — Pimpinan KC Jakarta Kelapa Gading | Wellbeing Unit KC + tugas unit |
| 90000011 | Atasan — Kepala RAO Jakarta 1 | Wellbeing Unit RAO |
| 90000005 | Pihak ketiga — Konselor HSC | Rujukan Tingkat 1/2 + SLA, jadwal & slot |
| 90000006 | Pihak ketiga — CFP | Klien konsultasi finansial |

Peran admin (Super Admin/Admin RO) hanya dipegang **akun fungsional** tanpa identitas pribadi; daftar lengkap ada di [docs/10-akun-demo.md](docs/10-akun-demo.md).

Tips UAT: ubah **Parameter › Demo › tanggal simulasi** (mis. `2027-05-03`) untuk menguji jendela pengisian Mei/Oktober tanpa menunggu.

## Dokumentasi
- [docs/01-prd-dan-role.md](docs/01-prd-dan-role.md) — ruang lingkup, matriks hak akses, fitur & kriteria penerimaan
- [docs/02-aturan-bisnis.md](docs/02-aturan-bisnis.md) — BR-01…BR-19 → implementasi, rumus skoring, parameter
- [docs/03-model-data.md](docs/03-model-data.md) — ERD & kamus data
- [docs/04-api.md](docs/04-api.md) — daftar endpoint
- [docs/05-keamanan-privasi.md](docs/05-keamanan-privasi.md) — UU PDP, POJK 11/2022, audit, enkripsi
- [docs/06-uat.md](docs/06-uat.md) — skenario UAT & non-fungsional
- [docs/07-rekomendasi-tambahan.md](docs/07-rekomendasi-tambahan.md) — saran tambahan dari tim pengembang
- [docs/08-uiux.md](docs/08-uiux.md) — sitemap & design system
- [docs/09-audit-keamanan.md](docs/09-audit-keamanan.md) — laporan audit TI & keamanan + perbaikan
- [docs/10-akun-demo.md](docs/10-akun-demo.md) — daftar akun demo per role
- [docs/11-program-builder.md](docs/11-program-builder.md) — Program Builder: menambah program dari template & blok tanpa koding
- [docs/12-instrumen-riset.md](docs/12-instrumen-riset.md) — Instrumen & Riset: format Excel kuesioner, survei, piloting, parameter
- [docs/13-dashboard-bercerita.md](docs/13-dashboard-bercerita.md) — dashboard bercerita & beranda admin
- [docs/14-hasil-piloting.md](docs/14-hasil-piloting.md) — hasil piloting → instrumen WBA-34/WB-MINI & dashboard hasil piloting
- [docs/16-laporan-pemeliharaan-2026-12-31.md](docs/16-laporan-pemeliharaan-2026-12-31.md) — laporan pemeliharaan 31 Desember 2026
- [docs/17-laporan-pemeliharaan-2027-01-01.md](docs/17-laporan-pemeliharaan-2027-01-01.md) — laporan pemeliharaan 1 Januari 2027
- [docs/18-laporan-pemeliharaan-2027-01-02.md](docs/18-laporan-pemeliharaan-2027-01-02.md) — laporan pemeliharaan terbaru
