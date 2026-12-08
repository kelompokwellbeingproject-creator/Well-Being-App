# 12 · Instrumen & Riset (menu gabungan CTR)

Menu **Instrumen & Riset** menggabungkan *Piloting & Riset*, *Instrumen*, dan *Parameter & Aturan* menjadi satu tempat kerja dengan 5 tab.

| Tab | Untuk apa |
|---|---|
| Ringkasan | Peta kerja 7 tahap riset instrumen (rancang butir → expert judgement → piloting → reliabilitas → revisi → finalisasi → implementasi periodik) dengan status otomatis & tautan ke tempat mengerjakannya |
| Instrumen & Butir | Kelola butir: **Tambah soal** (indikator, pertanyaan, tips, arah, red flag), **Unggah Excel/CSV**, unduh format, ekspor butir, pratinjau kuesioner, status DRAFT/PILOT/FINAL, **Buat versi baru** |
| Survei | Pulse survey bertarget (jenis unit kerja / tahap karier), tipe pertanyaan Skala 1–5 · Pilihan · Isian teks, ambil dari bank butir atau impor Excel, hasil agregat |
| Piloting & Riset | Kesiapan instrumen, cakupan sampel, α per dimensi, analisis butir (r item-total, α jika dihapus, floor/ceiling), kandidat revisi, ekspor data anonim + codebook, panduan protokol riset |
| Parameter & Aturan | Parameter dikelompokkan dengan penjelasan dampak, slider, nilai bawaan + tombol kembalikan, pencarian, visual batas kategori, tinjau perubahan sebelum simpan; peta rekomendasi (pilih & urutkan program); penjadwal notifikasi |

## Format Kuesioner BRIVANA v2 (berkelanjutan)
File `.xlsx` dari tombol **Unduh format Excel** berisi sheet **Butir** (dengan daftar pilihan/dropdown), **Petunjuk**, dan **Referensi**. Satu format dipakai untuk instrumen dan survei.

| Kolom | Isi |
|---|---|
| kode* | Kode unik (maks. 10 karakter) |
| dimensi* | PHYSIC · SOUL · SOCIAL · FINANCIAL · CONTEXT (juga menerima Fisik, Jiwa, Sosial, Keuangan, Konteks Kerja …). Boleh kosong bila subdimensi diisi |
| indikator | Nama singkat indikator (tampil di hasil pegawai) |
| pertanyaan* | Teks pertanyaan (maks. 400 karakter) |
| arah | POSITIF / REVERSE |
| ambang_red_flag | Kosong atau 1–jumlah poin skala (ditetapkan HSC) |
| tips | Saran bila indikator perlu perhatian |
| tipe_jawaban | LIKERT5 (instrumen & survei) · PILIHAN · TEKS (khusus survei) |
| pilihan_jawaban | Untuk PILIHAN: opsi dipisah `|` |
| urutan, aktif | Opsional |
| subdimensi | EH · PB · FS · PH · SC · PS · WDD · WDR (juga nama Inggris / kode piloting mis. `WD_Demands`). Wajib untuk dimensi CONTEXT; harus sesuai pilarnya |
| skala | AGREE4 · FREQ4 · LIKERT5 (kosong = LIKERT5) |

File v1 (tanpa kolom subdimensi & skala) tetap dapat diunggah.

Prinsip keberlanjutan: nama kolom dibaca berdasarkan judul (urutan bebas), kolom tambahan diabaikan, versi format tercatat di sheet Petunjuk. Saat unggah, setiap baris diperiksa server (pratinjau *BARU/PERBARUI* + daftar kesalahan per baris) sebelum disimpan; mode **Tambah** atau **Perbarui butir yang kodenya sama**. Instrumen FINAL terkunci — buat versi baru.

## Survei
- Hanya CTR. Status Draf → Terbit (notifikasi ke pegawai target) → Selesai. Pertanyaan terkunci setelah ada jawaban.
- Pegawai melihat kartu survei di beranda, menjawab sekali (`#/survey/:id`).
- Hasil lewat `analytics.surveyResults`: responden yang menarik persetujuan dikecualikan; hasil hanya tampil bila n ≥ batas anonimitas; jawaban teks diacak & tanpa identitas (dapat dimatikan).
