'use strict';
// Pengganti node:crypto di peramban: hanya randomInt (kupon Wellness Day, kode hadir Talks, koreksi poin).
function randomInt(min, max) {
  if (max === undefined) { max = min; min = 0; }
  const range = max - min; const limit = Math.floor(2 ** 32 / range) * range; const a = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(a); while (a[0] >= limit); // tanpa bias modulo
  return min + (a[0] % range);
}
module.exports = { randomInt };
