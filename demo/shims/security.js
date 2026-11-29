'use strict';
// Versi demo: TIDAK aman untuk data nyata. Hanya meniru antarmuka server/lib/security.js.
function cyrb(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}
const sha256 = (s) => cyrb(String(s), 1) + cyrb(String(s), 2);
module.exports = {
  hashPassword: (pw) => 'demo$' + sha256(pw),
  verifyPassword: (pw, stored) => stored === 'demo$' + sha256(pw),
  newToken: () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join(''),
  sha256,
  encrypt: (s) => (s == null || s === '' ? null : 'demo:' + s),
  decrypt: (s) => (s ? String(s).replace(/^demo:/, '') : null),
  pseudoId: (id) => 'R-' + cyrb('riset-' + id).slice(0, 10).toUpperCase(),
};
