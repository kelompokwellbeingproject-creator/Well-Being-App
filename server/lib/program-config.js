'use strict';
// Program Builder: halaman program disusun dari BLOK yang dapat dipakai ulang, disimpan sebagai JSON (programs.config).
// Menambah program baru = konfigurasi, bukan kode. Menambah JENIS blok baru cukup sekali: daftarkan di sini + renderer di
// public/js/program-blocks.js. Semua tautan lewat safeLink().
const db = require('../db');
const V = require('./validate');

const SERVICES = ['HSC', 'CFP', 'KESEHATAN', 'RHCBP'];
const CALCS = ['darurat', 'cicilan', 'tabungan', 'pendidikan', 'asuransi', 'investasi', 'pensiun', 'aruskas'];
const JOIN_MODES = ['TERTARIK', 'DAFTAR', 'PENGINGAT'];
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

/** Skema blok: kolom yang diizinkan & cara membersihkannya. */
const BLOCKS = {
  teks: (b) => ({ title: str(b.title, 120), body: str(b.body, 4000) }),
  jadwal: (b) => ({ title: str(b.title, 120) || 'Jadwal kegiatan' }),
  ikut: (b) => ({ mode: JOIN_MODES.includes(b.mode) ? b.mode : 'TERTARIK', label: str(b.label, 60) }),
  challenge: (b) => ({ label: str(b.label, 60) || 'Buka challenge', note: str(b.note, 300) }),
  layanan: (b) => { if (!SERVICES.includes(b.service)) throw bad('Pilih jenis layanan konsultasi.'); return { service: b.service, label: str(b.label, 60) }; },
  konten: (b) => ({ title: str(b.title, 120) || 'Konten terkait', series: str(b.series, 80), limit: Math.min(V.intIn(b.limit, 1, 12) || 4, 12) }),
  komunitas: (b) => {
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Boolean).slice(0, 12);
    for (const id of ids) if (!db.get('SELECT 1 FROM communities WHERE id=?', id)) throw bad('Komunitas tidak ditemukan.');
    return { title: str(b.title, 120) || 'Komunitas terkait', ids };
  },
  kalkulator: (b) => { if (!CALCS.includes(b.calc)) throw bad('Pilih kalkulator finansial.'); return { calc: b.calc, label: str(b.label, 60) }; },
  tautan: (b) => { const url = V.safeLink(str(b.url, 500)); if (!url) throw bad('Tautan harus diawali #/ (halaman aplikasi) atau https://.'); return { label: str(b.label, 60) || 'Buka tautan', url }; },
  faq: (b) => ({ title: str(b.title, 120) || 'Pertanyaan umum', items: (Array.isArray(b.items) ? b.items : []).slice(0, 15).map((x) => ({ q: str(x?.q, 200), a: str(x?.a, 1000) })).filter((x) => x.q && x.a) }),
};

/** Validasi & bersihkan konfigurasi dari form. @returns {string|null} JSON */
function validateConfig(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'object' || !Array.isArray(raw.blocks)) throw bad('Susunan halaman program tidak valid.');
  if (raw.blocks.length > 20) throw bad('Maksimal 20 blok per halaman program.');
  const blocks = raw.blocks.map((b) => {
    const fn = Object.hasOwn(BLOCKS, String(b?.type)) ? BLOCKS[b.type] : null; if (!fn) throw bad(`Jenis blok tidak dikenal: ${String(b?.type).slice(0, 20)}`);
    return { type: b.type, ...fn(b) };
  });
  const json = JSON.stringify({ template: str(raw.template, 30), blocks });
  if (json.length > 30000) throw bad('Isi halaman program terlalu panjang.');
  return json;
}
const parseConfig = (s) => { try { const c = JSON.parse(s || 'null'); return c && Array.isArray(c.blocks) ? c : null; } catch { return null; } };

module.exports = { BLOCKS, SERVICES, CALCS, validateConfig, parseConfig };
