# 05 · Keamanan & privasi

Hasil assessment wellbeing tergolong **data kesehatan = data pribadi spesifik** (UU No. 27/2022 PDP). Sistem TI bank tunduk pada **POJK No. 11/POJK.03/2022**. Bagian ini wajib dikonsultasikan dengan tim Compliance, Kepatuhan Data, dan IT Security BRI sebelum produksi.

## Yang sudah diterapkan di prototipe
| Kontrol | Implementasi |
|---|---|
| Consent eksplisit | 5 poin wajib + persetujuan terpisah Tingkat 2; berversi; dapat ditarik; penarikan → dikeluarkan dari agregat & riset |
| Minimasi akses | RBAC ditegakkan di server; dashboard hanya lewat modul agregat; n ≥ 5 + supresi komplementer; HSC tanpa rincian jawaban; ambang red flag tidak dikirim ke klien |
| Larangan penilaian kinerja | Dinyatakan di consent & UI; tidak ada endpoint yang menghubungkan skor ke data kinerja |
| Enkripsi | Kolom teks bebas sensitif (catatan mood, catatan booking, catatan konselor) AES-256-GCM; password scrypt; token sesi acak 256-bit, disimpan sebagai hash |
| Sesi | Cookie HttpOnly + SameSite=Strict (+Secure di HTTPS), idle timeout 30 menit, absolut 8 jam, kunci akun 5× gagal |
| CSRF/XSS | Header wajib untuk mutasi; Content-Security-Policy ketat tanpa inline script; seluruh output di-escape |
| Audit log | Login, consent, submit, akses daftar klien, update rujukan, lihat/ekspor agregat, ekspor riset, ubah role/parameter/instrumen, izin akses, penghapusan data |
| Hak subjek data | Unduh salinan data (JSON), ajukan penghapusan → diproses CTR (assessment, jawaban, skor, mood, Soul Profile, self-care, salinan MCU, jawaban survei dihapus; catatan rujukan & booking dikosongkan) |
| Pseudonimisasi riset | ID responden HMAC-SHA256 (kunci terpisah), band usia/masa kerja, wilayah dikasarkan KP/RO |

### Tautan komunitas (grup & media sosial)
- Setiap tautan wajib `https://` (`safeLink`) **dan** domainnya harus cocok dengan platform yang dipilih (WhatsApp → chat.whatsapp.com, Instagram → instagram.com, dst.) — mencegah tautan "Instagram" palsu yang mengarah ke situs phishing. Diperiksa lagi saat dikirim ke pegawai; frontend tetap memakai `safeHref` + `rel="noopener noreferrer"`.
- **Undangan grup hanya dikirim ke anggota** komunitas; non-anggota hanya melihat bahwa grup tersedia. Akun media sosial publik terlihat semua pegawai.
- Admin hanya melihat jumlah anggota, bukan daftar nama. Pegawai diingatkan bahwa nomor HP terlihat di grup eksternal dan kebijakan media sosial BRI tetap berlaku.

## Wajib dilengkapi sebelum produksi
- Integrasi **SSO BRI** (SAML/OIDC + MFA) menggantikan verifikasi password lokal; data pegawai dari **HRIS** via API terjadwal.
- Kunci enkripsi dari **HSM/KMS** bank; enkripsi at-rest database (TDE) & TLS 1.2+ end-to-end; rotasi kunci.
- **DPIA** (Data Protection Impact Assessment) & penunjukan Pejabat Pelindungan Data; perjanjian pemrosesan data dengan pihak ketiga (HSC, CFP, BRIMEDIKA).
- Masa simpan (`data_retention_years`) → job anonimisasi permanen; kebijakan backup terenkripsi.
- Pentest & secure code review (OWASP ASVS L2), SIEM untuk audit log, penyimpanan audit log append-only.
- Penempatan data di **pusat data di Indonesia** dan DRC sesuai POJK 11/2022; rencana pemulihan bencana.
- Prosedur keadaan darurat HSC (kontak 24 jam) disahkan HSC; daftar & ambang red flag ditetapkan HSC.
