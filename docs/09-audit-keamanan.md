# 09 · Laporan Audit TI & Keamanan (1 Desember 2026)

Ruang lingkup: kode server (`server/`), frontend (`public/js/`), versi HTML statis (`demo/`), konfigurasi deploy, dan dependensi.
Metode: tinjauan kode (otorisasi, validasi input, injeksi, XSS, privasi BR-10/anonimitas), uji perilaku lewat API, uji browser end-to-end, `npm audit`.
Status: **seluruh temuan di bawah sudah diperbaiki** dan masing-masing punya uji regresi di `test/security.test.js` (total 29 uji lulus).

| # | Tingkat | Temuan | Dampak | Perbaikan |
|---|---|---|---|---|
| 1 | **Tinggi** | Stored XSS: `action` program dan `link` siaran/notifikasi menerima URL `javascript:` | Admin RO dapat menjalankan skrip di browser pegawai yang mengklik (mencuri aksi atas nama pegawai) | Validasi server `safeLink()` (hanya `#/…` atau `https://`), lapis kedua `safeHref()` di frontend, validasi `media_url` konten |
| 2 | **Tinggi** | Audit log menampilkan nama pegawai pada entri `REFERRAL_CONSENT_*`, `REFERRAL_UPDATE`, `BOOKING_UPDATE` ke CTR | CTR dapat menyimpulkan siapa pegawai berisiko tinggi/konseling — melanggar BR-10 | Identitas disamarkan pada entri sensitif di tampilan audit; pencarian nama tidak menemukan entri tsb. Data lengkap tetap tersimpan untuk pemeriksaan resmi (DPO) |
| 3 | **Tinggi** | Parameter disimpan sebelum divalidasi; `anonymity_min_n` bisa diset < 5; nilai negatif/di luar rentang diterima | Aturan anonimitas bisa dilemahkan; konfigurasi rusak tersimpan sebagian | Validasi semua nilai dulu (rentang per parameter, n minimal dikunci ≥ 5), simpan atomik dalam satu transaksi |
| 4 | **Tinggi** | Booking dapat memakai slot penyedia jenis lain (mis. slot CFP dicatat sebagai konseling HSC); klaim slot tidak atomik | Data booking salah, notifikasi ke penyedia yang keliru, potensi double-booking | Validasi kecocokan slot ↔ jenis layanan, larang booking slot sendiri, klaim slot `UPDATE … WHERE is_booked=0` |
| 5 | Sedang | Papan peringkat challenge dapat dimanipulasi (kalori/jarak tanpa batas, entri tanpa batas per hari, tanggal mundur bebas) | Gamifikasi tidak adil, data partisipasi tidak valid | Batas ≤ 15 kkal/menit, ≤ 30 km/jam, ≤ 600 menit/hari, pencatatan mundur ≤ 7 hari |
| 6 | Sedang | Instrumen FINAL dapat dikembalikan ke PILOT/DRAFT lalu butirnya diedit | Kunci instrumen (validitas riwayat hasil) dapat dilewati | Status FINAL tidak dapat dibalik; instrumen periodik tidak dapat dinonaktifkan |
| 7 | Sedang | Enumerasi akun lewat perbedaan waktu login (PN tak terdaftar tidak menjalankan scrypt); tidak ada batas per-IP; Map percobaan tumbuh tanpa batas | Penyerang dapat menebak PN valid & mencoba massal | Hash tiruan untuk waktu konstan; batas 50 login **gagal**/10 menit per IP (login sukses dari proxy kantor tidak terhitung); pembersihan berkala |
| 8 | Sedang | Akun demo (password umum) otomatis dibuat & ditampilkan di lingkungan mana pun | Risiko bila terdeploy ke produksi | Di `NODE_ENV=production` data dummy & daftar akun demo nonaktif kecuali `WB_DEMO=1` (diset eksplisit di `render.yaml`) |
| 9 | Sedang | Assessment masih bisa dikirim setelah consent ditarik; instrumen berstatus DRAFT bisa dipilih pegawai | Pemrosesan data tanpa dasar persetujuan (UU PDP) | Cek consent aktif saat submit; hanya instrumen PILOT/FINAL |
| 10 | Sedang | Izin akses BR-11 dapat diberikan ke pengguna non-RHCBP; role Atasan tanpa unit valid menyebabkan error | Perluasan akses tidak terkendali | Izin hanya untuk Admin RO; validasi unit pimpinan, jenis pihak ketiga, larang menonaktifkan akun sendiri |
| 11 | Rendah | Input tidak valid memicu HTTP 500 (tanggal kegiatan, rentang kalender, like kabar yang tidak ada, preferensi) & pesan error internal terkirim ke klien | Gangguan layanan, kebocoran detail internal | Validasi tanggal/ID/nilai; error 500 kini pesan generik (detail hanya di log server) |
| 12 | Rendah | Ekspor CSV agregat rentan *formula injection*; ekspor riset tanpa batas n | Eksekusi formula saat dibuka di Excel; re-identifikasi pada sampel kecil | `csvCell()` (kutip + prefiks `'`); ekspor riset ditolak bila responden < n minimal |
| 13 | Rendah | Header HSTS belum ada saat HTTPS | Downgrade ke HTTP | `Strict-Transport-Security` saat koneksi HTTPS |
| 14 | Rendah | Dependensi build `esbuild` ≤ 0.24.2 (GHSA-67mh-4wv8-2f99) | Hanya dev server, tidak dipakai | Diperbarui ke 0.25.12; `npm audit` = 0 kerentanan |
| 15 | Rendah (bug) | Pegawai lahir 29 Februari tidak pernah mendapat ucapan di tahun bukan kabisat | Fitur tidak berjalan | Ucapan dikirim 28 Februari pada tahun bukan kabisat |
| 16 | Rendah (bug) | Listener mood di Beranda menumpuk setiap kali Beranda dibuka → render ganda | Kinerja/kedipan UI | Listener tunggal, hanya me-render bila di Beranda |
| 17 | Rendah | `groupBy`/`unit` dashboard tidak divalidasi | Respons tidak konsisten | Whitelist `groupBy`; unit tak dikenal ditolak |

## Hal yang sudah baik (diverifikasi)
- Seluruh query SQL berparameter (tidak ada interpolasi input pengguna).
- Seluruh output HTML di-escape otomatis oleh `html```; CSP ketat tanpa inline script; `X-Frame-Options: DENY`, `nosniff`.
- Hasil individu terisolasi per pemilik (uji: pegawai lain → 404); Atasan/RO/CTR hanya lewat modul agregat dengan supresi n < 5 + komplementer.
- Proteksi CSRF (header khusus + cookie `SameSite=Strict`), sesi idle 30 menit, kunci akun 5× gagal.

## Rekomendasi lanjutan (di luar kode prototipe)
1. Pentest independen & review OWASP ASVS L2 sebelum produksi; SIEM untuk audit log (append-only).
2. Integrasi SSO BRI + MFA; kunci enkripsi dari HSM/KMS; TDE database; DPIA (UU PDP).
3. Versi HTML statis **hanya untuk demo data dummy** — tidak memiliki keamanan server (data di browser, kredensial demo publik).
4. Rate limiting & WAF di level gateway/reverse proxy BRI untuk seluruh API.
5. Kebijakan retensi: job anonimisasi permanen setelah `data_retention_years`.
