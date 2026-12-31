'use strict';
process.env.TZ = process.env.TZ || 'Asia/Jakarta';
const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const db = require('./db');
const params = require('./lib/params');
const jobs = require('./lib/jobs');
const { authenticate, requireAuth } = require('./lib/auth');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Di belakang reverse proxy/hosting (mis. Render) set WB_TRUST_PROXY=1 agar IP & HTTPS terbaca benar.
  app.set('trust proxy', process.env.WB_TRUST_PROXY === '1' ? 1 : 'loopback');
  // Header keamanan dasar (setara helmet) — sesuaikan dengan kebijakan keamanan TI BRI.
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'");
    next();
  });
  app.use(express.json({ limit: '200kb' }));
  app.use(authenticate);
  // Proteksi CSRF: permintaan yang mengubah data wajib membawa header khusus (cookie SameSite=Strict sebagai lapis kedua).
  app.use('/api', (req, res, next) => {
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method) && req.get('X-Requested-With') !== 'wellbeing-hub') return res.status(403).json({ error: 'Permintaan ditolak.' });
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.get('/healthz', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/analytics', requireAuth, require('./routes/analytics'));
  app.use('/api/provider', requireAuth, require('./routes/provider'));
  app.use('/api/admin', requireAuth, require('./routes/admin'));
  app.use('/api/monitoring', requireAuth, require('./routes/monitoring').router);
  app.use('/api', requireAuth, require('./routes/initiatives'));
  app.use('/api', requireAuth, require('./routes/employee'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));
  app.use((err, req, res, next) => {
    // Kesalahan dari sisi klien (JSON rusak, isi terlalu besar) bukan galat server.
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Data yang dikirim terlalu besar.' });
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'Permintaan tidak dapat dibaca.' });
    console.error(err); res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
  });
  app.use('/vendor/chart.umd.min.js', express.static(path.join(__dirname, '..', 'node_modules/chart.js/dist/chart.umd.min.js')));
  app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));
  return app;
}

function boot() {
  db.open();
  db.migrate();
  params.seedDefaults();
  if (!db.get('SELECT count(*) c FROM users').c && (process.env.WB_DEMO === '1' || process.env.NODE_ENV !== 'production')) {
    console.log('Database kosong — membuat data dummy...');
    require('./seed').seed();
  }
}

if (require.main === module) {
  // Data dummy (akun demo dengan password umum) hanya dibuat di luar produksi, kecuali WB_DEMO=1 (mis. demo di Render).
  const allowSeed = process.env.WB_DEMO === '1' || process.env.NODE_ENV !== 'production';
  if (!fs.existsSync(db.DB_FILE)) {
    if (!allowSeed) { console.error('Database belum ada dan NODE_ENV=production: data dummy tidak dibuat. Sambungkan ke data HRIS/SSO atau set WB_DEMO=1 untuk demo.'); db.open(); db.migrate(); params.seedDefaults(); }
    else require('./seed').seed();
  } else boot();
  db.open(); params.invalidate();
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => {
    console.log(`BRI Wellbeing Hub berjalan di http://localhost:${port}`);
    console.log('Akun demo: PN 12345678 (pekerja) / 80000001 (Admin CTR) / 81000006 (Admin RO Jakarta 1) — password: Wellbeing@2026');
  });
  jobs.start();
}

module.exports = { createApp, boot };
