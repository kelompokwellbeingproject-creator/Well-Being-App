# 12 · Instrumen & Riset (menu gabungan CTR)

Menu **Instrumen & Riset** adalah pusat kerja CTR untuk instrumen, analisis, survei, dan parameter. Tidak lagi menampilkan alur/tahap pengerjaan assessment; yang ditampilkan adalah **apa yang perlu ditindaklanjuti**.

| Tab | Untuk apa |
|---|---|
| Ringkasan | **Perlu ditindaklanjuti** (otomatis: butir prioritas revisi, rincian α < 0,70, instrumen DRAFT, survei berakhir ≤ 7 hari, draf survei, hasil survei siap dibaca) · **Sekilas** (instrumen aktif, respons, survei berjalan, dataset piloting + tombol cepat) · **Kondisi instrumen** (pemakaian triwulan/mini, butir aktif, respons, rincian reliabel, butir prioritas/pantau) · **Aktivitas terbaru** (dari audit). Satu panggilan `GET /api/admin/lab/overview` |
| Instrumen & Butir | Daftar butir dikelompokkan **aspek → rincian** (dengan α rincian), kolom ringkas (kode, indikator & pertanyaan, skala, arah, kualitas). **Cari**, filter rincian, filter kualitas (Prioritas/Pantau), sembunyikan nonaktif. Status lewat **stepper DRAFT → PILOT → FINAL** (dengan konfirmasi). Tambah soal, unggah Excel/CSV, pratinjau, versi baru, format & ekspor |
| Analisis Butir | Ringkasan kualitas (sampel, rincian reliabel, butir prioritas, sebaran sampel, jumlah butir per rincian) · tabel **reliabilitas per rincian** (batang α dengan garis acuan 0,70; klik untuk melihat butirnya) · **cakupan sampel** (batang proporsi) · **analisis butir** dengan filter *Perlu perhatian / Prioritas / Semua*. Unduh **Analisis (Excel)**, data anonim (CSV), codebook |
| Hasil Piloting | Unggah workbook piloting & daftar dataset (lihat [14](14-hasil-piloting.md)) |
| Survei | Filter *Semua / Berjalan / Draf / Selesai*, sisa hari, jumlah respons; editor & hasil agregat. Survei **ditutup otomatis** oleh penjadwal setelah tanggal berakhir (`surveyClose`) |
| Parameter & Aturan | Parameter dengan penjelasan dampak, peta rekomendasi, penjadwal notifikasi |

### Kriteria kualitas butir
- **Prioritas** — r item-total < 0,30, atau α rincian naik ≥ 0,01 bila butir dihapus. Bahas di telaah pakar; perbaiki/ganti di versi baru.
- **Pantau** — > 40% responden memilih skor terendah (lantai) atau tertinggi (atap). Pada skala 4 poin, ambang lama 15% terlalu sensitif (26 dari 34 butir tertandai) sehingga menutupi butir yang benar-benar bermasalah.
- Rincian dengan 2 butir diberi tanda ⚠: α cenderung rendah pada skala sangat pendek.

### Aturan proses
- Naik ke **PILOT/FINAL** hanya bila setiap rincian aspek punya ≥ 2 butir aktif dan semua butir bertanya (server menolak dengan 409 dan menyebut rincian yang kurang).
- FINAL terkunci; perubahan lewat **Buat versi baru**. Instrumen periodik/mini harus aktif & berstatus PILOT/FINAL.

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
