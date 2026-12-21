'use strict';
// Tautan komunitas BRILiaN: grup obrolan (WhatsApp/Telegram/Discord) & akun media sosial.
// - Setiap URL wajib https:// (safeLink) DAN host-nya harus cocok dengan platform yang dipilih,
//   sehingga tautan "Instagram" tidak bisa diarahkan ke situs lain (anti-phishing).
// - Tautan undangan grup hanya dikirim ke ANGGOTA komunitas (mencegah undangan tersebar luas);
//   akun media sosial publik boleh dilihat semua pegawai.
const { safeLink } = require('./validate');

const PLATFORMS = {
  WHATSAPP: { label: 'Grup WhatsApp', group: true, hosts: ['chat.whatsapp.com', 'whatsapp.com'] },
  TELEGRAM: { label: 'Grup Telegram', group: true, hosts: ['t.me', 'telegram.me'] },
  DISCORD: { label: 'Server Discord', group: true, hosts: ['discord.gg', 'discord.com'] },
  INSTAGRAM: { label: 'Instagram', hosts: ['instagram.com'] },
  TIKTOK: { label: 'TikTok', hosts: ['tiktok.com'] },
  YOUTUBE: { label: 'YouTube', hosts: ['youtube.com', 'youtu.be'] },
  LINKEDIN: { label: 'LinkedIn', hosts: ['linkedin.com'] },
  FACEBOOK: { label: 'Facebook', hosts: ['facebook.com', 'fb.com'] },
  X: { label: 'X (Twitter)', hosts: ['x.com', 'twitter.com'] },
  STRAVA: { label: 'Strava Club', hosts: ['strava.com', 'strava.app.link'] },
  WEBSITE: { label: 'Situs web', hosts: null },
};
const MAX_SOCIALS = 6;
const DEFAULT_RULES = [
  'Saling menghargai — tanpa SARA, politik praktis, perundungan, atau candaan yang merendahkan.',
  'Jaga kerahasiaan: jangan bagikan data nasabah, data pribadi rekan, atau informasi internal bank.',
  'Tidak untuk berjualan, MLM, pinjaman, atau ajakan investasi.',
  'Saling dukung tanpa menghakimi. Untuk bantuan profesional, gunakan layanan Teman Cerita (HSC).',
  'Grup WhatsApp/Telegram berada di luar aplikasi: nomor HP-mu terlihat oleh anggota grup, dan kebijakan media sosial BRI tetap berlaku.',
].join('\n');

const bad = (m) => Object.assign(new Error(m), { status: 400 });
function hostOk(url, hosts) {
  if (!hosts) return true;
  let h; try { h = new URL(url).hostname.toLowerCase(); } catch { return false; }
  return hosts.some((x) => h === x || h.endsWith('.' + x));
}
function cleanLink(type, url, wantGroup) {
  const p = PLATFORMS[type];
  if (!p || !!p.group !== wantGroup) throw bad(wantGroup ? 'Jenis grup tidak dikenal.' : 'Jenis media sosial tidak dikenal.');
  const u = safeLink(url);
  if (!u || !u.startsWith('https://')) throw bad(`Tautan ${p.label} harus diawali https://.`);
  if (!hostOk(u, p.hosts)) throw bad(`Tautan ${p.label} harus mengarah ke ${p.hosts.join(' / ')}.`);
  return { type, url: u };
}
/** Validasi masukan admin → objek tautan tersimpan. */
function validateLinks(input) {
  const o = input && typeof input === 'object' ? input : {};
  const group = o.group && o.group.url ? cleanLink(String(o.group.type || ''), o.group.url, true) : null;
  const list = Array.isArray(o.socials) ? o.socials.filter((s) => s && s.url) : [];
  if (list.length > MAX_SOCIALS) throw bad(`Maksimal ${MAX_SOCIALS} akun media sosial.`);
  const socials = list.map((s) => cleanLink(String(s.type || ''), s.url, false));
  return { group, socials };
}
function parseLinks(raw) {
  try { const o = JSON.parse(raw || '{}'); return { group: o.group || null, socials: Array.isArray(o.socials) ? o.socials : [] }; } catch { return { group: null, socials: [] }; }
}
/** Bentuk yang dikirim ke pegawai: undangan grup hanya untuk anggota. Tautan disaring ulang saat keluar. */
function publicCommunity(c, isMember) {
  const { links, structure, wall, ...rest } = c; // struktur (id pengguna) tidak dikirim; nama pengurus lewat profil komunitas
  const l = parseLinks(links);
  const safe = (x) => (x && PLATFORMS[x.type] && safeLink(x.url) && hostOk(x.url, PLATFORMS[x.type].hosts) ? x : null);
  const g = safe(l.group);
  return {
    ...rest, rules: c.rules || DEFAULT_RULES,
    socials: l.socials.map(safe).filter(Boolean),
    group: g ? (isMember ? g : { type: g.type, locked: true }) : null,
  };
}
const platformList = () => Object.entries(PLATFORMS).map(([k, v]) => ({ key: k, label: v.label, group: !!v.group, hosts: v.hosts }));

module.exports = { PLATFORMS, DEFAULT_RULES, validateLinks, parseLinks, publicCommunity, platformList, hostOk };
