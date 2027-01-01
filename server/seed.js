'use strict';
// Data dummy dibuat dalam waktu WIB, apa pun zona waktu mesin (mis. server cloud UTC).
process.env.TZ = process.env.TZ || 'Asia/Jakarta';
// Seed data DUMMY (simulasi HRIS) — seluruh nama, PN, dan data pegawai bersifat fiktif.
const fs = require('node:fs');
const db = require('./db');
const params = require('./lib/params');
const R = require('./lib/rules');
const { hashPassword, encrypt } = require('./lib/security');
const C = require('./catalog');
const INI = require('./catalog-initiatives');
const PILOT = require('./data/pilot-2026-12.json'); // agregat hasil piloting (tanpa data individu)

const DEMO_PASSWORD = 'Wellbeing@2026';
let seedState = 20261129;
function rnd() { // mulberry32 deterministik
  let t = (seedState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (a) => a[Math.floor(rnd() * a.length)];
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Φ(x) — CDF normal baku (Abramowitz–Stegun 7.1.26), untuk memetakan skor laten ke sebaran jawaban piloting.
const normCdf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2); const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2); return x >= 0 ? (1 + e) / 2 : (1 - e) / 2; };
const iso = (d) => new Date(d).toISOString();
const ymd = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const at = (dateStr, hm) => new Date(`${dateStr}T${hm}:00`);

const FIRST_M = ['Andi', 'Budi', 'Dimas', 'Eko', 'Fajar', 'Gilang', 'Hendra', 'Irfan', 'Joko', 'Kevin', 'Lukman', 'Mahesa', 'Nanda', 'Oki', 'Putra', 'Raka', 'Satria', 'Taufik', 'Umar', 'Wahyu', 'Yoga', 'Zaki', 'Arif', 'Bayu', 'Dani', 'Rizky', 'Galih', 'Hafiz', 'Ilham', 'Teguh'];
const FIRST_F = ['Ayu', 'Bunga', 'Citra', 'Dewi', 'Eka', 'Fitri', 'Gita', 'Hana', 'Indah', 'Jihan', 'Kartika', 'Laras', 'Maya', 'Nadia', 'Olivia', 'Putri', 'Rani', 'Sari', 'Tiara', 'Utami', 'Vina', 'Wulan', 'Yuni', 'Zahra', 'Anisa', 'Dinda', 'Mega', 'Nurul', 'Ratna', 'Salsa'];
const LAST = ['Pratama', 'Saputra', 'Wijaya', 'Santoso', 'Hidayat', 'Nugroho', 'Kurniawan', 'Siregar', 'Nasution', 'Simanjuntak', 'Lestari', 'Rahmawati', 'Susanti', 'Wibowo', 'Setiawan', 'Hakim', 'Gunawan', 'Halim', 'Putri', 'Anggraini', 'Pane', 'Sembiring', 'Tanjung', 'Harahap', 'Purba', 'Daulay', 'Manurung', 'Wardani', 'Permana', 'Utomo'];

// Nama unit mengikuti "Daftar Nama Unit Kerja BRI" (server/data/bri-units.js).
const BRI = require('./data/bri-units');
// Kantor Pusat: Group resmi yang diberi pegawai dummy. Desk di bawah Group bersifat dummy (tidak ada di daftar sumber).
const UNITS = [
  ['KP', 'Kantor Pusat', 'KP', null],
  ['GRP-CTR', 'Culture Transformation Group', 'GROUP', 'KP'],
  ['GRP-HCBP', 'Human Capital Business Partner 1 Group', 'GROUP', 'KP'],
  ['GRP-HCS', 'Human Capital Service Group', 'GROUP', 'KP'],
  ['GRP-DGT', 'Digital Retail Banking Group', 'GROUP', 'KP'],
  ['DSK-DCH', 'Desk Digital Channel', 'DIVISI', 'GRP-DGT'],
  ['DSK-DAN', 'Desk Data Analytics', 'DIVISI', 'GRP-DGT'],
  ['DSK-UX', 'Desk UX Research', 'DIVISI', 'GRP-DGT'],
  ['GRP-ITO', 'IT DC Infrastructure & Operations Group', 'GROUP', 'KP'],
  ['GRP-RMG', 'Enterprise & Market Risk Group', 'GROUP', 'KP'],
  ['GRP-CMP', 'Compliance Group', 'GROUP', 'KP'],
  ['GRP-MBD', 'Micro Business Development Group', 'GROUP', 'KP'],
  ['GRP-TRS', 'Treasury Business Group', 'GROUP', 'KP'],
  ['GRP-CX', 'Customer Experience Group', 'GROUP', 'KP'],
  ['AUD-KP', 'Internal Audit Sub Directorate', 'GROUP', 'KP'],
].map((u) => { if (u[2] === 'GROUP' && u[0] !== 'AUD-KP' && !BRI.KP_UNITS.includes(u[1])) throw new Error(`Nama ${u[1]} tidak ada di daftar unit kerja`); return u; });
// 18 Regional Office resmi; 2 KC resmi per RO diberi pegawai dummy beserta KCP/Kantor Kas/BRI Unit dummy di bawahnya.
const ROS = BRI.REGIONS.map((r) => [`RO-${r.code}`, `Regional Office ${r.city}`, r.pick, r.no]);
// 18 Regional Audit Office (Audit Region) — wilayah koordinasi tersendiri (RO/RAO pada matriks kewenangan).
const RAOS = BRI.AUDIT_REGIONS.map((a) => [`RAO-${a.code}`, `Regional Audit Office ${a.city}`, a.no]);
// Efek laten per wilayah/unit untuk membuat dashboard realistis (DUMMY).
const UKO_NAMES = ['Pasar Baru', 'Kota', 'Timur', 'Barat', 'Utara', 'Selatan', 'Alun-Alun', 'Stasiun', 'Pelabuhan', 'Plaza'];
const UNIT_NAMES = ['Sukamaju', 'Mekarsari', 'Tanjung', 'Sumber Rejeki', 'Karanganyar', 'Cempaka', 'Margahayu', 'Bojong', 'Sidomulyo', 'Lembah Hijau', 'Kebon Jeruk', 'Pasirjaya'];
const EFFECT = {
  'RO-JKT1-KC1-U1': { SOUL: -1.0, SOCIAL: -0.3 }, 'RO-BDG-KC2-U2': { PHYSIC: -0.8 }, 'RO-SBY-KC1-KCP1': { FINANCIAL: -0.5 },
  'RO-MDN': { SOUL: -0.75, SOCIAL: -0.2 }, 'RO-SBY': { FINANCIAL: -0.45 }, 'GRP-ITO': { SOUL: -0.45, PHYSIC: -0.3 },
  'RO-DPS': { SOUL: 0.25, SOCIAL: 0.25 }, 'RO-MKS': { PHYSIC: -0.35 }, 'GRP-CTR': { SOCIAL: 0.3 },
};
const POSITIONS = {
  RAO: ['Auditor', 'Senior Auditor', 'Auditor Madya', 'Supervisor Audit', 'Analis Audit'],
  KC: ['Teller', 'Customer Service', 'Relationship Manager', 'Mantri', 'Associate Account Officer', 'Supervisor Operasional', 'Funding Officer'],
  RO: ['Staf Bisnis Regional', 'Analis SDM Regional', 'Officer Operasional', 'Asisten Manajer'],
  KP: ['Officer', 'Senior Officer', 'Assistant Manager', 'Manager', 'Analis', 'Engineer', 'Data Scientist'],
};

function reset() {
  if (fs.existsSync(db.DB_FILE)) { for (const s of ['', '-wal', '-shm']) try { fs.unlinkSync(db.DB_FILE + s); } catch {} }
  db.open(); db.migrate(); params.seedDefaults();
}

/**
 * Periode assessment contoh: 4 jendela terakhir yang SUDAH lewat (relatif terhadap hari ini, lintas tahun), ditambah jendela yang sedang dibuka.
 * Jangan menempelkan ke tahun berjalan: pada Januari–Februari seluruh jendela tahun itu masih di masa depan dan dashboard menjadi kosong.
 */
function demoPeriods(now, months) {
  const DRIFT = [{ PHYSIC: -0.15 }, { PHYSIC: -0.1, SOUL: 0.05 }, { PHYSIC: 0, SOUL: 0.1 }, { PHYSIC: 0.1, SOCIAL: 0.05, SOUL: 0.05 }];
  const RATE = [0.72, 0.78, 0.82, 0.85];
  const cur = new Date(now.getFullYear(), now.getMonth(), 1);
  const per = (d, x) => ({ code: R.periodOf(d, months), date: R.ymdLocal(d).slice(0, 8), ...x });
  const past = [];
  for (let d = new Date(cur); past.length < 4;) { d = new Date(d.getFullYear(), d.getMonth() - 1, 1); if (R.isWindowOpen(d, months)) past.unshift(d); }
  const out = past.map((d, i) => per(d, { inst: i ? 'WBA-34' : 'WB-MINI', rate: RATE[i], drift: DRIFT[i] }));
  // Jendela berjalan: sebagian pegawai sudah mengisi (tanggal 1 s.d. kemarin).
  if (R.isWindowOpen(now, months) && now.getDate() > 2) out.push(per(cur, { inst: 'WBA-34', rate: 0.64, drift: { PHYSIC: 0.15, SOCIAL: 0.05, SOUL: 0 }, maxDay: now.getDate() - 1 }));
  return out;
}

/** Siklus monitoring contoh yang sedang berjalan: Oktober–Maret (Semester II) atau April–September (Semester I). */
function demoCycle(now, months) {
  const m = now.getMonth() + 1; const second = m >= 10 || m <= 3;
  const y = m <= 3 ? now.getFullYear() - 1 : now.getFullYear();
  const start = new Date(y, second ? 9 : 3, 1);
  /** Tanggal relatif terhadap awal siklus: bulan ke-n, tanggal d (0 = akhir bulan tersebut). */
  const on = (n, d = 0) => R.ymdLocal(d ? new Date(start.getFullYear(), start.getMonth() + n, d) : new Date(start.getFullYear(), start.getMonth() + n + 1, 0));
  const step = (n, activity) => ({ tw: R.twInfo(R.twOf(new Date(`${on(n)}T12:00:00`))).label, date: on(n), activity });
  const period = R.periodOf(new Date(+start - 864e5), months);
  return { period, title: `Siklus Monitoring Wellbeing Semester ${second ? 'II' : 'I'} ${y}`, start: on(0, 1), end: on(5), on, plan: [
    step(0, `Pengumpulan data assessment ${R.periodLabel(period)} & konsolidasi awal`), step(1, 'Analisis, validasi, dan penetapan RO perhatian khusus'),
    step(3, 'Pelaksanaan action plan regional & UKO'), step(5, 'Monitoring progres, evaluasi efektivitas, rencana next cycle')] };
}

function seed() {
  reset();
  const now = new Date();
  const pwHash = hashPassword(DEMO_PASSWORD);
  const months = R.parseMonths(params.str('period_months'));
  const cut = { baik: params.num('cutoff_baik'), penguatan: params.num('cutoff_penguatan') };

  db.tx(() => {
    // ---------- Unit kerja ----------
    const unitPath = {};
    const addUnit = (id, name, type, parent, ro) => {
      const p = (parent ? unitPath[parent] : '/') + id + '/';
      unitPath[id] = p;
      db.run('INSERT INTO units(id,name,type,parent_id,ro_id,path) VALUES(?,?,?,?,?,?)', id, name, type, parent, ro, p);
    };
    for (const [id, n, t, p] of UNITS) addUnit(id, n, t, p, 'KP');
    const kcUnits = [];
    for (const [id, n] of RAOS) addUnit(id, n, 'RAO', null, id);
    for (const [id, n, kcs] of ROS) {
      addUnit(id, n, 'RO', null, id);
      kcs.forEach((kc, i) => {
        const kid = `${id}-KC${i + 1}`; addUnit(kid, kc, 'KC', id, id); kcUnits.push(kid);
        // UKO di bawah KC: KCP, Kantor Kas, dan BRI Unit (nama fiktif)
        const city = kc.replace(/^KC /, '').split(' ')[0].replace(/-.*/, '');
        addUnit(`${kid}-KCP1`, `KCP ${city} ${UKO_NAMES[(i * 3 + id.length) % UKO_NAMES.length]}`, 'KCP', kid, id);
        addUnit(`${kid}-KK1`, `Kantor Kas ${city} ${UKO_NAMES[(i * 5 + id.length + 2) % UKO_NAMES.length]}`, 'KK', kid, id);
        addUnit(`${kid}-U1`, `BRI Unit ${UNIT_NAMES[(i * 2 + id.length) % UNIT_NAMES.length]}`, 'UNIT', kid, id);
        addUnit(`${kid}-U2`, `BRI Unit ${UNIT_NAMES[(i * 2 + id.length + 5) % UNIT_NAMES.length]}`, 'UNIT', kid, id);
      });
    }

    // ---------- Instrumen ----------
    const itemsByInst = {};
    for (const ins of C.INSTRUMENTS) {
      const { lastInsertRowid: iid } = db.run('INSERT INTO instruments(code,name,kind,version,status,description,source) VALUES(?,?,?,?,?,?,?)', ins.code, ins.name, ins.kind, ins.version, ins.status, ins.description, ins.source || null);
      itemsByInst[ins.code] = { id: Number(iid), items: [] };
      ins.items.forEach(([code, dim, text, rev, rf, facet, type], i) => {
        const ind = C.indicatorOf(code);
        const { lastInsertRowid } = db.run('INSERT INTO items(instrument_id,code,dimension,facet,answer_type,text,indicator,tip,reverse,red_flag_threshold,order_no) VALUES(?,?,?,?,?,?,?,?,?,?,?)', iid, code, dim, facet || null, type || 'LIKERT5', text, ind.indicator, ind.tip, rev ? 1 : 0, rf ?? null, i + 1);
        itemsByInst[ins.code].items.push({ id: Number(lastInsertRowid), code, dimension: dim, facet: facet || null, answer_type: type || 'LIKERT5', reverse: rev ? 1 : 0, red_flag_threshold: rf ?? null });
      });
    }

    // ---------- Program, peta rekomendasi, komunitas, konten ----------
    const progId = {};
    for (const [code, name, dim, kind, desc, prov, rec, effort, stage, action] of C.PROGRAMS) {
      const r = db.run('INSERT INTO programs(code,name,dimension,kind,description,provider,recurring,effort,career_stage,action) VALUES(?,?,?,?,?,?,?,?,?,?)', code, name, dim, kind, desc, prov, rec, effort, stage, action);
      progId[code] = Number(r.lastInsertRowid);
    }
    for (const [code, name, dim, kind, desc, prov, rec, effort, stage, action, life] of INI.PROGRAMS) // Program Inisiatif 2.0
      progId[code] = Number(db.run('INSERT INTO programs(code,name,dimension,kind,description,provider,recurring,effort,career_stage,action,life_stage,featured) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', code, name, dim, kind, desc, prov, rec, effort, stage, action, life, 0).lastInsertRowid);
    for (const [dim, cat, codes] of C.REC_MAP) codes.forEach((c, i) => db.run('INSERT INTO recommendation_map(dimension,category,program_code,priority) VALUES(?,?,?,?)', dim, cat, c, i + 1));
    const commId = {};
    for (const [code, name, cat, dim, desc, emoji] of C.COMMUNITIES) {
      const x = C.COMMUNITY_EXTRAS[code] || {}; const pf = INI.COMMUNITY_PROFILE[code] || {};
      const wall = (pf.wall || []).map(([title, year, note]) => ({ title, year, note }));
      commId[code] = Number(db.run('INSERT INTO communities(code,name,category,dimension,description,emoji,schedule,pic,links,requires_approval,wall) VALUES(?,?,?,?,?,?,?,?,?,?,?)', code, name, cat, dim, desc, emoji, x.schedule || pf.schedule || null, x.pic || null, x.links ? JSON.stringify(x.links) : null, 1, wall.length ? JSON.stringify(wall) : null).lastInsertRowid);
    }
    C.CONTENTS.forEach(([title, type, dim, summary, dur, stage, series, pcode], i) => {
      const body = `${summary}\n\nBeberapa langkah yang bisa kamu coba mulai minggu ini:\n• Mulai dari langkah kecil yang paling mudah kamu lakukan.\n• Catat perkembanganmu di aplikasi agar terlihat kemajuannya.\n• Ajak rekan kerja atau keluarga supaya lebih konsisten.\n\nIngat, setiap orang punya ritmenya masing-masing. Tidak apa-apa untuk berproses pelan-pelan. Jika butuh teman bicara, tim Teman Cerita HSC siap mendengarkan secara rahasia.`;
      db.run('INSERT INTO contents(title,type,dimension,summary,body,media_url,duration_min,career_stage,series,program_code,published_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        title, type, dim, summary, body, type === 'ARTIKEL' ? null : 'demo', dur, stage, series, pcode, iso(new Date(now - (i * 3 + 1) * 864e5)));
    });
    INI.CONTENTS.forEach(([title, type, dim, summary, dur, topic, mod, pcode, series, points], i) => {
      const body = `${summary}\n\nPoin penting:\n${points.map((p) => `• ${p}`).join('\n')}\n\nMulailah dari satu langkah kecil minggu ini dan catat perkembanganmu. Konten ini bersifat edukasi umum, bukan pengganti konsultasi profesional.`;
      db.run('INSERT INTO contents(title,type,dimension,summary,body,media_url,duration_min,career_stage,series,program_code,published_at,topic,module_code,points) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        title, type, dim, summary, body, type === 'ARTIKEL' ? null : 'demo', dur, null, series, pcode, iso(new Date(now - (i * 2 + 2) * 864e5)), topic, mod, JSON.stringify(points));
    });

    // ---------- Pegawai (DUMMY HRIS) ----------
    const users = [];
    let pnSeq = 10000000;
    const addUser = (u) => {
      const pn = u.pn || String(++pnSeq + Math.floor(rnd() * 7));
      if (!u.pn) pnSeq = Number(pn);
      const r = db.run(`INSERT INTO users(pn,name,email,phone,password_hash,gender,birth_date,join_date,position,job_grade,employment_type,unit_id,ro_id,leads_unit_id,provider_type,onboarded_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, pn, u.name, 'email' in u ? u.email : `${u.name.toLowerCase().replace(/[^a-z]+/g, '.')}@bri.co.id`, 'phone' in u ? u.phone : `08${Math.floor(1e9 + rnd() * 8e9)}`,
        pwHash, u.gender, u.birth_date, u.join_date, u.position, u.job_grade, u.employment_type || 'Tetap', u.unit_id, u.ro_id, u.leads_unit_id || null, u.provider_type || null, u.onboarded_at === undefined ? iso(u.join_date) : u.onboarded_at);
      const id = Number(r.lastInsertRowid);
      if (u.functional) db.run("UPDATE users SET account_type='FUNGSIONAL' WHERE id=?", id);
      else db.run('INSERT INTO user_roles(user_id,role) VALUES(?,?)', id, 'PEKERJA');
      for (const role of u.roles || []) db.run('INSERT INTO user_roles(user_id,role) VALUES(?,?)', id, role);
      const full = { ...u, id, pn };
      if (!u.noPopulation) users.push(full);
      return full;
    };
    const randomPerson = (unit_id, ro_id, type) => {
      const g = rnd() < 0.48 ? 'P' : 'L';
      const name = `${pick(g === 'P' ? FIRST_F : FIRST_M)} ${pick(LAST)}`;
      const age = Math.floor(clamp(23 + Math.abs(gauss()) * 11 + rnd() * 6, 22, 55));
      const by = now.getFullYear() - age;
      const tenure = Math.floor(clamp((age - 22) * rnd(), 0, 33));
      const jy = Math.max(by + 21, now.getFullYear() - tenure);
      const jg = clamp(Math.round(6 + tenure / 3 + gauss()), 5, 17);
      return { name, gender: g, birth_date: `${by}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 28)).padStart(2, '0')}`,
        join_date: `${jy}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 28)).padStart(2, '0')}`,
        position: pick(POSITIONS[type]), job_grade: jg, unit_id, ro_id };
    };

    // Akun demo
    const demo = {};
    // Akun pribadi (pegawai) — tidak lagi memegang peran admin.
    demo.dewi = addUser({ pn: '90000001', name: 'Dewi Kartikasari', gender: 'P', birth_date: '1982-04-12', join_date: '2006-03-01', position: 'Group Head Culture Transformation', job_grade: 16, unit_id: 'GRP-CTR', ro_id: 'KP', leads_unit_id: 'GRP-CTR', roles: ['ATASAN'] });
    demo.rizal = addUser({ pn: '90000002', name: 'Rizal Ramadhan', gender: 'L', birth_date: '1987-09-03', join_date: '2011-07-18', position: 'Regional HC Business Partner (RHCBP)', job_grade: 13, unit_id: 'RO-JKT1', ro_id: 'RO-JKT1' });
    // Akun FUNGSIONAL (tanpa identitas pribadi, bukan bagian populasi pegawai): Admin CTR & Admin per RO/RAO.
    // email/phone diisi tetap agar urutan bilangan acak seed tidak bergeser.
    const fn = (pn, name, position, ro_id, role) => addUser({ pn, name, position, ro_id, unit_id: null, roles: [role], functional: true, noPopulation: true, email: null, phone: null, gender: null, birth_date: null, join_date: null, job_grade: null, employment_type: 'Fungsional', onboarded_at: null });
    demo.ctr = fn('80000001', 'Admin CTR', 'Akun fungsional Super Admin — Culture Transformation Group', 'KP', 'SUPER_ADMIN');
    for (const r of BRI.REGIONS) {
      const no = String(r.no).padStart(2, '0'); const city = r.city;
      const a = fn(`810000${no}`, `Admin RO ${city}`, `Akun fungsional Admin Regional Office ${city}`, `RO-${r.code}`, 'ADMIN_RO');
      fn(`820000${no}`, `Admin RAO ${city}`, `Akun fungsional Admin Regional Audit Office ${city}`, `RAO-${r.code}`, 'ADMIN_RO');
      if (r.code === 'JKT1') demo.ro = a;
    }
    demo.gh = addUser({ pn: '90000003', name: 'Hendra Wijaya', gender: 'L', birth_date: '1979-01-21', join_date: '2003-02-10', position: 'Group Head Digital Retail Banking', job_grade: 17, unit_id: 'GRP-DGT', ro_id: 'KP', leads_unit_id: 'GRP-DGT', roles: ['ATASAN'] });
    demo.rceo = addUser({ pn: '90000004', name: 'Sri Handayani', gender: 'P', birth_date: '1975-06-30', join_date: '1999-08-01', position: 'Regional CEO Jakarta 1', job_grade: 18, unit_id: 'RO-JKT1', ro_id: 'RO-JKT1', leads_unit_id: 'RO-JKT1', roles: ['ATASAN'] });
    demo.hsc = addUser({ pn: '90000005', name: 'Laras Puspitasari, M.Psi., Psikolog', gender: 'P', birth_date: '1988-02-14', join_date: '2022-01-01', position: 'Konselor HSC (Teman Cerita)', job_grade: null, unit_id: null, ro_id: null, provider_type: 'HSC', employment_type: 'Mitra', roles: ['PIHAK_KETIGA'], noPopulation: true });
    demo.cfp = addUser({ pn: '90000006', name: 'Yudha Prasetyo, CFP®', gender: 'L', birth_date: '1985-11-02', join_date: '2023-01-01', position: 'Certified Financial Planner', job_grade: null, unit_id: null, ro_id: null, provider_type: 'CFP', employment_type: 'Mitra', roles: ['PIHAK_KETIGA'], noPopulation: true });
    demo.doc = addUser({ pn: '90000007', name: 'dr. Andini Maharani', gender: 'P', birth_date: '1990-05-05', join_date: '2023-01-01', position: 'Dokter BRIMEDIKA', job_grade: null, unit_id: null, ro_id: null, provider_type: 'DOKTER', employment_type: 'Mitra', roles: ['PIHAK_KETIGA'], noPopulation: true });
    demo.hsc2 = addUser({ pn: '90000008', name: 'Bagas Aditya, M.Psi., Psikolog', gender: 'L', birth_date: '1989-03-11', join_date: '2022-01-01', position: 'Konselor HSC (Teman Cerita)', unit_id: null, ro_id: null, provider_type: 'HSC', employment_type: 'Mitra', roles: ['PIHAK_KETIGA'], noPopulation: true });
    demo.emp = addUser({ pn: '12345678', name: 'Rina Anggraini', gender: 'P', birth_date: '1990-12-02', join_date: '2015-08-03', position: 'Senior Officer Digital Channel', job_grade: 12, unit_id: 'DSK-DCH', ro_id: 'KP' });
    demo.kc = addUser({ pn: '90000009', name: 'Agus Setiawan', gender: 'L', birth_date: '1981-03-17', join_date: '2005-09-01', position: `Pimpinan Cabang ${ROS.find((r) => r[0] === 'RO-JKT1')[2][0]}`, job_grade: 15, unit_id: 'RO-JKT1-KC1', ro_id: 'RO-JKT1', leads_unit_id: 'RO-JKT1-KC1', roles: ['ATASAN'] });
    demo.newbie = addUser({ pn: '23456789', name: 'Bima Pratama', gender: 'L', birth_date: '2001-07-19', join_date: ymd(new Date(now - 12 * 864e5)), position: 'BFLP Officer Development Program', job_grade: 8, unit_id: 'RO-JKT1-KC1', ro_id: 'RO-JKT1', employment_type: 'BFLP', onboarded_at: null });

    // Populasi
    const plan = [['GRP-CTR', 'KP', 'KP', 11], ['GRP-HCBP', 'KP', 'KP', 12], ['GRP-HCS', 'KP', 'KP', 8], ['GRP-DGT', 'KP', 'KP', 3], ['DSK-DCH', 'KP', 'KP', 9], ['DSK-DAN', 'KP', 'KP', 8], ['DSK-UX', 'KP', 'KP', 3],
      ['GRP-ITO', 'KP', 'KP', 18], ['GRP-RMG', 'KP', 'KP', 12], ['GRP-CMP', 'KP', 'KP', 7], ['GRP-MBD', 'KP', 'KP', 9], ['GRP-TRS', 'KP', 'KP', 6], ['GRP-CX', 'KP', 'KP', 7], ['AUD-KP', 'KP', 'KP', 8]];
    for (const [id] of RAOS) plan.push([id, id, 'RAO', 6 + Math.floor(rnd() * 4)]);
    for (const [id] of ROS) {
      plan.push([id, id, 'RO', 6]);
      for (const k of ['KC1', 'KC2']) {
        plan.push([`${id}-${k}`, id, 'KC', k === 'KC1' ? 12 + Math.floor(rnd() * 5) : 9 + Math.floor(rnd() * 4)]);
        plan.push([`${id}-${k}-KCP1`, id, 'KC', 5 + Math.floor(rnd() * 4)]);
        plan.push([`${id}-${k}-KK1`, id, 'KC', 3 + Math.floor(rnd() * 3)]); // sering < 5 → disupresi
        plan.push([`${id}-${k}-U1`, id, 'KC', 5 + Math.floor(rnd() * 3)]);
        plan.push([`${id}-${k}-U2`, id, 'KC', 4 + Math.floor(rnd() * 4)]);
      }
    }
    for (const [unit, ro, type, n] of plan) for (let i = 0; i < n; i++) {
      const p = randomPerson(unit, ro, type);
      if (rnd() < 0.04) Object.assign(p, { employment_type: pick(['BFLP', 'Magang', 'Trainee', 'Executive Hire']) });
      addUser(p);
    }
    // Pimpinan & admin RO lain (dari populasi)
    const leaders = { 'GRP-CTR': demo.dewi.id };
    for (const [id] of ROS) {
      if (id !== 'RO-JKT1') {
        const inRo = users.filter((u) => u.unit_id === id);
        db.run('UPDATE users SET leads_unit_id=?, position=? WHERE id=?', id, `Regional CEO ${ROS.find((r) => r[0] === id)[1].replace('Regional Office ', '')}`, inRo[0].id); db.run('INSERT INTO user_roles VALUES(?,?)', inRo[0].id, 'ATASAN');
        db.run('UPDATE users SET position=? WHERE id=?', 'Regional HC Business Partner (RHCBP)', inRo[1].id); // pegawai; peran admin dipegang akun fungsional
      }
    }
    // Kepala Audit Region & admin (koordinator) setiap RAO
    for (const [id, name] of RAOS) {
      const inRao = users.filter((u) => u.unit_id === id);
      db.run('UPDATE users SET leads_unit_id=?, position=? WHERE id=?', id, `Kepala ${name}`, inRao[0].id); db.run('INSERT INTO user_roles VALUES(?,?)', inRao[0].id, 'ATASAN');
      db.run('UPDATE users SET position=? WHERE id=?', 'Koordinator HC RAO', inRao[1].id); // pegawai; peran admin dipegang akun fungsional
      // Akun demo tetap untuk RAO Jakarta 1
      if (id === 'RAO-JKT1') { db.run("UPDATE users SET pn='90000011' WHERE id=?", inRao[0].id); db.run("UPDATE users SET pn='90000010' WHERE id=?", inRao[1].id); }
    }
    // Pimpinan UKO (KC) sebagai Atasan — memantau agregat unitnya & melaksanakan tindak lanjut
    for (const kc of kcUnits) {
      if (kc === 'RO-JKT1-KC1') continue;
      const u = users.find((x) => x.unit_id === kc);
      db.run('UPDATE users SET leads_unit_id=?, position=? WHERE id=?', kc, 'Pimpinan Cabang', u.id); db.run('INSERT INTO user_roles VALUES(?,?)', u.id, 'ATASAN');
    }
    for (const g of ['GRP-ITO', 'GRP-RMG', 'GRP-HCBP', 'GRP-MBD']) {
      const u = users.find((x) => x.unit_id === g);
      db.run('UPDATE users SET leads_unit_id=?, position=? WHERE id=?', g, 'Group Head', u.id); db.run('INSERT INTO user_roles VALUES(?,?)', u.id, 'ATASAN');
    }

    // ---------- Hasil piloting (agregat) ----------
    db.run('INSERT INTO pilot_datasets(title,period_label,n,data,created_at) VALUES(?,?,?,?,?)', PILOT.title, PILOT.periodLabel, PILOT.n, JSON.stringify(PILOT), iso(new Date(now - 2 * 864e5)));

    // ---------- Assessment historis (DUMMY) — triwulanan, dikalibrasi ke sebaran jawaban piloting ----------
    // Mini assessment saat peluncuran, lalu assessment lengkap 34 butir pada jendela-jendela terakhir sebelum hari ini.
    const periods = demoPeriods(now, months);
    const hsc = [demo.hsc.id, demo.hsc2.id];
    // Sebaran jawaban & loading per butir dari piloting (skor sudah searah: makin tinggi makin baik).
    const PI = Object.fromEntries(PILOT.items.map((x) => [x.code, x]));
    const cumOf = (code) => { const d = PI[code]?.dist || [5, 20, 55, 20]; const t = d.reduce((a, b) => a + b, 0) || 1; let c = 0; return d.map((x) => (c += x / t)); };
    const CUM = {}; for (const x of Object.keys(PI)) CUM[x] = cumOf(x);
    const facetOf = (it) => it.facet || it.dimension;
    const insertAssessment = (u, per, latent, extraDays = 0) => {
      const inst = itemsByInst[per.inst];
      const day = String(clamp(2 + Math.floor(rnd() * 26) + extraDays, 1, per.maxDay || 28)).padStart(2, '0');
      const ts = at(per.date + day, `${String(8 + Math.floor(rnd() * 10)).padStart(2, '0')}:${String(Math.floor(rnd() * 59)).padStart(2, '0')}`);
      if (new Date(u.join_date) > ts || ts > now) return null;
      const answers = {};
      for (const it of inst.items) {
        const pts = R.pointsOf(it.answer_type);
        const lam = PI[it.code]?.loading || 0.7;
        const z = latent[facetOf(it)] + (per.drift[it.dimension] || 0) / 0.65;
        const q = normCdf(lam * z + Math.sqrt(1 - lam * lam) * gauss());
        const cum = CUM[it.code] || cumOf(it.code);
        let v = 1; while (v < pts && q > cum[v - 1]) v++;
        answers[it.id] = it.reverse ? pts + 1 - v : v; // simpan nilai mentah (sebelum dibalik)
      }
      const res = R.scoreAnswers(inst.items, answers, cut);
      const a = db.run('INSERT INTO assessments(user_id,instrument_id,status,period_code,is_voluntary,red_flag,overall,started_at,updated_at,submitted_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
        u.id, inst.id, 'SUBMITTED', per.code, 0, res.redFlag ? 1 : 0, res.overall, iso(ts - 600e3), iso(ts), iso(ts));
      const aid = Number(a.lastInsertRowid);
      for (const [iid, v] of Object.entries(answers)) db.run('INSERT INTO answers VALUES(?,?,?)', aid, Number(iid), v);
      for (const [d, s] of Object.entries(res.dims)) db.run('INSERT INTO scores VALUES(?,?,?,?)', aid, d, s.score, s.category);
      for (const [f, s] of Object.entries(res.facets)) db.run('INSERT INTO facet_scores VALUES(?,?,?,?,?)', aid, f, s.pillar, s.score, s.category);
      return { aid, res, ts };
    };
    // Skor laten (z) per subdimensi: faktor umum + pilar + subdimensi; efek unit (skala Likert lama) dikonversi ke SD.
    const latentOf = (u, fixed) => {
      const e = { ...(EFFECT[u.ro_id] || {}), ...(EFFECT[u.unit_id] || {}) };
      const g = gauss();
      const pz = Object.fromEntries(R.DIMENSIONS.map((d) => [d, fixed ? (fixed[d] - 3.45) / 0.65 : 0.75 * g + 0.66 * gauss() + (e[d] || 0) / 0.65]));
      const fz = {};
      for (const [f, x] of Object.entries(R.FACETS)) fz[f] = x.pillar === 'CONTEXT' ? (f === 'WDD' ? 0.7 * pz.SOUL : 0.7 * pz.SOCIAL) + 0.71 * gauss() : 0.85 * pz[x.pillar] + 0.53 * gauss();
      return { ...pz, ...fz };
    };
    const latentMap = new Map();
    for (const u of users) {
      if (u.id === demo.newbie.id) continue;
      const latent = u.id === demo.emp.id ? latentOf(u, { PHYSIC: 3.0, SOUL: 2.95, SOCIAL: 3.75, FINANCIAL: 2.35 }) : latentOf(u);
      latentMap.set(u.id, latent);
      const allowT2 = rnd() < 0.75 ? 1 : 0;
      let consented = false;
      periods.forEach((per, pi) => {
        if (u.id !== demo.emp.id && rnd() > per.rate) return;
        if (u.id === demo.emp.id && per.maxDay) return; // akun demo Rina belum mengisi TW berjalan → dapat mencoba assessment 34 butir
        const r = insertAssessment(u, per, latent);
        if (!r) return;
        if (!consented) { db.run('INSERT INTO consents(user_id,version,purposes,allow_tier2,given_at) VALUES(?,?,?,?,?)', u.id, '1.0', 'ALL', allowT2, iso(r.ts - 700e3)); consented = true; }
        const tier = R.riskTier(r.res);
        if (tier && pi === periods.length - 1 && u.id !== demo.emp.id) {
          const created = r.ts;
          if (tier === 2 && allowT2) {
            const st = pick(['DIHUBUNGI', 'PENDAMPINGAN', 'SELESAI', 'MENUNGGU_KONTAK']);
            db.run('INSERT INTO referrals(user_id,assessment_id,tier,status,consent_contact,provider_id,due_at,created_at,responded_at,contacted_at) VALUES(?,?,?,?,?,?,?,?,?,?)', u.id, r.aid, 2, st, 1, pick(hsc), iso(+created + 24 * 36e5), iso(created), iso(created), st === 'MENUNGGU_KONTAK' ? null : iso(+created + 10 * 36e5));
          } else if (tier === 1) {
            const agree = rnd() < 0.55;
            const st = agree ? pick(['DIHUBUNGI', 'PENDAMPINGAN', 'SELESAI', 'SELESAI']) : 'DITOLAK';
            db.run('INSERT INTO referrals(user_id,assessment_id,tier,status,consent_contact,provider_id,due_at,created_at,responded_at,contacted_at,reminder_sent_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)', u.id, r.aid, 1, st, agree ? 1 : 0, agree ? pick(hsc) : null,
              agree ? iso(R.addWorkdays(created, 3)) : null, iso(created), iso(created), agree ? iso(+created + 2 * 864e5) : null, agree ? null : iso(+created + 7 * 864e5));
          }
        }
      });
    }
    // Rujukan aktif untuk demo HSC (dibuat "kemarin" & "hari ini")
    const active = users.filter((u) => u.ro_id === 'RO-MDN').slice(0, 2);
    db.run('INSERT INTO referrals(user_id,tier,status,consent_contact,provider_id,due_at,created_at,responded_at) VALUES(?,?,?,?,?,?,?,?)', active[0].id, 2, 'MENUNGGU_KONTAK', 1, demo.hsc.id, iso(+now + 20 * 36e5), iso(+now - 4 * 36e5), iso(+now - 4 * 36e5));
    db.run('INSERT INTO referrals(user_id,tier,status,consent_contact,provider_id,due_at,created_at,responded_at) VALUES(?,?,?,?,?,?,?,?)', active[1].id, 1, 'MENUNGGU_KONTAK', 1, demo.hsc.id, iso(R.addWorkdays(new Date(now - 864e5), 3)), iso(+now - 864e5), iso(+now - 864e5));

    // ---------- Mood check-in 30 hari ----------
    const MOODS = ['CERAH', 'BERAWAN', 'BERANGIN', 'HUJAN', 'BADAI'];
    for (const u of users) {
      const lat = latentMap.get(u.id); if (!lat || rnd() > 0.65) continue;
      for (let d = 30; d >= 1; d--) {
        if (rnd() > 0.55) continue;
        const day = new Date(now - d * 864e5);
        const val = clamp(Math.round(5 - (3.45 + 0.65 * lat.SOUL) + gauss() * 0.9), 0, 4); // lat.SOUL = skor laten (z)
        db.run('INSERT INTO moods(user_id,date,mood,created_at) VALUES(?,?,?,?)', u.id, ymd(day), MOODS[val], iso(day));
      }
    }

    // ---------- Komunitas ----------
    // Urutan & panjang daftar dipertahankan (17 kode) agar data dummy lain tetap deterministik; komunitas lain diisi di akhir seed.
    const commCodes = ['RUN', 'CYC', 'BDM', 'PDL', 'FTS', 'AER', 'PAL', 'FIT', 'DNC', 'BPI', 'PHO', 'BND', 'VOI', 'VOL', 'ESP', 'MNY', 'GLF'];
    for (const u of users) {
      if (rnd() < 0.35) continue;
      const k = 1 + Math.floor(rnd() * 3);
      const chosen = new Set(); while (chosen.size < k) chosen.add(pick(commCodes));
      for (const c of chosen) {
        db.run('INSERT INTO community_members VALUES(?,?,?)', commId[c], u.id, iso(new Date(now - rnd() * 200 * 864e5)));
        db.run('INSERT INTO participations(user_id,program_id,activity,ref,created_at) VALUES(?,?,?,?,?)', u.id, progId[C.COMMUNITIES.find((x) => x[0] === c)[3] === 'PHYSIC' ? 'BSC' : 'COMM'], 'JOIN_COMMUNITY', c, iso(new Date(now - rnd() * 200 * 864e5)));
      }
    }
    db.run('INSERT OR IGNORE INTO community_members VALUES(?,?,?)', commId.RUN, demo.emp.id, iso(new Date(now - 60 * 864e5)));
    db.run('INSERT OR IGNORE INTO community_members VALUES(?,?,?)', commId.VOI, demo.emp.id, iso(new Date(now - 40 * 864e5)));
    const CHAT = {
      RUN: ['Minggu ini lari pagi di GBK jam 6 ya, kumpul di pintu 5 🏃', 'Siap ikut! Pace santai 7:30 aman?', 'Aman banget, kita ada grup pace santai kok', 'Jangan lupa pemanasan dan bawa air minum ya teman-teman'],
      VOI: ['Latihan vokal bulan ini: lagu "Bagimu Negeri" untuk upacara 🎤', 'Aku bagian alto ya, siap latihan Rabu', 'Pemanasan suara 10 menit sebelum mulai, jangan lupa minum air hangat'],
      MNY: ['Ada yang sudah coba kalkulator dana darurat di app? Ternyata aku butuh 6x pengeluaran', 'Aku mulai auto-debit tabungan tanggal gajian, ngefek banget'],
      BDM: ['Rabu ini lapangan 3 & 4 sudah dibooking, jam 17.30 🏸', 'Ikut! Bawa raket cadangan buat yang belum punya'],
    };
    for (const [c, msgs] of Object.entries(CHAT)) {
      const members = db.all('SELECT user_id FROM community_members WHERE community_id=?', commId[c]).map((r) => r.user_id);
      msgs.forEach((m, i) => db.run('INSERT INTO messages(community_id,user_id,body,created_at) VALUES(?,?,?,?)', commId[c], members[i % members.length], m, iso(new Date(now - (msgs.length - i) * 5 * 36e5))));
    }

    // ---------- Event / kalender ----------
    const evIds = [];
    const addEvent = (e) => { const id = Number(db.run('INSERT INTO events(title,description,dimension,program_id,community_id,ro_id,start_at,end_at,location,mode,quota,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', e.title, e.desc, e.dim, e.program ? progId[e.program] : null, e.comm ? commId[e.comm] : null, e.ro || null, iso(e.start), iso(e.end || +e.start + 2 * 36e5), e.loc, e.mode || 'OFFLINE', e.quota || null, demo.ctr.id, iso(now)).lastInsertRowid); evIds.push({ id, ...e }); return id; };
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    for (let d = new Date(start); d < new Date(now.getFullYear(), now.getMonth() + 3, 1); d.setDate(d.getDate() + 1)) {
      const ds = ymd(d), wd = d.getDay(), dom = d.getDate();
      if (wd === 5) addEvent({ title: 'Weekly Active Morning', desc: 'Senam & stretching bersama 30 menit. Bisa diikuti online dari unit masing-masing.', dim: 'PHYSIC', program: 'WAM', start: at(ds, '06:30'), end: at(ds, '07:15'), loc: 'Online (Zoom) & lobi kantor', mode: 'HYBRID' });
      if (wd === 0 && dom <= 7) for (const [ro, name] of ROS.filter((r) => ['RO-JKT1', 'RO-BDG', 'RO-SBY', 'RO-MDN'].includes(r[0]))) addEvent({ title: `Morning Miles with RCEO — ${name.replace('Regional Office ', '')}`, desc: 'Lari/jalan 5K bersama RCEO. Gratis, kaos untuk 100 pendaftar pertama.', dim: 'PHYSIC', program: 'MMR', ro, start: at(ds, '06:00'), end: at(ds, '08:00'), loc: 'Car Free Day', quota: 150 });
      if (wd === 3 && (dom <= 7 || (dom > 14 && dom <= 21))) addEvent({ title: 'BRILiaN Talks', desc: 'Sesi inspirasi bersama pimpinan dan para ahli. Ada challenge pasca-acara!', dim: 'SOCIAL', program: 'TALKS', start: at(ds, '15:30'), end: at(ds, '17:00'), loc: 'Online (BRILiaN TV)', mode: 'ONLINE' });
      if (wd === 2 && dom > 7 && dom <= 14) addEvent({ title: 'Kelas Art Journaling', desc: 'Kelas ekspresi seni bersama psikolog HSC. Peralatan disediakan.', dim: 'SOUL', program: 'ARTJ', start: at(ds, '16:00'), end: at(ds, '17:30'), loc: 'Ruang Serbaguna Lt. 3 Kantor Pusat', quota: 30 });
      if (wd === 4 && dom > 14 && dom <= 21) for (const [ro, name] of ROS) addEvent({ title: `Mini MCU — ${name.replace('Regional Office ', 'RO ')}`, desc: 'Cek tekanan darah, gula darah, kolesterol, asam urat, dan mata. Puasa 8 jam disarankan.', dim: 'PHYSIC', program: 'MCU', ro, start: at(ds, '08:00'), end: at(ds, '12:00'), loc: `Klinik ${name}`, quota: 80 });
      if (wd === 6 && dom > 7 && dom <= 14) addEvent({ title: 'Relawan Bakti BUMN: Donor Darah', desc: 'Aksi donor darah bersama PMI. Setetes darah, sejuta harapan.', dim: 'SOCIAL', program: 'BAKTI', start: at(ds, '08:00'), end: at(ds, '12:00'), loc: 'Lobi BRI II Jakarta', quota: 200 });
      if (wd === 0) addEvent({ title: 'Brilian Runners: Sunday Long Run', desc: 'Lari santai 8-10 km.', dim: 'PHYSIC', comm: 'RUN', start: at(ds, '05:45'), end: at(ds, '08:00'), loc: 'GBK Senayan' });
      if (wd === 3) addEvent({ title: 'Brilian Badminton: Main Rutin', desc: 'Main ganda campuran, semua level.', dim: 'PHYSIC', comm: 'BDM', start: at(ds, '17:30'), end: at(ds, '20:00'), loc: 'GOR Bulungan' });
      if (wd === 4 && dom > 21) addEvent({ title: 'BRILiaN Voice Club: Latihan Bulanan', desc: 'Latihan vokal & paduan suara bulanan.', dim: 'SOCIAL', comm: 'VOI', kind: 'LATIHAN', start: at(ds, '19:00'), end: at(ds, '20:30'), loc: 'Ruang Serbaguna KP', mode: 'OFFLINE' });
    }
    // Event besok (untuk demo pengingat H-1) yang diikuti pegawai demo
    const tmr = ymd(new Date(+now + 864e5));
    const demoEv = addEvent({ title: 'Webinar: Kelola Keuangan Akhir Tahun', desc: 'Tips menghadapi pengeluaran akhir tahun bersama CFP.', dim: 'FINANCIAL', program: 'TALKS-FIN', start: at(tmr, '12:00'), end: at(tmr, '13:00'), loc: 'Online (Zoom)', mode: 'ONLINE' });
    db.run('INSERT INTO event_regs(event_id,user_id,status,registered_at) VALUES(?,?,?,?)', demoEv, demo.emp.id, 'TERDAFTAR', iso(now));
    for (const ev of evIds) {
      const past = new Date(ev.start) < now;
      const pool = ev.ro ? users.filter((u) => u.ro_id === ev.ro) : users;
      const k = Math.floor(pool.length * (ev.program === 'WAM' ? 0.18 : 0.08) * rnd());
      for (let i = 0; i < k; i++) {
        const u = pick(pool);
        const st = past ? (rnd() < 0.8 ? 'HADIR' : 'TERDAFTAR') : 'TERDAFTAR';
        const fb = st === 'HADIR' && rnd() < 0.5;
        db.run('INSERT OR IGNORE INTO event_regs(event_id,user_id,status,registered_at,checkin_at,feedback_rating,feedback_text) VALUES(?,?,?,?,?,?,?)', ev.id, u.id, st, iso(new Date(+new Date(ev.start) - 3 * 864e5)),
          st === 'HADIR' ? iso(ev.start) : null, fb ? clamp(Math.round(4 + gauss() * 0.7), 1, 5) : null,
          fb ? pick(['Seru dan bermanfaat!', 'Mohon diadakan lebih sering', 'Topik berikutnya: manajemen waktu', 'Topik berikutnya: parenting & kerja', 'Durasinya pas', 'Pembicara sangat inspiratif']) : null);
        if (st === 'HADIR' && ev.program) db.run('INSERT INTO participations(user_id,program_id,activity,ref,created_at) VALUES(?,?,?,?,?)', u.id, progId[ev.program], ev.program === 'MCU' ? 'MCU_REGISTER' : 'CHECKIN', `event:${ev.id}`, iso(ev.start));
      }
    }

    // ---------- Challenge log & partisipasi lain ----------
    for (const u of users) {
      if (rnd() < 0.55) continue;
      const prog = pick(['WAM', 'CKK', 'MMR']);
      db.run('INSERT INTO participations(user_id,program_id,activity,ref,created_at) VALUES(?,?,?,?,?)', u.id, progId[prog], 'JOIN_CHALLENGE', prog, iso(new Date(now - 28 * 864e5)));
      for (let d = 27; d >= 0; d--) if (rnd() < 0.3) {
        const minutes = 20 + Math.floor(rnd() * 50);
        db.run('INSERT INTO challenge_logs(user_id,program_id,date,minutes,km,kcal,activity,created_at) VALUES(?,?,?,?,?,?,?,?)', u.id, progId[prog], ymd(new Date(now - d * 864e5)), minutes,
          prog === 'MMR' ? Math.round(minutes / 8 * 10) / 10 : 0, Math.round(minutes * (5 + rnd() * 5)), pick(['Lari', 'Jalan cepat', 'Bersepeda', 'Senam', 'Yoga', 'Badminton']), iso(new Date(now - d * 864e5)));
      }
      if (rnd() < 0.3) db.run('INSERT INTO participations(user_id,program_id,activity,ref,created_at) VALUES(?,?,?,?,?)', u.id, progId[pick(['CALC-DARURAT', 'CALC-PENSIUN', 'CALC-INVESTASI', 'CALC-TABUNGAN'])], 'USE_CALCULATOR', null, iso(new Date(now - rnd() * 90 * 864e5)));
      if (rnd() < 0.3) db.run('INSERT INTO participations(user_id,program_id,activity,ref,created_at) VALUES(?,?,?,?,?)', u.id, progId.TALKS_REC || progId['TALKS-REC'], 'WATCH_TALKS', null, iso(new Date(now - rnd() * 90 * 864e5)));
    }
    db.run('INSERT INTO participations(user_id,program_id,activity,ref,created_at) VALUES(?,?,?,?,?)', demo.emp.id, progId.WAM, 'JOIN_CHALLENGE', 'WAM', iso(new Date(now - 20 * 864e5)));
    for (let d = 18; d >= 1; d -= 3) db.run('INSERT INTO challenge_logs(user_id,program_id,date,minutes,km,kcal,activity,created_at) VALUES(?,?,?,?,?,?,?,?)', demo.emp.id, progId.WAM, ymd(new Date(now - d * 864e5)), 30 + d, 0, 180 + d * 5, 'Senam', iso(new Date(now - d * 864e5)));

    // ---------- Slot layanan pihak ketiga & RHCBP ----------
    const providers = [demo.hsc, demo.hsc2, demo.cfp, demo.doc, demo.ro];
    for (const pr of providers) for (let d = 1; d <= 21; d++) {
      const day = new Date(+now + d * 864e5); const wd = day.getDay(); if (wd === 0 || wd === 6) continue;
      for (const hm of ['09:00', '10:30', '13:00', '14:30', '16:00']) if (rnd() < 0.7)
        db.run('INSERT INTO provider_slots(provider_id,start_at,mode) VALUES(?,?,?)', pr.id, iso(at(ymd(day), hm)), pick(pr.provider_type === 'HSC' ? ['ONLINE', 'OFFLINE', 'CHAT'] : ['ONLINE', 'OFFLINE']));
    }
    const typeOf = { HSC: 'HSC', CFP: 'CFP', DOKTER: 'KESEHATAN' };
    for (let i = 0; i < 40; i++) {
      const pr = pick(providers); const u = pick(users);
      const slot = db.get('SELECT * FROM provider_slots WHERE provider_id=? AND is_booked=0 ORDER BY random() LIMIT 1', pr.id);
      if (!slot) continue;
      db.run('UPDATE provider_slots SET is_booked=1 WHERE id=?', slot.id);
      db.run('INSERT INTO bookings(user_id,type,provider_id,slot_id,start_at,mode,status,topic,created_at) VALUES(?,?,?,?,?,?,?,?,?)', u.id, typeOf[pr.provider_type] || 'RHCBP', pr.id, slot.id, slot.start_at, slot.mode, 'DIJADWALKAN',
        pick(['Ingin cerita soal beban kerja', 'Konsultasi rencana keuangan keluarga', 'Konsultasi hasil MCU', 'Diskusi pengembangan karier', 'Sulit tidur akhir-akhir ini', 'Mengatur cicilan']), iso(new Date(now - rnd() * 5 * 864e5)));
    }

    // ---------- Timeline ----------
    const POSTS = [
      ['BRILiaN Community', 'RUN', 'PHYSIC', 'Morning Miles', 'Yuk mulai hari dengan langkah sehat! Kegiatan lari bersama di kawasan GBK diikuti oleh 120 Insan BRILiaN. 🏃‍♀️', 'run'],
      ['Human Capital BRI', 'VOL', 'SOCIAL', 'Aksi Donor Darah', 'Setetes darah, sejuta harapan. Terima kasih kepada 85 Insan BRILiaN yang telah berpartisipasi dalam kegiatan donor darah hari ini. ❤️', 'donor'],
      ['Teman Cerita HSC', null, 'SOUL', 'Tidak apa-apa untuk tidak baik-baik saja', 'Kalau minggu ini terasa berat, kamu tidak sendiri. Teman Cerita siap mendengarkan, rahasia terjaga. 💙', 'soul'],
      ['Culture Transformation Group', null, 'SOCIAL', 'BRILiaN Talks Episode Baru', 'Episode "Leadership untuk Dampak Lebih Luas" sudah bisa ditonton ulang di menu Konten. Jangan lupa ikut challenge pasca-acara!', 'talks'],
      ['Brilian Smart Money', 'MNY', 'FINANCIAL', 'Tips Akhir Tahun', 'Sebelum belanja diskon akhir tahun, cek dulu dana daruratmu dengan kalkulator di Happy Financial. 💰', 'money'],
      ['Brilian Badminton', 'BDM', 'PHYSIC', 'Juara Fun Match Antarunit', 'Selamat untuk tim RO Bandung yang menjuarai fun match badminton bulan ini! 🏸', 'badminton'],
      ['Human Capital BRI', null, 'PHYSIC', 'Jadwal Mini MCU', 'Mini MCU hadir di seluruh Regional Office minggu ketiga bulan ini. Daftar di menu Happy Physic.', 'mcu'],
    ];
    POSTS.forEach(([author, c, dim, title, body, img], i) => {
      const pid = Number(db.run('INSERT INTO posts(author,community_id,dimension,title,body,image,created_at) VALUES(?,?,?,?,?,?,?)', author, c ? commId[c] : null, dim, title, body, img, iso(new Date(now - (i * 1.3 + 0.2) * 864e5))).lastInsertRowid);
      for (let k = 0; k < 20 + Math.floor(rnd() * 100); k++) db.run('INSERT OR IGNORE INTO post_likes VALUES(?,?)', pid, pick(users).id);
    });

    // ---------- Contoh kegiatan dengan target audiens (tanpa bilangan acak agar data lain tetap) ----------
    const tEv = (t, desc, dim, ro, days, hh, loc, target, by, mode = 'OFFLINE') => { const st = new Date(now); st.setDate(st.getDate() + days); st.setHours(hh, 0, 0, 0);
      db.run('INSERT INTO events(title,description,dimension,ro_id,start_at,end_at,location,mode,target,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)', t, desc, dim, ro, iso(st), iso(new Date(+st + 90 * 6e4)), loc, mode, JSON.stringify(target), by, iso(now)); };
    tEv('Coaching Sehat Mantri & Tenaga Pemasar Mikro', 'Sesi singkat menjaga stamina & postur kerja untuk pegawai BRI Unit di seluruh Indonesia.', 'PHYSIC', null, 6, 14, 'Online (BRILiaN TV)', { types: ['UNIT'], units: [] }, demo.ctr.id, 'ONLINE');
    tEv('Klinik Keuangan Pimpinan KC & KCP', 'Diskusi literasi keuangan untuk pimpinan dan pegawai KC/KCP.', 'FINANCIAL', null, 9, 10, 'Online (Zoom)', { types: ['KC', 'KCP'], units: [] }, demo.ctr.id, 'ONLINE');
    tEv('Sesi Teman Cerita On-site KC Jakarta Kelapa Gading', 'Konselor HSC hadir di KC; booking sesi rahasia melalui aplikasi.', 'SOUL', 'RO-JKT1', 4, 9, 'KC Jakarta Kelapa Gading', { types: [], units: ['RO-JKT1-KC1'] }, demo.ro.id);
    tEv('Senam Pagi Kantor Kas & BRI Unit Jakarta 1', 'Peregangan bersama sebelum layanan dibuka.', 'PHYSIC', 'RO-JKT1', 7, 7, 'Masing-masing unit (dipandu online)', { types: ['KK', 'UNIT'], units: [] }, demo.ro.id, 'HYBRID');

    // ---------- Contoh survei pegawai (jawaban deterministik, tanpa bilangan acak) ----------
    const svQ = [
      { id: 'q1', text: 'Beban kerja saya dalam sebulan terakhir masih dapat saya kelola.', type: 'LIKERT5', options: [], dimension: 'SOUL', required: true },
      { id: 'q2', text: 'Saya punya cukup waktu istirahat di luar jam kerja.', type: 'LIKERT5', options: [], dimension: 'SOUL', required: true },
      { id: 'q3', text: 'Saya merasa didukung oleh atasan dan rekan kerja.', type: 'LIKERT5', options: [], dimension: 'SOCIAL', required: true },
      { id: 'q4', text: 'Program wellbeing apa yang paling kamu butuhkan bulan depan?', type: 'PILIHAN', options: ['Konseling / Teman Cerita', 'Olahraga bersama', 'Edukasi keuangan', 'Kegiatan sosial'], required: true },
      { id: 'q5', text: 'Satu hal yang akan membuat minggu kerjamu lebih ringan:', type: 'TEKS', options: [], required: false },
    ];
    const svId = Number(db.run('INSERT INTO surveys(title,description,questions,target,start_date,end_date,status,allow_text,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      'Pulse Survey Beban Kerja Akhir Tahun', 'Survei 1 menit untuk memahami beban kerja menjelang akhir tahun. Jawaban anonim dan hanya dilaporkan secara agregat.',
      JSON.stringify(svQ), null, ymd(new Date(now - 10 * 864e5)), ymd(new Date(+now + 20 * 864e5)), 'TERBIT', 1, demo.ctr.id, iso(now), iso(now)).lastInsertRowid);
    const svText = ['Rapat yang lebih singkat dan terjadwal', 'Target yang dibagi lebih merata', 'Tidak ada pesan kerja setelah jam 19.00', 'Waktu istirahat siang yang benar-benar istirahat', 'Dukungan sistem yang tidak sering gangguan'];
    users.filter((u, i) => i % 9 === 0 && u.id !== demo.emp.id).forEach((u, k) => {
      const h = (o) => (((u.id + 11) * 2654435761 + o * 40503) >>> 0) % 100; // sebaran deterministik
      const v = (o) => { const x = h(o); return x < 6 ? 1 : x < 20 ? 2 : x < 42 ? 3 : x < 78 ? 4 : 5; };
      db.run('INSERT INTO survey_responses(survey_id,user_id,answers,submitted_at) VALUES(?,?,?,?)', svId, u.id, JSON.stringify({ q1: v(1), q2: Math.max(1, v(2) - 1), q3: Math.min(5, v(3) + 1), q4: svQ[3].options[h(9) < 38 ? 0 : h(9) < 60 ? 2 : h(9) < 85 ? 1 : 3], ...(k % 3 === 0 ? { q5: svText[k % svText.length] } : {}) }), iso(new Date(now - (k % 9) * 864e5)));
    });

    // ---------- Siklus monitoring wellbeing (contoh alur CTR → RO → UKO) ----------
    const CY = demoCycle(now, months);
    const cyc = Number(db.run('INSERT INTO monitoring_cycles(period_code,title,start_date,end_date,tw_plan,status,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)',
      CY.period, CY.title, CY.start, CY.end, JSON.stringify(CY.plan), 'AKTIF', demo.ctr.id, iso(new Date(`${CY.start}T07:00:00`))).lastInsertRowid);
    const CASES = {
      'RO-JKT1': { stage: 4, val: 'VALID', conf: 'DIKONFIRMASI', analysis: 'Kondisi umum cukup baik. Isu utama: aspek Soul pada salah satu BRI Unit di bawah KC Jakarta Kelapa Gading (beban target kerja) dan partisipasi Kantor Kas masih rendah.', review: 'Analisis sesuai data konsolidasi. Fokuskan intervensi Soul di BRI Unit terkait.', directive: 'Jalankan sesi Teman Cerita on-site dan review beban kerja bersama pimpinan UKO.', target: 'Penurunan % Perlu Dukungan aspek Soul minimal 10 poin pada assessment TW I 2027; partisipasi ≥ 80%.', standard: 'Laporan progres bulanan dari UKO; seluruh kegiatan bersifat sukarela & rahasia.' },
      'RO-MDN': { stage: 4, priority: 1, reason: 'Proporsi Perlu Dukungan aspek Soul tertinggi nasional (indikasi burnout).', val: 'VALID', conf: 'DIKONFIRMASI', analysis: 'Indikasi burnout tinggi di hampir seluruh UKO, terutama setelah migrasi sistem dan target triwulanan.', review: 'Valid. RO Medan ditetapkan dalam perhatian khusus.', directive: 'Prioritaskan intervensi Soul: konseling on-site, coffee morning RHCBP, dan kesepakatan batas jam pesan kerja.', target: '% Perlu Dukungan Soul turun ≥ 15 poin pada TW I 2027.', standard: 'Laporan dua mingguan ke CTR selama masa perhatian khusus.' },
      'RO-SBY': { stage: 3, priority: 1, reason: 'Aspek Financial terendah nasional.', conf: 'DIKONFIRMASI', analysis: 'Banyak pegawai early career dengan cicilan > 30% penghasilan; aspek Financial menjadi isu utama di KC dan KCP.' },
      'RO-MKS': { stage: 3, analysis: 'Aspek Physic perlu penguatan; akses Mini MCU terbatas untuk BRI Unit di luar kota.' },
      'RO-BDG': { stage: 2, analysis: '' }, 'RO-YOG': { stage: 2 },
      'RO-DPS': { stage: 5, val: 'VALID', conf: 'DIKONFIRMASI', analysis: 'Kondisi baik; fokus menjaga partisipasi komunitas.', review: 'Valid.', directive: 'Pertahankan program komunitas dan perkuat partisipasi Kantor Kas.', target: 'Partisipasi ≥ 85%.', standard: 'Laporan akhir siklus.', concl: 'Seluruh action plan berjalan sesuai rencana; partisipasi komunitas meningkat.' },
    };
    const caseId = {};
    for (const [ro] of ROS) {
      const x = CASES[ro] || {};
      caseId[ro] = Number(db.run('INSERT INTO ro_cases(cycle_id,ro_id,stage,priority,priority_reason,ro_analysis,ro_confirmation,ro_conclusion,ctr_review,ctr_validation,directive,target,standard,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        cyc, ro, x.stage || 1, x.priority || 0, x.reason || null, x.analysis || null, x.conf || 'BELUM', x.concl || null, x.review || null, x.val || 'BELUM', x.directive || null, x.target || null, x.standard || null, iso(now)).lastInsertRowid);
    }
    const addPlan = (ro, unit, dim, title, prog, metric, due, status, progress, report, benefit) => db.run('INSERT INTO action_plans(case_id,unit_id,dimension,title,program_code,target_metric,due_date,status,progress,report,benefit,updated_by,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
      caseId[ro], unit, dim, title, prog, metric, due, status, progress, report, benefit, demo.ro.id, iso(now));
    addPlan('RO-JKT1', 'RO-JKT1-KC1-U1', 'SOUL', 'Sesi Teman Cerita HSC on-site', 'HSC', '2 sesi/bulan; ≥ 60% pegawai hadir', CY.on(3), 'BERJALAN', 50, 'Sesi pertama terlaksana, 7 pegawai hadir sukarela.', 'Pegawai merasa lebih lega; antrean booking konseling meningkat.');
    addPlan('RO-JKT1', 'RO-JKT1-KC1', 'SOUL', 'Review beban kerja & target bersama pimpinan UKO', null, 'Rapat review per UKO selesai', CY.on(2, 20), 'BERJALAN', 30, null, null);
    addPlan('RO-JKT1', 'RO-JKT1-KC1-KK1', 'PARTISIPASI', 'Sosialisasi assessment di briefing pagi', null, 'Partisipasi ≥ 80%', CY.on(6), 'RENCANA', 0, null, null);
    addPlan('RO-JKT1', 'RO-JKT1', 'PHYSIC', 'Mini MCU keliling ke KCP & BRI Unit', 'MCU', '4 UKO terlayani', CY.on(4), 'SELESAI', 100, 'Mini MCU di 4 UKO, 96 pegawai diperiksa.', '12 pegawai dirujuk konsultasi BRIMEDIKA.');
    addPlan('RO-MDN', 'RO-MDN', 'SOUL', 'Coffee morning RHCBP keliling unit', 'RHCBP', 'Seluruh UKO dikunjungi', CY.on(3, 15), 'BERJALAN', 40, 'Kunjungan ke 3 dari 8 UKO.', null);
    addPlan('RO-MDN', 'RO-MDN-KC1', 'SOUL', 'Batas jam pesan kerja (tanpa chat kerja setelah 19.00)', null, 'Kesepakatan tertulis seluruh tim', CY.on(2, 15), 'SELESAI', 100, 'Kesepakatan ditandatangani pimpinan KC dan seluruh supervisor.', 'Keluhan pesan kerja larut malam berkurang.');
    addPlan('RO-DPS', 'RO-DPS-KC1-KK1', 'PARTISIPASI', 'Duta wellbeing di setiap UKO', null, '1 duta per UKO', CY.on(2), 'SELESAI', 100, 'Duta wellbeing ditunjuk di seluruh UKO.', 'Partisipasi komunitas naik.');
    const note = (ro, author, role, kind, unit, body) => db.run('INSERT INTO case_notes(case_id,author_id,role,kind,unit_id,body,created_at) VALUES(?,?,?,?,?,?,?)', caseId[ro], author, role, kind, unit, body, iso(new Date(now - 3 * 864e5)));
    note('RO-JKT1', demo.kc.id, 'UKO', 'KLARIFIKASI', 'RO-JKT1-KC1', 'Penurunan aspek Soul di BRI Unit bertepatan dengan target penyaluran KUR akhir tahun dan dua pegawai cuti panjang.');
    note('RO-JKT1', demo.ctr.id, 'CTR', 'ARAHAN', null, 'Mohon laporan progres sesi Teman Cerita disampaikan setiap akhir bulan.');
    note('RO-JKT1', demo.ro.id, 'RO', 'KONFIRMASI', null, 'Kondisi regional telah dikonfirmasi bersama pimpinan KC; data valid.');

    // ---------- Program Inisiatif 2.0 (data dummy; RNG terpisah agar data di atas tetap deterministik) ----------
    seedInitiatives({ db, now, users, demo, progId, commId, ROS, at, ymd, iso });

    // ---------- Notifikasi awal untuk akun demo ----------
    const n = (uid, type, title, body, link, key) => db.run('INSERT OR IGNORE INTO notifications(user_id,type,title,body,link,dedupe_key,created_at) VALUES(?,?,?,?,?,?,?)', uid, type, title, body, link, key, iso(new Date(now - rnd() * 3 * 864e5)));
    n(demo.emp.id, 'INFO', 'Episode baru BRILiaN Talks', 'Tonton ulang "Leadership untuk Dampak Lebih Luas" kapan saja.', '#/content?series=BRILiaN%20Talks', 'seed-1');
    n(demo.emp.id, 'PROGRAM', 'Mini MCU hadir di kantormu', 'Cek kolesterol, gula darah, dan tekanan darah gratis. Daftar sekarang.', '#/program/MCU', 'seed-2');
  });

  return { users: db.get('SELECT count(*) c FROM users').c, assessments: db.get('SELECT count(*) c FROM assessments').c };
}

// Data dummy Program Inisiatif 2.0: pengurus/Humas komunitas, permintaan bergabung, postingan, kegiatan (latihan/sparing/penampilan),
// donor darah per jam, Wellness Day + booth, kode hadir Talks, hasil MCU (temuan ringan), poin Si SoBat, dan contoh riwayat Soul.
function seedInitiatives({ db, now, users, demo, progId, commId, ROS, at, ymd, iso }) {
  let st = 20261221;
  const r2 = () => { let t = (st += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pk = (a) => a[Math.floor(r2() * a.length)];
  const day = (d) => new Date(+now + d * 864e5);
  const wib = (d) => new Date(+new Date(d) + 7 * 36e5).toISOString().slice(0, 10);
  const year = Number(wib(now).slice(0, 4));
  const pop = users.filter((u) => u.id !== demo.newbie.id);

  // Anggota untuk komunitas yang belum punya anggota dummy
  for (const [code] of INI.COMMUNITIES) {
    const have = db.get('SELECT count(*) n FROM community_members WHERE community_id=?', commId[code]).n;
    for (let i = have; i < 8 + Math.floor(r2() * 25); i++) db.run('INSERT OR IGNORE INTO community_members VALUES(?,?,?)', commId[code], pk(pop).id, iso(day(-10 - r2() * 300)));
  }
  // Struktur pengurus. Rina (akun demo) = Humas BRILiaN Runners Club.
  const name = new Map(users.map((u) => [u.id, u]));
  for (const [code] of INI.COMMUNITIES) {
    const mem = db.all('SELECT user_id FROM community_members WHERE community_id=? ORDER BY joined_at', commId[code]).map((r) => r.user_id).filter((id) => id !== demo.emp.id);
    const roles = ['KETUA', 'WAKIL', 'SEKRETARIS', 'BENDAHARA', 'HUMAS'];
    const s = roles.map((role, i) => ({ role, user_id: mem[i % mem.length] }));
    if (code === 'RUN') s[4].user_id = demo.emp.id;
    db.run('UPDATE communities SET structure=? WHERE id=?', JSON.stringify(s), commId[code]);
  }
  // Pendaftaran menunggu persetujuan Humas RUN (satu sudah > 7 hari), riwayat keputusan Humas sebelumnya
  const notMember = (code) => pop.filter((u) => !db.get('SELECT 1 FROM community_members WHERE community_id=? AND user_id=?', commId[code], u.id));
  const prevHumas = JSON.parse(db.get('SELECT structure FROM communities WHERE id=?', commId.BDM).structure).find((x) => x.role === 'HUMAS').user_id;
  const cand = notMember('RUN');
  [[1, 'Pemula, rutin jalan kaki pagi', 'Ingin punya teman lari dan ikut fun run'], [3, '5K beberapa kali', 'Mau persiapan half marathon'], [9, 'Belum pernah lari rutin', 'Ingin hidup lebih sehat setelah MCU']]
    .forEach(([ago, exp, why], i) => db.run('INSERT INTO community_requests(community_id,user_id,wa,experience,reason,status,created_at) VALUES(?,?,?,?,?,?,?)', commId.RUN, cand[i * 7].id, `6281${String(200000000 + i * 1234567)}`, exp, why, 'MENUNGGU', iso(day(-ago))));
  db.run('INSERT INTO community_requests(community_id,user_id,wa,experience,reason,status,decided_by,decided_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)', commId.RUN, cand[30].id, '6281277788899', 'Ikut CFD tiap minggu', 'Cari teman lari', 'DISETUJUI', prevHumas, iso(day(-40)), iso(day(-42)));
  db.run('INSERT OR IGNORE INTO community_members VALUES(?,?,?)', commId.RUN, cand[30].id, iso(day(-40)));
  // Rina: menunggu di Band, pernah ditolak di Dance (masih masa tunggu daftar ulang)
  db.run('INSERT INTO community_requests(community_id,user_id,wa,experience,reason,status,created_at) VALUES(?,?,?,?,?,?,?)', commId.BND, demo.emp.id, '6281234567890', 'Main keyboard sejak kuliah', 'Ingin tampil di acara HUT BRI', 'MENUNGGU', iso(day(-2)));
  db.run('INSERT INTO community_requests(community_id,user_id,wa,experience,reason,status,decided_by,decided_at,reject_reason,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)', commId.DNC, demo.emp.id, '6281234567890', 'Belum ada', 'Mau belajar tari', 'DITOLAK',
    JSON.parse(db.get('SELECT structure FROM communities WHERE id=?', commId.DNC).structure).find((x) => x.role === 'HUMAS').user_id, iso(day(-8)), 'Kuota kelas pemula semester ini penuh, silakan daftar lagi bulan depan', iso(day(-12)));

  // Jenis kegiatan komunitas yang sudah ada = Latihan; tambah sparing, turnamen, penampilan & lomba
  db.run("UPDATE events SET kind='LATIHAN' WHERE community_id IS NOT NULL AND kind IS NULL");
  const cev = (code, kind, title, d, hm, loc, hours = 2) => Number(db.run('INSERT INTO events(title,description,dimension,community_id,start_at,end_at,location,mode,created_by,created_at,kind) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    title, `${title} — terbuka untuk anggota.`, INI.COMMUNITIES.find((c) => c[0] === code)[3], commId[code], iso(at(ymd(day(d)), hm)), iso(+at(ymd(day(d)), hm) + hours * 36e5), loc, 'OFFLINE', demo.ctr.id, iso(now), kind).lastInsertRowid);
  const evDone = [];
  evDone.push(cev('RUN', 'LATIHAN', 'Interval Training Rabu Malam', -6, '19:00', 'Stadion Madya GBK'));
  cev('RUN', 'TURNAMEN', 'BRILiaN Fun Run 10K antar-RO', 12, '06:00', 'Monas', 3);
  cev('BDM', 'SPARING', 'Sparing Badminton vs Komunitas BUMN', 5, '16:00', 'GOR Bulungan', 3);
  cev('FTS', 'SPARING', 'Fun Match Futsal antarunit', 3, '19:00', 'Futsal Arena Senayan');
  cev('FBL', 'TURNAMEN', 'Liga Sepak Bola BRILiaN — Matchday 3', 9, '15:30', 'Lapangan Ragunan', 3);
  cev('HOP', 'SPARING', 'Sparing Basket 3x3', 6, '18:30', 'Lapangan Basket KP');
  cev('CYC', 'LATIHAN', 'Gowes Santai 30 km', 4, '06:00', 'Bundaran HI');
  cev('PDL', 'LATIHAN', 'Coaching Clinic Padel Pemula', 8, '16:00', 'Padel Court Kemang');
  cev('BND', 'PENAMPILAN', 'Tampil di Malam Apresiasi Akhir Tahun', 7, '19:00', 'Ballroom KP', 3);
  cev('DNC', 'LOMBA', 'Lomba Tari Kreasi BUMN', 15, '09:00', 'Gedung Kesenian Jakarta', 5);
  cev('VOI', 'PENAMPILAN', 'Paduan Suara Ibadah Natal Bersama', 3, '17:00', 'Aula KP');
  cev('VOL', 'KEGIATAN', 'Aksi Bersih Pantai & Tanam Mangrove', 10, '07:00', 'Pantai Indah Kapuk', 4);
  cev('BPI', 'KEGIATAN', 'Kajian Jumat & Santunan Anak Yatim', 2, '12:00', 'Masjid KP');
  cev('BPK', 'KEGIATAN', 'Persekutuan Doa & Perayaan Natal', 4, '17:00', 'Aula KP');
  // Rina hadir di latihan lalu (dicek Humas) → poin
  const runMem = db.all('SELECT user_id FROM community_members WHERE community_id=?', commId.RUN).map((r) => r.user_id);
  for (const uid of runMem.slice(0, 12)) db.run('INSERT OR IGNORE INTO event_regs(event_id,user_id,status,registered_at,checkin_at) VALUES(?,?,?,?,?)', evDone[0], uid, 'HADIR', iso(day(-7)), iso(day(-6)));

  // Postingan timeline komunitas
  const POSTS = {
    RUN: ['Pagi ini 10K di GBK, cuaca adem banget! Siapa ikut minggu depan? 🏃', 'Tips: ganti sepatu lari tiap 600–800 km ya biar lutut aman', 'Selamat buat 8 anggota yang finish half marathon kemarin 🎉', 'Ada yang mau bareng latihan interval Rabu malam?'],
    BDM: ['Shuttlecock baru sudah datang, Rabu kita pakai 🏸', 'Yang mau ikut sparing BUMN, daftar di tab Kegiatan ya'],
    FTS: ['Jersey baru sudah jadi! Ambil di sekretariat'],
    BND: ['Setlist malam apresiasi: 5 lagu, latihan final Jumat 🎸', 'Butuh 1 pemain bass tambahan untuk acara bulan depan'],
    VOI: ['Partitur lagu Natal sudah dibagikan di grup 🎶'],
    VOL: ['Terima kasih 120 relawan yang ikut tanggap banjir minggu lalu 🦅', 'Donasi buku untuk taman baca masih dibuka sampai akhir bulan'],
    CYC: ['Rute gowes Minggu: HI – Ancol – Kota Tua, 30 km santai'],
    BPI: ['Kajian Jumat ini membahas "Bekerja sebagai ibadah". Terbuka untuk semua'],
  };
  for (const [code, list] of Object.entries(POSTS)) {
    const mem = db.all('SELECT user_id FROM community_members WHERE community_id=?', commId[code]).map((r) => r.user_id);
    list.forEach((body, i) => db.run('INSERT INTO community_posts(community_id,user_id,kind,body,official,created_at) VALUES(?,?,?,?,?,?)', commId[code], code === 'RUN' && i === 1 ? demo.emp.id : mem[(i * 3) % mem.length], i === 0 && code === 'VOL' ? 'INFO' : 'POST', body, i === 0 && code === 'VOL' ? 1 : 0, iso(day(-(i * 1.5 + 0.3)))));
  }
  const repPost = db.get("SELECT id FROM community_posts WHERE community_id=? AND user_id!=? ORDER BY id DESC LIMIT 1", commId.RUN, demo.emp.id).id;
  db.run('INSERT INTO community_post_reports VALUES(?,?,?,?)', repPost, runMem.find((x) => x !== demo.emp.id), 'Mengandung promosi produk pribadi', iso(day(-1)));

  // Donor darah: slot per jam dengan kuota
  const donor = (d, title, loc, ro, quotaPerHour) => {
    const ds = ymd(day(d));
    const id = Number(db.run('INSERT INTO events(title,description,dimension,program_id,ro_id,start_at,end_at,location,mode,quota,created_by,created_at,kind,meta) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      title, 'Donor darah bersama PMI. Pilih jam donor agar tidak mengantre. Siapkan KTP dan sarapan sebelum donor.', 'PHYSIC', progId.DONOR, ro, iso(at(ds, '08:00')), iso(at(ds, '14:00')), loc, 'OFFLINE', quotaPerHour * 6, demo.ctr.id, iso(now), 'DONOR', JSON.stringify({ partner: 'PMI' })).lastInsertRowid);
    const slots = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00'].map((hm) => Number(db.run('INSERT INTO event_slots(event_id,start_at,quota) VALUES(?,?,?)', id, iso(at(ds, hm)), quotaPerHour).lastInsertRowid));
    const pool = ro ? pop.filter((u) => u.ro_id === ro) : pop;
    slots.forEach((sid, i) => { const n = Math.min(quotaPerHour, Math.floor(r2() * quotaPerHour * (i === 1 ? 1.4 : 0.9))); for (let k = 0; k < n; k++) db.run('INSERT OR IGNORE INTO event_regs(event_id,user_id,status,registered_at,slot_id) VALUES(?,?,?,?,?)', id, pk(pool).id, 'TERDAFTAR', iso(day(-2)), sid); });
    return { id, slots };
  };
  const dKP = donor(1, 'Donor Darah BRILiaN — Kantor Pusat', 'Lobi Gedung BRI II, Jakarta', null, 15);
  donor(9, 'Donor Darah BRILiaN — RO Jakarta 1', 'Aula RO Jakarta 1', 'RO-JKT1', 10);
  donor(16, 'Donor Darah BRILiaN — RO Bandung', 'Aula RO Bandung', 'RO-BDG', 10);
  db.run('INSERT OR REPLACE INTO event_regs(event_id,user_id,status,registered_at,slot_id) VALUES(?,?,?,?,?)', dKP.id, demo.emp.id, 'TERDAFTAR', iso(day(-1)), dKP.slots[2]);
  // Riwayat donor sebelumnya (hadir)
  const past = Number(db.run('INSERT INTO events(title,dimension,program_id,start_at,end_at,location,mode,created_by,created_at,kind) VALUES(?,?,?,?,?,?,?,?,?,?)', 'Donor Darah BRILiaN — Kantor Pusat', 'PHYSIC', progId.DONOR, iso(at(ymd(day(-75)), '08:00')), iso(at(ymd(day(-75)), '14:00')), 'Lobi Gedung BRI II, Jakarta', 'OFFLINE', demo.ctr.id, iso(day(-90)), 'DONOR').lastInsertRowid);
  db.run('INSERT INTO event_regs(event_id,user_id,status,registered_at,checkin_at) VALUES(?,?,?,?,?)', past, demo.emp.id, 'HADIR', iso(day(-80)), iso(day(-75)));

  // Wellness Day (pendaftaran dibuka H-3) dengan booth kegiatan
  const BOOTHS = [
    { key: 'MCU', name: 'Health Check / Mini MCU', icon: '🩺', desc: 'Tekanan darah, gula darah, kolesterol, asam urat, dan IMT.' },
    { key: 'TALKS', name: 'BRILiaN Talks Kesehatan', icon: '🎤', desc: 'Talkshow bersama dokter BRIMEDIKA.' },
    { key: 'VAKSIN', name: 'Vaksin Gratis', icon: '💉', desc: 'Vaksin influenza (kuota terbatas, bawa KTP).' },
    { key: 'ART', name: 'Art Journaling', icon: '🎨', desc: 'Relaksasi lewat menggambar & menulis bersama psikolog HSC.' },
    { key: 'GIZI', name: 'Konsultasi Gizi', icon: '🥗', desc: 'Konsultasi pola makan sehat dengan ahli gizi.' },
    { key: 'FIT', name: 'Cek Kebugaran & Postur', icon: '🧍', desc: 'Tes kelenturan, keseimbangan, dan postur kerja.' },
  ];
  const wd = (d, title, loc, ro, quota) => {
    const ds = ymd(day(d));
    return Number(db.run('INSERT INTO events(title,description,dimension,program_id,ro_id,start_at,end_at,location,mode,quota,created_by,created_at,kind,meta) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      title, 'Hari kesehatan untuk seluruh insan BRILiaN. Daftar online, lalu tunjukkan kupon barcode di setiap booth.', 'PHYSIC', progId.WELLNESS, ro, iso(at(ds, '08:00')), iso(at(ds, '15:00')), loc, 'OFFLINE', quota, demo.ctr.id, iso(now), 'WELLNESS', JSON.stringify({ booths: BOOTHS })).lastInsertRowid);
  };
  const wd1 = wd(2, `Wellness Day Kantor Pusat ${year}`, 'Gedung BRI I & II, Jakarta', null, 600);
  wd(24, 'Wellness Day RO Jakarta 1', 'Aula RO Jakarta 1', 'RO-JKT1', 300);
  for (let k = 0; k < 140; k++) db.run('INSERT OR IGNORE INTO event_regs(event_id,user_id,status,registered_at,coupon) VALUES(?,?,?,?,?)', wd1, pk(pop).id, 'TERDAFTAR', iso(day(-1)), `WD-S${String(k).padStart(7, '0')}`);
  db.run('DELETE FROM event_regs WHERE event_id=? AND user_id=?', wd1, demo.emp.id); // Rina belum daftar → demo alur pendaftaran

  // BRILiaN Talks: kode hadir & challenge pasca-sesi
  for (const e of db.all("SELECT e.id FROM events e JOIN programs p ON p.id=e.program_id WHERE p.code IN ('TALKS','TALKS-FIN')"))
    db.run('UPDATE events SET kind=?, checkin_code=?, meta=? WHERE id=?', 'TALKS', `TALK${1000 + ((e.id * 7919) % 9000)}`, JSON.stringify({ challenge: INI.TALKS_CHALLENGES[e.id % INI.TALKS_CHALLENGES.length] }), e.id);

  // Mini MCU gratis di Kantor Pusat
  db.run('INSERT INTO events(title,description,dimension,program_id,start_at,end_at,location,mode,quota,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)', 'Mini MCU Gratis — Kantor Pusat',
    'Cek tekanan darah, kolesterol, gula darah, asam urat, mata, postur, dan kelelahan. Puasa 8 jam disarankan.', 'PHYSIC', progId.MCU, iso(at(ymd(day(6)), '08:00')), iso(at(ymd(day(6)), '12:00')), 'Klinik BRIMEDIKA Kantor Pusat', 'OFFLINE', 120, demo.ctr.id, iso(now));
  // Hasil MCU (dummy). Temuan BERAT disimpan tetapi tidak pernah ditampilkan di aplikasi.
  const mcuItem = (name, unit, normal, value, status) => ({ name, unit, normal, value, status });
  const mcuFor = (uid, date, mild) => db.run('INSERT INTO mcu_results(user_id,exam_date,provider,items) VALUES(?,?,?,?)', uid, date, 'BRIMEDIKA', JSON.stringify(mild));
  mcuFor(demo.emp.id, ymd(day(-120)), [mcuItem('Tekanan darah', 'mmHg', '< 120/80', '132/86', 'RINGAN'), mcuItem('Kolesterol total', 'mg/dL', '< 200', '214', 'RINGAN'), mcuItem('Gula darah puasa', 'mg/dL', '70–99', '92', 'NORMAL'),
    mcuItem('Asam urat', 'mg/dL', '3,5–7,0', '5,8', 'NORMAL'), mcuItem('Indeks massa tubuh', 'kg/m²', '18,5–22,9', '23,8', 'RINGAN'), mcuItem('Ketajaman penglihatan', '', 'Normal', 'Normal', 'NORMAL'), mcuItem('Temuan khusus (dirahasiakan)', '', '', '—', 'BERAT')]);
  mcuFor(demo.emp.id, ymd(day(-485)), [mcuItem('Tekanan darah', 'mmHg', '< 120/80', '124/82', 'RINGAN'), mcuItem('Kolesterol total', 'mg/dL', '< 200', '198', 'NORMAL'), mcuItem('Gula darah puasa', 'mg/dL', '70–99', '88', 'NORMAL'), mcuItem('Indeks massa tubuh', 'kg/m²', '18,5–22,9', '23,1', 'RINGAN')]);
  for (const u of pop) if (u.id !== demo.emp.id && r2() < 0.5) {
    const bp = 110 + Math.floor(r2() * 30), ch = 170 + Math.floor(r2() * 50);
    mcuFor(u.id, ymd(day(-30 - r2() * 300)), [mcuItem('Tekanan darah', 'mmHg', '< 120/80', `${bp}/${70 + Math.floor(r2() * 15)}`, bp >= 120 ? 'RINGAN' : 'NORMAL'), mcuItem('Kolesterol total', 'mg/dL', '< 200', String(ch), ch >= 200 ? 'RINGAN' : 'NORMAL')]);
  }

  // Poin Si SoBat (tahun berjalan) — maksimal target harian per hari
  const ACT = [['TALKS', 'TALKS_ATTEND', 30, 'Hadir BRILiaN Talks'], ['TALKS', 'TALKS_WATCH', 10, 'Menonton rekaman Talks'], ['TALKS', 'TALKS_CHALLENGE', 20, 'Challenge BRILiaN Talks'], ['COMMUNITY', 'COMM_ATTEND', 30, 'Latihan komunitas'], ['COMMUNITY', 'COMM_POST', 5, 'Postingan komunitas'], ['COMMUNITY', 'COMM_JOIN', 20, 'Bergabung komunitas']];
  // Tahun lalu (penuh, bahan pengumuman pemenang di awal tahun) & tahun berjalan s.d. KEMARIN: jatah poin hari ini tetap utuh untuk dicoba.
  const addPts = (uid, n, y, span) => {
    const used = new Map(); const yStart = new Date(y, 0, 1);
    for (let k = 0; k < n && span > 0; k++) {
      const [src, act, raw, label] = pk(ACT); const d = new Date(+yStart + Math.floor(r2() * span) * 864e5 + 10 * 36e5); const dd = wib(d);
      const pts = Math.min(raw, 30 - (used.get(dd) || 0)); if (pts <= 0) continue; used.set(dd, (used.get(dd) || 0) + pts);
      db.run('INSERT OR IGNORE INTO sobat_points(user_id,source,pillar,activity,ref,label,raw,points,day,year,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)', uid, src, src === 'TALKS' ? 'SOCIAL' : 'PHYSIC', act, `seed:${y}:${k}`, label, raw, pts, dd, y, iso(d));
    }
  };
  const elapsed = Math.floor((now - new Date(year, 0, 1)) / 864e5);
  const addYears = (uid, n) => { addPts(uid, n, year - 1, 365); addPts(uid, Math.ceil(n * Math.min(1, elapsed / 300)), year, elapsed); };
  for (const u of pop) if (u.id !== demo.emp.id && r2() < 0.45) addYears(u.id, 2 + Math.floor(r2() * 36));
  addYears(demo.emp.id, 17);
  db.run("INSERT OR IGNORE INTO sobat_points(user_id,source,pillar,activity,ref,label,raw,points,day,year,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)", demo.emp.id, 'COMMUNITY', 'PHYSIC', 'COMM_ATTEND', `event:${evDone[0]}`, 'Latihan BRILiaN Runners Club', 30, 30, wib(day(-6)), Number(wib(day(-6)).slice(0, 4)), iso(day(-6)));
  // Kuis Talks (agregat ≥ n minimum)
  for (const u of pop.slice(0, 60)) if (u.id !== demo.emp.id && r2() < 0.4) db.run('INSERT INTO quiz_attempts(user_id,quiz_code,correct,total,created_at) VALUES(?,?,?,?,?)', u.id, pk(Object.values(INI.TALKS_QUIZ)), 2 + Math.floor(r2() * 4), 5, iso(day(-r2() * 40)));
  // Progres rekaman Talks
  for (const c of db.all("SELECT id FROM contents WHERE series='BRILiaN Talks'")) for (const u of pop.slice(0, 80)) if (u.id !== demo.emp.id && r2() < 0.15) { const pct = Math.floor(r2() * 100); db.run('INSERT OR IGNORE INTO content_progress(user_id,content_id,pct,pos_sec,started_at,updated_at,completed_at) VALUES(?,?,?,?,?,?,?)', u.id, c.id, pct, pct * 12, iso(day(-20)), iso(day(-19)), pct >= 80 ? iso(day(-19)) : null); }

  const mh = db.get("SELECT id FROM contents WHERE title='BRILiaN Talks: Mental Health at Work'");
  db.run('INSERT OR REPLACE INTO content_progress(user_id,content_id,pct,pos_sec,started_at,updated_at) VALUES(?,?,?,?,?,?)', demo.emp.id, mh.id, 40, 720, iso(day(-3)), iso(day(-3))); // demo "lanjutkan menonton"
  // Contoh riwayat Soul Profile & Soul Journey untuk akun demo (hanya terlihat oleh pemilik)
  const sc = { EXT: { score: 8, max: 18, level: 'Sedang', label: 'Stres eksternal' }, INT: { score: 7, max: 18, level: 'Sedang', label: 'Stres internal' }, ANX: { score: 6, max: 21, level: 'Ringan', label: 'Gejala kecemasan' }, DEP: { score: 4, max: 27, level: 'Minimal', label: 'Gejala depresi' } };
  db.run('INSERT INTO soul_screenings(user_id,answers_enc,scores,level,crisis,created_at) VALUES(?,?,?,?,?,?)', demo.emp.id, null, JSON.stringify(sc), 'PERHATIAN', 0, iso(day(-41)));
  for (const [d, a] of [[-5, 'BREATH'], [-4, 'MINDFUL'], [-2, 'GRATITUDE'], [-1, 'MINDFUL']]) db.run('INSERT INTO selfcare_logs(user_id,activity,date,minutes,mood_after,created_at) VALUES(?,?,?,?,?,?)', demo.emp.id, a, ymd(day(d)), 4, 4, iso(day(d)));
  db.run('INSERT INTO selfcare_challenges VALUES(?,?,?)', demo.emp.id, 'MINDFUL7', iso(day(-5)));
}

if (typeof module !== 'undefined' && typeof require !== 'undefined' && require.main === module) {
  const r = seed();
  console.log(`Seed selesai: ${r.users} pengguna, ${r.assessments} assessment. Password demo: ${DEMO_PASSWORD}`);
}
module.exports = { seed, demoPeriods, demoCycle, DEMO_PASSWORD };
