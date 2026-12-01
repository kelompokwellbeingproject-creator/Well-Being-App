'use strict';
// Penamaan unit dummy harus sesuai "Daftar Nama Unit Kerja BRI" (server/data/bri-units.js).
const path = require('node:path'); const fs = require('node:fs'); const os = require('node:os');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-units-'));
process.env.WB_DATA_DIR = dir; process.env.WB_DB_FILE = path.join(dir, 't.db');
const test = require('node:test'); const assert = require('node:assert');
const { seed } = require('../server/seed'); const db = require('../server/db'); const BRI = require('../server/data/bri-units');

test('Nama RO, RAO, KC, dan Group Kantor Pusat sesuai daftar resmi', () => {
  seed();
  const units = db.all('SELECT * FROM units');
  const ro = units.filter((u) => u.type === 'RO');
  assert.equal(ro.length, 18);
  for (const u of ro) assert.ok(BRI.REGIONS.some((r) => `Regional Office ${r.city}` === u.name), u.name);
  const rao = units.filter((u) => u.type === 'RAO');
  assert.equal(rao.length, 18);
  for (const u of rao) assert.ok(BRI.AUDIT_REGIONS.some((r) => `Regional Audit Office ${r.city}` === u.name), u.name);
  for (const u of units.filter((x) => x.type === 'KC')) {
    const region = BRI.REGIONS.find((r) => `RO-${r.code}` === u.ro_id);
    assert.ok(region.kcs.includes(u.name), `${u.name} harus KC resmi di ${region.city}`);
  }
  for (const u of units.filter((x) => x.type === 'GROUP')) assert.ok(BRI.KP_UNITS.includes(u.name) || BRI.AUDIT_KP.includes(u.name), u.name);
  for (const u of units.filter((x) => ['KCP', 'KK', 'UNIT'].includes(x.type))) assert.ok(units.find((p) => p.id === u.parent_id)?.type === 'KC', 'UKO dummy berada di bawah KC resmi');
});
