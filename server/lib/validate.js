'use strict';
// Validasi & sanitasi input terpusat (hasil audit keamanan).

/** Tautan internal aplikasi (#/...) atau https:// saja — mencegah javascript:/data: URL (stored XSS). */
function safeLink(v, fallback = null) {
  if (v == null || v === '') return fallback;
  const s = String(v).trim();
  if (/^#\/[\w\-/?=&%.,]*$/.test(s)) return s.length <= 300 ? s : fallback;
  if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s.length <= 2000 ? s : fallback; // memotong URL akan merusaknya
  return fallback;
}
/** Tanggal kalender yang benar-benar ada (31 Februari ditolak; JavaScript menggesernya diam-diam ke Maret). */
const isYmd = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false; const d = new Date(`${s}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s; };
function toIsoOrNull(v) { if (v == null || v === '') return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); }
function intIn(v, min, max) { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; }
/** Sel CSV aman: dikutip dan dicegah formula injection (=,+,-,@ di awal). */
function csvCell(v) {
  if (v == null) return '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = "'" + s;
  return /[",\n;]/.test(s) || s !== String(v) ? `"${s.replace(/"/g, '""')}"` : s;
}
module.exports = { safeLink, isYmd, toIsoOrNull, intIn, csvCell };
