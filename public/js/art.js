// Ilustrasi SVG: ikon garis, maskot/logo 4 aspek, dan ikon cuaca mood beranimasi.
import { raw } from './core.js';

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>', pin: '<path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>', chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  wallet: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><circle cx="16" cy="14" r="1.5"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>', grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  flask: '<path d="M9 3h6M10 3v6L4 19a2 2 0 0 0 1.7 3h12.6a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7 15h10"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  megaphone: '<path d="m3 11 16-6v14L3 13z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>', trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  sidebar: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
  up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7"/><path d="M12 17h.01"/>',
  refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>', eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
};
export const icon = (name, size = 20, cls = '') => raw(`<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`);

// ---------- Maskot / logo 4 aspek (BRILiaN Well-being: kubus biru, hati merah muda, blok hijau, koin emas) ----------
// Wajah ceria: mata oval hitam berkilau, mulut terbuka dengan lidah merah muda, pipi merona. wink = satu mata mengedip.
const face = (cx, cy, s = 1, wink = false) => `<g fill="#1B1B2F">${wink
    ? `<path d="M${cx - 13 * s} ${cy}q${4 * s} ${-4 * s} ${8 * s} 0" stroke="#1B1B2F" stroke-width="${2.6 * s}" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="${cx - 9 * s}" cy="${cy}" rx="${3.2 * s}" ry="${4.4 * s}"/>`}<ellipse cx="${cx + 9 * s}" cy="${cy}" rx="${3.2 * s}" ry="${4.4 * s}"/></g>
  ${wink ? '' : `<circle cx="${cx - 7.8 * s}" cy="${cy - 1.6 * s}" r="${1.2 * s}" fill="#fff"/>`}<circle cx="${cx + 10.2 * s}" cy="${cy - 1.6 * s}" r="${1.2 * s}" fill="#fff"/>
  <path d="M${cx - 6.5 * s} ${cy + 7 * s}h${13 * s}q0 ${9 * s} ${-6.5 * s} ${9 * s}t${-6.5 * s} ${-9 * s}z" fill="#3A1020"/><path d="M${cx - 3.6 * s} ${cy + 13.4 * s}q${3.6 * s} ${-3.4 * s} ${7.2 * s} 0q${-3.6 * s} ${2.8 * s} ${-7.2 * s} 0z" fill="#FF6F8E"/>
  <ellipse cx="${cx - 16 * s}" cy="${cy + 7 * s}" rx="${4.4 * s}" ry="${2.8 * s}" fill="#FF7E9D" opacity=".55"/><ellipse cx="${cx + 16 * s}" cy="${cy + 7 * s}" rx="${4.4 * s}" ry="${2.8 * s}" fill="#FF7E9D" opacity=".55"/>`;
const shoe = (x, y, flip = 1) => `<g transform="translate(${x} ${y}) scale(${flip} 1)"><path d="M-9 0h12q8 0 9 6v2h-21z" fill="#1F5FD0"/><path d="M-9 6h21v3h-21z" fill="#fff"/><path d="M-3 1l3 3M1 1l3 3" stroke="#fff" stroke-width="1.4"/></g>`;
const MASCOT = {
  PHYSIC: `<defs><linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8CD2FF"/><stop offset="1" stop-color="#3E9BF0"/></linearGradient>
      <linearGradient id="gPs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2F86E0"/><stop offset="1" stop-color="#1F6CCB"/></linearGradient></defs>
    <ellipse cx="58" cy="113" rx="30" ry="4.5" fill="#0857C3" opacity=".14"/>
    <path d="M44 90v12M70 90v12" stroke="#3E9BF0" stroke-width="7" stroke-linecap="round"/>${shoe(44, 101, -1)}${shoe(70, 101)}
    <path d="M27 30l10-10h56l-10 10z" fill="#B7E3FF"/><path d="M83 30l10-10v58l-10 12z" fill="url(#gPs)"/>
    <rect x="22" y="28" width="63" height="64" rx="12" fill="url(#gP)"/>
    <path d="M22 36h63v12H22z" fill="#FF7A3D"/><path d="M85 36l8-8v12l-8 8z" fill="#E55A1F"/><path d="M22 41h63" stroke="#FFB27E" stroke-width="2"/>
    <path d="M30 32q8-3 18-2" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7" fill="none"/>
    <path d="M86 66q12-6 14-20" stroke="#3E9BF0" stroke-width="8" stroke-linecap="round" fill="none"/>
    <g fill="#1F5FD0"><rect x="92" y="30" width="16" height="7" rx="3.5" transform="rotate(-30 100 34)"/><circle cx="93" cy="38" r="6.5"/><circle cx="107" cy="30" r="6.5"/></g>
    <path d="M22 70q-8 4-10 12" stroke="#3E9BF0" stroke-width="8" stroke-linecap="round" fill="none"/>${face(53, 64, 1.3, true)}`,
  SOUL: `<defs><linearGradient id="gS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB3C6"/><stop offset="1" stop-color="#F0567D"/></linearGradient>
      <linearGradient id="gSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF6B7F"/><stop offset="1" stop-color="#E0263F"/></linearGradient></defs>
    <ellipse cx="60" cy="113" rx="30" ry="4.5" fill="#E8578A" opacity=".15"/>
    <path d="M60 104C26 82 10 62 10 42c0-15 11-27 26-27 10 0 19 5 24 14 5-9 14-14 24-14 15 0 26 12 26 27 0 20-16 40-50 62z" fill="url(#gS)"/>
    <path d="M24 34c3-8 10-11 17-10" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7" fill="none"/>
    <g transform="translate(60 86) scale(.72) translate(-60 -86)"><path d="M60 100c-13-8-19-15-19-22 0-5 4-9 9-9 4 0 7 2 10 6 3-4 6-6 10-6 5 0 9 4 9 9 0 7-6 14-19 22z" fill="url(#gSh)"/><path d="M48 74q2-2 5-2" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7" fill="none"/></g>
    <path d="M30 62q4 16 20 20M90 62q-4 16-20 20" stroke="#F7769A" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M104 18l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FF7E9D"/>${face(60, 44, 1.2, true)}`,
  SOCIAL: `<defs><linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7BE88A"/><stop offset="1" stop-color="#22B04B"/></linearGradient></defs>
    <ellipse cx="60" cy="113" rx="32" ry="4.5" fill="#22A447" opacity=".15"/>
    <path d="M46 90v12M74 90v12" stroke="#22B04B" stroke-width="8" stroke-linecap="round"/><ellipse cx="44" cy="104" rx="8" ry="4.5" fill="#1C9440"/><ellipse cx="76" cy="104" rx="8" ry="4.5" fill="#1C9440"/>
    <path d="M24 62q-12-2-12-16M96 62q12-2 12-16" stroke="#22B04B" stroke-width="8" stroke-linecap="round" fill="none"/>
    <rect x="22" y="30" width="76" height="64" rx="20" fill="url(#gC)" transform="rotate(-4 60 62)"/>
    <path d="M32 40q8-5 20-5" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".65" fill="none"/>
    <path d="M6 8h30a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H18l-7 6v-6H6a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z" fill="#2F7FE8" transform="translate(2 2)"/>
    <g fill="#fff"><circle cx="15" cy="22" r="2.6"/><circle cx="23" cy="22" r="2.6"/><circle cx="31" cy="22" r="2.6"/></g>
    <path d="M104 22l-4 6M110 30l-6 3" stroke="#22B04B" stroke-width="3" stroke-linecap="round"/>${face(60, 60, 1.35)}`,
  FINANCIAL: `<defs><linearGradient id="gF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE47A"/><stop offset="1" stop-color="#F5B301"/></linearGradient>
      <linearGradient id="gFc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD54A"/><stop offset="1" stop-color="#E89A00"/></linearGradient></defs>
    <ellipse cx="58" cy="113" rx="30" ry="4.5" fill="#E59A12" opacity=".18"/>
    <path d="M46 92v10M70 92v10" stroke="#F5B301" stroke-width="7" stroke-linecap="round"/><ellipse cx="44" cy="104" rx="8" ry="4.5" fill="#E89A00"/><ellipse cx="72" cy="104" rx="8" ry="4.5" fill="#E89A00"/>
    <circle cx="58" cy="56" r="40" fill="#E89A00"/><circle cx="56" cy="54" r="39" fill="url(#gF)"/><circle cx="56" cy="54" r="31" fill="none" stroke="#FFF1B0" stroke-width="3" opacity=".8"/>
    <path d="M28 36q8-12 22-14" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6" fill="none"/>
    <path d="M18 62q-8 6-6 16" stroke="#F5B301" stroke-width="8" stroke-linecap="round" fill="none"/>
    <circle cx="96" cy="82" r="16" fill="#E89A00"/><circle cx="95" cy="80" r="15" fill="url(#gFc)"/><circle cx="95" cy="80" r="11" fill="none" stroke="#FFF1B0" stroke-width="2"/>
    <text x="95" y="85" font-size="13" font-weight="800" text-anchor="middle" fill="#fff" font-family="sans-serif">Rp</text>
    <path d="M92 70q-6-4-6-10" stroke="#F5B301" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M100 18l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FFC72C"/><path d="M12 22l-5-4M18 14l-2-6" stroke="#FFC72C" stroke-width="3" stroke-linecap="round"/>${face(56, 52, 1.3, true)}`,
};
export const mascot = (dim, size = 72, cls = '') => raw(`<svg class="mascot ${cls}" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">${MASCOT[dim] || ''}</svg>`);

// ---------- Ikon cuaca (mood tracker) ----------
const cloud = (x, y, s, fill) => `<path transform="translate(${x} ${y}) scale(${s})" d="M18 40h44a14 14 0 0 0 0-28 20 20 0 0 0-38-4A16 16 0 0 0 18 40z" fill="${fill}"/>`;
const WEATHER = {
  CERAH: `<g class="w-spin" style="transform-origin:50px 50px"><g stroke="#F5B301" stroke-width="5" stroke-linecap="round">${[...Array(8)].map((_, i) => `<line x1="50" y1="8" x2="50" y2="18" transform="rotate(${i * 45} 50 50)"/>`).join('')}</g></g>
    <circle cx="50" cy="50" r="24" fill="#FFC93C"/>${face(50, 48, 0.75)}`,
  BERAWAN: `<g class="w-bob"><circle cx="38" cy="38" r="18" fill="#FFC93C"/></g><g class="w-drift">${cloud(14, 34, 1.05, '#E4EEFA')}</g>${face(52, 64, 0.62)}`,
  BERANGIN: `<g class="w-drift">${cloud(18, 18, 0.95, '#DDEAF7')}</g><g class="w-wind" stroke="#71C5E8" stroke-width="5" fill="none" stroke-linecap="round">
    <path d="M10 70h48a8 8 0 1 0-8-8"/><path d="M18 84h56a8 8 0 1 1-8 8"/></g>
    <g fill="#1B2559"><ellipse cx="44" cy="40" rx="2.4" ry="3.2"/><ellipse cx="60" cy="40" rx="2.4" ry="3.2"/></g><path d="M45 52q7-4 14 0" stroke="#1B2559" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  HUJAN: `${cloud(14, 12, 1.05, '#B9CBE3')}<g class="w-rain" stroke="#3E7BD6" stroke-width="4" stroke-linecap="round"><line x1="34" y1="70" x2="30" y2="82"/><line x1="52" y1="72" x2="48" y2="84"/><line x1="70" y1="70" x2="66" y2="82"/></g>
    <g fill="#1B2559"><ellipse cx="44" cy="38" rx="2.4" ry="3.2"/><ellipse cx="60" cy="38" rx="2.4" ry="3.2"/></g><path d="M45 52q7-6 14 0" stroke="#1B2559" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  BADAI: `${cloud(12, 8, 1.1, '#6E7499')}<path class="w-flash" d="M52 58 40 80h10l-6 16 18-24H52l8-14z" fill="#FFD23F"/>
    <g class="w-rain" stroke="#9AA5C8" stroke-width="4" stroke-linecap="round"><line x1="28" y1="66" x2="24" y2="78"/><line x1="76" y1="66" x2="72" y2="78"/></g>
    <g stroke="#1B2559" stroke-width="2.4" stroke-linecap="round"><path d="M40 32l7 3M66 32l-7 3"/></g><g fill="#1B2559"><circle cx="44" cy="40" r="2.6"/><circle cx="62" cy="40" r="2.6"/></g><path d="M46 50q7-5 14 0" stroke="#1B2559" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
};
export const weather = (code, size = 64, animated = true) => raw(`<svg class="weather ${animated ? 'anim' : ''}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${WEATHER[code] || ''}</svg>`);

// ---------- Ilustrasi kartu timeline ----------
const SCENE = {
  run: ['#DCEBFF', '🏃‍♀️🏃🏃‍♂️'], donor: ['#FFE3E6', '🩸❤️'], soul: ['#FDE9F0', '💙🌿'], talks: ['#E6F0FC', '🎙️✨'], money: ['#FDF2DC', '💰📈'],
  badminton: ['#E3F6EF', '🏸🏆'], mcu: ['#E6F0FC', '🩺💪'], physic: ['#E6F0FC', '💪'], social: ['#E3F6EF', '🤝'], financial: ['#FDF2DC', '💰'], info: ['#EEF2F8', '📣'],
};
export const scene = (key) => { const [bg, e] = SCENE[key] || SCENE.info; return raw(`<div class="scene" style="background:${bg}"><span>${e}</span></div>`); };
