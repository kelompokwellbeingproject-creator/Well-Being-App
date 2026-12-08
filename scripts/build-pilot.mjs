// Ubah workbook hasil piloting menjadi dataset AGREGAT untuk seed: node scripts/build-pilot.mjs <file.xlsx> [out.json]
// Workbook (berisi data responden) TIDAK disimpan di repositori; hanya keluaran agregat (n ≥ 5) yang di-commit.
import { readFileSync, writeFileSync } from 'node:fs';
import { readXlsx } from '../public/js/xlsx.js';
import { parsePilotWorkbook } from '../public/js/pilot-parse.js';

const [file, out = 'server/data/pilot-2026-12.json'] = process.argv.slice(2);
if (!file) { console.error('Pemakaian: node scripts/build-pilot.mjs <workbook.xlsx> [out.json]'); process.exit(1); }
const buf = readFileSync(file);
const wb = await readXlsx(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const ds = parsePilotWorkbook(wb.sheets, { minN: 5 });
writeFileSync(out, JSON.stringify(ds));
console.log(`OK: ${ds.n} responden → ${ds.units.length} unit, ${ds.groups.length} variabel kelompok, ${ds.items.length} butir. Ditulis ke ${out}`);
