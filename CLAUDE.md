# CLAUDE.md — BRI Wellbeing Hub

Prototipe web system Well-being App BRI (web + mobile/PWA). Bahasa UI: Indonesia, nada hangat & tidak menghakimi.

## Tech stack
- Backend: Node.js ≥ 22.13, Express 4, SQLite bawaan (`node:sqlite`). Tanpa dependensi native.
- Frontend: SPA vanilla ES modules (`public/js`), Chart.js. Tanpa build step. CSP ketat → **tidak boleh inline script / onclick**; pakai `on(root, event, selector, fn)`.
- Uji: `npm test` (node:test). Seed dummy HRIS: `npm run seed`.

## Struktur
- `server/lib/rules.js` — aturan bisnis murni (skoring, periode, tahap karier, rekomendasi, supresi). Ubah di sini + tambah test.
- `server/lib/params.js` — semua [parameter] BR (dapat diubah Super Admin di UI).
- `server/lib/analytics.js` — SATU-SATUNYA pintu data dashboard; hanya agregat.
- `server/lib/jobs.js` — penjadwal notifikasi (H-1, ulang tahun, nudge, SLA, alert unit).
- `server/routes/*` — API per kelompok role. `public/js/pages/*` — halaman.

## Aturan yang TIDAK BOLEH dilanggar
1. Jangan pernah tampilkan data individu (skor/jawaban/risiko) ke role Atasan, Admin RO, atau CTR. Semua dashboard lewat `analytics.js`.
2. Agregat hanya tampil bila n ≥ `anonymity_min_n` (default 5) + supresi komplementer.
3. Notifikasi risiko tinggi hanya ke konselor HSC, dan hanya dengan persetujuan pegawai (Tingkat 1: jawaban "boleh dihubungi"; Tingkat 2: consent `allow_tier2`). HSC tidak menerima rincian jawaban.
4. Jawaban terkunci setelah dikirim. Satu hasil per pegawai per periode (hasil terakhir) untuk dashboard.
5. Rekomendasi hanya mengurutkan; semua program tetap terbuka.
6. Data wellbeing tidak boleh dipakai untuk penilaian kinerja. Setiap akses data individu/ekspor → `audit()`.
7. Pegawai yang menarik consent dikecualikan dari agregat & ekspor riset.
8. Setiap tautan dari data (program.action, notifikasi.link, media_url) wajib lewat `safeLink()` di server dan `safeHref()` di frontend.
9. Entri audit yang menyangkut rujukan/konseling harus disamarkan dari tampilan CTR (lihat `SENSITIVE_AUDIT`).
10. Validasi input di server; error 500 tidak boleh mengirim pesan internal. Setiap perbaikan keamanan → tambah uji di `test/security.test.js`.
11. Peran Super Admin/Admin RO hanya untuk akun FUNGSIONAL (`users.account_type`), tanpa fitur wellbeing pribadi; akun pribadi tidak boleh memegang peran admin.
