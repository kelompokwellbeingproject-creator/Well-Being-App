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

// ---------- Maskot / logo 4 aspek ----------
const face = (cx, cy, s = 1) => `<g fill="#1B2559"><ellipse cx="${cx - 9 * s}" cy="${cy}" rx="${3 * s}" ry="${4 * s}"/><ellipse cx="${cx + 9 * s}" cy="${cy}" rx="${3 * s}" ry="${4 * s}"/></g>
  <circle cx="${cx - 7.8 * s}" cy="${cy - 1.4 * s}" r="${1 * s}" fill="#fff"/><circle cx="${cx + 10.2 * s}" cy="${cy - 1.4 * s}" r="${1 * s}" fill="#fff"/>
  <path d="M${cx - 6 * s} ${cy + 8 * s} q${6 * s} ${6 * s} ${12 * s} 0" stroke="#1B2559" stroke-width="${2.4 * s}" fill="none" stroke-linecap="round"/>
  <ellipse cx="${cx - 15 * s}" cy="${cy + 6 * s}" rx="${4 * s}" ry="${2.4 * s}" fill="#FF8FA8" opacity=".55"/><ellipse cx="${cx + 15 * s}" cy="${cy + 6 * s}" rx="${4 * s}" ry="${2.4 * s}" fill="#FF8FA8" opacity=".55"/>`;
const MASCOT = {
  PHYSIC: `<defs><linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5FA2F0"/><stop offset="1" stop-color="#0857C3"/></linearGradient></defs>
    <ellipse cx="60" cy="112" rx="30" ry="5" fill="#0857C3" opacity=".12"/>
    <path d="M60 18c26 0 40 20 40 46s-16 42-40 42-40-16-40-42 14-46 40-46z" fill="url(#gP)"/>
    <path d="M24 42c20-10 52-10 72 0" stroke="#FF7A45" stroke-width="9" stroke-linecap="round" fill="none"/>
    <rect x="2" y="66" width="10" height="22" rx="3" fill="#1B2559"/><rect x="11" y="74" width="12" height="6" rx="2" fill="#1B2559"/>
    <rect x="108" y="66" width="10" height="22" rx="3" fill="#1B2559"/><rect x="97" y="74" width="12" height="6" rx="2" fill="#1B2559"/>${face(60, 64)}`,
  SOUL: `<defs><linearGradient id="gS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF9EC0"/><stop offset="1" stop-color="#E8578A"/></linearGradient></defs>
    <ellipse cx="60" cy="112" rx="30" ry="5" fill="#E8578A" opacity=".15"/>
    <path d="M60 104C28 82 12 64 12 44c0-14 11-26 25-26 10 0 18 5 23 13 5-8 13-13 23-13 14 0 25 12 25 26 0 20-16 38-48 60z" fill="url(#gS)"/>
    <path d="M30 32c4-6 10-8 16-7" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6" fill="none"/>${face(60, 56)}`,
  SOCIAL: `<defs><linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4FD3A5"/><stop offset="1" stop-color="#16946C"/></linearGradient></defs>
    <ellipse cx="60" cy="112" rx="36" ry="5" fill="#16946C" opacity=".15"/>
    <circle cx="26" cy="70" r="20" fill="#9BE7CB"/><circle cx="94" cy="70" r="20" fill="#9BE7CB"/>
    <g fill="#1B2559"><circle cx="20" cy="68" r="2.4"/><circle cx="32" cy="68" r="2.4"/><circle cx="88" cy="68" r="2.4"/><circle cx="100" cy="68" r="2.4"/></g>
    <path d="M60 20c24 0 36 18 36 42s-14 44-36 44-36-20-36-44 12-42 36-42z" fill="url(#gC)"/>${face(60, 60)}
    <path d="M24 92c10 8 20 6 26 0M96 92c-10 8-20 6-26 0" stroke="#16946C" stroke-width="6" stroke-linecap="round" fill="none"/>`,
  FINANCIAL: `<defs><linearGradient id="gF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD15C"/><stop offset="1" stop-color="#E59A12"/></linearGradient></defs>
    <ellipse cx="60" cy="112" rx="30" ry="5" fill="#E59A12" opacity=".18"/>
    <circle cx="60" cy="62" r="44" fill="url(#gF)"/><circle cx="60" cy="62" r="36" fill="none" stroke="#FFF3C4" stroke-width="4" opacity=".8"/>
    <path d="M96 18l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FFD15C"/>${face(60, 60)}
    <text x="60" y="96" font-size="14" font-weight="800" text-anchor="middle" fill="#9A5B00" font-family="sans-serif">Rp</text>`,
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
